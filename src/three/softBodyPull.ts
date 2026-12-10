import * as THREE from 'three';

export interface SoftBodyPullLimits {
  /** Maximum outward stretch distance in mesh-local units (asymptotic soft clamp). */
  maxOutward: number;
  /** Maximum inward squeeze/dimple distance in mesh-local units (asymptotic soft clamp). */
  maxInward: number;
  /** Maximum tangential shear distance in mesh-local units (asymptotic soft clamp). */
  maxTangent: number;
  /** Gaussian falloff radius in mesh-local units. */
  radius: number;
}

export const DEFAULT_TORSO_PULL_LIMITS: SoftBodyPullLimits = {
  maxOutward: 0.088,
  maxInward: 0.052,
  maxTangent: 0.072,
  radius: 0.23,
};

export const DEFAULT_HEAD_PULL_LIMITS: SoftBodyPullLimits = {
  maxOutward: 0.062,
  maxInward: 0.038,
  maxTangent: 0.05,
  radius: 0.165,
};

export const DEFAULT_BELLY_PULL_LIMITS: SoftBodyPullLimits = {
  maxOutward: 0.065,
  maxInward: 0.042,
  maxTangent: 0.052,
  radius: 0.19,
};

// Scratch vectors for zero-GC math
const _tan = new THREE.Vector3();

/**
 * Smoothly saturates a signed scalar using tanh so soft-body pull/squeeze
 * feels elastic and plush and can never over-stretch, invert, or hurt the pet.
 */
export function softClampSigned(value: number, maxPos: number, maxNeg: number): number {
  if (value >= 0) {
    if (maxPos <= 0) return 0;
    return maxPos * Math.tanh(value / maxPos);
  }
  if (maxNeg <= 0) return 0;
  return -maxNeg * Math.tanh(-value / maxNeg);
}

/**
 * Localized, safe elastic pull-squeeze spring for a single hamster body region
 * (torso, head, or belly). Both the base skin mesh and its attached instanced
 * fur shells read `grabPos`, `disp`, and `invRadiusSq` so skin and fur always
 * deform as one unified plush surface.
 */
export class SoftBodyPullSpring {
  public readonly limits: SoftBodyPullLimits;
  public readonly grabPos = new THREE.Vector3(0, 10, 0);
  public readonly grabNormal = new THREE.Vector3(0, 1, 0);
  public readonly disp = new THREE.Vector3();
  public readonly targetDisp = new THREE.Vector3();
  public readonly vel = new THREE.Vector3();

  private grabbing = false;
  private active = false;

  constructor(limits: SoftBodyPullLimits) {
    this.limits = { ...limits };
  }

  public get invRadiusSq(): number {
    const r = Math.max(0.02, this.limits.radius);
    return 1 / (r * r);
  }

  public isGrabbing(): boolean {
    return this.grabbing;
  }

  public isActive(): boolean {
    return this.active;
  }

  /**
   * Begins a localized pull-squeeze grab at a mesh-local surface point and outward normal.
   * Applies a subtle initial tactile dimple so even holding still feels plush and responsive.
   */
  public startGrab(localPoint: THREE.Vector3, localNormal: THREE.Vector3): void {
    this.grabPos.copy(localPoint);
    if (localNormal.lengthSq() > 1e-6) {
      this.grabNormal.copy(localNormal).normalize();
    } else {
      this.grabNormal.set(0, 1, 0);
    }
    this.grabbing = true;
    this.active = true;
    // Gentle initial plush press on touch-down
    this.targetDisp.copy(this.grabNormal).multiplyScalar(-this.limits.maxInward * 0.28);
  }

  /**
   * Updates the safe pull-squeeze target displacement from a raw mesh-local drag delta.
   * Outward normal pull stretches like mochi; inward normal push dimples softly;
   * tangential drag shears the plush cheek/flank — all asymptotically soft-clamped.
   */
  public updateGrabDelta(rawLocalDelta: THREE.Vector3): void {
    if (!this.grabbing) return;

    const rawNormal = rawLocalDelta.dot(this.grabNormal);
    _tan.copy(rawLocalDelta).addScaledVector(this.grabNormal, -rawNormal);

    // Slight initial press fades smoothly as the user pulls outward
    const effectiveRawNormal = rawNormal - this.limits.maxInward * 0.14 * Math.exp(-Math.max(0, rawNormal) * 28);
    const safeNormal = softClampSigned(
      effectiveRawNormal,
      this.limits.maxOutward,
      this.limits.maxInward
    );

    const tanLen = _tan.length();
    if (tanLen > 1e-6 && this.limits.maxTangent > 0) {
      const safeTanLen = this.limits.maxTangent * Math.tanh(tanLen / this.limits.maxTangent);
      _tan.multiplyScalar(safeTanLen / tanLen);
    } else {
      _tan.set(0, 0, 0);
    }

    this.targetDisp.copy(this.grabNormal).multiplyScalar(safeNormal).add(_tan);
    this.active = true;
  }

  /**
   * Releases the grab so the stretched/squeezed patch boings back elastically.
   */
  public endGrab(): void {
    if (!this.grabbing) return;
    this.grabbing = false;
    this.targetDisp.set(0, 0, 0);
  }

  /**
   * Applies a brief, safe gentle pat dimple (e.g., quick tap) without flattening the whole body.
   */
  public applyGentlePat(localPoint: THREE.Vector3, localNormal: THREE.Vector3, strength = 0.65): void {
    if (this.grabbing) return;
    this.grabPos.copy(localPoint);
    if (localNormal.lengthSq() > 1e-6) {
      this.grabNormal.copy(localNormal).normalize();
    } else {
      this.grabNormal.set(0, 1, 0);
    }
    const clampedStr = THREE.MathUtils.clamp(strength, 0.1, 1.0);
    this.targetDisp.set(0, 0, 0);
    this.vel.addScaledVector(this.grabNormal, -this.limits.maxInward * 11.5 * clampedStr);
    this.active = true;
  }

  /**
   * Steps the second-order damped spring. Automatically sleeps once settled at rest.
   */
  public step(dt: number): void {
    if (!this.active) return;
    const safeDt = Math.min(dt, 0.05);

    // Responsive critically-damped tracking while holding; bouncy plush rebound on release
    const k = this.grabbing ? 210 : 145;
    const d = this.grabbing ? 24 : 9.2;

    const ex = this.targetDisp.x - this.disp.x;
    const ey = this.targetDisp.y - this.disp.y;
    const ez = this.targetDisp.z - this.disp.z;

    this.vel.x += (k * ex - d * this.vel.x) * safeDt;
    this.vel.y += (k * ey - d * this.vel.y) * safeDt;
    this.vel.z += (k * ez - d * this.vel.z) * safeDt;

    this.disp.addScaledVector(this.vel, safeDt);

    // Hard safety envelope so even extreme numerical overshoot can never break the mesh
    const maxEnvelope = Math.hypot(
      Math.max(this.limits.maxOutward, this.limits.maxInward),
      this.limits.maxTangent
    ) * 1.18;
    const curLen = this.disp.length();
    if (curLen > maxEnvelope) {
      this.disp.multiplyScalar(maxEnvelope / curLen);
    }

    if (
      !this.grabbing &&
      this.disp.lengthSq() < 1e-7 &&
      this.vel.lengthSq() < 1e-6
    ) {
      this.disp.set(0, 0, 0);
      this.vel.set(0, 0, 0);
      this.active = false;
    }
  }

  /**
   * Returns signed normal displacement normalized to [-1, 1]
   * (+1 = full safe outward pull, -1 = full safe inward squeeze).
   */
  public getSignedNormalRatio(): number {
    const n = this.disp.dot(this.grabNormal);
    if (n >= 0) {
      return this.limits.maxOutward > 0 ? THREE.MathUtils.clamp(n / this.limits.maxOutward, 0, 1) : 0;
    }
    return this.limits.maxInward > 0 ? THREE.MathUtils.clamp(n / this.limits.maxInward, -1, 0) : 0;
  }
}
