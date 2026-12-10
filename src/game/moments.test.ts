import { describe, expect, it } from 'bun:test';
import {
  HAMSTER_MOMENTS,
  HamsterMomentSnapshot,
  detectActiveMoments,
  sanitizeUnlockedMoments,
  unlockMoments,
} from './moments';

const BASE_SNAPSHOT: HamsterMomentSnapshot = {
  pose: 'idle',
  aiState: 'idle',
  isNight: false,
  cheekPuff: 0,
  pancakeAmount: 0,
  isHugFeeding: false,
  vinylPlaying: false,
};

describe('Hamster Moments registry & detection', () => {
  it('defines 12 unique moments with positive coin rewards', () => {
    expect(HAMSTER_MOMENTS.length).toBe(12);
    const ids = new Set(HAMSTER_MOMENTS.map((m) => m.id));
    expect(ids.size).toBe(12);
    for (const m of HAMSTER_MOMENTS) {
      expect(m.rewardCoins).toBeGreaterThan(0);
    }
  });

  it('detects active behavior moments accurately from live hamster snapshots', () => {
    expect(detectActiveMoments(BASE_SNAPSHOT)).toEqual([]);

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, pose: 'pancake', aiState: 'pancake_lounge' })
    ).toContain('liquid_pancake');

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, pose: 'hug', pancakeAmount: 0.65, isHugFeeding: true })
    ).toEqual(['liquid_pancake', 'hand_fed_bliss']);

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, pose: 'sand_roll', aiState: 'sand_bathing' })
    ).toContain('sand_bath_roll');

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, pose: 'dig', aiState: 'digging' })
    ).toContain('periscope_burrow');

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, pose: 'groove', aiState: 'grooving', vinylPlaying: true })
    ).toContain('vinyl_groove');

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, pose: 'wheel_run', isNight: true })
    ).toContain('midnight_marathon');

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, pose: 'wheel_run', isNight: false })
    ).not.toContain('midnight_marathon');

    expect(
      detectActiveMoments({ ...BASE_SNAPSHOT, cheekPuff: 0.85, aiState: 'scent_hunting' })
    ).toEqual(['full_cheeks', 'scent_hunter']);
  });

  it('deduplicates unlocked moments and enforces 0 coin payout during autoCare', () => {
    const first = unlockMoments([], ['liquid_pancake', 'meerkat_watch', 'liquid_pancake', 'unknown_id'], false);
    expect(first.nextUnlocked).toEqual(['liquid_pancake', 'meerkat_watch']);
    expect(first.newlyUnlocked.map((m) => m.id)).toEqual(['liquid_pancake', 'meerkat_watch']);
    expect(first.coinsEarned).toBe(30);

    // Re-capturing already unlocked moments earns 0 coins
    const repeat = unlockMoments(first.nextUnlocked, ['liquid_pancake'], false);
    expect(repeat.newlyUnlocked).toEqual([]);
    expect(repeat.coinsEarned).toBe(0);
    expect(repeat.nextUnlocked).toEqual(['liquid_pancake', 'meerkat_watch']);

    // Auto Care discovers moments without awarding coins
    const auto = unlockMoments(first.nextUnlocked, ['midnight_marathon'], true);
    expect(auto.newlyUnlocked.map((m) => m.id)).toEqual(['midnight_marathon']);
    expect(auto.coinsEarned).toBe(0);
    expect(auto.nextUnlocked).toEqual(['liquid_pancake', 'meerkat_watch', 'midnight_marathon']);
  });

  it('sanitizes persisted unlocked moment lists cleanly', () => {
    expect(sanitizeUnlockedMoments(null)).toEqual([]);
    expect(
      sanitizeUnlockedMoments(['sand_bath_roll', 'invalid_id', 42, 'sand_bath_roll', 'vinyl_groove'])
    ).toEqual(['sand_bath_roll', 'vinyl_groove']);
  });
});
