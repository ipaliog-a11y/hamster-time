import { GRID_SIZE } from './catalog';
import { WorldAabb } from './hitboxes';
import {
  GameSaveData,
  HamsterStats,
  NeglectMetric,
  NeglectZeroDays,
} from './types';

export const SICKNESS_NEGLECT_DAYS = 2;
export const MAX_ALLOWED_DOCTOR_VISITS = 3;
export const DOCTOR_WAIT_SECONDS: readonly [number, number, number] = [30, 60, 120];

export const RECOVERED_STATS: HamsterStats = {
  happiness: 75,
  hunger: 75,
  thirst: 75,
  sleepiness: 20,
};

export const EMPTY_NEGLECT_ZERO_DAYS: NeglectZeroDays = {
  hunger: 0,
  thirst: 0,
  happiness: 0,
};

/**
 * Returns the waiting room duration (in seconds) for a given 1-indexed doctor visit,
 * or null on the 4th+ visit (which requires resetting the game).
 */
export function getDoctorWaitSeconds(visitNumber: number): number | null {
  if (visitNumber < 1 || visitNumber > MAX_ALLOWED_DOCTOR_VISITS) {
    return null;
  }
  return DOCTOR_WAIT_SECONDS[visitNumber - 1];
}

export function requiresGameResetForVisit(visitNumber: number): boolean {
  return visitNumber > MAX_ALLOWED_DOCTOR_VISITS;
}

/**
 * Advances continuous 0% neglect timers for Hunger, Thirst, and Happiness.
 * Note: Sleepiness at 0% means fully rested (healthy), so it is never treated as neglect.
 * Triggers sickness once any tracked metric stays at 0% for more than 2 in-game days.
 */
export function advanceNeglectDays(
  current: NeglectZeroDays,
  stats: HamsterStats,
  dayDelta: number
): { nextNeglect: NeglectZeroDays; triggeredMetric: NeglectMetric | null } {
  const safeDelta = Math.max(0, dayDelta);
  const nextNeglect: NeglectZeroDays = {
    hunger: stats.hunger <= 0 ? current.hunger + safeDelta : 0,
    thirst: stats.thirst <= 0 ? current.thirst + safeDelta : 0,
    happiness: stats.happiness <= 0 ? current.happiness + safeDelta : 0,
  };

  let triggeredMetric: NeglectMetric | null = null;
  let worstDays = SICKNESS_NEGLECT_DAYS;
  const metrics: NeglectMetric[] = ['hunger', 'thirst', 'happiness'];
  for (const m of metrics) {
    if (nextNeglect[m] > worstDays) {
      worstDays = nextNeglect[m];
      triggeredMetric = m;
    }
  }

  return { nextNeglect, triggeredMetric };
}

/**
 * Marks the hamster as sick and immediately sets coins to zero.
 */
export function applySicknessOnset(
  save: GameSaveData,
  reason: NeglectMetric
): GameSaveData {
  return {
    ...save,
    coins: 0,
    sicknessPhase: 'sick',
    sickReason: reason,
    doctorReturnAtMs: null,
  };
}

/**
 * Transitions from the ambulance departure into the Waiting Room card.
 * Increments doctorVisits and schedules the return timestamp for visits 1-3,
 * or leaves doctorReturnAtMs null on visit 4+ (game reset required).
 */
export function completeAmbulanceDeparture(
  save: GameSaveData,
  nowMs: number
): GameSaveData {
  const nextVisits = save.doctorVisits + 1;
  const waitSec = getDoctorWaitSeconds(nextVisits);
  return {
    ...save,
    coins: 0,
    doctorVisits: nextVisits,
    sicknessPhase: 'waiting_room',
    doctorReturnAtMs: waitSec !== null ? nowMs + waitSec * 1000 : null,
  };
}

/**
 * Brings the hamster home from the doctor with healthy restored metrics.
 */
export function applyDoctorRecovery(save: GameSaveData): GameSaveData {
  return {
    ...save,
    stats: { ...RECOVERED_STATS },
    neglectZeroDays: { ...EMPTY_NEGLECT_ZERO_DAYS },
    sicknessPhase: 'none',
    sickReason: null,
    doctorReturnAtMs: null,
  };
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatNeglectMetricLabel(metric: NeglectMetric | null): string {
  switch (metric) {
    case 'hunger':
      return 'Hunger';
    case 'thirst':
      return 'Thirst';
    case 'happiness':
      return 'Happiness';
    default:
      return 'Care';
  }
}

/**
 * Finds a clear, unobstructed stop position in the room for the miniature ambulance
 * arriving from the right (+X) side. Avoids all solid prop AABBs and keeps a safe margin
 * from walls so the ambulance can stop cleanly and the hamster can hop aboard.
 */
export function findClearAmbulanceSpot(
  propAabbs: WorldAabb[],
  gridSize = GRID_SIZE
): { x: number; z: number } {
  const half = gridSize / 2;
  const ambHalfX = 0.64;
  const ambHalfZ = 0.42;
  const solidAabbs = propAabbs.filter((a) => a.solid);

  // Sample candidate positions across the floor, preferring clear open spots
  // slightly toward the center-right so the drive-in from +X is crisp and visible.
  let bestSpot = { x: 0.7, z: 0.6 };
  let bestScore = -Infinity;

  const minX = -half + 1.05;
  const maxX = half - 0.85;
  const minZ = -half + 0.95;
  const maxZ = half - 0.85;

  for (let x = maxX; x >= minX - 0.001; x -= 0.4) {
    for (let z = minZ; z <= maxZ + 0.001; z += 0.4) {
      let minClearance = Infinity;
      let overlaps = false;

      for (const aabb of solidAabbs) {
        const dx = Math.max(aabb.minX - (x + ambHalfX), (x - ambHalfX) - aabb.maxX, 0);
        const dz = Math.max(aabb.minZ - (z + ambHalfZ), (z - ambHalfZ) - aabb.maxZ, 0);
        if (dx === 0 && dz === 0) {
          overlaps = true;
          minClearance = -1;
          break;
        }
        const dist = Math.hypot(dx, dz);
        if (dist < minClearance) minClearance = dist;
      }

      if (!Number.isFinite(minClearance)) {
        minClearance = 3.0;
      }

      // Prefer non-overlapping spots with good clearance near the right-center (0.8, 0.5)
      const distToIdeal = Math.hypot(x - 0.8, z - 0.5);
      // Also prefer a clear approach lane from +X at the same Z
      let approachPenalty = 0;
      for (const aabb of solidAabbs) {
        if (aabb.minX > x + ambHalfX && aabb.maxZ > z - ambHalfZ && aabb.minZ < z + ambHalfZ) {
          approachPenalty += 1.5;
        }
      }

      const score =
        (overlaps ? -100 : 10) +
        Math.min(minClearance, 1.2) * 3.5 -
        distToIdeal * 0.9 -
        approachPenalty;

      if (score > bestScore) {
        bestScore = score;
        bestSpot = {
          x: Math.round(x * 100) / 100,
          z: Math.round(z * 100) / 100,
        };
      }
    }
  }

  return bestSpot;
}
