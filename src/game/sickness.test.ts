import { describe, expect, test } from 'bun:test';
import {
  EMPTY_NEGLECT_ZERO_DAYS,
  RECOVERED_STATS,
  advanceNeglectDays,
  applyDoctorRecovery,
  applySicknessOnset,
  completeAmbulanceDeparture,
  findClearAmbulanceSpot,
  formatCountdown,
  getDoctorWaitSeconds,
  requiresGameResetForVisit,
} from './sickness';
import { createDefaultSave, loadGameSave, saveGameData } from './storage';
import { WorldAabb } from './hitboxes';

describe('hamster neglect & sickness rules', () => {
  test('triggers sickness only after a metric stays at 0% for more than 2 days', () => {
    const hungryStats = { happiness: 60, hunger: 0, thirst: 50, sleepiness: 20 };

    const day1 = advanceNeglectDays(EMPTY_NEGLECT_ZERO_DAYS, hungryStats, 1.0);
    expect(day1.triggeredMetric).toBeNull();
    expect(day1.nextNeglect.hunger).toBeCloseTo(1.0);

    const exactTwo = advanceNeglectDays(day1.nextNeglect, hungryStats, 1.0);
    expect(exactTwo.triggeredMetric).toBeNull();
    expect(exactTwo.nextNeglect.hunger).toBeCloseTo(2.0);

    const overTwo = advanceNeglectDays(exactTwo.nextNeglect, hungryStats, 0.01);
    expect(overTwo.triggeredMetric).toBe('hunger');
  });

  test('resets continuous 0% counter when the metric recovers above 0%', () => {
    const thirstyStats = { happiness: 50, hunger: 50, thirst: 0, sleepiness: 20 };
    const afterDay = advanceNeglectDays(EMPTY_NEGLECT_ZERO_DAYS, thirstyStats, 1.5);
    expect(afterDay.nextNeglect.thirst).toBeCloseTo(1.5);

    const hydrated = advanceNeglectDays(
      afterDay.nextNeglect,
      { ...thirstyStats, thirst: 25 },
      0.5
    );
    expect(hydrated.nextNeglect.thirst).toBe(0);
    expect(hydrated.triggeredMetric).toBeNull();
  });

  test('never treats sleepiness at 0% (fully rested) as neglect', () => {
    const restedStats = { happiness: 80, hunger: 80, thirst: 80, sleepiness: 0 };
    const result = advanceNeglectDays(EMPTY_NEGLECT_ZERO_DAYS, restedStats, 5.0);
    expect(result.triggeredMetric).toBeNull();
    expect(result.nextNeglect).toEqual(EMPTY_NEGLECT_ZERO_DAYS);
  });

  test('sets coins to 0 on every sickness onset and enforces 30s / 60s / 120s / reset schedule', () => {
    expect(getDoctorWaitSeconds(1)).toBe(30);
    expect(getDoctorWaitSeconds(2)).toBe(60);
    expect(getDoctorWaitSeconds(3)).toBe(120);
    expect(getDoctorWaitSeconds(4)).toBeNull();
    expect(requiresGameResetForVisit(3)).toBe(false);
    expect(requiresGameResetForVisit(4)).toBe(true);

    const baseNow = 1_700_000_000_000;
    let save = { ...createDefaultSave(), coins: 250 };

    // Visit 1 -> 30s
    save = applySicknessOnset(save, 'hunger');
    expect(save.coins).toBe(0);
    expect(save.sicknessPhase).toBe('sick');
    save = completeAmbulanceDeparture(save, baseNow);
    expect(save.doctorVisits).toBe(1);
    expect(save.sicknessPhase).toBe('waiting_room');
    expect(save.doctorReturnAtMs).toBe(baseNow + 30_000);
    save = applyDoctorRecovery(save);
    expect(save.sicknessPhase).toBe('none');
    expect(save.stats).toEqual(RECOVERED_STATS);
    expect(save.coins).toBe(0);

    // Visit 2 -> 60s
    save = { ...save, coins: 90 };
    save = applySicknessOnset(save, 'thirst');
    expect(save.coins).toBe(0);
    save = completeAmbulanceDeparture(save, baseNow);
    expect(save.doctorVisits).toBe(2);
    expect(save.doctorReturnAtMs).toBe(baseNow + 60_000);
    save = applyDoctorRecovery(save);

    // Visit 3 -> 120s
    save = { ...save, coins: 45 };
    save = applySicknessOnset(save, 'happiness');
    expect(save.coins).toBe(0);
    save = completeAmbulanceDeparture(save, baseNow);
    expect(save.doctorVisits).toBe(3);
    expect(save.doctorReturnAtMs).toBe(baseNow + 120_000);
    save = applyDoctorRecovery(save);

    // Visit 4 -> goes to doctor, must reset game (no return timestamp)
    save = { ...save, coins: 500 };
    save = applySicknessOnset(save, 'hunger');
    expect(save.coins).toBe(0);
    save = completeAmbulanceDeparture(save, baseNow);
    expect(save.doctorVisits).toBe(4);
    expect(save.sicknessPhase).toBe('waiting_room');
    expect(save.doctorReturnAtMs).toBeNull();
    expect(requiresGameResetForVisit(save.doctorVisits)).toBe(true);
  });

  test('formats waiting room countdowns cleanly', () => {
    expect(formatCountdown(120)).toBe('2:00');
    expect(formatCountdown(60)).toBe('1:00');
    expect(formatCountdown(30)).toBe('0:30');
    expect(formatCountdown(4.2)).toBe('0:05');
    expect(formatCountdown(0)).toBe('0:00');
  });

  test('finds a clear ambulance stopping spot avoiding solid furniture while ignoring rugs', () => {
    const props: WorldAabb[] = [
      // Solid prop right at the ideal spot (0.8, 0.5)
      {
        instanceId: 'sofa_1',
        itemId: 'plush_sofa',
        minX: 0.2,
        maxX: 1.5,
        minY: 0,
        maxY: 0.7,
        minZ: 0.0,
        maxZ: 1.0,
        centerX: 0.85,
        centerY: 0.35,
        centerZ: 0.5,
        halfW: 0.65,
        halfH: 0.35,
        halfD: 0.5,
        solid: true,
      },
      // Walkable rug across the rest of the floor (should be ignored)
      {
        instanceId: 'rug_1',
        itemId: 'rect_carpet',
        minX: -2.0,
        maxX: 2.0,
        minY: 0,
        maxY: 0.04,
        minZ: -2.0,
        maxZ: 2.0,
        centerX: 0,
        centerY: 0.02,
        centerZ: 0,
        halfW: 2.0,
        halfH: 0.02,
        halfD: 2.0,
        solid: false,
      },
    ];

    const spot = findClearAmbulanceSpot(props, 6);
    expect(spot.x).toBeGreaterThanOrEqual(-2.5);
    expect(spot.x).toBeLessThanOrEqual(2.5);
    expect(spot.z).toBeGreaterThanOrEqual(-2.5);
    expect(spot.z).toBeLessThanOrEqual(2.5);

    // Must not overlap the solid sofa AABB with ambulance footprint
    const ambHalfX = 0.64;
    const ambHalfZ = 0.42;
    const overlapsSofa =
      spot.x + ambHalfX > props[0].minX &&
      spot.x - ambHalfX < props[0].maxX &&
      spot.z + ambHalfZ > props[0].minZ &&
      spot.z - ambHalfZ < props[0].maxZ;
    expect(overlapsSofa).toBe(false);
  });

  test('recovers mid-ambulance reload safely back to sick prompt in storage', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as unknown as { window?: unknown }).window;
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    };
    try {
      const save = {
        ...createDefaultSave(),
        adopted: true,
        coins: 0,
        doctorVisits: 2,
        sicknessPhase: 'ambulance_pickup' as const,
        sickReason: 'thirst' as const,
      };
      saveGameData(save);
      const loaded = loadGameSave();
      expect(loaded.doctorVisits).toBe(2);
      expect(loaded.sicknessPhase).toBe('sick');
      expect(loaded.sickReason).toBe('thirst');
    } finally {
      (globalThis as unknown as { window?: unknown }).window = prevWindow;
    }
  });
});
