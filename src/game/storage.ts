import { STARTER_PLACED_ITEMS } from './catalog';
import { sanitizeUnlockedMoments } from './moments';
import { GameSaveData } from './types';

const STORAGE_KEY = 'nibbles_and_nook_save_v1';

export function createDefaultSave(): GameSaveData {
  return {
    adopted: false,
    breed: 'syrian',
    name: 'Mochi',
    coins: 120,
    stats: {
      happiness: 84,
      hunger: 76,
      thirst: 78,
      sleepiness: 22,
    },
    petStreak: 0,
    bestWheelDistance: 0,
    bestForageScore: 0,
    playtimeDays: 0,
    dayDurationMinutes: 5,
    waterTankLevel: 100,
    foodBowlLevel: 100,
    bedDirtiness: 0,
    sandBathDirtiness: 0,
    storedHouseFood: [],
    ignoredFloorFood: [],
    doctorVisits: 0,
    neglectZeroDays: { hunger: 0, thirst: 0, happiness: 0 },
    sicknessPhase: 'none',
    sickReason: null,
    doctorReturnAtMs: null,
    activeWallpaper: 'wp_oat_linen',
    activeFloor: 'fl_warm_oak',
    activeWallArt: 'art_sun_hills',
    timeMode: 'auto',
    lighting: {
      lampMode: 'off',
      lampBrightness: 0.85,
      ceilingLightOn: false,
    },
    graphicsQuality: 'auto',
    autoCare: false,
    muted: false,
    inventory: {
      sunflower_seed: 6,
      carrot_coin: 3,
      strawberry_slice: 2,
      play_ball: 1,
      monstera_plant: 1,
      rect_carpet: 1,
    },
    ownedWallpapers: ['wp_oat_linen'],
    ownedFloors: ['fl_warm_oak'],
    ownedWallArt: ['art_sun_hills'],
    placedItems: STARTER_PLACED_ITEMS.map((item) => ({ ...item })),
    unlockedMoments: [],
  };
}

export function loadGameSave(): GameSaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    const rawPlaced =
      Array.isArray(parsed.placedItems) && parsed.placedItems.length > 0
        ? parsed.placedItems
        : fallback.placedItems;

    // Safely clamp any existing placed cedar_wheel (now 2x1) inside the 6x6 grid
    const sanitizedPlaced = rawPlaced.map((p) => {
      if (p.itemId === 'cedar_wheel') {
        const isRot = p.rotation === 90 || p.rotation === 270;
        return {
          ...p,
          gridX: Math.min(p.gridX, isRot ? 5 : 4),
          gridZ: Math.min(p.gridZ, isRot ? 4 : 5),
        };
      }
      return p;
    });

    const validDayDuration =
      parsed.dayDurationMinutes === 2 ||
      parsed.dayDurationMinutes === 5 ||
      parsed.dayDurationMinutes === 10
        ? parsed.dayDurationMinutes
        : fallback.dayDurationMinutes;

    // If the page reloaded mid-ambulance animation, return to the sick prompt so the user can call the doctor cleanly
    const rawPhase = parsed.sicknessPhase;
    const validSicknessPhase =
      rawPhase === 'sick' || rawPhase === 'waiting_room'
        ? rawPhase
        : rawPhase === 'ambulance_pickup'
        ? 'sick'
        : 'none';

    const validSickReason =
      parsed.sickReason === 'hunger' ||
      parsed.sickReason === 'thirst' ||
      parsed.sickReason === 'happiness'
        ? parsed.sickReason
        : null;

    return {
      ...fallback,
      ...parsed,
      playtimeDays:
        typeof parsed.playtimeDays === 'number' && Number.isFinite(parsed.playtimeDays)
          ? Math.max(0, parsed.playtimeDays)
          : fallback.playtimeDays,
      dayDurationMinutes: validDayDuration,
      graphicsQuality:
        parsed.graphicsQuality === 'low' ||
        parsed.graphicsQuality === 'medium' ||
        parsed.graphicsQuality === 'high' ||
        parsed.graphicsQuality === 'auto'
          ? parsed.graphicsQuality
          : 'auto',
      waterTankLevel:
        typeof parsed.waterTankLevel === 'number' && Number.isFinite(parsed.waterTankLevel)
          ? Math.max(0, Math.min(100, parsed.waterTankLevel))
          : fallback.waterTankLevel,
      foodBowlLevel:
        typeof parsed.foodBowlLevel === 'number' && Number.isFinite(parsed.foodBowlLevel)
          ? Math.max(0, Math.min(100, parsed.foodBowlLevel))
          : fallback.foodBowlLevel,
      bedDirtiness:
        typeof parsed.bedDirtiness === 'number' && Number.isFinite(parsed.bedDirtiness)
          ? Math.max(0, Math.min(100, parsed.bedDirtiness))
          : fallback.bedDirtiness,
      sandBathDirtiness:
        typeof parsed.sandBathDirtiness === 'number' && Number.isFinite(parsed.sandBathDirtiness)
          ? Math.max(0, Math.min(100, parsed.sandBathDirtiness))
          : fallback.sandBathDirtiness,
      storedHouseFood: Array.isArray(parsed.storedHouseFood)
        ? parsed.storedHouseFood.slice(0, 4)
        : fallback.storedHouseFood,
      ignoredFloorFood: Array.isArray(parsed.ignoredFloorFood)
        ? parsed.ignoredFloorFood
        : fallback.ignoredFloorFood,
      doctorVisits:
        typeof parsed.doctorVisits === 'number' && Number.isFinite(parsed.doctorVisits)
          ? Math.max(0, Math.min(10, Math.floor(parsed.doctorVisits)))
          : fallback.doctorVisits,
      neglectZeroDays: {
        hunger:
          typeof parsed.neglectZeroDays?.hunger === 'number' &&
          Number.isFinite(parsed.neglectZeroDays.hunger)
            ? Math.max(0, parsed.neglectZeroDays.hunger)
            : 0,
        thirst:
          typeof parsed.neglectZeroDays?.thirst === 'number' &&
          Number.isFinite(parsed.neglectZeroDays.thirst)
            ? Math.max(0, parsed.neglectZeroDays.thirst)
            : 0,
        happiness:
          typeof parsed.neglectZeroDays?.happiness === 'number' &&
          Number.isFinite(parsed.neglectZeroDays.happiness)
            ? Math.max(0, parsed.neglectZeroDays.happiness)
            : 0,
      },
      sicknessPhase: validSicknessPhase,
      sickReason: validSicknessPhase === 'none' ? null : validSickReason,
      doctorReturnAtMs:
        validSicknessPhase === 'waiting_room' &&
        typeof parsed.doctorReturnAtMs === 'number' &&
        Number.isFinite(parsed.doctorReturnAtMs)
          ? parsed.doctorReturnAtMs
          : null,
      stats: {
        ...fallback.stats,
        ...(parsed.stats ?? {}),
      },
      lighting: {
        ...fallback.lighting,
        ...(parsed.lighting ?? {}),
      },
      inventory: {
        ...fallback.inventory,
        ...(parsed.inventory ?? {}),
      },
      ownedWallpapers: Array.isArray(parsed.ownedWallpapers)
        ? Array.from(new Set(['wp_oat_linen', ...parsed.ownedWallpapers]))
        : fallback.ownedWallpapers,
      ownedFloors: Array.isArray(parsed.ownedFloors)
        ? Array.from(new Set(['fl_warm_oak', ...parsed.ownedFloors]))
        : fallback.ownedFloors,
      ownedWallArt: Array.isArray(parsed.ownedWallArt)
        ? Array.from(new Set(['art_sun_hills', ...parsed.ownedWallArt]))
        : fallback.ownedWallArt,
      placedItems: sanitizedPlaced,
      unlockedMoments: sanitizeUnlockedMoments(parsed.unlockedMoments),
    };
  } catch {
    return fallback;
  }
}

export function saveGameData(data: GameSaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

export function resetGameSave(): GameSaveData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return createDefaultSave();
}
