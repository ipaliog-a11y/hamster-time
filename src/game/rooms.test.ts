import { describe, expect, it } from 'bun:test';
import {
  ROOM_ORDER,
  ROOM_SPECS,
  ROOM_UNLOCK_DAYS,
  advanceRoomProgress,
  allRoomsUnlocked,
  isItemUnlocked,
  newestUnlockedRoom,
  nextLockedRoom,
  sanitizeUnlockedRooms,
  travelToRoom,
} from './rooms';
import { createDefaultSave } from './storage';

describe('room progression & unlock rules', () => {
  it('defines strict room unlock order with 20-day threshold', () => {
    expect(ROOM_ORDER).toEqual(['bedroom', 'kitchen', 'playground', 'classroom']);
    expect(ROOM_UNLOCK_DAYS).toBe(20);
    expect(newestUnlockedRoom(['bedroom'])).toBe('bedroom');
    expect(nextLockedRoom(['bedroom'])).toBe('kitchen');
    expect(allRoomsUnlocked(['bedroom', 'kitchen'])).toBe(false);
    expect(allRoomsUnlocked(['bedroom', 'kitchen', 'playground', 'classroom'])).toBe(true);
  });

  it('sanitizes unlockedRooms to a contiguous prefix starting at bedroom', () => {
    expect(sanitizeUnlockedRooms(undefined)).toEqual(['bedroom']);
    expect(sanitizeUnlockedRooms(['bedroom', 'kitchen'])).toEqual(['bedroom', 'kitchen']);
    expect(sanitizeUnlockedRooms(['bedroom', 'playground'])).toEqual(['bedroom']);
    expect(sanitizeUnlockedRooms(['kitchen', 'bedroom', 'playground'])).toEqual([
      'bedroom',
      'kitchen',
      'playground',
    ]);
  });

  it('counts progress only when currently inside the newest unlocked room', () => {
    const inOldRoom = advanceRoomProgress(
      {
        currentRoom: 'bedroom',
        unlockedRooms: ['bedroom', 'kitchen'],
        daysInNewestRoom: 5.5,
      },
      1.25
    );
    expect(inOldRoom).toEqual({
      unlockedRooms: ['bedroom', 'kitchen'],
      daysInNewestRoom: 5.5,
      justUnlocked: null,
    });

    const inNewestRoom = advanceRoomProgress(
      {
        currentRoom: 'kitchen',
        unlockedRooms: ['bedroom', 'kitchen'],
        daysInNewestRoom: 5.5,
      },
      1.25
    );
    expect(inNewestRoom).toEqual({
      unlockedRooms: ['bedroom', 'kitchen'],
      daysInNewestRoom: 6.75,
      justUnlocked: null,
    });
  });

  it('unlocks the next room on crossing 20 days and resets counter to 0', () => {
    const res1 = advanceRoomProgress(
      {
        currentRoom: 'bedroom',
        unlockedRooms: ['bedroom'],
        daysInNewestRoom: 19.8,
      },
      0.3
    );
    expect(res1).toEqual({
      unlockedRooms: ['bedroom', 'kitchen'],
      daysInNewestRoom: 0,
      justUnlocked: 'kitchen',
    });

    const res2 = advanceRoomProgress(
      {
        currentRoom: 'kitchen',
        unlockedRooms: res1.unlockedRooms,
        daysInNewestRoom: 19.95,
      },
      0.1
    );
    expect(res2).toEqual({
      unlockedRooms: ['bedroom', 'kitchen', 'playground'],
      daysInNewestRoom: 0,
      justUnlocked: 'playground',
    });
  });

  it('does nothing once all rooms are unlocked', () => {
    const all = ['bedroom', 'kitchen', 'playground', 'classroom'] as const;
    const res = advanceRoomProgress(
      {
        currentRoom: 'classroom',
        unlockedRooms: [...all],
        daysInNewestRoom: 4,
      },
      2.5
    );
    expect(res).toEqual({
      unlockedRooms: [...all],
      daysInNewestRoom: 0,
      justUnlocked: null,
    });
  });

  it('gates catalog items by unlockRoom', () => {
    expect(isItemUnlocked({}, ['bedroom'])).toBe(true);
    expect(isItemUnlocked({ unlockRoom: 'kitchen' }, ['bedroom'])).toBe(false);
    expect(isItemUnlocked({ unlockRoom: 'kitchen' }, ['bedroom', 'kitchen'])).toBe(true);
  });
});

describe('room travel & per-room layout preservation', () => {
  it('ignores travel requests to locked rooms or the current room', () => {
    const save = createDefaultSave();
    expect(travelToRoom(save, 'bedroom')).toBe(save);
    expect(travelToRoom(save, 'kitchen')).toBe(save);
  });

  it('seeds starter layout on first visit and clears ignoredFloorFood', () => {
    const save = createDefaultSave();
    save.unlockedRooms = ['bedroom', 'kitchen'];
    save.ignoredFloorFood = [
      { id: 'drop1', treatId: 'sunflower_seed', x: 0.4, z: -0.2, droppedAtDay: 1 },
    ];

    const inKitchen = travelToRoom(save, 'kitchen');
    expect(inKitchen.currentRoom).toBe('kitchen');
    expect(inKitchen.ignoredFloorFood).toEqual([]);
    expect(inKitchen.activeWallpaper).toBe(ROOM_SPECS.kitchen.defaultWallpaper);
    expect(inKitchen.activeFloor).toBe(ROOM_SPECS.kitchen.defaultFloor);
    expect(inKitchen.placedItems.map((p) => p.itemId)).toEqual(
      ROOM_SPECS.kitchen.starterLayout.map((p) => p.itemId)
    );
    expect(inKitchen.roomLayouts.bedroom?.placedItems.length).toBe(save.placedItems.length);
  });

  it('preserves independent placedItems and surfaces across round-trip travel', () => {
    let save = createDefaultSave();
    save.unlockedRooms = ['bedroom', 'kitchen', 'playground', 'classroom'];
    save.activeWallpaper = 'wp_starry_dusk';
    save.placedItems = [
      ...save.placedItems,
      { instanceId: 'custom_bed_pouf', itemId: 'cushion_pouf', gridX: 5, gridZ: 5, rotation: 0 },
    ];

    // Travel to kitchen and customize it
    save = travelToRoom(save, 'kitchen');
    save.placedItems = [
      ...save.placedItems,
      { instanceId: 'kitchen_stove_1', itemId: 'toy_stove', gridX: 4, gridZ: 4, rotation: 90 },
    ];
    save.activeFloor = 'fl_terracotta_tile';

    // Travel to playground
    save = travelToRoom(save, 'playground');
    expect(save.currentRoom).toBe('playground');
    expect(save.activeFloor).toBe('fl_park_grass');

    // Return to bedroom -> custom pouf and starry_dusk wallpaper preserved
    save = travelToRoom(save, 'bedroom');
    expect(save.currentRoom).toBe('bedroom');
    expect(save.activeWallpaper).toBe('wp_starry_dusk');
    expect(save.placedItems.some((p) => p.instanceId === 'custom_bed_pouf')).toBe(true);
    expect(save.placedItems.some((p) => p.instanceId === 'kitchen_stove_1')).toBe(false);

    // Return to kitchen -> custom stove and terracotta floor preserved
    save = travelToRoom(save, 'kitchen');
    expect(save.currentRoom).toBe('kitchen');
    expect(save.activeFloor).toBe('fl_terracotta_tile');
    expect(save.placedItems.some((p) => p.instanceId === 'kitchen_stove_1')).toBe(true);
  });

  it('allows traveling to Hamster Gym from Day 1 without disturbing bedroom layout or progression', () => {
    let save = createDefaultSave();
    expect(save.unlockedRooms).toEqual(['bedroom']);
    const originalCount = save.placedItems.length;

    // Travel immediately to Gym
    save = travelToRoom(save, 'gym');
    expect(save.currentRoom).toBe('gym');
    expect(save.placedItems).toEqual([]);
    expect(save.roomLayouts.bedroom?.placedItems.length).toBe(originalCount);

    // Room progression does not advance while in Gym
    const prog = advanceRoomProgress(save, 5);
    expect(prog.daysInNewestRoom).toBe(0);
    expect(prog.unlockedRooms).toEqual(['bedroom']);

    // Travel back to Bedroom -> exact layout restored and gym not stashed in roomLayouts
    save = travelToRoom(save, 'bedroom');
    expect(save.currentRoom).toBe('bedroom');
    expect(save.placedItems.length).toBe(originalCount);
    expect(save.roomLayouts.gym).toBeUndefined();
  });
});
