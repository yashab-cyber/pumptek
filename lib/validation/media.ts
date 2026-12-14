/**
 * Validates HTTP(S) URLs strictly, rejecting javascript:, data:, vbscript:, and file: URIs.
 */
export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const STANDARD_IMAGE_MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const;

export const ATTACHMENT_IMAGE_MIME_EXTENSIONS = {
  ...STANDARD_IMAGE_MIME_EXTENSIONS,
  'image/gif': 'gif',
} as const;

export const ATTACHMENT_EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

const ATTACHMENT_PATH_RE =
  /^([0-9a-f-]{36})\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.(png|jpg|jpeg|webp|gif)$/i;

/**
 * Inspects file magic bytes to verify actual image header matches declared MIME type.
 */
export function hasValidImageMagicBytes(bytes: Uint8Array, mime: string): boolean {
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
  if (mime === 'image/gif') {
    const header = String.fromCharCode(
      bytes[0],
      bytes[1],
      bytes[2],
      bytes[3],
      bytes[4],
      bytes[5]
    );
    return header === 'GIF87a' || header === 'GIF89a';
  }
  return false;
}

/**
 * Validates and normalizes an object path within a conversation's private attachment folder.
 */
export function parseConversationAttachmentPath(
  rawPath: string | null | undefined,
  conversationId: string
): { objectPath: string; mimeType: string } | null {
  const cleaned = (rawPath ?? '').trim();
  if (!cleaned || cleaned.includes('..')) return null;

  const match = ATTACHMENT_PATH_RE.exec(cleaned);
  if (!match) return null;

  const [objectPath, pathConversationId, , , ext] = match;
  if (pathConversationId.toLowerCase() !== conversationId.toLowerCase()) {
    return null;
  }

  const mimeType = ATTACHMENT_EXT_TO_MIME[ext.toLowerCase()];
  if (!mimeType) return null;

  return { objectPath, mimeType };
}

/**
 * Validates that a submitted message attachmentUrl points strictly to this conversation's
 * authenticated attachment endpoint and normalized object path.
 */
export function isSafeConversationAttachmentUrl(
  rawUrl: string | null | undefined,
  conversationId: string
): boolean {
  const value = (rawUrl ?? '').trim();
  if (!value) return false;

  const expectedPrefix = `/api/conversations/${conversationId}/attachments?`;
  if (!value.startsWith(expectedPrefix)) return false;

  try {
    const parsed = new URL(value, 'https://pumptek.local');
    const pathParam = parsed.searchParams.get('path');
    if (!pathParam) return false;
    return parseConversationAttachmentPath(pathParam, conversationId) !== null;
  } catch {
    return false;
  }
}

export type MessageSegment =
  | { type: 'text'; value: string }
  | { type: 'link'; url: string; display: string; hostname: string };

const INLINE_HTTP_URL_RE = /https?:\/\/[^\s<>"']+/gi;
const TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?', ')']);

function splitSafeUrlCandidate(raw: string): {
  url: string | null;
  trailing: string;
} {
  let candidate = raw;
  let trailing = '';

  while (candidate.length > 8) {
    const last = candidate[candidate.length - 1];
    if (last === ')') {
      const opens = (candidate.match(/\(/g) ?? []).length;
      const closes = (candidate.match(/\)/g) ?? []).length;
      if (closes > opens) {
        trailing = last + trailing;
        candidate = candidate.slice(0, -1);
        continue;
      }
      break;
    }
    if (TRAILING_PUNCTUATION.has(last)) {
      trailing = last + trailing;
      candidate = candidate.slice(0, -1);
      continue;
    }
    break;
  }

  if (!isSafeHttpUrl(candidate)) {
    return { url: null, trailing: '' };
  }

  return { url: candidate, trailing };
}

/**
 * Splits message body text into plain text nodes and strictly validated HTTP(S) links.
 */
export function tokenizeMessageLinks(text: string): MessageSegment[] {
  if (!text) return [];
  const segments: MessageSegment[] = [];
  let cursor = 0;

  INLINE_HTTP_URL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_HTTP_URL_RE.exec(text)) !== null) {
    if (match.index > cursor) {
      segments.push({ type: 'text', value: text.slice(cursor, match.index) });
    }

    const { url, trailing } = splitSafeUrlCandidate(match[0]);
    if (url) {
      const parsed = new URL(url);
      segments.push({
        type: 'link',
        url: parsed.href,
        display: url,
        hostname: parsed.hostname.replace(/^www\./, ''),
      });
      if (trailing) {
        segments.push({ type: 'text', value: trailing });
      }
    } else {
      segments.push({ type: 'text', value: match[0] });
    }

    cursor = match.index + match[0].length;
  }

  if (cursor < text.length) {
    segments.push({ type: 'text', value: text.slice(cursor) });
  }

  return segments;
}

/**
 * Extracts unique HTTP(S) links from a message body (capped at 3 for preview cards).
 */
export function extractUniqueMessageLinks(
  text: string
): Array<{ url: string; hostname: string; pathname: string }> {
  const seen = new Set<string>();
  const links: Array<{ url: string; hostname: string; pathname: string }> = [];

  for (const seg of tokenizeMessageLinks(text)) {
    if (seg.type !== 'link') continue;
    if (seen.has(seg.url)) continue;
    seen.add(seg.url);
    const parsed = new URL(seg.url);
    const path =
      parsed.pathname === '/' && !parsed.search
        ? ''
        : `${parsed.pathname}${parsed.search}`.slice(0, 64);
    links.push({
      url: seg.url,
      hostname: seg.hostname,
      pathname: path,
    });
    if (links.length >= 3) break;
  }

  return links;
}
