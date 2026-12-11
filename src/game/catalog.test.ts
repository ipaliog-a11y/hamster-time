import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'bun:test';
import {
  BED_DIRTINESS_SLEEP_TICK,
  CATALOG_BY_ID,
  CATALOG_ITEMS,
  GRID_SIZE,
  applyPetInteraction,
  calculateForageCoins,
  calculateForageMultiplier,
  calculateNextBedDirtiness,
  calculateTickHappinessDelta,
  calculateVitalDecayForDayDelta,
  calculateWheelCoins,
  getBreedBehaviorProfile,
  getCircadianActivityProfile,
  getItemFootprint,
  getItemVariant,
  getOccupiedCells,
  gridToWorldCenter,
  lampIntensityFromStep,
  pruneExpiredFloorFood,
} from './catalog';
import { KAYKIT_PROP_SPECS } from '../three/gltfPropLoader';

describe('catalog grid & footprint helpers', () => {
  it('swaps width and depth on 90° and 270° rotations', () => {
    const carpet = CATALOG_BY_ID['rect_carpet'];
    expect(getItemFootprint(carpet, 0)).toEqual({ w: 3, d: 2 });
    expect(getItemFootprint(carpet, 90)).toEqual({ w: 2, d: 3 });
    expect(getItemFootprint(carpet, 180)).toEqual({ w: 3, d: 2 });
    expect(getItemFootprint(carpet, 270)).toEqual({ w: 2, d: 3 });
  });

  it('computes all occupied cells for rotated multi-tile items', () => {
    const cells = getOccupiedCells({
      instanceId: 'test_wheel',
      itemId: 'cedar_wheel',
      gridX: 2,
      gridZ: 1,
      rotation: 90,
    });
    expect(cells).toEqual([
      { x: 2, z: 1 },
      { x: 2, z: 2 },
    ]);
  });

  it('maps grid coordinates to centered world coordinates', () => {
    expect(GRID_SIZE).toBe(6);
    expect(gridToWorldCenter(0, 0, 1, 1)).toEqual({ x: -2.5, z: -2.5 });
    expect(gridToWorldCenter(2, 2, 2, 2)).toEqual({ x: 0, z: 0 });
  });

  it('falls back to the first texture variant when variantId is missing or unknown', () => {
    const wheel = CATALOG_BY_ID['cedar_wheel'];
    expect(getItemVariant(wheel)?.id).toBe('honey_oak');
    expect(getItemVariant(wheel, 'nonexistent')?.id).toBe('honey_oak');
    expect(getItemVariant(wheel, 'smoked_walnut')?.id).toBe('smoked_walnut');
  });

  it('makes all shop treats free and includes roomy market beds and houses', () => {
    const treats = CATALOG_ITEMS.filter((i) => i.category === 'treat');
    expect(treats.length).toBeGreaterThanOrEqual(5);
    for (const treat of treats) {
      expect(treat.price).toBe(0);
    }
    for (const bedId of ['hideout_bed', 'plush_donut_bed', 'mushroom_house', 'cedar_cabin', 'canopy_bed']) {
      expect(CATALOG_BY_ID[bedId]?.interactiveRole).toBe('bed');
    }
  });
});

describe('KayKit CC0 glTF props', () => {
  it('registers every KayKit prop in the catalog with existing public glTF assets', () => {
    const publicRoot = path.resolve(import.meta.dirname, '../../public');
    const propIds = Object.keys(KAYKIT_PROP_SPECS);
    expect(propIds.length).toBe(10);

    for (const id of propIds) {
      const cat = CATALOG_BY_ID[id];
      expect(cat).toBeDefined();
      expect(cat.category).toBe('furniture');
      const spec = KAYKIT_PROP_SPECS[id];
      const gltfPath = path.join(publicRoot, spec.url.replace(/^\//, ''));
      expect(fs.existsSync(gltfPath)).toBe(true);
    }
  });
});

describe('calculateWheelCoins', () => {
  it('awards 0 coins when autoCare is active', () => {
    expect(calculateWheelCoins(45, 20, true)).toBe(0);
  });

  it('enforces the minimum 12-coin payout for manual runs', () => {
    expect(calculateWheelCoins(1, 0, false)).toBe(12);
  });

  it('scales payout with distance and sweet-spot hits', () => {
    expect(calculateWheelCoins(30, 10, false)).toBe(Math.round(30 * 0.7 + 10 * 1.4));
  });
});

describe('Seed Rush forage scoring helpers', () => {
  it('increases stash multiplier as cheeks fill up to 5', () => {
    expect(calculateForageMultiplier(0)).toBe(1.0);
    expect(calculateForageMultiplier(1)).toBe(1.0);
    expect(calculateForageMultiplier(2)).toBe(1.25);
    expect(calculateForageMultiplier(3)).toBe(1.5);
    expect(calculateForageMultiplier(4)).toBe(1.85);
    expect(calculateForageMultiplier(5)).toBe(2.25);
  });

  it('awards 0 forage coins when autoCare is enabled', () => {
    expect(calculateForageCoins(120, 8, true)).toBe(0);
  });

  it('scales forage coin payout with score and collected treats', () => {
    expect(calculateForageCoins(0, 0, false)).toBe(8);
    expect(calculateForageCoins(100, 6, false)).toBe(Math.round(100 * 0.42 + 6 * 1.5));
  });
});

describe('food expiration & lamp intensity helpers', () => {
  it('prunes ignored floor food after 2 in-game days', () => {
    const food = [
      { id: 'old', droppedAtDay: 1.0 },
      { id: 'boundary', droppedAtDay: 1.5 },
      { id: 'fresh', droppedAtDay: 2.8 },
    ];
    expect(pruneExpiredFloorFood(food, 3.5, 2).map((f) => f.id)).toEqual(['fresh']);
  });

  it('maps lamp intensity steps 0/1/2 cleanly', () => {
    expect(lampIntensityFromStep(0)).toBe(0.4);
    expect(lampIntensityFromStep(1)).toBe(0.72);
    expect(lampIntensityFromStep(2)).toBe(1.0);
    expect(lampIntensityFromStep(undefined)).toBe(1.0);
  });
});

describe('petting coin cap & over-petting sleepiness', () => {
  it('awards +3 coins every 3rd pet while happiness is below 100%', () => {
    const base = { happiness: 80, hunger: 75, thirst: 75, sleepiness: 20 };
    const r1 = applyPetInteraction(base, 0, false);
    expect(r1.coinsEarned).toBe(0);
    expect(r1.wasOverPetted).toBe(false);
    expect(r1.nextStats.happiness).toBeCloseTo(84.5);
    expect(r1.nextStats.sleepiness).toBe(20);

    const r2 = applyPetInteraction(r1.nextStats, r1.nextPetCoinCounter, false);
    expect(r2.coinsEarned).toBe(0);

    const r3 = applyPetInteraction(r2.nextStats, r2.nextPetCoinCounter, false);
    expect(r3.coinsEarned).toBe(3);
    expect(r3.nextPetCoinCounter).toBe(3);
  });

  it('stops earning coins at 100% happiness and adds +1% sleepiness per over-pet', () => {
    const maxHappy = { happiness: 100, hunger: 80, thirst: 80, sleepiness: 25 };
    const r1 = applyPetInteraction(maxHappy, 2, false);
    expect(r1.wasOverPetted).toBe(true);
    expect(r1.coinsEarned).toBe(0);
    expect(r1.nextPetCoinCounter).toBe(2);
    expect(r1.nextStats.happiness).toBe(100);
    expect(r1.nextStats.sleepiness).toBe(26);

    const r2 = applyPetInteraction(r1.nextStats, r1.nextPetCoinCounter, false);
    expect(r2.coinsEarned).toBe(0);
    expect(r2.nextStats.sleepiness).toBe(27);
  });

  it('clamps over-petting sleepiness at 100', () => {
    const exhausted = { happiness: 100, hunger: 80, thirst: 80, sleepiness: 99.5 };
    const res = applyPetInteraction(exhausted, 0, false);
    expect(res.nextStats.sleepiness).toBe(100);
    expect(res.coinsEarned).toBe(0);
  });
});

describe('dirty bed sleep happiness penalty', () => {
  it('increases happiness when sleeping in a clean bed (<= 70% dirty)', () => {
    expect(calculateTickHappinessDelta(true, false, 0)).toBeGreaterThan(0);
    expect(calculateTickHappinessDelta(true, false, 70)).toBeGreaterThan(0);
  });

  it('drops happiness when sleeping in a bed over 70% dirty', () => {
    expect(calculateTickHappinessDelta(true, false, 71)).toBeLessThan(0);
    expect(calculateTickHappinessDelta(true, false, 95)).toBeLessThan(0);
  });
});

describe('breed behavior profiles & circadian activity rhythm', () => {
  it('gives each breed distinct personality weights', () => {
    const syrian = getBreedBehaviorProfile('syrian');
    const winterWhite = getBreedBehaviorProfile('winter_white');
    const robo = getBreedBehaviorProfile('roborovski');

    expect(syrian.pancakeRate).toBeGreaterThan(robo.pancakeRate);
    expect(winterWhite.napBias).toBeGreaterThan(robo.napBias);
    expect(robo.zoomieFactor).toBeGreaterThan(syrian.zoomieFactor);
    expect(robo.speedMultiplier).toBeGreaterThan(winterWhite.speedMultiplier);
  });

  it('shifts activity from cozy naps in morning to energetic play at dusk and night', () => {
    const morning = getCircadianActivityProfile('morning');
    const dusk = getCircadianActivityProfile('dusk');
    const night = getCircadianActivityProfile('night');

    expect(morning.napChanceScale).toBeGreaterThan(night.napChanceScale);
    expect(morning.loungeScale).toBeGreaterThan(night.loungeScale);
    expect(night.activePlayScale).toBeGreaterThan(morning.activePlayScale);
    expect(dusk.activePlayScale).toBeGreaterThan(morning.activePlayScale);

    expect(getCircadianActivityProfile('auto', 0.15)).toEqual(morning);
    expect(getCircadianActivityProfile('auto', 0.82)).toEqual(night);
  });
});

describe('Phase 2 enrichment props', () => {
  it('registers sand_bath, dig_box, and chew_stand with expected roles and footprints', () => {
    const sandBath = CATALOG_BY_ID['sand_bath'];
    const digBox = CATALOG_BY_ID['dig_box'];
    const chewStand = CATALOG_BY_ID['chew_stand'];

    expect(sandBath?.interactiveRole).toBe('sand_bath');
    expect(getItemFootprint(sandBath, 0)).toEqual({ w: 1, d: 1 });

    expect(digBox?.interactiveRole).toBe('dig_box');
    expect(getItemFootprint(digBox, 0)).toEqual({ w: 2, d: 1 });
    expect(getItemFootprint(digBox, 90)).toEqual({ w: 1, d: 2 });

    expect(chewStand?.interactiveRole).toBe('chew');
    expect(getItemFootprint(chewStand, 0)).toEqual({ w: 1, d: 1 });
  });
});

describe('Phase 3 living decor roles', () => {
  it('assigns interactive music and perch roles to vinyl console, loft, and sofa', () => {
    expect(CATALOG_BY_ID['record_console']?.interactiveRole).toBe('music');
    expect(CATALOG_BY_ID['wooden_loft']?.interactiveRole).toBe('perch');
    expect(CATALOG_BY_ID['cozy_sofa']?.interactiveRole).toBe('perch');
  });
});

describe('2-day hunger & thirst decay and nest-only dirtiness buildup', () => {
  it('drains hunger/thirst from 100 to 0 in exactly 2 in-game days for every dayDurationMinutes setting', () => {
    for (const dayDurationMinutes of [2, 5, 10]) {
      const ticksPerTwoDays = Math.round((2 * dayDurationMinutes * 60) / 0.5);
      const dayDelta = 0.5 / (dayDurationMinutes * 60);
      let stat = 100;
      for (let i = 0; i < ticksPerTwoDays; i++) {
        stat = Math.max(0, stat - calculateVitalDecayForDayDelta(dayDelta));
      }
      expect(stat).toBeCloseTo(0, 6);
    }
    expect(calculateVitalDecayForDayDelta(1)).toBeCloseTo(50, 6);
    expect(calculateVitalDecayForDayDelta(0)).toBe(0);
    expect(calculateVitalDecayForDayDelta(-1)).toBe(0);
  });

  it('builds nest dirtiness only while the hamster is using the nest at the same rate', () => {
    expect(BED_DIRTINESS_SLEEP_TICK).toBe(0.16);
    expect(calculateNextBedDirtiness(20, true, false)).toBe(20);
    expect(calculateNextBedDirtiness(20, false, true)).toBe(20);
    expect(calculateNextBedDirtiness(20, true, true)).toBeCloseTo(20.16, 6);
    expect(calculateNextBedDirtiness(99.95, true, true)).toBe(100);
  });
});

describe('unlockable themed rooms & starter layouts', () => {
  it('validates that every room starter layout fits inside the 6x6 grid without overlaps and provides water, food, and bed', async () => {
    const { ROOM_ORDER, ROOM_SPECS } = await import('./rooms');
    for (const roomId of ROOM_ORDER) {
      const spec = ROOM_SPECS[roomId];
      expect(CATALOG_BY_ID[spec.defaultWallpaper]?.category).toBe('wallpaper');
      expect(CATALOG_BY_ID[spec.defaultFloor]?.category).toBe('floor');
      expect(CATALOG_BY_ID[spec.defaultWallArt]?.category).toBe('wall_art');

      const solidCells = new Set<string>();
      const walkableCells = new Set<string>();
      const roles = new Set<string>();

      for (const placed of spec.starterLayout) {
        const cat = CATALOG_BY_ID[placed.itemId];
        expect(cat).toBeDefined();
        if (cat.interactiveRole) roles.add(cat.interactiveRole);

        const cells = getOccupiedCells(placed);
        expect(cells.length).toBeGreaterThan(0);
        for (const c of cells) {
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x).toBeLessThan(GRID_SIZE);
          expect(c.z).toBeGreaterThanOrEqual(0);
          expect(c.z).toBeLessThan(GRID_SIZE);
          const key = `${c.x},${c.z}`;
          const targetSet = cat.walkable ? walkableCells : solidCells;
          expect(targetSet.has(key)).toBe(false);
          targetSet.add(key);
        }
      }

      expect(roles.has('bed')).toBe(true);
      expect(roles.has('water')).toBe(true);
      expect(roles.has('food')).toBe(true);
    }
  });

  it('registers 6 themed props and 1 themed treat for each unlockable room', () => {
    for (const roomId of ['kitchen', 'playground', 'classroom'] as const) {
      const roomItems = CATALOG_ITEMS.filter((i) => i.unlockRoom === roomId);
      const props = roomItems.filter((i) => i.category === 'furniture' || i.category === 'toy');
      const treats = roomItems.filter((i) => i.category === 'treat');
      expect(props.length).toBe(6);
      expect(treats.length).toBe(1);
    }
  });
});




