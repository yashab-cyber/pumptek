// @vitest-environment jsdom

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MessagesClient } from '@/components/messages/messages-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => React.createElement('img', { alt }),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    channel: () => ({
      on: function () {
        return this;
      },
      subscribe: () => ({}),
    }),
    removeChannel: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('MessagesClient social DM inbox', () => {
  it('shows conversation user list first and loads messages when a user is clicked', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: 'msg-1',
              conversation_id: '11111111-1111-4111-8111-111111111111',
              sender_id: 'user-alice',
              body: 'Hey, ready to review our launch agreement?',
              created_at: '2026-12-14T00:00:00.000Z',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <MessagesClient
        currentUserId="user-me"
        initialConversations={[
          {
            id: '11111111-1111-4111-8111-111111111111',
            last_message_at: '2026-12-14T00:00:00.000Z',
            last_message: {
              id: 'msg-1',
              sender_id: 'user-alice',
              body: 'Hey, ready to review our launch agreement?',
              created_at: '2026-12-14T00:00:00.000Z',
            },
            participants: [
              {
                user_id: 'user-me',
                last_read_at: '2026-12-13T23:00:00.000Z',
                user: null,
              },
              {
                user_id: 'user-alice',
                last_read_at: '2026-12-14T00:00:00.000Z',
                user: {
                  id: 'user-alice',
                  username: 'alice_creator',
                  display_name: 'Alice Creator',
                  avatar_url: null,
                  primary_role: 'CREATOR',
                  is_verified: true,
                },
              },
            ],
          },
        ]}
        discoverUsers={[]}
        initialActiveId={null}
        initialMessages={[]}
        blockedUserIds={[]}
      />
    );

    expect(screen.getByText('Select a user to view messages')).toBeTruthy();
    expect(screen.getByLabelText('Unread message')).toBeTruthy();

    fireEvent.click(screen.getByText('Alice Creator'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/conversations/11111111-1111-4111-8111-111111111111/messages'
      );
    });

    await waitFor(() => {
      expect(
        screen.getAllByText('Hey, ready to review our launch agreement?').length
      ).toBeGreaterThanOrEqual(2);
    });
    expect(screen.queryByLabelText('Unread message')).toBeNull();
    expect(screen.getByLabelText('Back to conversations')).toBeTruthy();
    expect(screen.getByLabelText('Message input')).toBeTruthy();
    expect(screen.getByLabelText('Send message')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Back to conversations'));
    expect(screen.getByText('Select a user to view messages')).toBeTruthy();
  });

  it('renders shared HTTP(S) links, supports inserting links, and opens shared images in a lightbox', async () => {
    const convId = '11111111-1111-4111-8111-111111111111';
    const imageUrl = `/api/conversations/${convId}/attachments?path=${encodeURIComponent(
      `${convId}/user-alice/33333333-3333-4333-8333-333333333333.png`
    )}`;

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(
      <MessagesClient
        currentUserId="user-me"
        initialConversations={[
          {
            id: convId,
            last_message_at: '2026-12-14T00:05:00.000Z',
            last_message: {
              id: 'msg-img',
              sender_id: 'user-alice',
              body: 'Shared an image',
              attachment_url: imageUrl,
              attachment_type: 'IMAGE',
              created_at: '2026-12-14T00:05:00.000Z',
            },
            participants: [
              {
                user_id: 'user-me',
                last_read_at: '2026-12-14T00:06:00.000Z',
                user: null,
              },
              {
                user_id: 'user-alice',
                last_read_at: '2026-12-14T00:05:00.000Z',
                user: {
                  id: 'user-alice',
                  username: 'alice_creator',
                  display_name: 'Alice Creator',
                  avatar_url: null,
                  primary_role: 'CREATOR',
                  is_verified: true,
                },
              },
            ],
          },
        ]}
        discoverUsers={[]}
        initialActiveId={convId}
        initialMessages={[
          {
            id: 'msg-link',
            conversation_id: convId,
            sender_id: 'user-alice',
            body: 'Repo: https://github.com/vercel/next.js',
            attachment_url: null,
            attachment_type: null,
            created_at: '2026-12-14T00:01:00.000Z',
          },
          {
            id: 'msg-img',
            conversation_id: convId,
            sender_id: 'user-alice',
            body: 'Shared an image',
            attachment_url: imageUrl,
            attachment_type: 'IMAGE',
            created_at: '2026-12-14T00:05:00.000Z',
          },
        ]}
        blockedUserIds={[]}
      />
    );

    // Inline link & domain preview render safely with external attributes
    const anchor = screen.getByRole('link', {
      name: 'https://github.com/vercel/next.js',
    }) as HTMLAnchorElement;
    expect(anchor.getAttribute('href')).toBe(
      'https://github.com/vercel/next.js'
    );
    expect(anchor.getAttribute('target')).toBe('_blank');

    // Link insertion toolbar validates & appends URL to message input
    fireEvent.click(screen.getByLabelText('Insert link'));
    fireEvent.change(screen.getByLabelText('Link URL input'), {
      target: { value: 'pump.fun/coin/abc' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
    const textarea = screen.getByLabelText('Message input') as HTMLTextAreaElement;
    expect(textarea.value).toContain('https://pump.fun/coin/abc');

    // Image attachment renders cleanly and opens lightbox dialog on click
    const imgBtn = screen.getByLabelText('View shared image');
    expect(imgBtn).toBeTruthy();
    fireEvent.click(imgBtn);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByAltText('Shared image preview')).toBeTruthy();
  });
});
