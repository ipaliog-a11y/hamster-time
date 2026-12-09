import * as THREE from 'three';

/**
 * 64x64 dynamic UV comb-map texture for interactive fur brushing & parting.
 * Encodes local object-space comb deflection (RGB -> [-1, 1]) and flatten amount (A -> [0, 1]).
 * Texels relax smoothly back to neutral with a damped spring so brushed paths linger
 * playfully before fluffing back up, with zero allocations per frame.
 */
export class FurCombMap {
  public readonly size: number;
  public readonly texture: THREE.DataTexture;

  private readonly data: Uint8Array;
  private readonly dirX: Float32Array;
  private readonly dirY: Float32Array;
  private readonly dirZ: Float32Array;
  private readonly velX: Float32Array;
  private readonly velY: Float32Array;
  private readonly velZ: Float32Array;
  private readonly flatten: Float32Array;
  private active = false;

  constructor(size = 64) {
    this.size = size;
    const count = size * size;
    this.data = new Uint8Array(count * 4);
    this.dirX = new Float32Array(count);
    this.dirY = new Float32Array(count);
    this.dirZ = new Float32Array(count);
    this.velX = new Float32Array(count);
    this.velY = new Float32Array(count);
    this.velZ = new Float32Array(count);
    this.flatten = new Float32Array(count);

    // Initialize neutral RGBA: (128, 128, 128, 0) => zero deflection, zero flatten
    for (let i = 0; i < count; i++) {
      const o = i * 4;
      this.data[o] = 128;
      this.data[o + 1] = 128;
      this.data[o + 2] = 128;
      this.data[o + 3] = 0;
    }

    this.texture = new THREE.DataTexture(this.data, size, size, THREE.RGBAFormat);
    this.texture.wrapS = THREE.RepeatWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
  }

  public isActive(): boolean {
    return this.active;
  }

  /**
   * Paint a soft Gaussian brush stroke in UV space with a local-space comb direction.
   * U wraps seamlessly around [0, 1) so brushing across the seam never leaves a break.
   */
  public applyBrush(
    u: number,
    v: number,
    localDirX: number,
    localDirY: number,
    localDirZ: number,
    strength = 1.0,
    radiusUv = 0.14
  ): void {
    const size = this.size;
    const cu = ((u % 1) + 1) % 1;
    const cv = THREE.MathUtils.clamp(v, 0, 1);

    const cx = cu * size;
    const cy = cv * size;
    const rPx = Math.max(1.5, radiusUv * size);
    const rCeil = Math.ceil(rPx);
    const invTwoSigma2 = 1 / (2 * (rPx * 0.48) * (rPx * 0.48));

    // Normalize direction safely
    const len = Math.hypot(localDirX, localDirY, localDirZ);
    const nx = len > 0.0001 ? localDirX / len : 0;
    const ny = len > 0.0001 ? localDirY / len : 0;
    const nz = len > 0.0001 ? localDirZ / len : 0;
    const clampedStr = THREE.MathUtils.clamp(strength, 0.05, 1.5);

    for (let dy = -rCeil; dy <= rCeil; dy++) {
      const py = Math.floor(cy) + dy;
      if (py < 0 || py >= size) continue;
      const wy = py + 0.5 - cy;

      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const wx = Math.floor(cx) + dx + 0.5 - cx;
        const d2 = wx * wx + wy * wy;
        if (d2 > rPx * rPx) continue;

        const falloff = Math.exp(-d2 * invTwoSigma2) * clampedStr;
        if (falloff < 0.005) continue;

        const px = ((Math.floor(cx) + dx) % size + size) % size;
        const idx = py * size + px;

        // Blend combed direction & inject slight elastic velocity so hairs bounce softly
        const blend = Math.min(0.85, falloff * 0.72);
        this.dirX[idx] = THREE.MathUtils.clamp(this.dirX[idx] * (1 - blend) + nx * blend, -1, 1);
        this.dirY[idx] = THREE.MathUtils.clamp(this.dirY[idx] * (1 - blend) + ny * blend, -1, 1);
        this.dirZ[idx] = THREE.MathUtils.clamp(this.dirZ[idx] * (1 - blend) + nz * blend, -1, 1);

        this.velX[idx] += nx * falloff * 1.4;
        this.velY[idx] += ny * falloff * 1.4;
        this.velZ[idx] += nz * falloff * 1.4;

        this.flatten[idx] = Math.min(1, this.flatten[idx] + falloff * 0.55);
      }
    }

    this.active = true;
    this.packToTexture();
  }

  /**
   * Injects playful tousled swirls across the entire comb map (e.g. "Ruffle Fur").
   */
  public ruffleAll(seed = Math.random() * 1000): void {
    const size = this.size;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const idx = y * size + x;
        const angle = Math.sin(u * Math.PI * 6 + seed) * 2.1 + Math.cos(v * Math.PI * 5 + seed * 0.7) * 2.1;
        this.dirX[idx] = Math.cos(angle) * 0.7;
        this.dirY[idx] = Math.sin(angle * 1.3) * 0.5;
        this.dirZ[idx] = Math.sin(angle) * 0.7;
        this.velX[idx] = Math.cos(angle) * 1.6;
        this.velY[idx] = 0.8;
        this.velZ[idx] = Math.sin(angle) * 1.6;
        this.flatten[idx] = 0.35;
      }
    }
    this.active = true;
    this.packToTexture();
  }

  /**
   * Relaxes combed paths back toward neutral with a gentle damped spring.
   * Automatically sleeps when all texels return to rest.
   */
  public update(dt: number): void {
    if (!this.active) return;
    const safeDt = Math.min(dt, 0.05);
    const count = this.size * this.size;

    // Gentle spring + slow hold decay so combed paths linger ~3-4s then fluff back up
    const kSpring = 2.6;
    const damping = 3.2;
    const flatDecay = Math.exp(-0.55 * safeDt);
    let anyEnergy = false;

    for (let i = 0; i < count; i++) {
      let dx = this.dirX[i];
      let dy = this.dirY[i];
      let dz = this.dirZ[i];
      let vx = this.velX[i];
      let vy = this.velY[i];
      let vz = this.velZ[i];
      let fl = this.flatten[i];

      if (
        Math.abs(dx) + Math.abs(dy) + Math.abs(dz) +
        Math.abs(vx) + Math.abs(vy) + Math.abs(vz) + fl < 0.004
      ) {
        if (dx !== 0 || dy !== 0 || dz !== 0 || fl !== 0) {
          this.dirX[i] = 0;
          this.dirY[i] = 0;
          this.dirZ[i] = 0;
          this.velX[i] = 0;
          this.velY[i] = 0;
          this.velZ[i] = 0;
          this.flatten[i] = 0;
        }
        continue;
      }

      vx += (-kSpring * dx - damping * vx) * safeDt;
      vy += (-kSpring * dy - damping * vy) * safeDt;
      vz += (-kSpring * dz - damping * vz) * safeDt;

      dx = THREE.MathUtils.clamp(dx + vx * safeDt, -1, 1);
      dy = THREE.MathUtils.clamp(dy + vy * safeDt, -1, 1);
      dz = THREE.MathUtils.clamp(dz + vz * safeDt, -1, 1);
      fl *= flatDecay;

      this.dirX[i] = dx;
      this.dirY[i] = dy;
      this.dirZ[i] = dz;
      this.velX[i] = vx;
      this.velY[i] = vy;
      this.velZ[i] = vz;
      this.flatten[i] = fl;
      anyEnergy = true;
    }

    this.packToTexture();
    if (!anyEnergy) {
      this.active = false;
    }
  }

  public sampleAtUv(u: number, v: number): { x: number; y: number; z: number; flatten: number } {
    const cu = ((u % 1) + 1) % 1;
    const cv = THREE.MathUtils.clamp(v, 0, 1);
    const px = Math.min(this.size - 1, Math.floor(cu * this.size));
    const py = Math.min(this.size - 1, Math.floor(cv * this.size));
    const idx = py * this.size + px;
    return {
      x: this.dirX[idx],
      y: this.dirY[idx],
      z: this.dirZ[idx],
      flatten: this.flatten[idx],
    };
  }

  private packToTexture(): void {
    const count = this.size * this.size;
    const data = this.data;
    for (let i = 0; i < count; i++) {
      const o = i * 4;
      data[o] = Math.min(255, Math.max(0, Math.round((this.dirX[i] * 0.5 + 0.5) * 255)));
      data[o + 1] = Math.min(255, Math.max(0, Math.round((this.dirY[i] * 0.5 + 0.5) * 255)));
      data[o + 2] = Math.min(255, Math.max(0, Math.round((this.dirZ[i] * 0.5 + 0.5) * 255)));
      data[o + 3] = Math.min(255, Math.max(0, Math.round(this.flatten[i] * 255)));
    }
    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
