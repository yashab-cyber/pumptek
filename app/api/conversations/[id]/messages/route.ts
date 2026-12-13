import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return apiError('Invalid conversation ID.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: membership } = await supabase
    .from('conversation_participants')
    .select('user_id')
    .eq('conversation_id', conversationId)
    .eq('user_id', actor.authUser.id)
    .maybeSingle();

  if (!membership) {
    return apiError(
      'Forbidden: you are not a participant in this conversation.',
      'FORBIDDEN',
      403
    );
  }

  const { data: messages, error } = await supabase
    .from('messages')
    .select(
      `
      id, conversation_id, sender_id, body, created_at,
      sender:users!messages_sender_id_fkey(id, username, display_name, avatar_url)
    `
    )
    .eq('conversation_id', conversationId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true })
    .limit(200);

  if (error) {
    return apiError('Failed to fetch messages.', 'INTERNAL_ERROR', 500);
  }

  // Mark conversation read for current user
  await supabase
    .from('conversation_participants')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', actor.authUser.id);

  return apiSuccess(messages ?? []);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return apiError('Invalid conversation ID.', 'VALIDATION_ERROR', 400);
  }

  const limited = enforceRateLimit(
    request,
    'messages:send',
    actor.authUser.id,
    40,
    60_000
  );
  if (limited) return limited;

  const parsed = z
    .object({ body: z.string().trim().min(1).max(4000) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(
      'Message body must be 1–4000 characters.',
      'VALIDATION_ERROR',
      400
    );
  }

  const supabase = await createClient();
  const { data: membership } = await supabase
    .from('conversation_participants')
    .select('user_id')
    .eq('conversation_id', conversationId)
    .eq('user_id', actor.authUser.id)
    .maybeSingle();

  if (!membership) {
    return apiError(
      'Forbidden: you are not a participant in this conversation.',
      'FORBIDDEN',
      403
    );
  }

  const { data: message, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: actor.authUser.id,
      body: parsed.data.body,
    })
    .select(
      `
      id, conversation_id, sender_id, body, created_at,
      sender:users!messages_sender_id_fkey(id, username, display_name, avatar_url)
    `
    )
    .single();

  if (error) {
    return apiError(
      'Message could not be sent (user may be blocked or suspended).',
      'FORBIDDEN',
      403
    );
  }

  return apiSuccess(message, undefined, 201);
}
