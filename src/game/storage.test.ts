import { afterEach, describe, expect, it } from 'bun:test';
import { createDefaultSave, loadGameSave, resetGameSave, saveGameData } from './storage';

function installMockStorage() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as unknown as { window: { localStorage: typeof mockLocalStorage } }).window = {
    localStorage: mockLocalStorage,
  };
  return store;
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe('storage persistence & migration', () => {
  it('returns defaults when localStorage is empty or corrupted', () => {
    const store = installMockStorage();
    expect(loadGameSave()).toEqual(createDefaultSave());

    store.set('nibbles_and_nook_save_v1', '{not-valid-json');
    expect(loadGameSave()).toEqual(createDefaultSave());
  });

  it('round-trips saved data and preserves starter surfaces', () => {
    installMockStorage();
    const save = createDefaultSave();
    save.adopted = true;
    save.name = 'Biscuit';
    save.coins = 250;
    save.dayDurationMinutes = 2;
    save.playtimeDays = 3.5;
    save.waterTankLevel = 42;
    save.foodBowlLevel = 65;
    save.bedDirtiness = 78;
    save.ownedWallpapers = ['wp_sage_stripe'];
    saveGameData(save);

    const loaded = loadGameSave();
    expect(loaded.adopted).toBe(true);
    expect(loaded.name).toBe('Biscuit');
    expect(loaded.coins).toBe(250);
    expect(loaded.dayDurationMinutes).toBe(2);
    expect(loaded.playtimeDays).toBe(3.5);
    expect(loaded.waterTankLevel).toBe(42);
    expect(loaded.foodBowlLevel).toBe(65);
    expect(loaded.bedDirtiness).toBe(78);
    expect(loaded.ownedWallpapers).toContain('wp_oat_linen');
    expect(loaded.ownedWallpapers).toContain('wp_sage_stripe');
  });

  it('clamps out-of-bounds cedar_wheel placements inside the 6x6 grid', () => {
    installMockStorage();
    const save = createDefaultSave();
    save.placedItems = [
      { instanceId: 'w1', itemId: 'cedar_wheel', gridX: 5, gridZ: 5, rotation: 0 },
      { instanceId: 'w2', itemId: 'cedar_wheel', gridX: 5, gridZ: 5, rotation: 90 },
    ];
    saveGameData(save);

    const loaded = loadGameSave();
    expect(loaded.placedItems[0]).toMatchObject({ gridX: 4, gridZ: 5 });
    expect(loaded.placedItems[1]).toMatchObject({ gridX: 5, gridZ: 4 });
  });

  it('resets game save back to fresh defaults and caps stored house food at 4', () => {
    installMockStorage();
    const save = createDefaultSave();
    save.adopted = true;
    save.coins = 999;
    save.storedHouseFood = [
      { id: '1', treatId: 'sunflower_seed' },
      { id: '2', treatId: 'sunflower_seed' },
      { id: '3', treatId: 'sunflower_seed' },
      { id: '4', treatId: 'sunflower_seed' },
      { id: '5', treatId: 'sunflower_seed' },
    ];
    saveGameData(save);
    expect(loadGameSave().storedHouseFood.length).toBe(4);

    const fresh = resetGameSave();
    expect(fresh.adopted).toBe(false);
    expect(fresh.coins).toBe(120);
    expect(loadGameSave()).toEqual(createDefaultSave());
  });

  it('defaults and clamps sandBathDirtiness safely on load', () => {
    installMockStorage();
    const save = createDefaultSave();
    save.sandBathDirtiness = 145;
    saveGameData(save);
    expect(loadGameSave().sandBathDirtiness).toBe(100);

    save.sandBathDirtiness = -12;
    saveGameData(save);
    expect(loadGameSave().sandBathDirtiness).toBe(0);
  });

  it('deduplicates and sanitizes unlockedMoments safely on load', () => {
    installMockStorage();
    const save = createDefaultSave();
    save.unlockedMoments = ['liquid_pancake', 'bogus_moment', 'liquid_pancake', 'vinyl_groove'];
    saveGameData(save);
    expect(loadGameSave().unlockedMoments).toEqual(['liquid_pancake', 'vinyl_groove']);
  });

  it('sanitizes graphicsQuality and defaults legacy/invalid values to auto', () => {
    const store = installMockStorage();
    const save = createDefaultSave();
    save.graphicsQuality = 'low';
    saveGameData(save);
    expect(loadGameSave().graphicsQuality).toBe('low');

    store.set(
      'nibbles_and_nook_save_v1',
      JSON.stringify({ ...save, graphicsQuality: 'ultra_invalid' })
    );
    expect(loadGameSave().graphicsQuality).toBe('auto');
  });

  it('migrates legacy saves without room fields by crediting up to 20 days of bedroom playtime', () => {
    const store = installMockStorage();
    const legacy = {
      adopted: true,
      name: 'Peanut',
      playtimeDays: 24.5,
      coins: 180,
    };
    store.set('nibbles_and_nook_save_v1', JSON.stringify(legacy));

    const loaded = loadGameSave();
    expect(loaded.currentRoom).toBe('bedroom');
    expect(loaded.unlockedRooms).toEqual(['bedroom']);
    expect(loaded.daysInNewestRoom).toBe(20);
    expect(loaded.roomLayouts).toEqual({});
  });

  it('sanitizes corrupted room progression fields safely', () => {
    const store = installMockStorage();
    const corrupted = {
      ...createDefaultSave(),
      currentRoom: 'classroom',
      unlockedRooms: ['bedroom', 'classroom'], // skipped kitchen & playground
      daysInNewestRoom: 999,
      roomLayouts: {
        bedroom: { placedItems: [], activeWallpaper: 'wp_oat_linen', activeFloor: 'fl_warm_oak', activeWallArt: 'art_sun_hills' },
        invalid_room: { placedItems: [] },
      },
    };
    store.set('nibbles_and_nook_save_v1', JSON.stringify(corrupted));

    const loaded = loadGameSave();
    expect(loaded.unlockedRooms).toEqual(['bedroom']);
    expect(loaded.currentRoom).toBe('bedroom');
    expect(loaded.daysInNewestRoom).toBe(20);
    expect(loaded.roomLayouts.bedroom).toBeUndefined();
    expect((loaded.roomLayouts as Record<string, unknown>).invalid_room).toBeUndefined();
  });

  it('persists and sanitizes Gym active track and saved tracks cleanly', () => {
    const store = installMockStorage();
    const base = createDefaultSave();
    base.currentRoom = 'gym';
    base.gymSavedTracks = [
      {
        id: 'my_track_1',
        name: 'Sky Spiral',
        updatedAtMs: 1700000000000,
        bestTimeSec: 6.42,
        pieces: [
          { id: 's', pieceId: 'start_gate', x: 2, y: 0, z: 2, rotation: 0 },
          { id: 'f', pieceId: 'finish_arch', x: 2, y: 0, z: 3, rotation: 0 },
        ],
      },
    ];
    base.gymActiveSavedTrackId = 'my_track_1';
    saveGameData(base);

    const loaded = loadGameSave();
    expect(loaded.currentRoom).toBe('gym');
    expect(loaded.placedItems).toEqual([]);
    expect(loaded.gymSavedTracks).toHaveLength(1);
    expect(loaded.gymSavedTracks[0].name).toBe('Sky Spiral');
    expect(loaded.gymSavedTracks[0].bestTimeSec).toBe(6.42);
    expect(loaded.gymActiveSavedTrackId).toBe('my_track_1');
    expect(loaded.gymActiveTrack.length).toBeGreaterThan(0);
    expect(store.size).toBe(1);
  });
});


