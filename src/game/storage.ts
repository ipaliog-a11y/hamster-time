import { STARTER_PLACED_ITEMS } from './catalog';
import {
  GYM_MAX_PIECES,
  GYM_MAX_SAVED_TRACKS,
  canPlaceGymPiece,
  createStarterGymTrack,
  isValidGymPieceId,
  isValidRotation,
} from './gymTrack';
import { sanitizeUnlockedMoments } from './moments';
import {
  ROOM_SPECS,
  ROOM_UNLOCK_DAYS,
  allRoomsUnlocked,
  canTravelToRoom,
  isValidRoomId,
  sanitizeUnlockedRooms,
} from './rooms';
import {
  GameSaveData,
  GymTrackPiece,
  PlacedItem,
  RoomId,
  RoomLayout,
  SavedGymTrack,
} from './types';

const STORAGE_KEY = 'nibbles_and_nook_save_v1';

export function sanitizeGymTrackPieces(raw: unknown): GymTrackPiece[] {
  if (!Array.isArray(raw)) return [];
  const accepted: GymTrackPiece[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length && accepted.length < GYM_MAX_PIECES; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const p = item as Partial<GymTrackPiece>;
    if (!isValidGymPieceId(p.pieceId)) continue;
    if (
      typeof p.x !== 'number' ||
      typeof p.y !== 'number' ||
      typeof p.z !== 'number' ||
      !Number.isInteger(p.x) ||
      !Number.isInteger(p.y) ||
      !Number.isInteger(p.z)
    ) {
      continue;
    }
    const rotation = isValidRotation(p.rotation) ? p.rotation : 0;
    const id =
      typeof p.id === 'string' && p.id.trim().length > 0 && !seenIds.has(p.id)
        ? p.id
        : `gym_p_${i}_${p.x}_${p.y}_${p.z}`;
    const candidate: GymTrackPiece = {
      id,
      pieceId: p.pieceId,
      x: p.x,
      y: p.y,
      z: p.z,
      rotation,
    };
    if (!canPlaceGymPiece(accepted, candidate)) continue;
    seenIds.add(id);
    accepted.push(candidate);
  }
  return accepted;
}

export function sanitizeSavedGymTracks(raw: unknown): SavedGymTrack[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedGymTrack[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length && out.length < GYM_MAX_SAVED_TRACKS; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const t = entry as Partial<SavedGymTrack>;
    const id =
      typeof t.id === 'string' && t.id.trim().length > 0 && !seenIds.has(t.id)
        ? t.id
        : `track_${i}`;
    const name =
      typeof t.name === 'string' && t.name.trim().length > 0
        ? t.name.trim().slice(0, 32)
        : `Track ${i + 1}`;
    const pieces = sanitizeGymTrackPieces(t.pieces);
    const updatedAtMs =
      typeof t.updatedAtMs === 'number' && Number.isFinite(t.updatedAtMs)
        ? t.updatedAtMs
        : Date.now();
    const bestTimeSec =
      typeof t.bestTimeSec === 'number' && Number.isFinite(t.bestTimeSec) && t.bestTimeSec > 0
        ? t.bestTimeSec
        : undefined;
    seenIds.add(id);
    out.push({ id, name, pieces, updatedAtMs, ...(bestTimeSec !== undefined ? { bestTimeSec } : {}) });
  }
  return out;
}

function sanitizePlacedList(rawPlaced: PlacedItem[]): PlacedItem[] {
  // Safely clamp any existing placed cedar_wheel (now 2x1) inside the 6x6 grid
  return rawPlaced.map((p) => {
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
}

function sanitizeRoomLayouts(
  rawLayouts: unknown,
  currentRoom: RoomId
): Partial<Record<RoomId, RoomLayout>> {
  if (!rawLayouts || typeof rawLayouts !== 'object') return {};
  const rec = rawLayouts as Record<string, unknown>;
  const out: Partial<Record<RoomId, RoomLayout>> = {};
  for (const [key, val] of Object.entries(rec)) {
    if (!isValidRoomId(key) || key === currentRoom || ROOM_SPECS[key].isGym) continue;
    if (!val || typeof val !== 'object') continue;
    const layout = val as Partial<RoomLayout>;
    if (!Array.isArray(layout.placedItems)) continue;
    out[key] = {
      placedItems: sanitizePlacedList(layout.placedItems),
      activeWallpaper:
        typeof layout.activeWallpaper === 'string' ? layout.activeWallpaper : 'wp_oat_linen',
      activeFloor: typeof layout.activeFloor === 'string' ? layout.activeFloor : 'fl_warm_oak',
      activeWallArt:
        typeof layout.activeWallArt === 'string' ? layout.activeWallArt : 'art_sun_hills',
    };
  }
  return out;
}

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
    currentRoom: 'bedroom',
    unlockedRooms: ['bedroom'],
    daysInNewestRoom: 0,
    roomLayouts: {},
    gymActiveTrack: createStarterGymTrack(),
    gymSavedTracks: [],
    gymActiveSavedTrackId: null,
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

    const sanitizedPlaced = sanitizePlacedList(rawPlaced);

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

    const safePlaytimeDays =
      typeof parsed.playtimeDays === 'number' && Number.isFinite(parsed.playtimeDays)
        ? Math.max(0, parsed.playtimeDays)
        : fallback.playtimeDays;

    const unlockedRooms = sanitizeUnlockedRooms(parsed.unlockedRooms);
    const currentRoom: RoomId =
      isValidRoomId(parsed.currentRoom) && canTravelToRoom(parsed.currentRoom, unlockedRooms)
        ? parsed.currentRoom
        : 'bedroom';

    // Credit legacy saves (which lacked daysInNewestRoom) with up to 20 days of bedroom playtime
    const hasExplicitProgress =
      typeof parsed.daysInNewestRoom === 'number' && Number.isFinite(parsed.daysInNewestRoom);
    const rawDaysInNewest = hasExplicitProgress
      ? parsed.daysInNewestRoom!
      : unlockedRooms.length === 1
      ? Math.min(safePlaytimeDays, ROOM_UNLOCK_DAYS)
      : 0;
    const daysInNewestRoom = allRoomsUnlocked(unlockedRooms)
      ? 0
      : Math.max(0, Math.min(ROOM_UNLOCK_DAYS, rawDaysInNewest));

    const result: GameSaveData = {
      ...fallback,
      ...parsed,
      playtimeDays: safePlaytimeDays,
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
      placedItems: ROOM_SPECS[currentRoom].isGym ? [] : sanitizedPlaced,
      unlockedMoments: sanitizeUnlockedMoments(parsed.unlockedMoments),
      currentRoom,
      unlockedRooms,
      daysInNewestRoom,
      roomLayouts: sanitizeRoomLayouts(parsed.roomLayouts, currentRoom),
      gymActiveTrack: Array.isArray(parsed.gymActiveTrack)
        ? sanitizeGymTrackPieces(parsed.gymActiveTrack)
        : fallback.gymActiveTrack,
      gymSavedTracks: sanitizeSavedGymTracks(parsed.gymSavedTracks),
      gymActiveSavedTrackId:
        typeof parsed.gymActiveSavedTrackId === 'string' ? parsed.gymActiveSavedTrackId : null,
    };

    if (
      result.gymActiveSavedTrackId &&
      !result.gymSavedTracks.some((t) => t.id === result.gymActiveSavedTrackId)
    ) {
      result.gymActiveSavedTrackId = null;
    }

    if (import.meta.env.DEV && typeof window !== 'undefined' && window.location?.search) {
      const params = new URLSearchParams(window.location.search);
      const devUnlockAll = params.get('devUnlockAll') === '1';
      const devDays = params.get('devDays');
      const devRoom = params.get('devRoom');
      const devAdopt = params.get('devAdopt') === '1';
      if (devAdopt || devUnlockAll || devDays || devRoom) {
        result.adopted = true;
        result.dayDurationMinutes = 2;
      }
      if (devUnlockAll) {
        result.unlockedRooms = ['bedroom', 'kitchen', 'playground', 'classroom'];
        result.daysInNewestRoom = 0;
      }
      if (devDays !== null) {
        const n = Number(devDays);
        if (Number.isFinite(n)) {
          result.daysInNewestRoom = Math.max(0, Math.min(ROOM_UNLOCK_DAYS, n));
        }
      }
      if (isValidRoomId(devRoom) && canTravelToRoom(devRoom, result.unlockedRooms)) {
        const spec = ROOM_SPECS[devRoom];
        result.currentRoom = devRoom;
        if (!spec.isGym) {
          result.activeWallpaper = spec.defaultWallpaper;
          result.activeFloor = spec.defaultFloor;
          result.activeWallArt = spec.defaultWallArt;
          result.placedItems = spec.starterLayout.map((p) => ({ ...p }));
        } else {
          result.placedItems = [];
        }
      }
    }

    return result;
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
