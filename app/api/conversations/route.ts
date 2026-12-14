import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';

export async function GET() {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const supabase = await createClient();
  const { data: myRows, error } = await supabase
    .from('conversation_participants')
    .select('conversation_id, last_read_at')
    .eq('user_id', actor.authUser.id);

  if (error) {
    return apiError('Failed to load conversations.', 'INTERNAL_ERROR', 500);
  }

  const convIds = (myRows ?? []).map((r) => r.conversation_id);
  if (convIds.length === 0) return apiSuccess([]);

  const { data: conversations, error: convErr } = await supabase
    .from('conversations')
    .select(
      `
      id, last_message_at,
      participants:conversation_participants(
        user_id, last_read_at,
        user:users!conversation_participants_user_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
      )
    `
    )
    .in('id', convIds)
    .order('last_message_at', { ascending: false });

  if (convErr) {
    return apiError('Failed to load conversation details.', 'INTERNAL_ERROR', 500);
  }

  return apiSuccess(conversations ?? []);
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'conversations:create',
    actor.authUser.id,
    20,
    60_000
  );
  if (limited) return limited;

  const parsed = z
    .object({ recipientUserId: uuidSchema })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError('Valid recipientUserId is required.', 'VALIDATION_ERROR', 400);
  }

  const supabase = await createClient();
  const { data: conversationId, error } = await supabase.rpc(
    'get_or_create_direct_conversation',
    {
      p_other_user_id: parsed.data.recipientUserId,
    }
  );

  if (error) {
    const status = error.message.toLowerCase().includes('unavailable')
      ? 403
      : 400;
    return apiError(error.message, status === 403 ? 'FORBIDDEN' : 'INVALID_STATE', status);
  }

  const { data: conversation } = await supabase
    .from('conversations')
    .select(
      `
      id, last_message_at,
      participants:conversation_participants(
        user_id, last_read_at,
        user:users!conversation_participants_user_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
      )
    `
    )
    .eq('id', conversationId)
    .maybeSingle();

  return apiSuccess({ conversationId, conversation }, undefined, 201);
}
