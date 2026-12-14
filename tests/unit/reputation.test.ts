import { describe, expect, it } from 'vitest';
import {
  calculateLevelFromXp,
  REPUTATION_RULES,
} from '@/lib/services/reputation.service';

describe('Reputation Policy & Level Math', () => {
  it('computes monotonically increasing levels from XP', () => {
    expect(calculateLevelFromXp(0)).toBe(1);
    expect(calculateLevelFromXp(-50)).toBe(1);
    expect(calculateLevelFromXp(25)).toBe(2);
    expect(calculateLevelFromXp(100)).toBe(3);
    expect(calculateLevelFromXp(400)).toBe(5);
  });

  it('grants +1 XP per unique follower and +5 XP per verified referral', () => {
    const followerRule = REPUTATION_RULES.events.find(
      (e) => e.eventType === 'FOLLOWER_GAINED'
    );
    const referralRule = REPUTATION_RULES.events.find(
      (e) => e.eventType === 'REFERRAL_COMPLETED'
    );

    expect(followerRule?.points).toBe(1);
    expect(followerRule?.xp).toBe(1);
    expect(referralRule?.points).toBe(5);
    expect(referralRule?.xp).toBe(5);
  });

  it('does not include vote-farming or token volume in reputation rules', () => {
    const eventTypes = REPUTATION_RULES.events.map((e) => e.eventType);
    expect(eventTypes).not.toContain('PROJECT_VOTE');
    expect(eventTypes).not.toContain('TOKEN_VOLUME');
    expect(REPUTATION_RULES.excluded.length).toBeGreaterThanOrEqual(4);
  });
});
