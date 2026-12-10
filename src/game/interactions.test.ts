import { describe, expect, it } from 'bun:test';
import { CATALOG_ITEMS } from './catalog';
import {
  SLEEP_PETS_TO_WAKE,
  TOY_TAPS_TO_PLAY,
  isToyRole,
  registerSleepPet,
  registerToyTap,
} from './interactions';

describe('sleep petting rules', () => {
  it('never increases happiness while sleeping and wakes the hamster on the 3rd pet', () => {
    expect(SLEEP_PETS_TO_WAKE).toBe(3);

    const p1 = registerSleepPet(0);
    expect(p1).toEqual({ nextCount: 1, wokeUp: false, shouldIncreaseHappiness: false });

    const p2 = registerSleepPet(p1.nextCount);
    expect(p2).toEqual({ nextCount: 2, wokeUp: false, shouldIncreaseHappiness: false });

    const p3 = registerSleepPet(p2.nextCount);
    expect(p3).toEqual({ nextCount: 0, wokeUp: true, shouldIncreaseHappiness: false });
  });
});

describe('toy tapping rules', () => {
  it('never increases happiness on tap and makes the hamster take interest on the 3rd tap', () => {
    expect(TOY_TAPS_TO_PLAY).toBe(3);

    const t1 = registerToyTap(0);
    expect(t1).toEqual({ nextCount: 1, shouldStartPlaying: false, shouldIncreaseHappiness: false });

    const t2 = registerToyTap(t1.nextCount);
    expect(t2).toEqual({ nextCount: 2, shouldStartPlaying: false, shouldIncreaseHappiness: false });

    const t3 = registerToyTap(t2.nextCount);
    expect(t3).toEqual({ nextCount: 0, shouldStartPlaying: true, shouldIncreaseHappiness: false });
  });

  it('classifies every catalog toy role as a toy and excludes non-toys', () => {
    const toys = CATALOG_ITEMS.filter((item) => item.category === 'toy');
    expect(toys.length).toBeGreaterThan(0);
    for (const toy of toys) {
      expect(isToyRole(toy.interactiveRole)).toBe(true);
    }

    for (const nonToyRole of ['bed', 'water', 'food', 'lamp', 'decor', undefined]) {
      expect(isToyRole(nonToyRole)).toBe(false);
    }
  });
});
