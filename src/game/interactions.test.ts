import { describe, expect, it } from 'bun:test';
import { CATALOG_ITEMS, GRID_SIZE } from './catalog';
import { computePlacedItemAabb, computeWorldAabb, isPointInsideAnyAabb } from './hitboxes';
import {
  POPCORN_HOP_RADIUS,
  POPCORN_MIN_HAPPINESS,
  SLEEP_PETS_TO_WAKE,
  TOY_TAPS_TO_PLAY,
  decideFloorFoodTapAction,
  decideFloorTapReaction,
  findNearestFloorFood,
  isFloorCallInterruptibleState,
  isFloorSpotReachable,
  isToyRole,
  pickScatterSpots,
  registerSleepPet,
  registerToyTap,
} from './interactions';
import { findPath } from './pathfinding';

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

describe('Phase 4 floor tap call & popcorn hop rules', () => {
  it('triggers popcorn_hop when tapped close (< 0.85u) while happy (>= 60)', () => {
    expect(POPCORN_HOP_RADIUS).toBe(0.85);
    expect(POPCORN_MIN_HAPPINESS).toBe(60);

    expect(decideFloorTapReaction(0.3, 0.2, 0.0, 0.0, 75, 'idle')).toBe('popcorn_hop');
    expect(decideFloorTapReaction(0.5, 0.0, 0.0, 0.0, 60, 'grooving')).toBe('popcorn_hop');
  });

  it('calls hamster to spot when tapped farther away or when happiness is below threshold', () => {
    expect(decideFloorTapReaction(1.5, 0.0, 0.0, 0.0, 90, 'idle')).toBe('call_to_spot');
    expect(decideFloorTapReaction(0.2, 0.1, 0.0, 0.0, 45, 'wander')).toBe('call_to_spot');
    expect(decideFloorTapReaction(1.2, -1.0, 0.0, 0.0, 80, 'pancake_lounge')).toBe('call_to_spot');
  });

  it('ignores floor taps during sleeping, eating, hug, or mini-game states', () => {
    for (const busyState of ['sleeping', 'eating', 'hug', 'wheel_game', 'forage_game', 'scent_hunting', 'sick']) {
      expect(isFloorCallInterruptibleState(busyState)).toBe(false);
      expect(decideFloorTapReaction(0.2, 0.2, 0.0, 0.0, 95, busyState)).toBe('ignore');
    }
  });
});

describe('Phase 4 scatter-feed spot picker', () => {
  it('picks walkable spots inside room bounds that avoid solid prop AABBs while allowing rugs', () => {
    const solidBed = computeWorldAabb({
      instanceId: 'bed_1',
      itemId: 'hideout_bed',
      gridX: 0,
      gridZ: 0,
      rotation: 0,
    });
    const solidWheel = computeWorldAabb({
      instanceId: 'wheel_1',
      itemId: 'cedar_wheel',
      gridX: 4,
      gridZ: 0,
      rotation: 0,
    });
    const walkableRug = computeWorldAabb({
      instanceId: 'rug_1',
      itemId: 'woven_rug',
      gridX: 2,
      gridZ: 2,
      rotation: 0,
    });

    let seed = 42;
    const deterministicRng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const aabbs = [solidBed, solidWheel, walkableRug];
    const spots = pickScatterSpots(5, GRID_SIZE / 2, aabbs, deterministicRng);
    expect(spots.length).toBe(5);

    const limit = GRID_SIZE / 2 - 0.5;
    for (const s of spots) {
      expect(Math.abs(s.x)).toBeLessThanOrEqual(limit);
      expect(Math.abs(s.z)).toBeLessThanOrEqual(limit);
      expect(isPointInsideAnyAabb(s.x, s.z, 0.1, aabbs)).toBe(false);
    }
  });

  it('never scatters treats into walled-off unreachable areas from the hamster position', () => {
    // Build a solid wall across gridX = 4 spanning all 6 rows (gridZ = 0..5) of the 6x6 room
    const wallProps = [0, 1, 2, 3, 4, 5]
      .map((gz, idx) =>
        computePlacedItemAabb({
          instanceId: `wall_${idx}`,
          itemId: 'hideout_bed',
          gridX: 4,
          gridZ: gz,
          rotation: 0,
        })
      )
      .filter((b): b is NonNullable<typeof b> => b !== null);

    let seed = 101;
    const deterministicRng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const hamsterStart = { x: -1.5, z: 0 };
    const spots = pickScatterSpots(5, GRID_SIZE / 2, wallProps, deterministicRng, hamsterStart);
    expect(spots.length).toBe(5);

    for (const s of spots) {
      expect(isFloorSpotReachable(hamsterStart, s, wallProps, GRID_SIZE / 2)).toBe(true);
      const path = findPath(hamsterStart, s, wallProps, { radius: 0.27 });
      expect(path.reachable).toBe(true);
    }

    // Verify a spot on the far side of the wall is rejected by isFloorSpotReachable
    expect(isFloorSpotReachable(hamsterStart, { x: 2.3, z: 0 }, wallProps, GRID_SIZE / 2)).toBe(
      false
    );
  });
});

describe('leftover floor food attention & selection rules', () => {
  it('picks the nearest leftover floor food item to the hamster', () => {
    const items = [
      { id: 'far', x: 2.0, z: 2.0 },
      { id: 'near', x: -0.2, z: 0.3 },
      { id: 'mid', x: 1.0, z: -0.5 },
    ];
    expect(findNearestFloorFood(items, 0, 0)?.id).toBe('near');
    expect(findNearestFloorFood([], 0, 0)).toBeNull();
  });

  it('decides eat when not full, stash when full with house room, and full when stash is maxed', () => {
    expect(decideFloorFoodTapAction(70, true, 4)).toBe('eat');
    expect(decideFloorFoodTapAction(99.0, false, 0)).toBe('eat');
    expect(decideFloorFoodTapAction(100, true, 2)).toBe('stash');
    expect(decideFloorFoodTapAction(100, true, 4)).toBe('full');
    expect(decideFloorFoodTapAction(100, false, 0)).toBe('full');
  });
});
