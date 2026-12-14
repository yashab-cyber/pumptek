import { describe, expect, it } from 'vitest';
import {
  isSafeHttpUrl,
  isValidPumpFunUrl,
  optionalSafeUrlSchema,
  parseXAccountInput,
} from '@/lib/validation/common';
import { projectMutationSchema } from '@/lib/validation/projects';
import { createLaunchSchema } from '@/lib/validation/launches';
import { profileUpdateSchema } from '@/lib/validation/profiles';

describe('Validation & URL Sanitization', () => {
  it('blocks dangerous URI schemes and allows http/https', () => {
    expect(isSafeHttpUrl('https://github.com/yashab-cyber/pumptek')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:3000')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(
      false
    );
    expect(isSafeHttpUrl('vbscript:msgbox(1)')).toBe(false);
    expect(optionalSafeUrlSchema.safeParse('javascript:alert(1)').success).toBe(
      false
    );
    expect(optionalSafeUrlSchema.safeParse('').data).toBeNull();
  });

  it('validates official pump.fun HTTPS links strictly', () => {
    expect(isValidPumpFunUrl('https://pump.fun/coin/ABC123')).toBe(true);
    expect(isValidPumpFunUrl('https://www.pump.fun/coin/ABC123')).toBe(true);
    expect(isValidPumpFunUrl('http://pump.fun/coin/ABC123')).toBe(false);
    expect(isValidPumpFunUrl('https://evil-pump.fun.attacker.com')).toBe(false);
  });

  it('validates project mutation schema bounds', () => {
    const valid = projectMutationSchema.safeParse({
      name: 'Sentinel Agent',
      tagline: 'Automated vulnerability scanner for Solana contracts.',
      description:
        'Sentinel Agent scans Anchor programs and TypeScript clients for common security misconfigurations.',
      categoryId: '11111111-1111-4111-8111-111111111111',
      techStack: ['Rust', 'TypeScript'],
      githubUrl: 'https://github.com/org/sentinel',
    });
    expect(valid.success).toBe(true);

    const badUrl = projectMutationSchema.safeParse({
      name: 'Sentinel Agent',
      tagline: 'Automated vulnerability scanner for Solana contracts.',
      description:
        'Sentinel Agent scans Anchor programs and TypeScript clients for common security misconfigurations.',
      categoryId: '11111111-1111-4111-8111-111111111111',
      githubUrl: 'javascript:alert(1)',
    });
    expect(badUrl.success).toBe(false);
  });

  it('normalizes token symbols and prevents self-assignment of ADMIN role in profiles', () => {
    const launch = createLaunchSchema.safeParse({
      projectId: '11111111-1111-4111-8111-111111111111',
      tokenName: 'PumpTek Token',
      tokenSymbol: '$ptek',
      pumpFunUrl: 'https://pump.fun/coin/DemoMint',
    });
    expect(launch.success).toBe(true);
    if (launch.success) {
      expect(launch.data.tokenSymbol).toBe('PTEK');
    }

    const adminAttempt = profileUpdateSchema.safeParse({
      username: 'hacker',
      displayName: 'Hacker',
      primaryRole: 'ADMIN',
      isDeveloper: false,
      isCreator: false,
    });
    expect(adminAttempt.success).toBe(false);
  });

  it('normalizes valid X @handles and profile URLs while rejecting unsafe inputs', () => {
    expect(parseXAccountInput('@yashab_dev')).toEqual({
      valid: true,
      xUsername: 'yashab_dev',
      xUrl: 'https://x.com/yashab_dev',
    });
    expect(parseXAccountInput('https://twitter.com/PumpTek_App')).toEqual({
      valid: true,
      xUsername: 'PumpTek_App',
      xUrl: 'https://x.com/PumpTek_App',
    });
    expect(parseXAccountInput('')).toEqual({
      valid: true,
      xUsername: null,
      xUrl: null,
    });
    expect(parseXAccountInput('https://evil.com/yashab').valid).toBe(false);
    expect(parseXAccountInput('https://x.com/intent/tweet').valid).toBe(false);
    expect(parseXAccountInput('javascript:alert(1)').valid).toBe(false);
    expect(parseXAccountInput('bad-handle-name').valid).toBe(false);

    const parsedProfile = profileUpdateSchema.safeParse({
      username: 'yashab',
      displayName: 'Yashab',
      primaryRole: 'DEVELOPER',
      isDeveloper: true,
      isCreator: false,
      xAccount: '@yashab_dev',
    });
    expect(parsedProfile.success).toBe(true);
    if (parsedProfile.success) {
      expect(parsedProfile.data.xAccount).toBe('https://x.com/yashab_dev');
    }
  });
});
