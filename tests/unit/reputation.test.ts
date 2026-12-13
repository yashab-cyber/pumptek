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

  it('does not include vote-farming or token volume in reputation rules', () => {
    const eventTypes = REPUTATION_RULES.events.map((e) => e.eventType);
    expect(eventTypes).not.toContain('PROJECT_VOTE');
    expect(eventTypes).not.toContain('TOKEN_VOLUME');
    expect(REPUTATION_RULES.excluded.length).toBeGreaterThanOrEqual(3);
  });
});
