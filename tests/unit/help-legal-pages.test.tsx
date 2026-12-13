// @vitest-environment jsdom

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HelpCenter } from '@/components/help/help-center';
import { REPUTATION_RULES } from '@/lib/services/reputation.service';
import PrivacyPage from '@/app/privacy/page';
import TermsPage from '@/app/terms/page';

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

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

afterEach(() => {
  cleanup();
});

describe('Legal & Help Pages', () => {
  it('renders non-custodial rules and dynamic FAQ filtering on /help', () => {
    render(<HelpCenter rules={REPUTATION_RULES} />);

    expect(
      screen.getByText(/Reputation Scoring Rules/i)
    ).toBeTruthy();
    expect(screen.getByText('PROJECT_PUBLISHED')).toBeTruthy();

    const searchInput = screen.getByPlaceholderText(/Search help topics/i);
    fireEvent.change(searchInput, { target: { value: 'Ed25519' } });
    expect(
      screen.getByText(/How do I verify a Solana wallet safely/i)
    ).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: 'zzz_no_match_zzz' } });
    expect(screen.getByText(/No matching help topics/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(
      screen.getByText(/What roles exist on PumpTek/i)
    ).toBeTruthy();
  });

  it('renders PumpTek Privacy Policy disclosures', () => {
    render(<PrivacyPage />);
    expect(
      screen.getByRole('heading', { name: 'PumpTek Privacy Policy' })
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Zero Private Keys/i })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /3\. What PumpTek Never Collects/i })
    ).toBeTruthy();
  });

  it('renders PumpTek Terms of Service disclaimers', () => {
    render(<TermsPage />);
    expect(
      screen.getByRole('heading', { name: 'PumpTek Terms of Service' })
    ).toBeTruthy();
    expect(screen.getByText(/UNVERIFIED_OFF_PLATFORM/i)).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /2\. Non-Custodial Model/i })
    ).toBeTruthy();
  });
});
