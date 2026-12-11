import { GAME_HITBOX_SPECS, WorldAabb, isPointInsideAnyAabb } from './hitboxes';
import { PathPoint, findPath } from './pathfinding';

export const SLEEP_PETS_TO_WAKE = 3;
export const TOY_TAPS_TO_PLAY = 3;
export const POPCORN_HOP_RADIUS = 0.85;
export const POPCORN_MIN_HAPPINESS = 60;

export type ToyInteractiveRole = 'wheel' | 'ball' | 'seesaw' | 'tunnel' | 'dig_box' | 'chew';
export type FloorTapReaction = 'popcorn_hop' | 'call_to_spot' | 'ignore';

export interface SleepPetOutcome {
  nextCount: number;
  wokeUp: boolean;
  shouldIncreaseHappiness: false;
}

export interface ToyTapOutcome {
  nextCount: number;
  shouldStartPlaying: boolean;
  shouldIncreaseHappiness: false;
}

/**
 * Returns true if the interactiveRole belongs to an interactive toy.
 */
export function isToyRole(role: string | undefined): role is ToyInteractiveRole {
  return (
    role === 'wheel' ||
    role === 'ball' ||
    role === 'seesaw' ||
    role === 'tunnel' ||
    role === 'dig_box' ||
    role === 'chew'
  );
}

/**
 * Handles a pet interaction while the hamster is sleeping.
 * Never increases happiness; wakes the hamster up on the 3rd pet.
 */
export function registerSleepPet(currentCount: number): SleepPetOutcome {
  const next = currentCount + 1;
  if (next >= SLEEP_PETS_TO_WAKE) {
    return {
      nextCount: 0,
      wokeUp: true,
      shouldIncreaseHappiness: false,
    };
  }
  return {
    nextCount: next,
    wokeUp: false,
    shouldIncreaseHappiness: false,
  };
}

/**
 * Handles a tap on an interactive toy.
 * Never increases happiness on its own; on the 3rd tap, signals the hamster to take interest and play.
 */
export function registerToyTap(currentCount: number): ToyTapOutcome {
  const next = currentCount + 1;
  if (next >= TOY_TAPS_TO_PLAY) {
    return {
      nextCount: 0,
      shouldStartPlaying: true,
      shouldIncreaseHappiness: false,
    };
  }
  return {
    nextCount: next,
    shouldStartPlaying: false,
    shouldIncreaseHappiness: false,
  };
}

const FLOOR_CALL_INTERRUPTIBLE_STATES = new Set([
  'idle',
  'wander',
  'grooming',
  'pancake_lounge',
  'grooving',
  'called_to_spot',
]);

/**
 * Returns true if the hamster's current AI state can be playfully interrupted by a floor tap.
 */
export function isFloorCallInterruptibleState(aiState: string): boolean {
  return FLOOR_CALL_INTERRUPTIBLE_STATES.has(aiState);
}

/**
 * Decides how the hamster reacts to a clean floor tap in Care Mode:
 * - Close tap (< 0.85u) while happy (>= 60) triggers a joyful "popcorn" hop.
 * - Otherwise, perks up and trots over to the tapped floor spot.
 * - Busy, sleeping, or mini-game states ignore the floor tap.
 */
export function decideFloorTapReaction(
  tapX: number,
  tapZ: number,
  hamsterX: number,
  hamsterZ: number,
  happiness: number,
  aiState: string
): FloorTapReaction {
  if (!isFloorCallInterruptibleState(aiState)) return 'ignore';
  const dist = Math.hypot(tapX - hamsterX, tapZ - hamsterZ);
  if (dist < POPCORN_HOP_RADIUS && happiness >= POPCORN_MIN_HAPPINESS) {
    return 'popcorn_hop';
  }
  return 'call_to_spot';
}

/**
 * Returns true if `target` is inside walkable room bounds, clear of solid props
 * for the hamster's body radius, and reachable from `from` via pathfinding.
 */
export function isFloorSpotReachable(
  from: PathPoint,
  target: PathPoint,
  propAabbs: readonly WorldAabb[],
  roomHalfSize: number
): boolean {
  const limit = roomHalfSize - 0.52;
  if (Math.abs(target.x) > limit || Math.abs(target.z) > limit) return false;
  const clearance = GAME_HITBOX_SPECS.hamsterRadius + 0.08;
  if (isPointInsideAnyAabb(target.x, target.z, clearance, propAabbs)) return false;
  const res = findPath(from, target, propAabbs, {
    radius: GAME_HITBOX_SPECS.hamsterRadius + 0.02,
    limit: roomHalfSize - 0.48,
  });
  return res.reachable;
}

/**
 * Picks `count` walkable, reachable floor/rug spots for Scatter-Feed morsels,
 * keeping inside room bounds, avoiding all solid prop AABBs, verifying pathfinding
 * reachability from `from`, and spacing morsels apart.
 */
export function pickScatterSpots(
  count: number,
  roomHalfSize: number,
  propAabbs: readonly WorldAabb[],
  rng: () => number = Math.random,
  from: PathPoint = { x: 0, z: 0 }
): Array<{ x: number; z: number }> {
  const spots: Array<{ x: number; z: number }> = [];
  const margin = 0.55;
  const span = Math.max(0.4, (roomHalfSize - margin) * 2);
  const clearance = GAME_HITBOX_SPECS.hamsterRadius + 0.08;
  const minSpacing = 0.55;

  for (let attempt = 0; attempt < count * 32 && spots.length < count; attempt++) {
    const x = (rng() - 0.5) * span;
    const z = (rng() - 0.5) * span;
    if (isPointInsideAnyAabb(x, z, clearance, propAabbs)) continue;
    const tooClose = spots.some((s) => Math.hypot(s.x - x, s.z - z) < minSpacing);
    if (tooClose) continue;
    if (!isFloorSpotReachable(from, { x, z }, propAabbs, roomHalfSize)) continue;
    spots.push({ x, z });
  }

  // Fallback pass with relaxed spacing if the room is crowded, still requiring full
  // hamster clearance and reachability so morsels never land in unreachable pockets.
  for (let attempt = 0; attempt < count * 28 && spots.length < count; attempt++) {
    const x = (rng() - 0.5) * span;
    const z = (rng() - 0.5) * span;
    if (isPointInsideAnyAabb(x, z, clearance, propAabbs)) continue;
    const tooClose = spots.some((s) => Math.hypot(s.x - x, s.z - z) < 0.22);
    if (tooClose) continue;
    if (!isFloorSpotReachable(from, { x, z }, propAabbs, roomHalfSize)) continue;
    spots.push({ x, z });
  }

  return spots;
}

export type FloorFoodTapAction = 'eat' | 'stash' | 'full';

/**
 * Picks the closest leftover floor food item to the hamster's current position.
 */
export function findNearestFloorFood<T extends { id: string; x: number; z: number }>(
  items: readonly T[],
  fromX: number,
  fromZ: number
): T | null {
  if (items.length === 0) return null;
  let nearest = items[0];
  let bestDistSq = (nearest.x - fromX) ** 2 + (nearest.z - fromZ) ** 2;
  for (let i = 1; i < items.length; i++) {
    const item = items[i];
    const dSq = (item.x - fromX) ** 2 + (item.z - fromZ) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      nearest = item;
    }
  }
  return nearest;
}

/**
 * Decides how the hamster should respond when the player taps a leftover food item on the floor:
 * - Not full (< 99.5 hunger): walk over and eat it.
 * - Full, has a bed, and house stash has room (< 4): pick it up and stash it in the house.
 * - Full and stash is full (or no bed): still full, cannot eat or stash.
 */
export function decideFloorFoodTapAction(
  hunger: number,
  hasBed: boolean,
  storedHouseFoodCount: number
): FloorFoodTapAction {
  if (hunger < 99.5) return 'eat';
  if (hasBed && storedHouseFoodCount < 4) return 'stash';
  return 'full';
}
