// @vitest-environment jsdom

import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NotificationsList,
  type NotificationRecord,
} from '@/components/notifications/notifications-list';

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

const SAMPLE_NOTIFICATIONS: NotificationRecord[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    user_id: 'user-me',
    type: 'NEW_FOLLOWER',
    title: 'Alice started following you',
    body: '@alice is now following your PumpTek profile.',
    href: '/u/alice',
    metadata: { event: 'user_follow' },
    read_at: null,
    created_at: '2026-12-14T00:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    user_id: 'user-me',
    type: 'COLLABORATION_REQUEST',
    title: 'New collaboration proposal from Bob: Atlas Launch',
    body: 'Submitted collaboration proposal v1',
    href: '/collaborations/collab-1',
    metadata: { event: 'collaboration_activity' },
    read_at: null,
    created_at: '2026-12-14T00:01:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    user_id: 'user-me',
    type: 'NEW_MESSAGE',
    title: 'New message from Alice',
    body: 'Ready to sync on launch checklist',
    href: '/messages?c=conv-1',
    metadata: { event: 'new_message' },
    read_at: '2026-12-14T00:02:00.000Z',
    created_at: '2026-12-14T00:02:00.000Z',
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    user_id: 'user-me',
    type: 'SYSTEM',
    title: 'Achievement unlocked: First Project',
    body: 'You earned a new PumpTek contribution badge.',
    href: '/dashboard',
    metadata: { event: 'achievement_unlocked' },
    read_at: null,
    created_at: '2026-12-14T00:03:00.000Z',
  },
];

describe('NotificationsList', () => {
  it('filters across social, proposals, messages, system, and unread tabs', () => {
    render(
      <NotificationsList
        initialItems={SAMPLE_NOTIFICATIONS}
        userId="user-me"
      />
    );

    expect(screen.getByText('Alice started following you')).toBeTruthy();
    expect(
      screen.getByText('New collaboration proposal from Bob: Atlas Launch')
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Messages/i }));
    expect(screen.getByText('New message from Alice')).toBeTruthy();
    expect(screen.queryByText('Alice started following you')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Follows & Comments/i }));
    expect(screen.getByText('Alice started following you')).toBeTruthy();
    expect(screen.queryByText('New message from Alice')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Proposals & Collabs/i }));
    expect(
      screen.getByText('New collaboration proposal from Bob: Atlas Launch')
    ).toBeTruthy();
    expect(screen.queryByText('Achievement unlocked: First Project')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Unread/i }));
    expect(screen.getByText('Achievement unlocked: First Project')).toBeTruthy();
    expect(screen.queryByText('New message from Alice')).toBeNull();
  });

  it('marks single and all unread notifications as read via PATCH /api/notifications', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: { updated: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(
      <NotificationsList
        initialItems={SAMPLE_NOTIFICATIONS}
        userId="user-me"
      />
    );

    const markSingleButtons = screen.getAllByRole('button', {
      name: /^Mark read$/i,
    });
    expect(markSingleButtons).toHaveLength(3);

    fireEvent.click(markSingleButtons[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({
            notificationId: '11111111-1111-4111-8111-111111111111',
          }),
        })
      );
    });

    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: /^Mark read$/i })
      ).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: /Mark all read/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ markAll: true }),
        })
      );
    });

    await waitFor(() => {
      expect(
        screen.queryAllByRole('button', { name: /^Mark read$/i })
      ).toHaveLength(0);
    });
  });

  it('surfaces an explicit error alert when PATCH /api/notifications fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Database update failed' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(
      <NotificationsList
        initialItems={SAMPLE_NOTIFICATIONS.slice(0, 1)}
        userId="user-me"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Mark read$/i }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Database update failed')).toBeTruthy();
  });

  it('clears individual, read, and all notifications via DELETE /api/notifications', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: { deleted: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(
      <NotificationsList
        initialItems={SAMPLE_NOTIFICATIONS}
        userId="user-me"
      />
    );

    // 1. Clear single unread notification
    const clearButtons = screen.getAllByRole('button', {
      name: /^Clear notification$/i,
    });
    expect(clearButtons).toHaveLength(4);
    fireEvent.click(clearButtons[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications',
        expect.objectContaining({
          method: 'DELETE',
          body: JSON.stringify({
            notificationId: '11111111-1111-4111-8111-111111111111',
          }),
        })
      );
    });
    expect(screen.queryByText('Alice started following you')).toBeNull();

    // 2. Clear read notifications (sample item 3 has read_at populated)
    fireEvent.click(screen.getByRole('button', { name: /Clear read/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications',
        expect.objectContaining({
          method: 'DELETE',
          body: JSON.stringify({ clearRead: true }),
        })
      );
    });
    expect(screen.queryByText('New message from Alice')).toBeNull();

    // 3. Clear all opens confirmation dialog before clearing remaining items
    fireEvent.click(screen.getByRole('button', { name: /Clear all/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    const confirmButtons = screen.getAllByRole('button', {
      name: /Clear all/i,
    });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications',
        expect.objectContaining({
          method: 'DELETE',
          body: JSON.stringify({ clearAll: true }),
        })
      );
    });
    expect(screen.getByText("You're all caught up")).toBeTruthy();
  });
});
