import {
  GymPieceCategory,
  GymPieceId,
  GymTrackEffect,
  GymTrackPiece,
} from './types';

export const GYM_GRID_X = 10;
export const GYM_GRID_Y = 5;
export const GYM_GRID_Z = 10;
export const GYM_MAX_PIECES = 120;
export const GYM_MAX_SAVED_TRACKS = 12;

export type PortDir = '+x' | '-x' | '+z' | '-z' | '+y' | '-y';

export interface VoxelOffset {
  dx: number;
  dy: number;
  dz: number;
}

export interface LocalPortDef {
  dx: number;
  dy: number;
  dz: number;
  dir: PortDir;
}

export interface GymPieceDef {
  id: GymPieceId;
  name: string;
  shortName: string;
  category: GymPieceCategory;
  emoji: string;
  description: string;
  accentHex: string;
  secondaryHex: string;
  unique?: boolean;
  cells: VoxelOffset[];
  ports: LocalPortDef[];
  effect: GymTrackEffect;
  speedMul: number;
  inTube: boolean;
}

export interface WorldPort {
  pieceInstanceId: string;
  pieceId: GymPieceId;
  x: number;
  y: number;
  z: number;
  dir: PortDir;
  worldX: number;
  worldY: number;
  worldZ: number;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface GymWaypoint {
  pos: Vec3Like;
  tangent: Vec3Like;
  dist: number;
  speedMul: number;
  effect: GymTrackEffect;
  inTube: boolean;
  pieceInstanceId: string;
}

export interface GymTrackSolveResult {
  valid: boolean;
  reason?: string;
  hasStart: boolean;
  hasFinish: boolean;
  openPortCount: number;
  routePieceIds: string[];
  waypoints: GymWaypoint[];
  totalLength: number;
  trapCount: number;
  rewardCoins: number;
}

export interface GymPresetTrack {
  id: string;
  name: string;
  description: string;
  pieces: GymTrackPiece[];
}

export const GYM_PIECES: GymPieceDef[] = [
  // ==================== CORE ====================
  {
    id: 'start_gate',
    name: 'Start Gate',
    shortName: 'Start',
    category: 'core',
    emoji: '🏁',
    description: 'Checkered launch arch where your hamster begins the run.',
    accentHex: '#3B8A56',
    secondaryHex: '#E8F5EC',
    unique: true,
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [{ dx: 0, dy: 0, dz: 0, dir: '+z' }],
    effect: 'none',
    speedMul: 1.0,
    inTube: false,
  },
  {
    id: 'finish_arch',
    name: 'Finish Arch',
    shortName: 'Finish',
    category: 'core',
    emoji: '🏆',
    description: 'Golden victory gate with a sunflower trophy podium.',
    accentHex: '#D4922A',
    secondaryHex: '#FFF3D1',
    unique: true,
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [{ dx: 0, dy: 0, dz: 0, dir: '-z' }],
    effect: 'none',
    speedMul: 1.0,
    inTube: false,
  },

  // ==================== TUBES ====================
  {
    id: 'tube_straight',
    name: 'Straight Tube',
    shortName: 'Straight',
    category: 'tube',
    emoji: '➖',
    description: 'Clear acrylic straight tunnel so you can watch your hamster zoom inside.',
    accentHex: '#4E98C8',
    secondaryHex: '#CBE7F8',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 0, dz: 0, dir: '+z' },
    ],
    effect: 'none',
    speedMul: 1.05,
    inTube: true,
  },
  {
    id: 'tube_corner',
    name: '90° Curve Tube',
    shortName: 'Curve',
    category: 'tube',
    emoji: '↪️',
    description: 'Smooth horizontal 90-degree acrylic bend.',
    accentHex: '#52A4B5',
    secondaryHex: '#D2F0F5',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 0, dz: 0, dir: '+x' },
    ],
    effect: 'none',
    speedMul: 0.96,
    inTube: true,
  },
  {
    id: 'tube_vertical',
    name: 'Vertical Climb Tube',
    shortName: 'Vertical',
    category: 'tube',
    emoji: '⬆️',
    description: 'Clear vertical shaft with cozy paw-grip rungs for climbing up or sliding down.',
    accentHex: '#6E82C9',
    secondaryHex: '#DCE3FA',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-y' },
      { dx: 0, dy: 0, dz: 0, dir: '+y' },
    ],
    effect: 'none',
    speedMul: 0.82,
    inTube: true,
  },
  {
    id: 'tube_elbow_up',
    name: 'Up-Bend Tube',
    shortName: 'Up Bend',
    category: 'tube',
    emoji: '⤴️',
    description: 'Curves smoothly from a horizontal tunnel into a vertical climb.',
    accentHex: '#5D8BC8',
    secondaryHex: '#D5E6FA',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 0, dz: 0, dir: '+y' },
    ],
    effect: 'none',
    speedMul: 0.9,
    inTube: true,
  },
  {
    id: 'tube_elbow_top',
    name: 'Top-Bend Tube',
    shortName: 'Top Bend',
    category: 'tube',
    emoji: '⤵️',
    description: 'Curves smoothly from a vertical climb back onto an upper horizontal level.',
    accentHex: '#5D8BC8',
    secondaryHex: '#D5E6FA',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-y' },
      { dx: 0, dy: 0, dz: 0, dir: '+z' },
    ],
    effect: 'none',
    speedMul: 0.95,
    inTube: true,
  },
  {
    id: 'tube_ramp_up',
    name: '45° Ramp Tube',
    shortName: 'Ramp',
    category: 'tube',
    emoji: '📐',
    description: 'Two-block sloped acrylic ramp that climbs or descends one full level.',
    accentHex: '#4FA689',
    secondaryHex: '#D2F2E7',
    cells: [
      { dx: 0, dy: 0, dz: 0 },
      { dx: 0, dy: 1, dz: 1 },
    ],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 1, dz: 1, dir: '+z' },
    ],
    effect: 'none',
    speedMul: 0.95,
    inTube: true,
  },

  // ==================== TRAPS ====================
  {
    id: 'trap_booster',
    name: 'Speed Booster',
    shortName: 'Booster',
    category: 'trap',
    emoji: '⚡',
    description: 'Glowing chevron pad that turbo-boosts your hamster forward!',
    accentHex: '#E07A22',
    secondaryHex: '#FFE4BA',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 0, dz: 0, dir: '+z' },
    ],
    effect: 'boost',
    speedMul: 2.1,
    inTube: false,
  },
  {
    id: 'trap_mud',
    name: 'Sticky Honey',
    shortName: 'Honey',
    category: 'trap',
    emoji: '🍯',
    description: 'Gooey golden honey puddle that slows paws to a sticky waddle.',
    accentHex: '#B87624',
    secondaryHex: '#F7D994',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 0, dz: 0, dir: '+z' },
    ],
    effect: 'slow',
    speedMul: 0.45,
    inTube: false,
  },
  {
    id: 'trap_bounce',
    name: 'Spring Bounce',
    shortName: 'Bounce',
    category: 'trap',
    emoji: '🌀',
    description: 'Coiled spring pad that launches your hamster up a level in a joyful arc!',
    accentHex: '#C9484B',
    secondaryHex: '#FAD6D7',
    cells: [
      { dx: 0, dy: 0, dz: 0 },
      { dx: 0, dy: 1, dz: 1 },
    ],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 1, dz: 1, dir: '+z' },
    ],
    effect: 'bounce',
    speedMul: 1.35,
    inTube: false,
  },
  {
    id: 'trap_spinner',
    name: 'Spinning Gate',
    shortName: 'Spinner',
    category: 'trap',
    emoji: '🎡',
    description: 'Playful rotating turnstile that gives your hamster a dizzy little twirl.',
    accentHex: '#9457A6',
    secondaryHex: '#EEDAF5',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 0, dz: 0, dir: '+z' },
    ],
    effect: 'spin',
    speedMul: 0.55,
    inTube: false,
  },

  // ==================== PROPS ====================
  {
    id: 'prop_hoop',
    name: 'Jump Hoop',
    shortName: 'Hoop',
    category: 'prop',
    emoji: '⭕',
    description: 'Open agility ring that your hamster leaps gracefully right through.',
    accentHex: '#D95D39',
    secondaryHex: '#FCE0D6',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [
      { dx: 0, dy: 0, dz: 0, dir: '-z' },
      { dx: 0, dy: 0, dz: 0, dir: '+z' },
    ],
    effect: 'hoop',
    speedMul: 1.15,
    inTube: false,
  },
  {
    id: 'prop_pillar',
    name: 'Support Pillar',
    shortName: 'Pillar',
    category: 'prop',
    emoji: '🏛️',
    description: 'Stackable oak-and-steel column to prop up elevated 3D tracks.',
    accentHex: '#8C6E52',
    secondaryHex: '#E6D9C9',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [],
    effect: 'none',
    speedMul: 1.0,
    inTube: false,
  },
  {
    id: 'prop_banner',
    name: 'Cheer Flag',
    shortName: 'Flag',
    category: 'prop',
    emoji: '🚩',
    description: 'Festive gym pennant stand that cheers on your hamster from anywhere in 3D space.',
    accentHex: '#3E7A9E',
    secondaryHex: '#D8ECF8',
    cells: [{ dx: 0, dy: 0, dz: 0 }],
    ports: [],
    effect: 'none',
    speedMul: 1.0,
    inTube: false,
  },
];

export const GYM_PIECES_BY_ID: Record<GymPieceId, GymPieceDef> = GYM_PIECES.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<GymPieceId, GymPieceDef>
);

export function isValidGymPieceId(val: unknown): val is GymPieceId {
  return typeof val === 'string' && val in GYM_PIECES_BY_ID;
}

export function isValidRotation(val: unknown): val is 0 | 90 | 180 | 270 {
  return val === 0 || val === 90 || val === 180 || val === 270;
}

/**
 * Matches Three.js group.rotation.y = degToRad(rotation):
 * x' = x * cos + z * sin
 * z' = -x * sin + z * cos
 */
export function rotateCellYaw(
  dx: number,
  dy: number,
  dz: number,
  rotation: 0 | 90 | 180 | 270
): VoxelOffset {
  switch (rotation) {
    case 0:
      return { dx: dx || 0, dy: dy || 0, dz: dz || 0 };
    case 90:
      return { dx: dz || 0, dy: dy || 0, dz: -dx || 0 };
    case 180:
      return { dx: -dx || 0, dy: dy || 0, dz: -dz || 0 };
    case 270:
      return { dx: -dz || 0, dy: dy || 0, dz: dx || 0 };
  }
}

export function rotateLocalPointYaw(
  lx: number,
  ly: number,
  lz: number,
  rotation: 0 | 90 | 180 | 270
): Vec3Like {
  switch (rotation) {
    case 0:
      return { x: lx || 0, y: ly || 0, z: lz || 0 };
    case 90:
      return { x: lz || 0, y: ly || 0, z: -lx || 0 };
    case 180:
      return { x: -lx || 0, y: ly || 0, z: -lz || 0 };
    case 270:
      return { x: -lz || 0, y: ly || 0, z: lx || 0 };
  }
}

export function dirOffset(dir: PortDir): VoxelOffset {
  switch (dir) {
    case '+x':
      return { dx: 1, dy: 0, dz: 0 };
    case '-x':
      return { dx: -1, dy: 0, dz: 0 };
    case '+z':
      return { dx: 0, dy: 0, dz: 1 };
    case '-z':
      return { dx: 0, dy: 0, dz: -1 };
    case '+y':
      return { dx: 0, dy: 1, dz: 0 };
    case '-y':
      return { dx: 0, dy: -1, dz: 0 };
  }
}

export function oppositeDir(dir: PortDir): PortDir {
  switch (dir) {
    case '+x':
      return '-x';
    case '-x':
      return '+x';
    case '+z':
      return '-z';
    case '-z':
      return '+z';
    case '+y':
      return '-y';
    case '-y':
      return '+y';
  }
}

export function rotateDirYaw(dir: PortDir, rotation: 0 | 90 | 180 | 270): PortDir {
  if (dir === '+y' || dir === '-y') return dir;
  const off = dirOffset(dir);
  const r = rotateCellYaw(off.dx, off.dy, off.dz, rotation);
  if (r.dx === 1) return '+x';
  if (r.dx === -1) return '-x';
  if (r.dz === 1) return '+z';
  return '-z';
}

/**
 * Returns the bottom-center world coordinate of voxel (x, y, z).
 * Horizontal tube centers sit at worldY = y + 0.5.
 */
export function gymVoxelToWorld(x: number, y: number, z: number): Vec3Like {
  return {
    x: x - GYM_GRID_X / 2 + 0.5,
    y,
    z: z - GYM_GRID_Z / 2 + 0.5,
  };
}

export function worldToGymVoxel(worldX: number, worldY: number, worldZ: number): {
  x: number;
  y: number;
  z: number;
} {
  return {
    x: Math.floor(worldX + GYM_GRID_X / 2),
    y: Math.floor(worldY + 0.001),
    z: Math.floor(worldZ + GYM_GRID_Z / 2),
  };
}

export function getPortFaceWorldPos(x: number, y: number, z: number, dir: PortDir): Vec3Like {
  const base = gymVoxelToWorld(x, y, z);
  const off = dirOffset(dir);
  return {
    x: base.x + off.dx * 0.5,
    y: base.y + 0.5 + off.dy * 0.5,
    z: base.z + off.dz * 0.5,
  };
}

export function getOccupiedVoxels(
  piece: Pick<GymTrackPiece, 'pieceId' | 'x' | 'y' | 'z' | 'rotation'>
): Array<{ x: number; y: number; z: number }> {
  const def = GYM_PIECES_BY_ID[piece.pieceId];
  if (!def) return [];
  return def.cells.map((c) => {
    const r = rotateCellYaw(c.dx, c.dy, c.dz, piece.rotation);
    return {
      x: piece.x + r.dx,
      y: piece.y + r.dy,
      z: piece.z + r.dz,
    };
  });
}

export function getPieceWorldPorts(piece: GymTrackPiece): WorldPort[] {
  const def = GYM_PIECES_BY_ID[piece.pieceId];
  if (!def) return [];
  return def.ports.map((p) => {
    const r = rotateCellYaw(p.dx, p.dy, p.dz, piece.rotation);
    const wx = piece.x + r.dx;
    const wy = piece.y + r.dy;
    const wz = piece.z + r.dz;
    const dir = rotateDirYaw(p.dir, piece.rotation);
    const face = getPortFaceWorldPos(wx, wy, wz, dir);
    return {
      pieceInstanceId: piece.id,
      pieceId: piece.pieceId,
      x: wx,
      y: wy,
      z: wz,
      dir,
      worldX: face.x,
      worldY: face.y,
      worldZ: face.z,
    };
  });
}

function voxelKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

function portKey(x: number, y: number, z: number, dir: PortDir): string {
  return `${x},${y},${z}:${dir}`;
}

export function isVoxelInBounds(x: number, y: number, z: number): boolean {
  return (
    x >= 0 &&
    x < GYM_GRID_X &&
    y >= 0 &&
    y < GYM_GRID_Y &&
    z >= 0 &&
    z < GYM_GRID_Z
  );
}

export function canPlaceGymPiece(
  pieces: readonly GymTrackPiece[],
  candidate: Pick<GymTrackPiece, 'pieceId' | 'x' | 'y' | 'z' | 'rotation'>,
  ignoreInstanceId?: string | null
): boolean {
  const def = GYM_PIECES_BY_ID[candidate.pieceId];
  if (!def) return false;

  const activeCount = pieces.filter((p) => p.id !== ignoreInstanceId).length;
  if (!def.unique && activeCount >= GYM_MAX_PIECES) {
    return false;
  }

  const wanted = getOccupiedVoxels(candidate);
  if (wanted.length === 0) return false;
  const wantedSet = new Set<string>();
  for (const v of wanted) {
    if (!isVoxelInBounds(v.x, v.y, v.z)) return false;
    wantedSet.add(voxelKey(v.x, v.y, v.z));
  }

  for (const existing of pieces) {
    if (existing.id === ignoreInstanceId) continue;
    // Placing a unique piece (Start/Finish) replaces the previous unique instance
    if (def.unique && existing.pieceId === candidate.pieceId) continue;
    for (const v of getOccupiedVoxels(existing)) {
      if (wantedSet.has(voxelKey(v.x, v.y, v.z))) {
        return false;
      }
    }
  }
  return true;
}

export function getOpenPorts(
  pieces: readonly GymTrackPiece[],
  ignoreInstanceId?: string | null
): WorldPort[] {
  const filtered = pieces.filter((p) => p.id !== ignoreInstanceId);
  const allPorts: WorldPort[] = [];
  const portLookup = new Set<string>();

  for (const p of filtered) {
    for (const wp of getPieceWorldPorts(p)) {
      allPorts.push(wp);
      portLookup.add(portKey(wp.x, wp.y, wp.z, wp.dir));
    }
  }

  return allPorts.filter((wp) => {
    const off = dirOffset(wp.dir);
    const nx = wp.x + off.dx;
    const ny = wp.y + off.dy;
    const nz = wp.z + off.dz;
    const opp = oppositeDir(wp.dir);
    return !portLookup.has(portKey(nx, ny, nz, opp));
  });
}

/**
 * Given an open port on an existing piece, finds a valid (x, y, z, rotation)
 * placement for `pieceId` so that one of its ports connects flush to `targetPort`.
 */
export function computePortSnapPlacement(
  pieces: readonly GymTrackPiece[],
  pieceId: GymPieceId,
  targetPort: WorldPort,
  preferredRotation: 0 | 90 | 180 | 270 = 0,
  ignoreInstanceId?: string | null
): { x: number; y: number; z: number; rotation: 0 | 90 | 180 | 270 } | null {
  const def = GYM_PIECES_BY_ID[pieceId];
  if (!def || def.ports.length === 0) return null;

  const off = dirOffset(targetPort.dir);
  const neededCellX = targetPort.x + off.dx;
  const neededCellY = targetPort.y + off.dy;
  const neededCellZ = targetPort.z + off.dz;
  const neededDir = oppositeDir(targetPort.dir);

  const rotations: Array<0 | 90 | 180 | 270> = [
    preferredRotation,
    (((preferredRotation + 90) % 360) as 0 | 90 | 180 | 270),
    (((preferredRotation + 180) % 360) as 0 | 90 | 180 | 270),
    (((preferredRotation + 270) % 360) as 0 | 90 | 180 | 270),
  ];

  for (const rot of rotations) {
    for (const localPort of def.ports) {
      if (rotateDirYaw(localPort.dir, rot) !== neededDir) continue;
      const rCell = rotateCellYaw(localPort.dx, localPort.dy, localPort.dz, rot);
      const anchorX = neededCellX - rCell.dx;
      const anchorY = neededCellY - rCell.dy;
      const anchorZ = neededCellZ - rCell.dz;
      const candidate = {
        pieceId,
        x: anchorX,
        y: anchorY,
        z: anchorZ,
        rotation: rot,
      };
      if (canPlaceGymPiece(pieces, candidate, ignoreInstanceId)) {
        return { x: anchorX, y: anchorY, z: anchorZ, rotation: rot };
      }
    }
  }

  return null;
}

function localPortPoint(p: LocalPortDef): Vec3Like {
  const off = dirOffset(p.dir);
  return {
    x: p.dx + off.dx * 0.5,
    y: p.dy + 0.5 + off.dy * 0.5,
    z: p.dz + off.dz * 0.5,
  };
}

function samplePieceLocalPoints(
  def: GymPieceDef,
  entryPortIdx: number | null,
  exitPortIdx: number | null
): Vec3Like[] {
  const pts: Vec3Like[] = [];
  const N = 10;

  if (def.id === 'start_gate') {
    const outP = localPortPoint(def.ports[0]);
    const startP = { x: 0, y: 0.25, z: -0.15 };
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push({
        x: startP.x + (outP.x - startP.x) * t,
        y: startP.y + (outP.y - startP.y) * t,
        z: startP.z + (outP.z - startP.z) * t,
      });
    }
    return pts;
  }

  if (def.id === 'finish_arch') {
    const inP = localPortPoint(def.ports[0]);
    const endP = { x: 0, y: 0.25, z: 0.12 };
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push({
        x: inP.x + (endP.x - inP.x) * t,
        y: inP.y + (endP.y - inP.y) * t,
        z: inP.z + (endP.z - inP.z) * t,
      });
    }
    return pts;
  }

  if (entryPortIdx === null || exitPortIdx === null) {
    return [{ x: 0, y: 0.5, z: 0 }];
  }

  const p0 = localPortPoint(def.ports[entryPortIdx]);
  const p2 = localPortPoint(def.ports[exitPortIdx]);

  // Spring Bounce: joyful high parabolic arc between entry and exit
  if (def.id === 'trap_bounce') {
    const midX = (p0.x + p2.x) * 0.5;
    const midY = Math.max(p0.y, p2.y) + 0.95;
    const midZ = (p0.z + p2.z) * 0.5;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const u = 1 - t;
      pts.push({
        x: u * u * p0.x + 2 * u * t * midX + t * t * p2.x,
        y: u * u * p0.y + 2 * u * t * midY + t * t * p2.y,
        z: u * u * p0.z + 2 * u * t * midZ + t * t * p2.z,
      });
    }
    return pts;
  }

  // Jump Hoop: graceful little leap right through the center ring
  if (def.id === 'prop_hoop') {
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const hop = Math.sin(t * Math.PI) * 0.22;
      pts.push({
        x: p0.x + (p2.x - p0.x) * t,
        y: p0.y + (p2.y - p0.y) * t + hop,
        z: p0.z + (p2.z - p0.z) * t,
      });
    }
    return pts;
  }

  // Curved tubes (corner, up-bend, top-bend): quadratic Bezier through voxel center (0, 0.5, 0)
  if (
    def.id === 'tube_corner' ||
    def.id === 'tube_elbow_up' ||
    def.id === 'tube_elbow_top'
  ) {
    const ctrl = { x: 0, y: 0.5, z: 0 };
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const u = 1 - t;
      pts.push({
        x: u * u * p0.x + 2 * u * t * ctrl.x + t * t * p2.x,
        y: u * u * p0.y + 2 * u * t * ctrl.y + t * t * p2.y,
        z: u * u * p0.z + 2 * u * t * ctrl.z + t * t * p2.z,
      });
    }
    return pts;
  }

  // Straight / vertical / ramp / booster / mud / spinner
  const steps = def.cells.length > 1 ? 12 : 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({
      x: p0.x + (p2.x - p0.x) * t,
      y: p0.y + (p2.y - p0.y) * t,
      z: p0.z + (p2.z - p0.z) * t,
    });
  }
  return pts;
}

/**
 * Validates connectivity from Start Gate to Finish Arch via BFS across matching
 * adjacent 3D ports, and builds a smooth world-space 3D waypoint spline.
 */
export function solveGymTrack(pieces: readonly GymTrackPiece[]): GymTrackSolveResult {
  const startPiece = pieces.find((p) => p.pieceId === 'start_gate');
  const finishPiece = pieces.find((p) => p.pieceId === 'finish_arch');
  const openPorts = getOpenPorts(pieces);

  if (!startPiece && !finishPiece) {
    return {
      valid: false,
      reason: 'Place a Start Gate and a Finish Arch to begin your track.',
      hasStart: false,
      hasFinish: false,
      openPortCount: openPorts.length,
      routePieceIds: [],
      waypoints: [],
      totalLength: 0,
      trapCount: 0,
      rewardCoins: 0,
    };
  }
  if (!startPiece) {
    return {
      valid: false,
      reason: 'Add a Start Gate so your hamster has a place to launch!',
      hasStart: false,
      hasFinish: true,
      openPortCount: openPorts.length,
      routePieceIds: [],
      waypoints: [],
      totalLength: 0,
      trapCount: 0,
      rewardCoins: 0,
    };
  }
  if (!finishPiece) {
    return {
      valid: false,
      reason: 'Add a Finish Arch to complete the course!',
      hasStart: true,
      hasFinish: false,
      openPortCount: openPorts.length,
      routePieceIds: [],
      waypoints: [],
      totalLength: 0,
      trapCount: 0,
      rewardCoins: 0,
    };
  }

  // Index all world ports by key -> { piece, portIdx, worldPort }
  const portIndex = new Map<
    string,
    { piece: GymTrackPiece; portIdx: number; wp: WorldPort }
  >();
  for (const piece of pieces) {
    const wps = getPieceWorldPorts(piece);
    wps.forEach((wp, portIdx) => {
      portIndex.set(portKey(wp.x, wp.y, wp.z, wp.dir), { piece, portIdx, wp });
    });
  }

  // BFS from startPiece to finishPiece
  interface BfsNode {
    piece: GymTrackPiece;
    entryPortIdx: number | null;
    prevNode: BfsNode | null;
    prevExitPortIdx: number | null;
  }

  const startNode: BfsNode = {
    piece: startPiece,
    entryPortIdx: null,
    prevNode: null,
    prevExitPortIdx: null,
  };
  const visited = new Set<string>([startPiece.id]);
  const queue: BfsNode[] = [startNode];
  let finishNode: BfsNode | null = null;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.piece.id === finishPiece.id) {
      finishNode = cur;
      break;
    }

    const wps = getPieceWorldPorts(cur.piece);
    for (let exitIdx = 0; exitIdx < wps.length; exitIdx++) {
      if (cur.entryPortIdx !== null && exitIdx === cur.entryPortIdx) continue;
      const wp = wps[exitIdx];
      const off = dirOffset(wp.dir);
      const neighborKey = portKey(
        wp.x + off.dx,
        wp.y + off.dy,
        wp.z + off.dz,
        oppositeDir(wp.dir)
      );
      const match = portIndex.get(neighborKey);
      if (!match) continue;
      if (visited.has(match.piece.id)) continue;

      visited.add(match.piece.id);
      queue.push({
        piece: match.piece,
        entryPortIdx: match.portIdx,
        prevNode: cur,
        prevExitPortIdx: exitIdx,
      });
    }
  }

  if (!finishNode) {
    return {
      valid: false,
      reason:
        openPorts.length > 0
          ? `Track isn't connected from Start to Finish yet (${openPorts.length} open ${openPorts.length === 1 ? 'end' : 'ends'}).`
          : 'Connect tubes or traps between Start Gate and Finish Arch.',
      hasStart: true,
      hasFinish: true,
      openPortCount: openPorts.length,
      routePieceIds: [],
      waypoints: [],
      totalLength: 0,
      trapCount: 0,
      rewardCoins: 0,
    };
  }

  // Reconstruct ordered route steps with entry/exit port indices
  const chain: Array<{
    piece: GymTrackPiece;
    entryPortIdx: number | null;
    exitPortIdx: number | null;
  }> = [];
  let ptr: BfsNode | null = finishNode;
  let nextEntryExit: number | null = null;
  while (ptr) {
    chain.push({
      piece: ptr.piece,
      entryPortIdx: ptr.entryPortIdx,
      exitPortIdx: nextEntryExit,
    });
    nextEntryExit = ptr.prevExitPortIdx;
    ptr = ptr.prevNode;
  }
  chain.reverse();

  // Sample world waypoints along the chain
  const rawPoints: Array<{
    pos: Vec3Like;
    speedMul: number;
    effect: GymTrackEffect;
    inTube: boolean;
    pieceInstanceId: string;
  }> = [];

  for (const step of chain) {
    const def = GYM_PIECES_BY_ID[step.piece.pieceId];
    if (!def) continue;
    const base = gymVoxelToWorld(step.piece.x, step.piece.y, step.piece.z);
    const localPts = samplePieceLocalPoints(def, step.entryPortIdx, step.exitPortIdx);

    for (let i = 0; i < localPts.length; i++) {
      // Avoid duplicating the exact shared seam point between adjacent pieces
      if (rawPoints.length > 0 && i === 0) continue;
      const lp = localPts[i];
      const rp = rotateLocalPointYaw(lp.x, lp.y, lp.z, step.piece.rotation);
      rawPoints.push({
        pos: {
          x: base.x + rp.x,
          y: base.y + rp.y,
          z: base.z + rp.z,
        },
        speedMul: def.speedMul,
        effect: def.effect,
        inTube: def.inTube,
        pieceInstanceId: step.piece.id,
      });
    }
  }

  const waypoints: GymWaypoint[] = [];
  let totalLength = 0;
  for (let i = 0; i < rawPoints.length; i++) {
    const cur = rawPoints[i];
    if (i > 0) {
      const prev = rawPoints[i - 1].pos;
      const dx = cur.pos.x - prev.x;
      const dy = cur.pos.y - prev.y;
      const dz = cur.pos.z - prev.z;
      totalLength += Math.hypot(dx, dy, dz);
    }

    const prevPos = rawPoints[Math.max(0, i - 1)].pos;
    const nextPos = rawPoints[Math.min(rawPoints.length - 1, i + 1)].pos;
    let tx = nextPos.x - prevPos.x;
    let ty = nextPos.y - prevPos.y;
    let tz = nextPos.z - prevPos.z;
    const tLen = Math.hypot(tx, ty, tz);
    if (tLen > 1e-5) {
      tx /= tLen;
      ty /= tLen;
      tz /= tLen;
    } else {
      tx = 0;
      ty = 0;
      tz = 1;
    }

    waypoints.push({
      pos: cur.pos,
      tangent: { x: tx, y: ty, z: tz },
      dist: totalLength,
      speedMul: cur.speedMul,
      effect: cur.effect,
      inTube: cur.inTube,
      pieceInstanceId: cur.pieceInstanceId,
    });
  }

  const routePieceIds = chain.map((c) => c.piece.id);
  const trapSet = new Set<GymPieceId>();
  let trapCount = 0;
  for (const step of chain) {
    const def = GYM_PIECES_BY_ID[step.piece.pieceId];
    if (def && (def.category === 'trap' || def.id === 'prop_hoop')) {
      trapCount++;
      trapSet.add(def.id);
    }
  }

  const rewardCoins = Math.min(
    60,
    10 + Math.max(0, routePieceIds.length - 2) * 2 + trapSet.size * 5
  );

  return {
    valid: true,
    hasStart: true,
    hasFinish: true,
    openPortCount: openPorts.length,
    routePieceIds,
    waypoints,
    totalLength,
    trapCount,
    rewardCoins,
  };
}

/**
 * Ready-to-run starter 3D course on first Gym visit:
 * Start -> Booster -> 45° Ramp up to Y=1 -> Jump Hoop -> 90° Curve -> Straight -> Finish
 * Plus decorative pillars & cheer flags!
 */
export function createStarterGymTrack(): GymTrackPiece[] {
  return [
    { id: 'starter_start', pieceId: 'start_gate', x: 2, y: 0, z: 2, rotation: 0 },
    { id: 'starter_boost', pieceId: 'trap_booster', x: 2, y: 0, z: 3, rotation: 0 },
    { id: 'starter_ramp', pieceId: 'tube_ramp_up', x: 2, y: 0, z: 4, rotation: 0 },
    { id: 'starter_hoop', pieceId: 'prop_hoop', x: 2, y: 1, z: 6, rotation: 0 },
    { id: 'starter_corner', pieceId: 'tube_corner', x: 2, y: 1, z: 7, rotation: 0 },
    { id: 'starter_straight', pieceId: 'tube_straight', x: 3, y: 1, z: 7, rotation: 90 },
    { id: 'starter_spinner', pieceId: 'trap_spinner', x: 4, y: 1, z: 7, rotation: 90 },
    { id: 'starter_corner2', pieceId: 'tube_corner', x: 5, y: 1, z: 7, rotation: 90 },
    { id: 'starter_finish', pieceId: 'finish_arch', x: 5, y: 1, z: 6, rotation: 180 },
    // Structural pillars & cheer flags
    { id: 'starter_pillar1', pieceId: 'prop_pillar', x: 2, y: 0, z: 7, rotation: 0 },
    { id: 'starter_pillar2', pieceId: 'prop_pillar', x: 5, y: 0, z: 6, rotation: 0 },
    { id: 'starter_flag1', pieceId: 'prop_banner', x: 1, y: 0, z: 2, rotation: 0 },
    { id: 'starter_flag2', pieceId: 'prop_banner', x: 6, y: 0, z: 6, rotation: 270 },
  ];
}

export const GYM_PRESET_TRACKS: GymPresetTrack[] = [
  {
    id: 'preset_starter',
    name: 'Starter Agility Loop',
    description: 'Boost up a 45° ramp, leap through a hoop, and spin to the elevated finish!',
    pieces: createStarterGymTrack(),
  },
  {
    id: 'preset_sky_tower',
    name: 'Sky Tube Tower',
    description: 'Climb a clear 3-story vertical shaft and zip across an aerial skyway.',
    pieces: [
      { id: 'sky_start', pieceId: 'start_gate', x: 2, y: 0, z: 3, rotation: 0 },
      { id: 'sky_straight0', pieceId: 'tube_straight', x: 2, y: 0, z: 4, rotation: 0 },
      { id: 'sky_up_bend', pieceId: 'tube_elbow_up', x: 2, y: 0, z: 5, rotation: 0 },
      { id: 'sky_vert1', pieceId: 'tube_vertical', x: 2, y: 1, z: 5, rotation: 0 },
      { id: 'sky_vert2', pieceId: 'tube_vertical', x: 2, y: 2, z: 5, rotation: 0 },
      { id: 'sky_top_bend', pieceId: 'tube_elbow_top', x: 2, y: 3, z: 5, rotation: 90 },
      { id: 'sky_boost', pieceId: 'trap_booster', x: 3, y: 3, z: 5, rotation: 90 },
      { id: 'sky_hoop', pieceId: 'prop_hoop', x: 4, y: 3, z: 5, rotation: 90 },
      { id: 'sky_straight2', pieceId: 'tube_straight', x: 5, y: 3, z: 5, rotation: 90 },
      { id: 'sky_finish', pieceId: 'finish_arch', x: 6, y: 3, z: 5, rotation: 90 },
      { id: 'sky_p1', pieceId: 'prop_pillar', x: 6, y: 0, z: 5, rotation: 0 },
      { id: 'sky_p2', pieceId: 'prop_pillar', x: 6, y: 1, z: 5, rotation: 0 },
      { id: 'sky_p3', pieceId: 'prop_pillar', x: 6, y: 2, z: 5, rotation: 0 },
      { id: 'sky_flag', pieceId: 'prop_banner', x: 1, y: 0, z: 3, rotation: 0 },
    ],
  },
  {
    id: 'preset_trap_gauntlet',
    name: 'Trap & Spring Gauntlet',
    description: 'Every trap in one wild course: honey slowdown, booster dash, spring jump, and turnstile!',
    pieces: [
      { id: 'tg_start', pieceId: 'start_gate', x: 1, y: 0, z: 2, rotation: 90 },
      { id: 'tg_mud', pieceId: 'trap_mud', x: 2, y: 0, z: 2, rotation: 90 },
      { id: 'tg_boost', pieceId: 'trap_booster', x: 3, y: 0, z: 2, rotation: 90 },
      { id: 'tg_bounce', pieceId: 'trap_bounce', x: 4, y: 0, z: 2, rotation: 90 },
      { id: 'tg_hoop', pieceId: 'prop_hoop', x: 6, y: 1, z: 2, rotation: 90 },
      { id: 'tg_corner', pieceId: 'tube_corner', x: 7, y: 1, z: 2, rotation: 180 },
      { id: 'tg_spinner', pieceId: 'trap_spinner', x: 7, y: 1, z: 3, rotation: 0 },
      { id: 'tg_ramp', pieceId: 'tube_ramp_up', x: 7, y: 1, z: 4, rotation: 0 },
      { id: 'tg_boost2', pieceId: 'trap_booster', x: 7, y: 2, z: 6, rotation: 0 },
      { id: 'tg_finish', pieceId: 'finish_arch', x: 7, y: 2, z: 7, rotation: 0 },
      { id: 'tg_flag1', pieceId: 'prop_banner', x: 1, y: 0, z: 1, rotation: 0 },
      { id: 'tg_flag2', pieceId: 'prop_banner', x: 8, y: 0, z: 7, rotation: 270 },
    ],
  },
];
