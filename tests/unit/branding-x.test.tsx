// @vitest-environment jsdom

import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Footer } from '@/components/layout/footer';
import {
  PUMPTEK_X_HANDLE,
  PUMPTEK_X_URL,
  XAccountLink,
} from '@/components/profiles/x-account-link';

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

vi.mock('next/image', () => ({
  default: ({ alt, ...rest }: { alt: string; [key: string]: unknown }) =>
    React.createElement('img', { alt, ...rest }),
}));

afterEach(() => {
  cleanup();
});

describe('Official PumpTek X Account & Branding', () => {
  it('renders official https://x.com/_pumptek links safely in Footer', () => {
    render(<Footer />);
    const links = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('href') === PUMPTEK_X_URL);

    expect(PUMPTEK_X_HANDLE).toBe('_pumptek');
    expect(PUMPTEK_X_URL).toBe('https://x.com/_pumptek');
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
    }
  });

  it('renders XAccountLink cleanly for member profiles', () => {
    render(<XAccountLink xUrl="https://x.com/_pumptek" xUsername="_pumptek" />);
    const link = screen.getByRole('link', { name: '@_pumptek' });
    expect(link.getAttribute('href')).toBe('https://x.com/_pumptek');
  });
});
