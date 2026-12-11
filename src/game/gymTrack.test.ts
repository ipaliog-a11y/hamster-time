import { describe, expect, it } from 'bun:test';
import {
  GYM_GRID_X,
  GYM_GRID_Y,
  GYM_GRID_Z,
  GYM_PIECES,
  GYM_PRESET_TRACKS,
  canPlaceGymPiece,
  computePortSnapPlacement,
  createStarterGymTrack,
  getOccupiedVoxels,
  getOpenPorts,
  getPieceWorldPorts,
  rotateCellYaw,
  rotateDirYaw,
  solveGymTrack,
} from './gymTrack';
import { GymTrackPiece } from './types';

describe('Gym 3D voxel algebra & placement rules', () => {
  it('rotates cells and 6-way port directions consistently around Y', () => {
    expect(rotateCellYaw(0, 1, 1, 0)).toEqual({ dx: 0, dy: 1, dz: 1 });
    expect(rotateCellYaw(0, 1, 1, 90)).toEqual({ dx: 1, dy: 1, dz: 0 });
    expect(rotateCellYaw(0, 1, 1, 180)).toEqual({ dx: 0, dy: 1, dz: -1 });
    expect(rotateCellYaw(0, 1, 1, 270)).toEqual({ dx: -1, dy: 1, dz: 0 });

    expect(rotateDirYaw('+z', 90)).toBe('+x');
    expect(rotateDirYaw('+x', 90)).toBe('-z');
    expect(rotateDirYaw('-z', 180)).toBe('+z');
    expect(rotateDirYaw('+y', 90)).toBe('+y');
    expect(rotateDirYaw('-y', 270)).toBe('-y');
  });

  it('enforces 3D bounds and prevents voxel overlaps across multi-cell pieces', () => {
    const existing: GymTrackPiece[] = [
      { id: 'r1', pieceId: 'tube_ramp_up', x: 2, y: 0, z: 2, rotation: 0 },
    ];
    expect(getOccupiedVoxels(existing[0])).toEqual([
      { x: 2, y: 0, z: 2 },
      { x: 2, y: 1, z: 3 },
    ]);

    // Blocked on second diagonal cell (2, 1, 3)
    expect(
      canPlaceGymPiece(existing, { pieceId: 'tube_straight', x: 2, y: 1, z: 3, rotation: 0 })
    ).toBe(false);

    // Space underneath ramp (2, 0, 3) is free for pillars or crossing tracks
    expect(
      canPlaceGymPiece(existing, { pieceId: 'prop_pillar', x: 2, y: 0, z: 3, rotation: 0 })
    ).toBe(true);

    // Out of bounds on top Y layer (ramp needs y and y+1)
    expect(
      canPlaceGymPiece(existing, {
        pieceId: 'tube_ramp_up',
        x: 5,
        y: GYM_GRID_Y - 1,
        z: 5,
        rotation: 0,
      })
    ).toBe(false);

    // Out of bounds on X/Z
    expect(
      canPlaceGymPiece(existing, { pieceId: 'tube_straight', x: GYM_GRID_X, y: 0, z: 0, rotation: 0 })
    ).toBe(false);
    expect(
      canPlaceGymPiece(existing, { pieceId: 'tube_straight', x: 0, y: 0, z: GYM_GRID_Z, rotation: 0 })
    ).toBe(false);
  });

  it('allows replacing unique Start/Finish pieces even if overlapping their previous cell', () => {
    const pieces: GymTrackPiece[] = [
      { id: 's1', pieceId: 'start_gate', x: 3, y: 0, z: 3, rotation: 0 },
    ];
    expect(
      canPlaceGymPiece(pieces, { pieceId: 'start_gate', x: 3, y: 0, z: 3, rotation: 90 })
    ).toBe(true);
  });
});

describe('Gym smart port-snapping', () => {
  it('snaps a straight tube and ramp flush to an open Start Gate port', () => {
    const start: GymTrackPiece = {
      id: 's1',
      pieceId: 'start_gate',
      x: 2,
      y: 0,
      z: 2,
      rotation: 90, // port faces +x
    };
    const open = getOpenPorts([start]);
    expect(open).toHaveLength(1);
    expect(open[0].dir).toBe('+x');

    const snappedStraight = computePortSnapPlacement([start], 'tube_straight', open[0], 0);
    expect(snappedStraight).not.toBeNull();
    expect(snappedStraight!.x).toBe(3);
    expect(snappedStraight!.y).toBe(0);
    expect(snappedStraight!.z).toBe(2);
    expect(snappedStraight!.rotation === 90 || snappedStraight!.rotation === 270).toBe(true);

    const snappedRamp = computePortSnapPlacement([start], 'tube_ramp_up', open[0], 0);
    expect(snappedRamp).toEqual({ x: 3, y: 0, z: 2, rotation: 90 });
  });

  it('snaps vertical tubes onto an Up-Bend port', () => {
    const elbow: GymTrackPiece = {
      id: 'e1',
      pieceId: 'tube_elbow_up',
      x: 4,
      y: 0,
      z: 4,
      rotation: 0,
    };
    const topPort = getPieceWorldPorts(elbow).find((p) => p.dir === '+y')!;
    const snappedVert = computePortSnapPlacement([elbow], 'tube_vertical', topPort, 0);
    expect(snappedVert).toEqual({ x: 4, y: 1, z: 4, rotation: 0 });
  });
});

describe('Gym track solver & presets', () => {
  it('validates all built-in presets and starter track as connected with positive rewards', () => {
    const starter = createStarterGymTrack();
    const starterRes = solveGymTrack(starter);
    expect(starterRes.valid).toBe(true);
    expect(starterRes.waypoints.length).toBeGreaterThan(20);
    expect(starterRes.totalLength).toBeGreaterThan(5);
    expect(starterRes.rewardCoins).toBeGreaterThanOrEqual(10);

    for (const preset of GYM_PRESET_TRACKS) {
      const res = solveGymTrack(preset.pieces);
      expect(res.valid).toBe(true);
      expect(res.routePieceIds.length).toBeGreaterThanOrEqual(4);
      expect(res.waypoints.length).toBeGreaterThan(20);
    }
  });

  it('reports helpful diagnostics when Start, Finish, or connection is missing', () => {
    const empty = solveGymTrack([]);
    expect(empty.valid).toBe(false);
    expect(empty.hasStart).toBe(false);
    expect(empty.hasFinish).toBe(false);

    const noFinish = solveGymTrack([
      { id: 's', pieceId: 'start_gate', x: 1, y: 0, z: 1, rotation: 0 },
    ]);
    expect(noFinish.valid).toBe(false);
    expect(noFinish.hasStart).toBe(true);
    expect(noFinish.hasFinish).toBe(false);

    const disconnected = solveGymTrack([
      { id: 's', pieceId: 'start_gate', x: 1, y: 0, z: 1, rotation: 0 },
      { id: 'f', pieceId: 'finish_arch', x: 6, y: 0, z: 6, rotation: 0 },
    ]);
    expect(disconnected.valid).toBe(false);
    expect(disconnected.openPortCount).toBe(2);
    expect(disconnected.reason).toContain('connected');
  });

  it('defines all 15 Gym pieces across core, tube, trap, and prop categories', () => {
    expect(GYM_PIECES).toHaveLength(15);
    const categories = new Set(GYM_PIECES.map((p) => p.category));
    expect(categories).toEqual(new Set(['core', 'tube', 'trap', 'prop']));
  });
});
