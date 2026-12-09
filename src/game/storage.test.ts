import { afterEach, describe, expect, it } from 'bun:test';
import { createDefaultSave, loadGameSave, saveGameData } from './storage';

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
    save.ownedWallpapers = ['wp_sage_stripe'];
    saveGameData(save);

    const loaded = loadGameSave();
    expect(loaded.adopted).toBe(true);
    expect(loaded.name).toBe('Biscuit');
    expect(loaded.coins).toBe(250);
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
});
