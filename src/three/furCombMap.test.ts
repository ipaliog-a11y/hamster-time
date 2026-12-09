import { describe, expect, it } from 'bun:test';
import { FurCombMap } from './furCombMap';

describe('FurCombMap', () => {
  it('initializes in an idle neutral state', () => {
    const map = new FurCombMap(32);
    expect(map.isActive()).toBe(false);
    expect(map.sampleAtUv(0.5, 0.5)).toEqual({ x: 0, y: 0, z: 0, flatten: 0 });
    map.dispose();
  });

  it('paints directional deflection and wraps seamlessly across the U seam', () => {
    const map = new FurCombMap(32);
    map.applyBrush(0.01, 0.5, 1, 0, 0, 1.0, 0.16);
    expect(map.isActive()).toBe(true);

    const nearZero = map.sampleAtUv(0.01, 0.5);
    const wrappedAcrossSeam = map.sampleAtUv(0.99, 0.5);
    expect(nearZero.x).toBeGreaterThan(0.3);
    expect(nearZero.flatten).toBeGreaterThan(0.2);
    expect(wrappedAcrossSeam.x).toBeGreaterThan(0.2);
    map.dispose();
  });

  it('relaxes combed paths back to neutral and sleeps automatically', () => {
    const map = new FurCombMap(32);
    map.applyBrush(0.5, 0.5, 0, 1, 0, 1.0, 0.12);
    const peak = map.sampleAtUv(0.5, 0.5).y;
    expect(peak).toBeGreaterThan(0.3);

    // Step ~12 seconds of damped spring relaxation
    for (let i = 0; i < 360; i++) {
      map.update(1 / 30);
    }

    expect(map.isActive()).toBe(false);
    expect(map.sampleAtUv(0.5, 0.5)).toEqual({ x: 0, y: 0, z: 0, flatten: 0 });
    map.dispose();
  });

  it('ruffleAll activates and disturbs texels across the coat', () => {
    const map = new FurCombMap(32);
    map.ruffleAll(42);
    expect(map.isActive()).toBe(true);
    const sample = map.sampleAtUv(0.25, 0.75);
    expect(Math.hypot(sample.x, sample.y, sample.z)).toBeGreaterThan(0.1);
    expect(sample.flatten).toBeGreaterThan(0);
    map.dispose();
  });
});
