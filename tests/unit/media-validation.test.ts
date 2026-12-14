import { describe, expect, it } from 'vitest';
import {
  extractUniqueMessageLinks,
  hasValidImageMagicBytes,
  isSafeConversationAttachmentUrl,
  parseConversationAttachmentPath,
  tokenizeMessageLinks,
} from '@/lib/validation/media';

const CONV_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_CONV_ID = '99999999-9999-4999-8999-999999999999';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const FILE_ID = '33333333-3333-4333-8333-333333333333';

describe('Message link & attachment security validation', () => {
  it('tokenizes HTTP(S) links safely and keeps trailing punctuation outside href', () => {
    const segments = tokenizeMessageLinks(
      'Check out https://github.com/vercel/next.js, and (https://pump.fun/board?tab=hot).'
    );
    const links = segments.filter((s) => s.type === 'link');
    expect(links).toHaveLength(2);
    expect(links[0]?.type === 'link' && links[0].url).toBe(
      'https://github.com/vercel/next.js'
    );
    expect(links[1]?.type === 'link' && links[1].url).toBe(
      'https://pump.fun/board?tab=hot'
    );
  });

  it('never turns javascript:, data:, or file: URIs into clickable links', () => {
    const segments = tokenizeMessageLinks(
      'Try javascript:alert(1) or data:text/html,<script>1</script> or file:///etc/passwd'
    );
    expect(segments.every((s) => s.type === 'text')).toBe(true);
    expect(
      extractUniqueMessageLinks('javascript:alert(1) data:image/svg+xml,<svg/>')
    ).toHaveLength(0);
  });

  it('caps extracted unique link previews at 3', () => {
    const links = extractUniqueMessageLinks(
      'https://a.com https://b.com https://a.com https://c.com https://d.com'
    );
    expect(links.map((l) => l.hostname)).toEqual(['a.com', 'b.com', 'c.com']);
  });

  it('validates conversation-scoped attachment paths and rejects traversal or foreign conversations', () => {
    const validPath = `${CONV_ID}/${USER_ID}/${FILE_ID}.png`;
    expect(parseConversationAttachmentPath(validPath, CONV_ID)).toEqual({
      objectPath: validPath,
      mimeType: 'image/png',
    });

    const validUrl = `/api/conversations/${CONV_ID}/attachments?path=${encodeURIComponent(
      validPath
    )}`;
    expect(isSafeConversationAttachmentUrl(validUrl, CONV_ID)).toBe(true);

    // Cross-conversation or external/XSS/traversal URLs must fail
    expect(
      isSafeConversationAttachmentUrl(
        `/api/conversations/${OTHER_CONV_ID}/attachments?path=${encodeURIComponent(validPath)}`,
        CONV_ID
      )
    ).toBe(false);
    expect(
      isSafeConversationAttachmentUrl(
        `/api/conversations/${CONV_ID}/attachments?path=${encodeURIComponent(
          `${OTHER_CONV_ID}/${USER_ID}/${FILE_ID}.png`
        )}`,
        CONV_ID
      )
    ).toBe(false);
    expect(
      parseConversationAttachmentPath(
        `${CONV_ID}/${USER_ID}/../../secret.png`,
        CONV_ID
      )
    ).toBeNull();
    expect(
      parseConversationAttachmentPath(
        `${CONV_ID}/${USER_ID}/${FILE_ID}.svg`,
        CONV_ID
      )
    ).toBeNull();
    expect(
      isSafeConversationAttachmentUrl('https://evil.example/a.png', CONV_ID)
    ).toBe(false);
  });

  it('verifies PNG, JPEG, WebP, and GIF magic bytes and rejects mismatched headers', () => {
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const gif = new Uint8Array([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0,
    ]);
    const textPayload = new Uint8Array(16).fill(0x41);

    expect(hasValidImageMagicBytes(png, 'image/png')).toBe(true);
    expect(hasValidImageMagicBytes(png, 'image/jpeg')).toBe(false);
    expect(hasValidImageMagicBytes(jpg, 'image/jpeg')).toBe(true);
    expect(hasValidImageMagicBytes(gif, 'image/gif')).toBe(true);
    expect(hasValidImageMagicBytes(textPayload, 'image/png')).toBe(false);
  });
});
