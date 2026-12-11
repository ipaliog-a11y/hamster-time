import { GraphicsQualitySetting, QualityTier } from '../game/types';

export interface HardwareSignals {
  gpuRenderer: string;
  isSoftwareGl: boolean;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number | null;
  isMobileOrTouch: boolean;
  saveData: boolean;
  prefersReducedMotion: boolean;
}

export interface QualityProfile {
  tier: QualityTier;
  isSoftwareGl: boolean;
  maxPixelRatio: number;
  antialias: boolean;
  shadowsEnabled: boolean;
  softShadows: boolean;
  sunShadowMapSize: number;
  shadowUpdateInterval: number;
  interiorLightShadows: boolean;
  useSpotLampLights: boolean;
  useSecondaryFillLights: boolean;
  usePhysicalTransmission: boolean;
  usePhysicalMaterials: boolean;
  furShellCount: number;
  furDoubleSided: boolean;
  furAlphaToCoverage: boolean;
  accentFurShells: boolean;
  combMapSize: number;
  hamsterSegments: QualityTier;
  textureScale: number;
  enableFloorBump: boolean;
  maxAnisotropy: number;
  targetFps: number; // 0 = uncapped native vsync
  maxParticles: number;
  particleSpawnScale: number;
  hoverRaycastIntervalMs: number;
}

const SOFTWARE_GL_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

const LOW_END_GPU_REGEX =
  /Mali-4|Mali-T|Mali-G3|Mali-G51|Mali-G52|Mali-G57|Adreno\s*\(TM\)\s*[345]\d\d|Adreno\s*\(TM\)\s*61\d|Adreno\s*\(TM\)\s*62\d|PowerVR|VideoCore|Vivante|Tegra|Intel.*HD Graphics|Intel.*UHD Graphics\s*6\d\d|Intel.*GMA/i;

const MID_RANGE_GPU_REGEX =
  /Mali-G6|Mali-G7[12678]|Adreno\s*\(TM\)\s*6[3456]\d|Adreno\s*\(TM\)\s*7[12]\d|Intel.*Iris|Intel.*UHD Graphics/i;

/**
 * Probes WebGL renderer string and browser hardware hints without retaining an extra WebGL context.
 */
export function probeHardwareSignals(): HardwareSignals {
  let gpuRenderer = '';
  let isSoftwareGl = false;

  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) {
        isSoftwareGl = true;
      } else {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        gpuRenderer = String(gl.getParameter(param) ?? '');
        isSoftwareGl = SOFTWARE_GL_REGEX.test(gpuRenderer);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      isSoftwareGl = true;
    }
  }

  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  }) : undefined;

  const deviceMemoryGb =
    typeof nav?.deviceMemory === 'number' && Number.isFinite(nav.deviceMemory)
      ? nav.deviceMemory
      : null;

  const hardwareConcurrency =
    typeof nav?.hardwareConcurrency === 'number' && Number.isFinite(nav.hardwareConcurrency)
      ? nav.hardwareConcurrency
      : null;

  const ua = nav?.userAgent ?? '';
  const hasCoarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const isMobileOrTouch =
    hasCoarsePointer || /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  const saveData = Boolean(nav?.connection?.saveData);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    gpuRenderer,
    isSoftwareGl,
    deviceMemoryGb,
    hardwareConcurrency,
    isMobileOrTouch,
    saveData,
    prefersReducedMotion,
  };
}

/**
 * Classifies device capability into 'low', 'medium', or 'high' from hardware signals.
 */
export function classifyHardwareTier(signals: HardwareSignals): QualityTier {
  if (signals.isSoftwareGl || signals.saveData) {
    return 'low';
  }

  if (LOW_END_GPU_REGEX.test(signals.gpuRenderer)) {
    return 'low';
  }

  if (signals.deviceMemoryGb !== null && signals.deviceMemoryGb <= 2) {
    return 'low';
  }

  if (signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 2) {
    return 'low';
  }

  if (
    signals.isMobileOrTouch &&
    ((signals.deviceMemoryGb !== null && signals.deviceMemoryGb <= 4) ||
      (signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 4))
  ) {
    return 'low';
  }

  if (
    MID_RANGE_GPU_REGEX.test(signals.gpuRenderer) ||
    signals.isMobileOrTouch ||
    signals.prefersReducedMotion ||
    (signals.deviceMemoryGb !== null && signals.deviceMemoryGb <= 4) ||
    (signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 4)
  ) {
    return 'medium';
  }

  return 'high';
}

/**
 * Builds the concrete rendering & simulation budget for a given tier.
 */
export function getQualityProfile(tier: QualityTier, isSoftwareGl = false): QualityProfile {
  if (isSoftwareGl || tier === 'low') {
    return {
      tier: 'low',
      isSoftwareGl,
      maxPixelRatio: 1.0,
      antialias: false,
      shadowsEnabled: false,
      softShadows: false,
      sunShadowMapSize: 512,
      shadowUpdateInterval: 0,
      interiorLightShadows: false,
      useSpotLampLights: false,
      useSecondaryFillLights: false,
      usePhysicalTransmission: false,
      usePhysicalMaterials: false,
      furShellCount: 4,
      furDoubleSided: false,
      furAlphaToCoverage: false,
      accentFurShells: false,
      combMapSize: 32,
      hamsterSegments: 'low',
      textureScale: 0.5,
      enableFloorBump: false,
      maxAnisotropy: 1,
      targetFps: isSoftwareGl ? 15 : 45,
      maxParticles: 20,
      particleSpawnScale: 0.5,
      hoverRaycastIntervalMs: 55,
    };
  }

  if (tier === 'medium') {
    return {
      tier: 'medium',
      isSoftwareGl: false,
      maxPixelRatio: 1.35,
      antialias: false,
      shadowsEnabled: true,
      softShadows: false,
      sunShadowMapSize: 1024,
      shadowUpdateInterval: 2,
      interiorLightShadows: false,
      useSpotLampLights: true,
      useSecondaryFillLights: true,
      usePhysicalTransmission: false,
      usePhysicalMaterials: true,
      furShellCount: 8,
      furDoubleSided: false,
      furAlphaToCoverage: false,
      accentFurShells: true,
      combMapSize: 48,
      hamsterSegments: 'medium',
      textureScale: 0.75,
      enableFloorBump: true,
      maxAnisotropy: 2,
      targetFps: 60,
      maxParticles: 45,
      particleSpawnScale: 0.75,
      hoverRaycastIntervalMs: 32,
    };
  }

  return {
    tier: 'high',
    isSoftwareGl: false,
    maxPixelRatio: 2.0,
    antialias: true,
    shadowsEnabled: true,
    softShadows: true,
    sunShadowMapSize: 2048,
    shadowUpdateInterval: 1,
    interiorLightShadows: true,
    useSpotLampLights: true,
    useSecondaryFillLights: true,
    usePhysicalTransmission: true,
    usePhysicalMaterials: true,
    furShellCount: 14,
    furDoubleSided: true,
    furAlphaToCoverage: true,
    accentFurShells: true,
    combMapSize: 64,
    hamsterSegments: 'high',
    textureScale: 1.0,
    enableFloorBump: true,
    maxAnisotropy: 8,
    targetFps: 0,
    maxParticles: 90,
    particleSpawnScale: 1.0,
    hoverRaycastIntervalMs: 16,
  };
}

export function resolveQualityTier(
  setting: GraphicsQualitySetting,
  detectedTier: QualityTier
): QualityTier {
  return setting === 'auto' ? detectedTier : setting;
}

/**
 * Lightweight zero-allocation rolling FPS watchdog used when graphicsQuality === 'auto'.
 * Automatically steps down quality tier ('high' -> 'medium' -> 'low') if sustained frame rate
 * drops below threshold, ignoring tab-background pauses or single-frame asset load spikes.
 */
export class AdaptiveFpsMonitor {
  private currentTier: QualityTier;
  private warmupRemainingSec = 2.0;
  private sampleAccumSec = 0;
  private sampleFrames = 0;
  private lowFpsWindows = 0;

  private readonly windowDurationSec: number;
  private readonly downgradeFpsThreshold: number;

  constructor(
    initialTier: QualityTier,
    windowDurationSec = 2.0,
    downgradeFpsThreshold = 28
  ) {
    this.currentTier = initialTier;
    this.windowDurationSec = windowDurationSec;
    this.downgradeFpsThreshold = downgradeFpsThreshold;
  }

  public getTier(): QualityTier {
    return this.currentTier;
  }

  public reset(tier: QualityTier): void {
    this.currentTier = tier;
    this.warmupRemainingSec = 2.0;
    this.sampleAccumSec = 0;
    this.sampleFrames = 0;
    this.lowFpsWindows = 0;
  }

  /**
   * Records an un-clamped wall-clock frame delta in seconds.
   * Returns a lower QualityTier if a sustained FPS drop is confirmed, otherwise null.
   */
  public recordFrame(rawFrameDeltaSec: number): QualityTier | null {
    if (this.currentTier === 'low') return null;
    // Ignore anomalous pauses (tab switch, GC/shader compile hitch > 250ms, or invalid delta)
    if (rawFrameDeltaSec <= 0 || rawFrameDeltaSec > 0.25) {
      return null;
    }

    if (this.warmupRemainingSec > 0) {
      this.warmupRemainingSec -= rawFrameDeltaSec;
      return null;
    }

    this.sampleAccumSec += rawFrameDeltaSec;
    this.sampleFrames += 1;

    if (this.sampleAccumSec >= this.windowDurationSec && this.sampleFrames >= 15) {
      const avgFps = this.sampleFrames / this.sampleAccumSec;
      this.sampleAccumSec = 0;
      this.sampleFrames = 0;

      if (avgFps < this.downgradeFpsThreshold) {
        this.lowFpsWindows += 1;
        // Require 2 consecutive sluggish windows (~4s) or 1 severely sluggish window (< 20 FPS)
        if (this.lowFpsWindows >= 2 || avgFps < 20) {
          this.currentTier = this.currentTier === 'high' ? 'medium' : 'low';
          this.lowFpsWindows = 0;
          this.warmupRemainingSec = 2.5;
          return this.currentTier;
        }
      } else {
        this.lowFpsWindows = 0;
      }
    }

    return null;
  }
}
