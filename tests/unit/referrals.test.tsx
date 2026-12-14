// @vitest-environment jsdom

import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildReferralLink,
  buildShortReferralPath,
} from '@/lib/services/referrals.service';
import {
  claimReferralSchema,
  normalizeReferralCode,
  optionalReferralCodeSchema,
} from '@/lib/validation/referrals';
import { ReferralPanel } from '@/components/dashboard/referral-panel';
import { ToastProvider } from '@/components/ui/toast';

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

afterEach(() => {
  cleanup();
});

describe('Referral Validation & Helpers', () => {
  it('normalizes and validates referral codes while rejecting invalid tokens', () => {
    expect(normalizeReferralCode('  PT-Ab12Cd34  ')).toBe('pt-ab12cd34');
    expect(normalizeReferralCode('builder_01')).toBe('builder_01');
    expect(normalizeReferralCode('a')).toBeNull();
    expect(normalizeReferralCode('javascript:alert(1)')).toBeNull();
    expect(normalizeReferralCode('bad code!')).toBeNull();

    expect(claimReferralSchema.safeParse({ code: 'pt-12345678' }).success).toBe(
      true
    );
    expect(claimReferralSchema.safeParse({ code: 'x' }).success).toBe(false);
    expect(optionalReferralCodeSchema.parse('')).toBeNull();
    expect(optionalReferralCodeSchema.parse('pt-abcd1234')).toBe('pt-abcd1234');
  });

  it('builds safe share URLs and short paths', () => {
    expect(buildReferralLink('https://pumptek.app/', 'pt-abcd1234')).toBe(
      'https://pumptek.app/register?ref=pt-abcd1234'
    );
    expect(buildShortReferralPath('pt-abcd1234')).toBe('/r/pt-abcd1234');
  });
});

describe('ReferralPanel UI', () => {
  it('renders referral link, stats, empty state, and copy action', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(
      <ToastProvider>
        <ReferralPanel
          followersCount={4}
          overview={{
            referralCode: 'pt-abcd1234',
            referredBy: null,
            stats: {
              totalInvited: 0,
              totalCompleted: 0,
              totalPending: 0,
              totalXpEarned: 0,
            },
            referrals: [],
          }}
        />
      </ToastProvider>
    );

    expect(screen.getByText('pt-abcd1234')).toBeTruthy();
    expect(screen.getByText(/No referrals yet/i)).toBeTruthy();
    expect(screen.getByText(/\+5 XP per verified referral/i)).toBeTruthy();
    expect(screen.getByText(/\+1 XP per follower/i)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Copy Invite Link/i }));
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Copied/i })).toBeTruthy();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(String(writeText.mock.calls[0]?.[0] ?? '')).toContain(
      '/register?ref=pt-abcd1234'
    );
  });

  it('renders invited member history and referrer attribution', () => {
    render(
      <ToastProvider>
        <ReferralPanel
          followersCount={3}
          overview={{
            referralCode: 'pt-abcd1234',
            referredBy: {
              id: '11111111-1111-4111-8111-111111111111',
              username: 'alice',
              displayName: 'Alice Builder',
              avatarUrl: null,
              primaryRole: 'DEVELOPER',
              referralCode: 'pt-alice001',
            },
            stats: {
              totalInvited: 2,
              totalCompleted: 1,
              totalPending: 1,
              totalXpEarned: 5,
            },
            referrals: [
              {
                id: 'r-1',
                status: 'COMPLETED',
                referralCodeUsed: 'pt-abcd1234',
                rewardXp: 5,
                createdAt: new Date().toISOString(),
                completedAt: new Date().toISOString(),
                referredUser: {
                  id: '22222222-2222-4222-8222-222222222222',
                  username: 'bob_dev',
                  displayName: 'Bob Dev',
                  avatarUrl: null,
                  primaryRole: 'DEVELOPER',
                },
              },
              {
                id: 'r-2',
                status: 'PENDING',
                referralCodeUsed: 'pt-abcd1234',
                rewardXp: 5,
                createdAt: new Date().toISOString(),
                completedAt: null,
                referredUser: null,
              },
            ],
          }}
        />
      </ToastProvider>
    );

    expect(screen.getByText('Alice Builder')).toBeTruthy();
    expect(screen.getByText('Bob Dev')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getAllByText('Pending Verification').length).toBeGreaterThanOrEqual(2);
  });
});
