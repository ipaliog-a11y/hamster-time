import { CATALOG_BY_ID, GRID_SIZE, getItemFootprint, gridToWorldCenter } from './catalog';
import { PlacedItem } from './types';

/**
 * 3D hitbox specification for a room prop, toy, or mini-game target,
 * in the object's local coordinate frame (before Y rotation).
 */
export interface PropHitboxSpec {
  width: number;
  height: number;
  depth: number;
  offsetX?: number;
  offsetY?: number;
  offsetZ?: number;
  /** Whether the hitbox blocks floor movement for the hamster, rolling ball, and forage spawns. */
  solid: boolean;
}

export interface WorldAabb {
  instanceId: string;
  itemId: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  halfW: number;
  halfH: number;
  halfD: number;
  solid: boolean;
}

export interface GameHitboxSpec {
  /** Radius of each clickable Seed Rush forage treat hitbox. */
  forageTreatRadius: number;
  forageTreatHeight: number;
  /** Radius & height of the Seed Rush stash banking beacon hitbox. */
  forageBankRadius: number;
  forageBankHeight: number;
  /** Collision radius of the hamster on the floor. */
  hamsterRadius: number;
  /** Collision radius of the rolling play ball. */
  ballRadius: number;
  /** Collision radius of tossed floor treats. */
  treatRadius: number;
}

export const GAME_HITBOX_SPECS: GameHitboxSpec = {
  forageTreatRadius: 0.34,
  forageTreatHeight: 0.44,
  forageBankRadius: 0.62,
  forageBankHeight: 0.45,
  hamsterRadius: 0.25,
  ballRadius: 0.21,
  treatRadius: 0.1,
};

/**
 * Explicit per-prop 3D hitbox dimensions matched to each procedural and KayKit glTF model.
 * Every placeable furniture & toy item in CATALOG_ITEMS is covered here.
 */
export const PROP_HITBOX_SPECS: Record<string, PropHitboxSpec> = {
  // Interactive Toys
  cedar_wheel: { width: 1.56, height: 1.66, depth: 0.78, solid: true },
  play_ball: { width: 0.46, height: 0.46, depth: 0.46, solid: false },
  cork_tunnel: { width: 1.54, height: 0.72, depth: 0.72, solid: true },
  wooden_seesaw: { width: 1.56, height: 0.46, depth: 0.48, solid: true },
  climbing_bridge: { width: 1.52, height: 0.54, depth: 0.56, solid: true },
  dig_box: { width: 1.66, height: 0.44, depth: 0.84, solid: true },
  chew_stand: { width: 0.58, height: 0.72, depth: 0.58, solid: true },
  sand_bath: { width: 0.86, height: 0.28, depth: 0.86, solid: true },

  // Walkable Carpets & Rugs (raycastable in Decorate mode, non-blocking on floor)
  rect_carpet: { width: 2.84, height: 0.08, depth: 1.84, solid: false },
  woven_rug: { width: 1.88, height: 0.08, depth: 1.88, solid: false },

  // Procedural Furniture & Beds
  cozy_sofa: { width: 1.76, height: 0.78, depth: 0.82, solid: true },
  coffee_table: { width: 1.58, height: 0.54, depth: 0.76, solid: true },
  record_console: { width: 1.66, height: 0.92, depth: 0.6, solid: true },
  wooden_loft: { width: 0.86, height: 0.86, depth: 0.86, solid: true },
  hideout_bed: { width: 0.96, height: 0.92, depth: 0.96, solid: true },
  plush_donut_bed: { width: 0.96, height: 0.34, depth: 0.96, solid: true },
  mushroom_house: { width: 1.82, height: 1.48, depth: 1.82, solid: true },
  cedar_cabin: { width: 1.62, height: 1.38, depth: 1.66, solid: true },
  canopy_bed: { width: 1.68, height: 1.24, depth: 0.88, solid: true },
  water_station: { width: 0.64, height: 0.96, depth: 0.64, solid: true },
  food_bowl: { width: 0.52, height: 0.28, depth: 0.52, solid: true },
  floor_lamp: { width: 0.66, height: 1.88, depth: 0.66, solid: true },
  monstera_plant: { width: 0.78, height: 1.05, depth: 0.78, solid: true },
  mini_bookshelf: { width: 0.8, height: 1.18, depth: 0.46, solid: true },
  cushion_pouf: { width: 0.72, height: 0.52, depth: 0.72, solid: true },
  fairy_lantern: { width: 0.48, height: 0.86, depth: 0.48, solid: true },

  // KayKit CC0 glTF Props
  kaykit_armchair: { width: 0.92, height: 0.78, depth: 0.9, solid: true },
  kaykit_cactus: { width: 0.68, height: 0.72, depth: 0.68, solid: true },
  kaykit_table_lamp: { width: 0.62, height: 0.74, depth: 0.62, solid: true },
  kaykit_cabinet: { width: 0.84, height: 1.08, depth: 0.84, solid: true },
  kaykit_bed: { width: 1.82, height: 0.76, depth: 0.92, solid: true },
  kaykit_carrot_crate: { width: 0.84, height: 0.52, depth: 0.84, solid: true },
  kaykit_lettuce_crate: { width: 0.84, height: 0.54, depth: 0.84, solid: true },
  kaykit_treat_jar: { width: 0.54, height: 0.68, depth: 0.54, solid: true },
  kaykit_cafe_table: { width: 0.88, height: 0.94, depth: 0.88, solid: true },
  kaykit_kitchen_stool: { width: 0.62, height: 0.48, depth: 0.62, solid: true },

  // Kitchen Room Props
  mini_fridge: { width: 0.78, height: 1.18, depth: 0.76, solid: true },
  toy_stove: { width: 0.82, height: 0.96, depth: 0.78, solid: true },
  counter_sink: { width: 1.78, height: 0.96, depth: 0.8, solid: true },
  teacup_hideout: { width: 0.88, height: 0.66, depth: 0.88, solid: true },
  fruit_bowl_table: { width: 0.76, height: 0.56, depth: 0.76, solid: true },
  rolling_pin_chew: { width: 0.68, height: 0.36, depth: 0.48, solid: true },

  // Playground Room Props
  mini_slide: { width: 1.74, height: 1.04, depth: 0.76, solid: true },
  swing_set: { width: 1.76, height: 1.24, depth: 0.84, solid: true },
  sandbox: { width: 1.82, height: 0.34, depth: 1.82, solid: true },
  merry_go_round: { width: 0.86, height: 0.52, depth: 0.86, solid: true },
  hopscotch_mat: { width: 0.92, height: 0.06, depth: 1.88, solid: false },
  park_bench: { width: 1.72, height: 0.76, depth: 0.76, solid: true },

  // Classroom Room Props
  school_desk: { width: 0.84, height: 0.68, depth: 0.76, solid: true },
  easel_chalkboard: { width: 0.8, height: 1.26, depth: 0.66, solid: true },
  spinning_globe: { width: 0.46, height: 0.46, depth: 0.46, solid: false },
  pencil_cup_hideout: { width: 0.86, height: 0.92, depth: 0.86, solid: true },
  book_stack_stairs: { width: 0.82, height: 0.64, depth: 0.82, solid: true },
  abacus: { width: 0.78, height: 0.82, depth: 0.44, solid: true },
};

/**
 * Returns the 3D hitbox specification for any catalog item, with a safe footprint fallback.
 */
export function getPropHitboxSpec(itemId: string): PropHitboxSpec {
  const explicit = PROP_HITBOX_SPECS[itemId];
  if (explicit) return explicit;
  const cat = CATALOG_BY_ID[itemId];
  const baseW = cat?.gridWidth ?? 1;
  const baseD = cat?.gridDepth ?? 1;
  const walkable = Boolean(cat?.walkable);
  return {
    width: baseW * 0.9,
    height: walkable ? 0.08 : 0.85,
    depth: baseD * 0.9,
    solid: !walkable && cat?.interactiveRole !== 'ball',
  };
}

/**
 * Computes a world-space AABB for a placed prop given its center position and grid rotation.
 */
export function computeWorldAabb(
  instanceId: string,
  itemId: string,
  worldX: number,
  worldZ: number,
  rotation: 0 | 90 | 180 | 270
): WorldAabb {
  const spec = getPropHitboxSpec(itemId);
  const rotated = rotation === 90 || rotation === 270;
  const w = rotated ? spec.depth : spec.width;
  const d = rotated ? spec.width : spec.depth;
  const h = spec.height;

  const ox = spec.offsetX ?? 0;
  const oz = spec.offsetZ ?? 0;
  let rotOx = ox;
  let rotOz = oz;
  if (rotation === 90) {
    rotOx = oz;
    rotOz = -ox;
  } else if (rotation === 180) {
    rotOx = -ox;
    rotOz = -oz;
  } else if (rotation === 270) {
    rotOx = -oz;
    rotOz = ox;
  }

  const centerX = worldX + rotOx;
  const centerY = spec.offsetY ?? h * 0.5;
  const centerZ = worldZ + rotOz;
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const halfD = d * 0.5;

  return {
    instanceId,
    itemId,
    minX: centerX - halfW,
    maxX: centerX + halfW,
    minY: centerY - halfH,
    maxY: centerY + halfH,
    minZ: centerZ - halfD,
    maxZ: centerZ + halfD,
    centerX,
    centerY,
    centerZ,
    halfW,
    halfH,
    halfD,
    solid: spec.solid,
  };
}

/**
 * Convenience helper to compute the world AABB directly from a PlacedItem record.
 */
export function computePlacedItemAabb(item: PlacedItem): WorldAabb | null {
  const cat = CATALOG_BY_ID[item.itemId];
  if (!cat) return null;
  const { w, d } = getItemFootprint(cat, item.rotation);
  const center = gridToWorldCenter(item.gridX, item.gridZ, w, d);
  return computeWorldAabb(item.instanceId, item.itemId, center.x, center.z, item.rotation);
}

/**
 * Checks whether a 2D point (with optional padding radius) intersects any solid AABB.
 */
export function isPointInsideAnyAabb(
  x: number,
  z: number,
  radius: number,
  aabbs: readonly WorldAabb[],
  ignoreInstanceId?: string | null
): boolean {
  for (const box of aabbs) {
    if (!box.solid) continue;
    if (ignoreInstanceId && box.instanceId === ignoreInstanceId) continue;
    if (
      x > box.minX - radius &&
      x < box.maxX + radius &&
      z > box.minZ - radius &&
      z < box.maxZ + radius
    ) {
      return true;
    }
  }
  return false;
}

export interface CircleCollisionResult {
  x: number;
  z: number;
  collided: boolean;
  hitNormalX: number;
  hitNormalZ: number;
}

/**
 * Resolves a 2D circle (hamster, ball, or treat) against all solid prop AABBs and room bounds.
 * Pushes the circle out along the minimum penetration axis so movement slides cleanly along props.
 */
export function resolveCircleVsAabbs(
  x: number,
  z: number,
  radius: number,
  aabbs: readonly WorldAabb[],
  options?: {
    ignoreInstanceId?: string | null;
    roomHalfExtent?: number;
  }
): CircleCollisionResult {
  const roomLimit = (options?.roomHalfExtent ?? GRID_SIZE / 2) - radius - 0.14;
  let rx = x;
  let rz = z;
  let collided = false;
  let hitNormalX = 0;
  let hitNormalZ = 0;

  // Two passes stabilize corner contacts between adjacent props
  for (let pass = 0; pass < 2; pass++) {
    for (const box of aabbs) {
      if (!box.solid) continue;
      if (options?.ignoreInstanceId && box.instanceId === options.ignoreInstanceId) continue;

      const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      collided = true;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const push = radius - dist;
        rx += nx * push;
        rz += nz * push;
        hitNormalX = nx;
        hitNormalZ = nz;
      } else {
        // Circle center is inside the AABB — eject along shallowest axis
        const penLeft = rx - box.minX;
        const penRight = box.maxX - rx;
        const penTop = rz - box.minZ;
        const penBottom = box.maxZ - rz;
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) {
          rx = box.minX - radius;
          hitNormalX = -1;
          hitNormalZ = 0;
        } else if (minPen === penRight) {
          rx = box.maxX + radius;
          hitNormalX = 1;
          hitNormalZ = 0;
        } else if (minPen === penTop) {
          rz = box.minZ - radius;
          hitNormalX = 0;
          hitNormalZ = -1;
        } else {
          rz = box.maxZ + radius;
          hitNormalX = 0;
          hitNormalZ = 1;
        }
      }
    }

    if (rx < -roomLimit) {
      rx = -roomLimit;
      collided = true;
      hitNormalX = 1;
    } else if (rx > roomLimit) {
      rx = roomLimit;
      collided = true;
      hitNormalX = -1;
    }
    if (rz < -roomLimit) {
      rz = -roomLimit;
      collided = true;
      hitNormalZ = 1;
    } else if (rz > roomLimit) {
      rz = roomLimit;
      collided = true;
      hitNormalZ = -1;
    }
  }

  return { x: rx, z: rz, collided, hitNormalX, hitNormalZ };
}
