import { describe, expect, it } from 'bun:test';
import { WorldAabb } from './hitboxes';
import { findPath } from './pathfinding';

function box(id: string, minX: number, maxX: number, minZ: number, maxZ: number): WorldAabb {
  return {
    instanceId: id, itemId: id, minX, maxX, minY: 0, maxY: 0.5, minZ, maxZ,
    centerX: (minX + maxX) / 2, centerY: 0.25, centerZ: (minZ + maxZ) / 2,
    halfW: (maxX - minX) / 2, halfH: 0.25, halfD: (maxZ - minZ) / 2, solid: true,
  };
}

describe('findPath', () => {
  it('routes around a prop', () => {
    const r = findPath({ x: -2, z: 0 }, { x: 2, z: 0 }, [box('a', -0.4, 0.4, -1, 1)], { radius: 0.27 });
    expect(r.reachable).toBe(true);
    expect(r.points.length).toBeGreaterThan(1);
  });
  it('reports unreachable when walled off', () => {
    const wall = box('w', -0.3, 0.3, -3, 3);
    const r = findPath({ x: -2, z: 0 }, { x: 2, z: 0 }, [wall], { radius: 0.27 });
    expect(r.reachable).toBe(false);
    expect(r.blocker?.instanceId).toBe('w');
  });
});
