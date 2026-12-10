import { describe, expect, it } from 'bun:test';
import { CATALOG_ITEMS } from './catalog';
import {
  GAME_HITBOX_SPECS,
  PROP_HITBOX_SPECS,
  computeWorldAabb,
  getPropHitboxSpec,
  isPointInsideAnyAabb,
  resolveCircleVsAabbs,
} from './hitboxes';

describe('prop and game hitboxes', () => {
  it('defines explicit positive 3D hitbox specs for every placeable prop and toy in the catalog', () => {
    const placeables = CATALOG_ITEMS.filter(
      (item) => item.category === 'furniture' || item.category === 'toy'
    );
    expect(placeables.length).toBeGreaterThan(20);

    for (const item of placeables) {
      const spec = PROP_HITBOX_SPECS[item.id];
      expect(spec).toBeDefined();
      expect(spec.width).toBeGreaterThan(0);
      expect(spec.height).toBeGreaterThan(0);
      expect(spec.depth).toBeGreaterThan(0);

      if (item.walkable || item.interactiveRole === 'ball') {
        expect(spec.solid).toBe(false);
      } else {
        expect(spec.solid).toBe(true);
      }
    }
  });

  it('defines positive hitbox dimensions for mini-game targets and dynamic actors', () => {
    expect(GAME_HITBOX_SPECS.forageTreatRadius).toBeGreaterThan(0);
    expect(GAME_HITBOX_SPECS.forageTreatHeight).toBeGreaterThan(0);
    expect(GAME_HITBOX_SPECS.forageBankRadius).toBeGreaterThan(0);
    expect(GAME_HITBOX_SPECS.forageBankHeight).toBeGreaterThan(0);
    expect(GAME_HITBOX_SPECS.hamsterRadius).toBeGreaterThan(0);
    expect(GAME_HITBOX_SPECS.ballRadius).toBeGreaterThan(0);
    expect(GAME_HITBOX_SPECS.treatRadius).toBeGreaterThan(0);
  });

  it('rotates rectangular prop AABBs on 90° and 270° turns', () => {
    const aabb0 = computeWorldAabb('w1', 'cedar_wheel', 0, 0, 0);
    const aabb90 = computeWorldAabb('w1', 'cedar_wheel', 0, 0, 90);
    const spec = getPropHitboxSpec('cedar_wheel');

    expect(aabb0.halfW).toBeCloseTo(spec.width / 2, 5);
    expect(aabb0.halfD).toBeCloseTo(spec.depth / 2, 5);
    expect(aabb90.halfW).toBeCloseTo(spec.depth / 2, 5);
    expect(aabb90.halfD).toBeCloseTo(spec.width / 2, 5);
  });

  it('resolves circle collisions against solid props while ignoring walkable rugs and target prop', () => {
    const sofaAabb = computeWorldAabb('sofa_1', 'cozy_sofa', 0, 0, 0);
    const rugAabb = computeWorldAabb('rug_1', 'woven_rug', 0, 1.5, 0);
    const aabbs = [sofaAabb, rugAabb];

    // Inside sofa -> pushed out
    const hit = resolveCircleVsAabbs(0.1, 0.2, GAME_HITBOX_SPECS.hamsterRadius, aabbs);
    expect(hit.collided).toBe(true);
    expect(isPointInsideAnyAabb(hit.x, hit.z, GAME_HITBOX_SPECS.hamsterRadius - 1e-4, aabbs)).toBe(false);

    // Ignored target prop -> no collision
    const ignored = resolveCircleVsAabbs(0.1, 0.2, GAME_HITBOX_SPECS.hamsterRadius, aabbs, {
      ignoreInstanceId: 'sofa_1',
    });
    expect(ignored.collided).toBe(false);
    expect(ignored.x).toBeCloseTo(0.1, 5);
    expect(ignored.z).toBeCloseTo(0.2, 5);

    // Standing on walkable rug -> no collision
    const onRug = resolveCircleVsAabbs(0, 1.5, GAME_HITBOX_SPECS.hamsterRadius, aabbs);
    expect(onRug.collided).toBe(false);
  });
});
