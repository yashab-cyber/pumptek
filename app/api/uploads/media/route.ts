import { randomUUID } from 'node:crypto';
import { apiError, apiSuccess } from '@/lib/security/api-response';
import { requireApiActor } from '@/lib/security/auth';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { createClient } from '@/lib/supabase/server';

const BUCKET_LIMITS = {
  avatars: { maxBytes: 2 * 1024 * 1024, label: '2MB' },
  'project-media': { maxBytes: 5 * 1024 * 1024, label: '5MB' },
} as const;

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function hasValidImageMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  if (mime === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'image/webp') {
    const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    return riff === 'RIFF' && webp === 'WEBP';
  }
  return false;
}

export async function POST(request: Request) {
  const { actor, errorResponse } = await requireApiActor();
  if (errorResponse || !actor) return errorResponse;

  const limited = enforceRateLimit(
    request,
    'uploads:media',
    actor.authUser.id,
    15,
    300_000
  );
  if (limited) return limited;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return apiError('Expected multipart form data.', 'VALIDATION_ERROR', 400);
  }

  const bucket = formData.get('bucket');
  const file = formData.get('file');

  if (bucket !== 'avatars' && bucket !== 'project-media') {
    return apiError('Invalid storage bucket.', 'VALIDATION_ERROR', 400);
  }

  if (!(file instanceof File)) {
    return apiError('Image file is required.', 'VALIDATION_ERROR', 400);
  }

  const ext = MIME_EXTENSIONS[file.type];
  if (!ext) {
    return apiError(
      'Only PNG, JPEG, and WebP images are permitted.',
      'VALIDATION_ERROR',
      400
    );
  }

  const limit = BUCKET_LIMITS[bucket];
  if (file.size <= 0 || file.size > limit.maxBytes) {
    return apiError(
      `File must be between 1 byte and ${limit.label}.`,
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

  const objectPath = `${actor.authUser.id}/${randomUUID()}.${ext}`;
  const supabase = await createClient();

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(objectPath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    console.error('[api/uploads/media] upload failed:', uploadError.message);
    return apiError('Failed to upload image to storage.', 'INTERNAL_ERROR', 500);
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(objectPath);

  return apiSuccess({ path: objectPath, publicUrl, bucket }, undefined, 201);
}
