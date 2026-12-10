import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'bun:test';
import {
  CATALOG_BY_ID,
  GRID_SIZE,
  calculateWheelCoins,
  getItemFootprint,
  getItemVariant,
  getOccupiedCells,
  gridToWorldCenter,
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
