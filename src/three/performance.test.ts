import { describe, expect, it } from 'bun:test';
import {
  AdaptiveFpsMonitor,
  HardwareSignals,
  classifyHardwareTier,
  getQualityProfile,
  resolveQualityTier,
} from './performance';

const BASE_HIGH_SIGNALS: HardwareSignals = {
  gpuRenderer: 'ANGLE (Apple, Apple M2 Pro, OpenGL 4.1)',
  isSoftwareGl: false,
  deviceMemoryGb: 16,
  hardwareConcurrency: 10,
  isMobileOrTouch: false,
  saveData: false,
  prefersReducedMotion: false,
};

describe('hardware tier classification & quality profiles', () => {
  it('classifies high-end desktop GPUs as high', () => {
    expect(classifyHardwareTier(BASE_HIGH_SIGNALS)).toBe('high');
  });

  it('classifies software GL, saveData, low RAM, and low-end mobile GPUs as low', () => {
    expect(classifyHardwareTier({ ...BASE_HIGH_SIGNALS, isSoftwareGl: true })).toBe('low');
    expect(classifyHardwareTier({ ...BASE_HIGH_SIGNALS, saveData: true })).toBe('low');
    expect(classifyHardwareTier({ ...BASE_HIGH_SIGNALS, deviceMemoryGb: 2 })).toBe('low');
    expect(classifyHardwareTier({ ...BASE_HIGH_SIGNALS, hardwareConcurrency: 2 })).toBe('low');
    expect(
      classifyHardwareTier({
        ...BASE_HIGH_SIGNALS,
        gpuRenderer: 'Mali-G52 MC2',
      })
    ).toBe('low');
    expect(
      classifyHardwareTier({
        ...BASE_HIGH_SIGNALS,
        isMobileOrTouch: true,
        deviceMemoryGb: 4,
      })
    ).toBe('low');
  });

  it('classifies mid-range GPUs and modest hardware as medium', () => {
    expect(
      classifyHardwareTier({
        ...BASE_HIGH_SIGNALS,
        gpuRenderer: 'Intel(R) Iris(R) Xe Graphics',
      })
    ).toBe('medium');
    expect(
      classifyHardwareTier({
        ...BASE_HIGH_SIGNALS,
        hardwareConcurrency: 4,
      })
    ).toBe('medium');
  });

  it('scales quality profile budgets appropriately across tiers', () => {
    const low = getQualityProfile('low');
    const med = getQualityProfile('medium');
    const high = getQualityProfile('high');

    expect(low.shadowsEnabled).toBe(false);
    expect(low.furShellCount).toBeLessThan(med.furShellCount);
    expect(med.furShellCount).toBeLessThan(high.furShellCount);
    expect(low.textureScale).toBeLessThan(med.textureScale);
    expect(med.textureScale).toBeLessThan(high.textureScale);
    expect(high.antialias).toBe(true);
    expect(high.softShadows).toBe(true);
    expect(high.targetFps).toBe(0);
    expect(getQualityProfile('high', true).tier).toBe('low');
    expect(getQualityProfile('high', true).targetFps).toBe(15);
  });

  it('resolves explicit user overrides vs auto mode', () => {
    expect(resolveQualityTier('auto', 'medium')).toBe('medium');
    expect(resolveQualityTier('low', 'high')).toBe('low');
    expect(resolveQualityTier('high', 'low')).toBe('high');
  });
});

describe('AdaptiveFpsMonitor', () => {
  it('ignores warmup and single-frame spikes, then downgrades on sustained low FPS', () => {
    const monitor = new AdaptiveFpsMonitor('high', 2.0, 28);

    // Warmup 2.0s at 15fps should not trigger downgrade
    for (let i = 0; i < 35; i++) {
      expect(monitor.recordFrame(1 / 15)).toBeNull();
    }

    // Anomalous spike (> 0.25s) should be ignored
    expect(monitor.recordFrame(0.5)).toBeNull();

    // Two consecutive ~22fps windows (2.0s each) should trigger high -> medium
    let downgraded: string | null = null;
    for (let i = 0; i < 110; i++) {
      const res = monitor.recordFrame(1 / 22);
      if (res) {
        downgraded = res;
        break;
      }
    }
    expect(downgraded).toBe('medium');
    expect(monitor.getTier()).toBe('medium');
  });

  it('never downgrades below low', () => {
    const monitor = new AdaptiveFpsMonitor('low', 1.0, 28);
    for (let i = 0; i < 100; i++) {
      expect(monitor.recordFrame(1 / 10)).toBeNull();
    }
    expect(monitor.getTier()).toBe('low');
  });
});
