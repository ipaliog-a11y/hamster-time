import { STARTER_PLACED_ITEMS } from './catalog';
import { CatalogItem, GameSaveData, PlacedItem, RoomId, RoomLayout } from './types';

export const ROOM_ORDER: RoomId[] = ['bedroom', 'kitchen', 'playground', 'classroom'];
export const ROOM_UNLOCK_DAYS = 20;

export interface RoomSpec {
  id: RoomId;
  name: string;
  emoji: string;
  description: string;
  outdoor: boolean;
  alwaysUnlocked?: boolean;
  isGym?: boolean;
  defaultWallpaper: string;
  defaultFloor: string;
  defaultWallArt: string;
  starterLayout: PlacedItem[];
}

export const ROOM_SPECS: Record<RoomId, RoomSpec> = {
  bedroom: {
    id: 'bedroom',
    name: 'Cozy Bedroom',
    emoji: '🛏️',
    description: 'A sunlit cottage nook with mullioned window, warm oak planks, and plush hideouts.',
    outdoor: false,
    defaultWallpaper: 'wp_oat_linen',
    defaultFloor: 'fl_warm_oak',
    defaultWallArt: 'art_sun_hills',
    starterLayout: STARTER_PLACED_ITEMS,
  },
  kitchen: {
    id: 'kitchen',
    name: 'Sunny Kitchen',
    emoji: '🍳',
    description: 'A cheerful country kitchen with subway tile backsplash, checker tiles, and hanging copper pans.',
    outdoor: false,
    defaultWallpaper: 'wp_kitchen_tile',
    defaultFloor: 'fl_kitchen_checker',
    defaultWallArt: 'art_botanical_fern',
    starterLayout: [
      { instanceId: 'kitchen_starter_bed', itemId: 'teacup_hideout', gridX: 0, gridZ: 0, rotation: 0 },
      { instanceId: 'kitchen_starter_water', itemId: 'counter_sink', gridX: 2, gridZ: 0, rotation: 0 },
      { instanceId: 'kitchen_starter_food', itemId: 'fruit_bowl_table', gridX: 1, gridZ: 2, rotation: 0 },
      { instanceId: 'kitchen_starter_fridge', itemId: 'mini_fridge', gridX: 5, gridZ: 0, rotation: 0 },
    ],
  },
  playground: {
    id: 'playground',
    name: 'Park Playground',
    emoji: '🛝',
    description: 'An open-air grassy park surrounded by white picket fencing, shade trees, and live sky.',
    outdoor: true,
    defaultWallpaper: 'wp_oat_linen',
    defaultFloor: 'fl_park_grass',
    defaultWallArt: 'art_sun_hills',
    starterLayout: [
      {
        instanceId: 'play_starter_bed',
        itemId: 'hideout_bed',
        gridX: 0,
        gridZ: 0,
        rotation: 0,
        variantId: 'walnut_sage',
      },
      { instanceId: 'play_starter_water', itemId: 'water_station', gridX: 2, gridZ: 0, rotation: 0 },
      { instanceId: 'play_starter_food', itemId: 'food_bowl', gridX: 0, gridZ: 2, rotation: 0 },
      { instanceId: 'play_starter_slide', itemId: 'mini_slide', gridX: 4, gridZ: 0, rotation: 0 },
      { instanceId: 'play_starter_hopscotch', itemId: 'hopscotch_mat', gridX: 2, gridZ: 3, rotation: 0 },
    ],
  },
  classroom: {
    id: 'classroom',
    name: 'School Classroom',
    emoji: '🎒',
    description: 'A cozy little homeroom with mint plaster walls, speckled linoleum, wall clock, and chalkboard.',
    outdoor: false,
    defaultWallpaper: 'wp_classroom_mint',
    defaultFloor: 'fl_school_linoleum',
    defaultWallArt: 'art_hamster_folk',
    starterLayout: [
      { instanceId: 'class_starter_bed', itemId: 'pencil_cup_hideout', gridX: 0, gridZ: 0, rotation: 0 },
      { instanceId: 'class_starter_water', itemId: 'water_station', gridX: 2, gridZ: 0, rotation: 0 },
      { instanceId: 'class_starter_food', itemId: 'food_bowl', gridX: 0, gridZ: 2, rotation: 0 },
      { instanceId: 'class_starter_desk', itemId: 'school_desk', gridX: 4, gridZ: 1, rotation: 0 },
    ],
  },
  gym: {
    id: 'gym',
    name: 'Hamster Gym',
    emoji: '🏟️',
    description:
      'A spacious 3D obstacle arena! Snap tubes, traps, and props across 5 vertical levels, save custom tracks, and run your hamster from Start to Finish.',
    outdoor: false,
    alwaysUnlocked: true,
    isGym: true,
    defaultWallpaper: 'wp_oat_linen',
    defaultFloor: 'fl_warm_oak',
    defaultWallArt: 'art_sun_hills',
    starterLayout: [],
  },
};

export function isValidRoomId(value: unknown): value is RoomId {
  return (
    value === 'bedroom' ||
    value === 'kitchen' ||
    value === 'playground' ||
    value === 'classroom' ||
    value === 'gym'
  );
}

export function canTravelToRoom(target: RoomId, unlockedRooms: readonly RoomId[]): boolean {
  return Boolean(ROOM_SPECS[target]?.alwaysUnlocked) || unlockedRooms.includes(target);
}

/**
 * Ensures unlockedRooms is a valid contiguous prefix of ROOM_ORDER starting at 'bedroom'.
 */
export function sanitizeUnlockedRooms(raw: unknown): RoomId[] {
  const set = new Set<unknown>(Array.isArray(raw) ? raw : []);
  const out: RoomId[] = ['bedroom'];
  for (let i = 1; i < ROOM_ORDER.length; i++) {
    const room = ROOM_ORDER[i];
    if (set.has(room)) {
      out.push(room);
    } else {
      break;
    }
  }
  return out;
}

export function newestUnlockedRoom(unlocked: readonly RoomId[]): RoomId {
  for (let i = ROOM_ORDER.length - 1; i >= 0; i--) {
    if (unlocked.includes(ROOM_ORDER[i])) {
      return ROOM_ORDER[i];
    }
  }
  return 'bedroom';
}

export function nextLockedRoom(unlocked: readonly RoomId[]): RoomId | null {
  for (const room of ROOM_ORDER) {
    if (!unlocked.includes(room)) {
      return room;
    }
  }
  return null;
}

export function allRoomsUnlocked(unlocked: readonly RoomId[]): boolean {
  return nextLockedRoom(unlocked) === null;
}

export function isItemUnlocked(
  item: Pick<CatalogItem, 'unlockRoom'>,
  unlockedRooms: readonly RoomId[]
): boolean {
  return !item.unlockRoom || unlockedRooms.includes(item.unlockRoom);
}

/**
 * Called on each game tick. Advances unlock progress only when the player is currently
 * inside the newest unlocked room and at least one room remains locked.
 */
export function advanceRoomProgress(
  s: Pick<GameSaveData, 'currentRoom' | 'unlockedRooms' | 'daysInNewestRoom'>,
  dayDelta: number
): { unlockedRooms: RoomId[]; daysInNewestRoom: number; justUnlocked: RoomId | null } {
  const sanitized = sanitizeUnlockedRooms(s.unlockedRooms);
  if (allRoomsUnlocked(sanitized)) {
    return {
      unlockedRooms: sanitized,
      daysInNewestRoom: 0,
      justUnlocked: null,
    };
  }

  if (!Number.isFinite(dayDelta) || dayDelta <= 0) {
    return {
      unlockedRooms: sanitized,
      daysInNewestRoom: Math.max(0, s.daysInNewestRoom),
      justUnlocked: null,
    };
  }

  const newest = newestUnlockedRoom(sanitized);
  if (s.currentRoom !== newest) {
    return {
      unlockedRooms: sanitized,
      daysInNewestRoom: Math.max(0, s.daysInNewestRoom),
      justUnlocked: null,
    };
  }

  const nextDays = Math.max(0, s.daysInNewestRoom) + dayDelta;
  if (nextDays >= ROOM_UNLOCK_DAYS) {
    const nextRoom = nextLockedRoom(sanitized);
    if (nextRoom) {
      return {
        unlockedRooms: [...sanitized, nextRoom],
        daysInNewestRoom: 0,
        justUnlocked: nextRoom,
      };
    }
  }

  return {
    unlockedRooms: sanitized,
    daysInNewestRoom: nextDays,
    justUnlocked: null,
  };
}

/**
 * Swaps the current-room layout fields with the target room's stashed layout
 * (or seeds its starter layout on first visit). Clears ignoredFloorFood on travel.
 */
export function travelToRoom(save: GameSaveData, target: RoomId): GameSaveData {
  if (target === save.currentRoom || !canTravelToRoom(target, save.unlockedRooms)) {
    return save;
  }

  const nextLayouts: Partial<Record<RoomId, RoomLayout>> = {
    ...save.roomLayouts,
  };

  // Only stash cozy rooms (never overwrite with empty Gym placedItems)
  if (!ROOM_SPECS[save.currentRoom].isGym) {
    nextLayouts[save.currentRoom] = {
      placedItems: save.placedItems.map((p) => ({ ...p })),
      activeWallpaper: save.activeWallpaper,
      activeFloor: save.activeFloor,
      activeWallArt: save.activeWallArt,
    };
  }

  const spec = ROOM_SPECS[target];
  if (spec.isGym) {
    return {
      ...save,
      currentRoom: target,
      placedItems: [],
      ignoredFloorFood: [],
      roomLayouts: nextLayouts,
    };
  }

  const existingTarget = save.roomLayouts[target];
  const targetLayout: RoomLayout = existingTarget
    ? {
        placedItems: existingTarget.placedItems.map((p) => ({ ...p })),
        activeWallpaper: existingTarget.activeWallpaper,
        activeFloor: existingTarget.activeFloor,
        activeWallArt: existingTarget.activeWallArt,
      }
    : {
        placedItems: spec.starterLayout.map((p) => ({ ...p })),
        activeWallpaper: spec.defaultWallpaper,
        activeFloor: spec.defaultFloor,
        activeWallArt: spec.defaultWallArt,
      };

  delete nextLayouts[target];

  const nextWallpapers = save.ownedWallpapers.includes(targetLayout.activeWallpaper)
    ? save.ownedWallpapers
    : [...save.ownedWallpapers, targetLayout.activeWallpaper];
  const nextFloors = save.ownedFloors.includes(targetLayout.activeFloor)
    ? save.ownedFloors
    : [...save.ownedFloors, targetLayout.activeFloor];
  const nextWallArt = save.ownedWallArt.includes(targetLayout.activeWallArt)
    ? save.ownedWallArt
    : [...save.ownedWallArt, targetLayout.activeWallArt];

  return {
    ...save,
    currentRoom: target,
    placedItems: targetLayout.placedItems,
    activeWallpaper: targetLayout.activeWallpaper,
    activeFloor: targetLayout.activeFloor,
    activeWallArt: targetLayout.activeWallArt,
    ownedWallpapers: nextWallpapers,
    ownedFloors: nextFloors,
    ownedWallArt: nextWallArt,
    ignoredFloorFood: [],
    roomLayouts: nextLayouts,
  };
}
