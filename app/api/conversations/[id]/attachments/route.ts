import { randomUUID } from 'node:crypto';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/common';
import {
  ATTACHMENT_IMAGE_MIME_EXTENSIONS,
  hasValidImageMagicBytes,
  parseConversationAttachmentPath,
} from '@/lib/validation/media';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const { id: conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return apiError('Invalid conversation ID.', 'VALIDATION_ERROR', 400);
  }

  const { searchParams } = new URL(request.url);
  const validatedPath = parseConversationAttachmentPath(
    searchParams.get('path'),
    conversationId
  );
  if (!validatedPath) {
    return apiError('Invalid attachment path.', 'VALIDATION_ERROR', 400);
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

  const { data: blob, error } = await supabase.storage
    .from('attachments')
    .download(validatedPath.objectPath);

  if (error || !blob) {
    return apiError('Attachment not found.', 'NOT_FOUND', 404);
  }

  const bytes = await blob.arrayBuffer();
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': validatedPath.mimeType,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    },
  });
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
    'messages:attachments',
    actor.authUser.id,
    20,
    300_000
  );
  if (limited) return limited;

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

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return apiError('Expected multipart form data.', 'VALIDATION_ERROR', 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return apiError('Image file is required.', 'VALIDATION_ERROR', 400);
  }

  const ext =
    ATTACHMENT_IMAGE_MIME_EXTENSIONS[
      file.type as keyof typeof ATTACHMENT_IMAGE_MIME_EXTENSIONS
    ];
  if (!ext) {
    return apiError(
      'Only PNG, JPEG, WebP, and GIF images are permitted.',
      'VALIDATION_ERROR',
      400
    );
  }

  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return apiError(
      'Image must be between 1 byte and 5MB.',
      'VALIDATION_ERROR',
      400
    );
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  if (!hasValidImageMagicBytes(buffer, file.type)) {
    return apiError(
      'Uploaded file signature does not match declared image MIME type.',
      'VALIDATION_ERROR',
      400
    );
  }

  const objectPath = `${conversationId}/${actor.authUser.id}/${randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from('attachments')
    .upload(objectPath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    const isForbidden = uploadError.message
      .toLowerCase()
      .includes('row-level security');
    return apiError(
      isForbidden
        ? 'Attachment cannot be uploaded (user may be blocked or suspended).'
        : 'Failed to upload image attachment.',
      isForbidden ? 'FORBIDDEN' : 'INTERNAL_ERROR',
      isForbidden ? 403 : 500
    );
  }

  const url = `/api/conversations/${conversationId}/attachments?path=${encodeURIComponent(
    objectPath
  )}`;

  return apiSuccess(
    {
      path: objectPath,
      url,
      attachmentType: 'IMAGE' as const,
      mimeType: file.type,
    },
    undefined,
    201
  );
}
