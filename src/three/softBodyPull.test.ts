import { describe, expect, it } from 'bun:test';
import * as THREE from 'three';
import {
  DEFAULT_HEAD_PULL_LIMITS,
  DEFAULT_TORSO_PULL_LIMITS,
  SoftBodyPullSpring,
  softClampSigned,
} from './softBodyPull';

describe('SoftBodyPullSpring', () => {
  it('soft-clamps extreme pull and squeeze deltas within safe anatomical bounds', () => {
    expect(softClampSigned(10, 0.08, 0.05)).toBeLessThanOrEqual(0.08);
    expect(softClampSigned(10, 0.08, 0.05)).toBeGreaterThan(0.075);
    expect(softClampSigned(-10, 0.08, 0.05)).toBeGreaterThanOrEqual(-0.05);
    expect(softClampSigned(-10, 0.08, 0.05)).toBeLessThan(-0.045);
    expect(softClampSigned(0, 0.08, 0.05)).toBe(0);
  });

  it('tracks outward pull and inward squeeze safely and rebounds to rest on release', () => {
    const spring = new SoftBodyPullSpring(DEFAULT_TORSO_PULL_LIMITS);
    const pt = new THREE.Vector3(0.2, 0.05, 0);
    const nrm = new THREE.Vector3(1, 0, 0);

    spring.startGrab(pt, nrm);
    expect(spring.isGrabbing()).toBe(true);
    expect(spring.isActive()).toBe(true);

    // Pull hard outward (+X)
    spring.updateGrabDelta(new THREE.Vector3(2.0, 0, 0));
    for (let i = 0; i < 40; i++) {
      spring.step(1 / 60);
    }
    expect(spring.disp.x).toBeGreaterThan(0.05);
    expect(spring.disp.x).toBeLessThanOrEqual(DEFAULT_TORSO_PULL_LIMITS.maxOutward * 1.18);
    expect(spring.getSignedNormalRatio()).toBeGreaterThan(0.6);

    // Push inward (-X) to squeeze safely
    spring.updateGrabDelta(new THREE.Vector3(-2.0, 0, 0));
    for (let i = 0; i < 40; i++) {
      spring.step(1 / 60);
    }
    expect(spring.disp.x).toBeLessThan(-0.03);
    expect(spring.disp.x).toBeGreaterThanOrEqual(-DEFAULT_TORSO_PULL_LIMITS.maxInward * 1.18);
    expect(spring.getSignedNormalRatio()).toBeLessThan(-0.5);

    // Release and verify elastic rebound settles cleanly to zero
    spring.endGrab();
    expect(spring.isGrabbing()).toBe(false);
    for (let i = 0; i < 240; i++) {
      spring.step(1 / 60);
    }
    expect(spring.isActive()).toBe(false);
    expect(spring.disp.length()).toBe(0);
  });

  it('applies a gentle pat dimple and relaxes without staying deformed', () => {
    const spring = new SoftBodyPullSpring(DEFAULT_HEAD_PULL_LIMITS);
    spring.applyGentlePat(new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 1, 0), 0.8);
    expect(spring.isActive()).toBe(true);

    spring.step(1 / 60);
    spring.step(1 / 60);
    // Inward dimple along -Y
    expect(spring.disp.y).toBeLessThan(0);

    for (let i = 0; i < 240; i++) {
      spring.step(1 / 60);
    }
    expect(spring.isActive()).toBe(false);
    expect(spring.disp.length()).toBe(0);
  });
});
