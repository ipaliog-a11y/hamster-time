import * as THREE from 'three';
import { HAMSTER_BREEDS } from '../game/catalog';
import { HamsterBreedId } from '../game/types';
import {
  createBreedCoatTexture,
  createCoherentFurStrandTexture,
  createFurBumpTexture,
} from './textures';
import { FurCombMap } from './furCombMap';
import {
  DEFAULT_BELLY_PULL_LIMITS,
  DEFAULT_HEAD_PULL_LIMITS,
  DEFAULT_TORSO_PULL_LIMITS,
  SoftBodyPullSpring,
} from './softBodyPull';
import { getQualityProfile, QualityProfile } from './performance';

export type HamsterPose =
  | 'idle'
  | 'walk'
  | 'petted'
  | 'eat'
  | 'drink'
  | 'sleep'
  | 'sick'
  | 'wheel_run'
  | 'hug'
  | 'groom'
  | 'stretch_yawn'
  | 'meerkat'
  | 'pancake'
  | 'sand_roll'
  | 'dig'
  | 'groove';

export type FurRegion = 'torso' | 'belly' | 'head';

interface FurTouchSpring {
  pos: THREE.Vector3; // local space on its region mesh
  disp: THREE.Vector3; // current bent fur displacement vector
  vel: THREE.Vector3; // spring velocity
  strength: number; // 0..1 active ruffling energy
  targetStrength: number;
}

interface SkinPullUniforms {
  uPullPos: { value: THREE.Vector3 };
  uPullDisp: { value: THREE.Vector3 };
  uPullInvR2: { value: number };
}

interface FurShaderUniforms extends SkinPullUniforms {
  uTime: { value: number };
  uFurLength: { value: number };
  uFurTile: { value: number };
  uFurStrandMap: { value: THREE.DataTexture };
  uCombMap: { value: THREE.DataTexture };
  uGravitySway: { value: THREE.Vector3 };
  uTouchPos0: { value: THREE.Vector3 };
  uTouchDisp0: { value: THREE.Vector3 };
  uTouchStrength0: { value: number };
  uTouchPos1: { value: THREE.Vector3 };
  uTouchDisp1: { value: THREE.Vector3 };
  uTouchStrength1: { value: number };
  uTouchPos2: { value: THREE.Vector3 };
  uTouchDisp2: { value: THREE.Vector3 };
  uTouchStrength2: { value: number };
  uTouchPos3: { value: THREE.Vector3 };
  uTouchDisp3: { value: THREE.Vector3 };
  uTouchStrength3: { value: number };
}

interface GroomingConfig {
  baseLength: number;
  sweepBack: number; // how strongly hairs lie backward (-Z)
  sweepDown: number; // subtle downward flank lie (-Y)
  kind: 'torso' | 'head' | 'belly' | 'cheek' | 'tail';
}

// Pre-allocated scratch objects for zero-GC updates
const _localPoint = new THREE.Vector3();
const _localNormal = new THREE.Vector3();
const _localVel = new THREE.Vector3();
const _invQuat = new THREE.Quaternion();
const _invMat = new THREE.Matrix4();
const _worldPos = new THREE.Vector3();
const _identityMatrix = new THREE.Matrix4();
const _nrm = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _sweep = new THREE.Vector3();

// Shared GLSL helper so base skin meshes and their instanced fur shells deform identically
const SKIN_PULL_GLSL = `
uniform vec3 uPullPos;
uniform vec3 uPullDisp;
uniform float uPullInvR2;

vec3 evalSkinPull(vec3 localP, vec3 nrm, vec3 pullPos, vec3 pullDisp, float pullInvR2) {
  float dispLen2 = dot(pullDisp, pullDisp);
  if (dispLen2 < 1e-7) return vec3(0.0);
  vec3 toVert = localP - pullPos;
  float d2 = dot(toVert, toVert);
  float w = exp(-d2 * pullInvR2);
  if (w < 0.001) return vec3(0.0);
  float ring = d2 * pullInvR2 * exp(1.0 - d2 * pullInvR2);
  float inward = max(0.0, -dot(pullDisp, nrm));
  vec3 bulge = nrm * (inward * 0.22 * ring);
  return pullDisp * w + bulge;
}
`;

function wrapAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Bakes per-vertex fur grooming attributes onto a BufferGeometry:
 * - aFurLength: smoothly clamped regional coat length (prevents shell "walls")
 * - aFurDir: natural coat lie direction (swept back from snout -> spine -> rump)
 * - aFurAO: subtle structural ambient occlusion (darker creases, brighter crown/back)
 */
function bakeFurGroomingAttributes(
  geo: THREE.BufferGeometry,
  config: GroomingConfig
): THREE.BufferGeometry {
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const nrmAttr = geo.attributes.normal as THREE.BufferAttribute;
  const count = posAttr.count;

  const lengths = new Float32Array(count);
  const dirs = new Float32Array(count * 3);
  const aos = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    _pos.fromBufferAttribute(posAttr, i);
    _nrm.fromBufferAttribute(nrmAttr, i).normalize();

    let len = config.baseLength;
    let ao = 1.0;

    if (config.kind === 'torso') {
      // Smooth gradient: slightly shorter near front chest, plush ruff on shoulders & plump rump
      const zNorm = THREE.MathUtils.clamp((_pos.z + 0.34) / 0.68, 0, 1);
      const ruff = 1.0 + 0.16 * Math.sin(zNorm * Math.PI);
      const rumpFluff = 1.0 + 0.14 * (1 - zNorm);
      const bellyFade = THREE.MathUtils.smoothstep(_nrm.y, -0.85, 0.25);
      len *= THREE.MathUtils.clamp(ruff * (0.82 + 0.22 * rumpFluff) * (0.76 + 0.24 * bellyFade), 0.55, 1.22);
      ao = THREE.MathUtils.lerp(0.84, 1.05, THREE.MathUtils.clamp(_nrm.y * 0.5 + 0.5, 0, 1));
    } else if (config.kind === 'head') {
      // Short velvety snout/face, plush crown & side cheeks
      const faceMask = THREE.MathUtils.smoothstep(_pos.z, 0.04, 0.2);
      const crownBoost = THREE.MathUtils.smoothstep(_nrm.y, -0.2, 0.8);
      len *= THREE.MathUtils.lerp(0.96 + 0.12 * crownBoost, 0.42, faceMask);
      ao = THREE.MathUtils.lerp(0.88, 1.05, THREE.MathUtils.clamp(_nrm.y * 0.5 + 0.5, 0, 1));
    } else if (config.kind === 'cheek') {
      const frontMask = THREE.MathUtils.smoothstep(_pos.z, 0.02, 0.1);
      len *= THREE.MathUtils.lerp(0.92, 0.58, frontMask);
      ao = 0.94;
    } else if (config.kind === 'belly') {
      len *= 0.85;
      ao = 0.88;
    } else if (config.kind === 'tail') {
      len *= 1.08;
      ao = 0.96;
    }

    lengths[i] = len;
    aos[i] = ao;

    // Project preferred backward + downward sweep onto the local tangent plane and blend with normal
    _sweep.set(0, -config.sweepDown, -config.sweepBack);
    const dot = _sweep.dot(_nrm);
    _dir.copy(_sweep).addScaledVector(_nrm, -dot);
    if (_dir.lengthSq() > 0.0001) {
      _dir.normalize();
      _dir.lerp(_nrm, 0.58).normalize();
    } else {
      _dir.copy(_nrm);
    }

    dirs[i * 3] = _dir.x;
    dirs[i * 3 + 1] = _dir.y;
    dirs[i * 3 + 2] = _dir.z;
  }

  geo.setAttribute('aFurLength', new THREE.BufferAttribute(lengths, 1));
  geo.setAttribute('aFurDir', new THREE.BufferAttribute(dirs, 3));
  geo.setAttribute('aFurAO', new THREE.BufferAttribute(aos, 1));
  return geo;
}

export class ProceduralHamster {
  public readonly root: THREE.Group;
  public readonly bodyPivot: THREE.Group;
  public readonly headGroup: THREE.Group;
  public readonly hitProxy: THREE.Mesh;
  public readonly furTouchTargets: THREE.Mesh[] = [];
  public readonly shadowPlane: THREE.Mesh;

  private breedId: HamsterBreedId;
  private maxAnisotropy: number;
  private isSoftwareGl: boolean;
  private qualityProfile: QualityProfile;
  private shellCount: number;

  // Soft-coupled 3-segment spine hierarchy (Rump -> BodyPivot -> Chest -> Head)
  private rumpGroup: THREE.Group;
  private chestGroup: THREE.Group;

  // Articulated parts
  private leftEar: THREE.Group;
  private rightEar: THREE.Group;
  private leftCheekGroup: THREE.Group;
  private rightCheekGroup: THREE.Group;
  private nose: THREE.Mesh;
  private leftEyeOpen: THREE.Group;
  private rightEyeOpen: THREE.Group;
  private leftEyeHappy: THREE.Mesh;
  private rightEyeHappy: THREE.Mesh;
  private leftEyebrow: THREE.Mesh;
  private rightEyebrow: THREE.Mesh;
  private paws: THREE.Mesh[];
  private tailGroup: THREE.Group;
  private whiskerGroup: THREE.Group;

  // Fur materials, coherent strand map & coupled skin+fur physics uniforms (torso, belly, head, accent)
  private baseFurMat: THREE.MeshStandardMaterial;
  private torsoSkinMat: THREE.MeshStandardMaterial;
  private headSkinMat: THREE.MeshStandardMaterial;
  private bellySkinMat: THREE.MeshStandardMaterial;
  private torsoShellMat: THREE.MeshStandardMaterial;
  private headShellMat: THREE.MeshStandardMaterial;
  private bellyShellMat: THREE.MeshStandardMaterial;
  private cheekShellMat: THREE.MeshStandardMaterial;
  private tailShellMat: THREE.MeshStandardMaterial;
  private torsoUniforms: FurShaderUniforms;
  private bellyUniforms: FurShaderUniforms;
  private headUniforms: FurShaderUniforms;
  private accentUniforms: FurShaderUniforms;
  private earInnerMat: THREE.MeshStandardMaterial;
  private bellyMat: THREE.MeshStandardMaterial;
  private furBumpTex: THREE.CanvasTexture;
  private furStrandTex: THREE.DataTexture;
  private torsoCombMap: FurCombMap;
  private bellyCombMap: FurCombMap;
  private headCombMap: FurCombMap;
  private accentCombMap: FurCombMap;
  private currentCoatTex: THREE.CanvasTexture;

  // Separate 4-slot tangent ruffle spring buffers per region (prevents cross-region phantom ripples)
  private torsoFurSprings: FurTouchSpring[] = [];
  private bellyFurSprings: FurTouchSpring[] = [];
  private headFurSprings: FurTouchSpring[] = [];
  private nextTorsoSpringIdx = 0;
  private nextBellySpringIdx = 0;
  private nextHeadSpringIdx = 0;

  // Coupled soft-body pull-squeeze springs (shared by base skin mesh AND fur shells!)
  private torsoPullSpring = new SoftBodyPullSpring(DEFAULT_TORSO_PULL_LIMITS);
  private bellyPullSpring = new SoftBodyPullSpring(DEFAULT_BELLY_PULL_LIMITS);
  private headPullSpring = new SoftBodyPullSpring(DEFAULT_HEAD_PULL_LIMITS);
  private activePullMesh: THREE.Object3D | null = null;
  private activePullRegion: FurRegion | null = null;

  // Linear + angular velocity fur inertia
  private prevWorldPos = new THREE.Vector3();
  private prevYaw = 0;
  private hasPrevTransform = false;
  private bodyInertialSway = new THREE.Vector3();
  private bodyInertialVel = new THREE.Vector3();
  private furLengthMultiplier = 1.0;

  // Second-order spring-damper body, spine-turn, jiggle & playful hop physics
  private squishPos = 0;
  private squishVel = 0;
  private tiltXPos = 0;
  private tiltXVel = 0;
  private tiltZPos = 0;
  private tiltZVel = 0;
  private earFlopPos = 0;
  private earFlopVel = 0;
  private spineBendPos = 0;
  private spineBendVel = 0;
  private rumpJiggleY = 0;
  private rumpJiggleVelY = 0;
  private baseBodyY = 0;
  private hopY = 0;
  private hopVel = 0;

  // Expressive state & playful micro-behaviors
  private cheekPuffLeft = 0;
  private cheekPuffRight = 0;
  private cheekTargetLeft = 0;
  private cheekTargetRight = 0;
  private pancakeAmount = 0;
  private pancakeTarget = 0;
  private happyEyeTimer = 0;
  private petGlowTimer = 0;
  private blinkTimer = 2.6;
  private blinkDur = 0;
  private idleGroomCooldown = 5.5;
  private groomTimer = 0;
  private phase = 0;
  private walkCycle = 0;

  constructor(
    breedId: HamsterBreedId,
    maxAnisotropy: number,
    contactShadowTex: THREE.CanvasTexture,
    isSoftwareGl = false,
    qualityProfile?: QualityProfile
  ) {
    this.breedId = breedId;
    this.maxAnisotropy = maxAnisotropy;
    this.isSoftwareGl = isSoftwareGl;
    this.qualityProfile =
      qualityProfile ?? getQualityProfile(isSoftwareGl ? 'low' : 'high', isSoftwareGl);
    this.shellCount = this.qualityProfile.furShellCount;
    const spec = HAMSTER_BREEDS[breedId];

    // Initialize separate 4-slot fur ruffle springs per region
    const makeSpring = (): FurTouchSpring => ({
      pos: new THREE.Vector3(0, 10, 0),
      disp: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      strength: 0,
      targetStrength: 0,
    });
    for (let i = 0; i < 4; i++) {
      this.torsoFurSprings.push(makeSpring());
      this.bellyFurSprings.push(makeSpring());
      this.headFurSprings.push(makeSpring());
    }

    this.root = new THREE.Group();
    this.root.name = 'HamsterRoot';

    // Soft radial contact shadow grounded at y = 0.015 (scales & fades with hops and Hug Mode)
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    });
    this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.96), shadowMat);
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.y = 0.015;
    this.root.add(this.shadowPlane);

    // Body pivot anchored at bottom-center (y=0)
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    // Soft-coupled spine groups
    this.rumpGroup = new THREE.Group();
    this.bodyPivot.add(this.rumpGroup);

    this.chestGroup = new THREE.Group();
    this.bodyPivot.add(this.chestGroup);

    // Shared fur textures & PBR materials with velvet sheen
    const texScale = this.qualityProfile.textureScale;
    this.currentCoatTex = createBreedCoatTexture(spec, maxAnisotropy, texScale);
    this.furBumpTex = createFurBumpTexture(texScale);
    this.furStrandTex = createCoherentFurStrandTexture(
      this.qualityProfile.tier === 'low' ? 128 : 256,
      137
    );
    const combSize = this.qualityProfile.combMapSize;
    this.torsoCombMap = new FurCombMap(combSize);
    this.bellyCombMap = new FurCombMap(combSize);
    this.headCombMap = new FurCombMap(combSize);
    this.accentCombMap = new FurCombMap(Math.max(16, Math.round(combSize * 0.5)));

    const usePhysical = this.qualityProfile.usePhysicalMaterials;
    const makeBaseCoatMat = (): THREE.MeshStandardMaterial =>
      usePhysical
        ? new THREE.MeshPhysicalMaterial({
            map: this.currentCoatTex,
            bumpMap: this.furBumpTex,
            bumpScale: 0.018,
            roughness: 0.9,
            metalness: 0.0,
            sheen: 0.88,
            sheenRoughness: 0.7,
            sheenColor: new THREE.Color('#FFF5E8'),
          })
        : new THREE.MeshStandardMaterial({
            map: this.currentCoatTex,
            roughness: 0.9,
            metalness: 0.0,
          });

    const makeBaseBellyMat = (): THREE.MeshStandardMaterial =>
      usePhysical
        ? new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(spec.bellyColor),
            bumpMap: this.furBumpTex,
            bumpScale: 0.014,
            roughness: 0.92,
            metalness: 0.0,
            sheen: 0.72,
            sheenRoughness: 0.78,
            sheenColor: new THREE.Color('#FFFFFF'),
          })
        : new THREE.MeshStandardMaterial({
            color: new THREE.Color(spec.bellyColor),
            roughness: 0.92,
            metalness: 0.0,
          });

    this.baseFurMat = makeBaseCoatMat();
    this.bellyMat = makeBaseBellyMat();

    this.earInnerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.earInnerColor),
      roughness: 0.68,
      metalness: 0.0,
    });

    // Coupled uniform blocks shared by each region's base skin mesh AND instanced fur shells
    this.torsoUniforms = this.createFurUniforms(3.4, this.torsoCombMap.texture, this.torsoPullSpring.invRadiusSq);
    this.bellyUniforms = this.createFurUniforms(3.2, this.bellyCombMap.texture, this.bellyPullSpring.invRadiusSq);
    this.headUniforms = this.createFurUniforms(3.0, this.headCombMap.texture, this.headPullSpring.invRadiusSq);
    this.accentUniforms = this.createFurUniforms(3.0, this.accentCombMap.texture, 20.0);

    // Base skin materials with coupled pull-squeeze vertex deformation
    this.torsoSkinMat = makeBaseCoatMat();
    this.attachSkinPullShader(this.torsoSkinMat, this.torsoUniforms, 'torso');

    this.headSkinMat = makeBaseCoatMat();
    this.attachSkinPullShader(this.headSkinMat, this.headUniforms, 'head');

    this.bellySkinMat = makeBaseBellyMat();
    this.attachSkinPullShader(this.bellySkinMat, this.bellyUniforms, 'belly');

    // Instanced fur shell materials sharing the EXACT SAME region uniforms as their skin
    this.torsoShellMat = this.createInstancedShellMaterial(
      this.currentCoatTex,
      null,
      this.torsoUniforms,
      'torso'
    );
    this.headShellMat = this.createInstancedShellMaterial(
      this.currentCoatTex,
      null,
      this.headUniforms,
      'head'
    );
    this.bellyShellMat = this.createInstancedShellMaterial(
      null,
      spec.bellyColor,
      this.bellyUniforms,
      'belly'
    );
    this.cheekShellMat = this.createInstancedShellMaterial(
      null,
      spec.bellyColor,
      this.accentUniforms,
      'cheek'
    );
    this.tailShellMat = this.createInstancedShellMaterial(
      null,
      spec.bellyColor,
      this.accentUniforms,
      'tail'
    );

    // --- 1. Plump sculpted torso (pear-shaped + 14 root-locked instanced shells) ---
    const torsoGeo = bakeFurGroomingAttributes(this.createTorsoGeometry(), {
      baseLength: 1.0,
      sweepBack: 0.62,
      sweepDown: 0.22,
      kind: 'torso',
    });
    const torsoMesh = new THREE.Mesh(torsoGeo, this.torsoSkinMat);
    torsoMesh.position.set(0, 0.24, -0.02);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoMesh.userData = { role: 'hamster_fur', region: 'torso' as FurRegion };
    this.rumpGroup.add(torsoMesh);
    this.furTouchTargets.push(torsoMesh);

    const torsoShells = this.createInstancedFurShells(torsoGeo, this.torsoShellMat);
    torsoShells.position.copy(torsoMesh.position);
    this.rumpGroup.add(torsoShells);

    const segTier = this.qualityProfile.hamsterSegments;
    const bellySegs: [number, number] =
      segTier === 'low' ? [14, 10] : segTier === 'medium' ? [18, 14] : [22, 18];
    const headSegs: [number, number] =
      segTier === 'low' ? [18, 14] : segTier === 'medium' ? [22, 16] : [28, 22];
    const snoutSegs: [number, number] = segTier === 'low' ? [12, 10] : [18, 14];
    const cheekSegs: [number, number] = segTier === 'low' ? [10, 8] : [16, 14];
    const tailSegs: [number, number] = segTier === 'low' ? [10, 8] : [14, 12];

    // Soft furry belly puff underneath (coupled skin + short plush shells)
    const bellyGeo = bakeFurGroomingAttributes(new THREE.SphereGeometry(0.22, bellySegs[0], bellySegs[1]), {
      baseLength: 0.58,
      sweepBack: 0.55,
      sweepDown: 0.15,
      kind: 'belly',
    });
    const bellyMesh = new THREE.Mesh(bellyGeo, this.bellySkinMat);
    bellyMesh.scale.set(0.95, 0.72, 1.18);
    bellyMesh.position.set(0, 0.17, 0.02);
    bellyMesh.userData = { role: 'hamster_fur', region: 'belly' as FurRegion };
    this.rumpGroup.add(bellyMesh);
    this.furTouchTargets.push(bellyMesh);

    const bellyShells = this.createInstancedFurShells(bellyGeo, this.bellyShellMat);
    bellyShells.scale.copy(bellyMesh.scale);
    bellyShells.position.copy(bellyMesh.position);
    this.rumpGroup.add(bellyShells);

    // --- 2. Articulated Head Group (inside chestGroup for natural turn lead) ---
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.31, 0.23);
    this.chestGroup.add(this.headGroup);

    const headGeo = bakeFurGroomingAttributes(new THREE.SphereGeometry(0.205, headSegs[0], headSegs[1]), {
      baseLength: 0.88,
      sweepBack: 0.58,
      sweepDown: 0.18,
      kind: 'head',
    });
    const headMesh = new THREE.Mesh(headGeo, this.headSkinMat);
    headMesh.scale.set(1.06, 0.94, 1.04);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headMesh.userData = { role: 'hamster_fur', region: 'head' as FurRegion };
    this.headGroup.add(headMesh);
    this.furTouchTargets.push(headMesh);

    const headShells = this.createInstancedFurShells(headGeo, this.headShellMat);
    headShells.scale.copy(headMesh.scale);
    this.headGroup.add(headShells);

    // --- 3. Snout & Twitching Pink Nose ---
    const snoutMesh = new THREE.Mesh(new THREE.SphereGeometry(0.105, snoutSegs[0], snoutSegs[1]), this.bellyMat);
    snoutMesh.scale.set(1.08, 0.84, 0.92);
    snoutMesh.position.set(0, -0.028, 0.165);
    this.headGroup.add(snoutMesh);

    const noseMat = usePhysical
      ? new THREE.MeshPhysicalMaterial({
          color: '#EA8D96',
          roughness: 0.26,
          metalness: 0.0,
          clearcoat: 0.7,
          clearcoatRoughness: 0.18,
        })
      : new THREE.MeshStandardMaterial({
          color: '#EA8D96',
          roughness: 0.26,
          metalness: 0.0,
        });
    this.nose = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 10), noseMat);
    this.nose.scale.set(1.18, 0.82, 0.85);
    this.nose.position.set(0, -0.005, 0.255);
    this.headGroup.add(this.nose);

    // --- 4. Independently Puffing Plush Cheek Pouches (with seamless short fur) ---
    const cheekGeo = bakeFurGroomingAttributes(new THREE.SphereGeometry(0.095, cheekSegs[0], cheekSegs[1]), {
      baseLength: 0.56,
      sweepBack: 0.55,
      sweepDown: 0.25,
      kind: 'cheek',
    });
    this.leftCheekGroup = new THREE.Group();
    this.leftCheekGroup.position.set(-0.145, -0.045, 0.095);
    this.leftCheekGroup.scale.set(1.0, 0.9, 1.05);
    this.leftCheekGroup.add(new THREE.Mesh(cheekGeo, this.bellyMat));
    if (this.qualityProfile.accentFurShells) {
      this.leftCheekGroup.add(this.createInstancedFurShells(cheekGeo, this.cheekShellMat));
    }
    this.headGroup.add(this.leftCheekGroup);

    this.rightCheekGroup = new THREE.Group();
    this.rightCheekGroup.position.set(0.145, -0.045, 0.095);
    this.rightCheekGroup.scale.set(1.0, 0.9, 1.05);
    this.rightCheekGroup.add(new THREE.Mesh(cheekGeo, this.bellyMat));
    if (this.qualityProfile.accentFurShells) {
      this.rightCheekGroup.add(this.createInstancedFurShells(cheekGeo, this.cheekShellMat));
    }
    this.headGroup.add(this.rightCheekGroup);

    // --- 5. Glossy Clearcoat Eyes + Specular Catchlights + Happy Closed Arcs ---
    this.leftEyeOpen = this.createEye();
    this.leftEyeOpen.position.set(-0.105, 0.052, 0.155);
    this.leftEyeOpen.rotation.y = -0.34;
    this.headGroup.add(this.leftEyeOpen);

    this.rightEyeOpen = this.createEye();
    this.rightEyeOpen.position.set(0.105, 0.052, 0.155);
    this.rightEyeOpen.rotation.y = 0.34;
    this.headGroup.add(this.rightEyeOpen);

    const happyEyeMat = new THREE.MeshStandardMaterial({
      color: '#2B1F1B',
      roughness: 0.4,
    });
    const arcGeo = new THREE.TorusGeometry(0.028, 0.007, 8, 14, Math.PI);
    this.leftEyeHappy = new THREE.Mesh(arcGeo, happyEyeMat);
    this.leftEyeHappy.position.set(-0.108, 0.046, 0.168);
    this.leftEyeHappy.rotation.y = -0.34;
    this.leftEyeHappy.visible = false;
    this.headGroup.add(this.leftEyeHappy);

    this.rightEyeHappy = new THREE.Mesh(arcGeo, happyEyeMat);
    this.rightEyeHappy.position.set(0.108, 0.046, 0.168);
    this.rightEyeHappy.rotation.y = 0.34;
    this.rightEyeHappy.visible = false;
    this.headGroup.add(this.rightEyeHappy);

    // Roborovski signature white eyebrows
    const browMat = new THREE.MeshStandardMaterial({
      color: '#FFFDF8',
      roughness: 0.9,
    });
    const browGeo = new THREE.CapsuleGeometry(0.015, 0.032, 6, 8);
    this.leftEyebrow = new THREE.Mesh(browGeo, browMat);
    this.leftEyebrow.position.set(-0.095, 0.096, 0.15);
    this.leftEyebrow.rotation.set(0.2, -0.35, 1.3);
    this.headGroup.add(this.leftEyebrow);

    this.rightEyebrow = new THREE.Mesh(browGeo, browMat);
    this.rightEyebrow.position.set(0.095, 0.096, 0.15);
    this.rightEyebrow.rotation.set(0.2, 0.35, -1.3);
    this.headGroup.add(this.rightEyebrow);

    // --- 6. Velvety Rounded Ears with Pink Inner Cups ---
    this.leftEar = this.createEar(-1);
    this.leftEar.position.set(-0.135, 0.155, -0.01);
    this.headGroup.add(this.leftEar);

    this.rightEar = this.createEar(1);
    this.rightEar.position.set(0.135, 0.155, -0.01);
    this.headGroup.add(this.rightEar);

    // --- 7. Delicate Curved Whiskers (TubeGeometry) ---
    this.whiskerGroup = new THREE.Group();
    this.headGroup.add(this.whiskerGroup);
    const whiskerMat = new THREE.MeshStandardMaterial({
      color: '#F5EFE6',
      roughness: 0.35,
      metalness: 0.05,
    });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const yOff = -0.015 - i * 0.014;
        const zOff = 0.215 - i * 0.012;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.075, yOff, zOff),
          new THREE.Vector3(side * 0.18, yOff + 0.008 - i * 0.006, zOff + 0.025),
          new THREE.Vector3(side * 0.28, yOff - 0.018 - i * 0.008, zOff - 0.015),
        ]);
        const wGeo = new THREE.TubeGeometry(curve, segTier === 'low' ? 5 : 8, 0.0032, 5, false);
        const wMesh = new THREE.Mesh(wGeo, whiskerMat);
        this.whiskerGroup.add(wMesh);
      }
    }

    // --- 8. Tiny Articulated Pink Paws (front paws in chestGroup, hind paws in rumpGroup) ---
    const pawMat = new THREE.MeshStandardMaterial({
      color: '#E5B0A6',
      roughness: 0.62,
    });
    const pawGeo = new THREE.CapsuleGeometry(0.032, 0.045, 6, 10);
    const pawPositions: Array<[number, number, number]> = [
      [-0.125, 0.05, 0.16],
      [0.125, 0.05, 0.16],
      [-0.145, 0.05, -0.15],
      [0.145, 0.05, -0.15],
    ];
    this.paws = pawPositions.map(([x, y, z], idx) => {
      const paw = new THREE.Mesh(pawGeo, pawMat);
      paw.rotation.x = Math.PI / 2;
      paw.position.set(x, y, z);
      paw.castShadow = true;
      if (idx >= 2) {
        paw.scale.set(1.15, 1.25, 1.0);
        this.rumpGroup.add(paw);
      } else {
        this.chestGroup.add(paw);
      }
      return paw;
    });

    // --- 9. Stubby Fluffy Cotton Tail (with plush fur shells) ---
    const tailGeo = bakeFurGroomingAttributes(new THREE.SphereGeometry(0.058, tailSegs[0], tailSegs[1]), {
      baseLength: 0.85,
      sweepBack: 0.35,
      sweepDown: 0.1,
      kind: 'tail',
    });
    this.tailGroup = new THREE.Group();
    this.tailGroup.position.set(0, 0.17, -0.34);
    this.tailGroup.scale.set(0.95, 0.9, 1.15);
    const tailCore = new THREE.Mesh(tailGeo, this.bellyMat);
    tailCore.castShadow = true;
    this.tailGroup.add(tailCore);
    if (this.qualityProfile.accentFurShells) {
      this.tailGroup.add(this.createInstancedFurShells(tailGeo, this.tailShellMat));
    }
    this.rumpGroup.add(this.tailGroup);

    // --- 10. Simplified Invisible Hit Proxy for Care Mode Raycasting ---
    this.hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitProxy.position.set(0, 0.28, 0.05);
    this.hitProxy.userData = { role: 'hamster' };
    this.root.add(this.hitProxy);

    this.applyBreedVisuals(breedId);
  }

  private createFurUniforms(
    tile: number,
    combMapTex: THREE.DataTexture,
    pullInvR2: number
  ): FurShaderUniforms {
    return {
      uPullPos: { value: new THREE.Vector3(0, 10, 0) },
      uPullDisp: { value: new THREE.Vector3() },
      uPullInvR2: { value: pullInvR2 },
      uTime: { value: 0 },
      uFurLength: { value: 0.048 },
      uFurTile: { value: tile },
      uFurStrandMap: { value: this.furStrandTex },
      uCombMap: { value: combMapTex },
      uGravitySway: { value: new THREE.Vector3(0, -0.012, 0) },
      uTouchPos0: { value: new THREE.Vector3(0, 10, 0) },
      uTouchDisp0: { value: new THREE.Vector3() },
      uTouchStrength0: { value: 0 },
      uTouchPos1: { value: new THREE.Vector3(0, 10, 0) },
      uTouchDisp1: { value: new THREE.Vector3() },
      uTouchStrength1: { value: 0 },
      uTouchPos2: { value: new THREE.Vector3(0, 10, 0) },
      uTouchDisp2: { value: new THREE.Vector3() },
      uTouchStrength2: { value: 0 },
      uTouchPos3: { value: new THREE.Vector3(0, 10, 0) },
      uTouchDisp3: { value: new THREE.Vector3() },
      uTouchStrength3: { value: 0 },
    };
  }

  /**
   * Attaches the localized soft-body pull-squeeze vertex deformation to a base skin mesh.
   * Shares the EXACT same `uPullPos`, `uPullDisp`, `uPullInvR2` uniforms as its fur shells
   * so skin and fur always stretch and squeeze as one attached plush body.
   */
  private attachSkinPullShader(
    mat: THREE.MeshStandardMaterial,
    uniforms: SkinPullUniforms,
    cacheTag: string
  ): void {
    mat.customProgramCacheKey = () =>
      `hamster_skin_pull_${cacheTag}_${this.qualityProfile.usePhysicalMaterials ? 'phys' : 'std'}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPullPos = uniforms.uPullPos;
      shader.uniforms.uPullDisp = uniforms.uPullDisp;
      shader.uniforms.uPullInvR2 = uniforms.uPullInvR2;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          ${SKIN_PULL_GLSL}
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed += evalSkinPull(position, objectNormal, uPullPos, uPullDisp, uPullInvR2);
          `
        );
    };
  }

  private createInstancedShellMaterial(
    mapTex: THREE.Texture | null,
    solidColor: string | null,
    uniforms: FurShaderUniforms,
    cacheTag: string
  ): THREE.MeshStandardMaterial {
    const useAlphaToCov = this.qualityProfile.furAlphaToCoverage;
    const side = this.qualityProfile.furDoubleSided ? THREE.DoubleSide : THREE.FrontSide;
    const mat = this.qualityProfile.usePhysicalMaterials
      ? new THREE.MeshPhysicalMaterial({
          map: mapTex,
          color: solidColor ? new THREE.Color(solidColor) : new THREE.Color('#FFFFFF'),
          alphaTest: useAlphaToCov ? 0.02 : 0.22,
          alphaToCoverage: useAlphaToCov,
          transparent: false,
          side,
          roughness: 0.94,
          metalness: 0.0,
          sheen: 0.96,
          sheenRoughness: 0.58,
          sheenColor: new THREE.Color('#FFF6EA'),
        })
      : new THREE.MeshStandardMaterial({
          map: mapTex,
          color: solidColor ? new THREE.Color(solidColor) : new THREE.Color('#FFFFFF'),
          alphaTest: useAlphaToCov ? 0.02 : 0.22,
          alphaToCoverage: useAlphaToCov,
          transparent: false,
          side,
          roughness: 0.94,
          metalness: 0.0,
        });
    this.attachFurPhysicsShader(mat, uniforms, cacheTag);
    return mat;
  }

  /**
   * Builds a single InstancedMesh draw call for all N concentric fur shells,
   * attaching per-instance `aShellHeight` in (0..1].
   */
  private createInstancedFurShells(
    sourceGeo: THREE.BufferGeometry,
    mat: THREE.MeshStandardMaterial
  ): THREE.InstancedMesh {
    const instGeo = sourceGeo.clone();
    const heights = new Float32Array(this.shellCount);
    for (let s = 0; s < this.shellCount; s++) {
      heights[s] = (s + 1) / this.shellCount;
    }
    instGeo.setAttribute('aShellHeight', new THREE.InstancedBufferAttribute(heights, 1));

    const instMesh = new THREE.InstancedMesh(instGeo, mat, this.shellCount);
    for (let s = 0; s < this.shellCount; s++) {
      instMesh.setMatrixAt(s, _identityMatrix);
    }
    instMesh.instanceMatrix.needsUpdate = true;
    instMesh.frustumCulled = false;
    return instMesh;
  }

  /**
   * Extends MeshStandardMaterial/MeshPhysicalMaterial with coupled, strictly root-locked instanced fur physics:
   * 1. Deforms the base skin vertex identically via `evalSkinPull` (100% locked to body mesh).
   * 2. Extrudes shells from the deformed skin with `furOffset == 0` at root (`h = 0`).
   * 3. Projects comb-map, ruffle springs, and inertial sway strictly onto the local tangent
   *    plane with arc-length-preserving cantilever bending (`h` growth, `h^2` bend) so fur
   *    parts and ruffles naturally without ever floating off or sinking into the body.
   */
  private attachFurPhysicsShader(
    mat: THREE.MeshStandardMaterial,
    uniforms: FurShaderUniforms,
    cacheTag: string
  ): void {
    mat.customProgramCacheKey = () =>
      `hamster_inst_fur_v2_${cacheTag}_${this.qualityProfile.tier}_${this.isSoftwareGl ? 'sw' : 'hw'}`;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          ${SKIN_PULL_GLSL}
          attribute float aShellHeight;
          attribute float aFurLength;
          attribute vec3 aFurDir;
          attribute float aFurAO;
          uniform float uTime;
          uniform float uFurLength;
          uniform sampler2D uCombMap;
          uniform vec3 uGravitySway;
          uniform vec3 uTouchPos0;
          uniform vec3 uTouchDisp0;
          uniform float uTouchStrength0;
          uniform vec3 uTouchPos1;
          uniform vec3 uTouchDisp1;
          uniform float uTouchStrength1;
          uniform vec3 uTouchPos2;
          uniform vec3 uTouchDisp2;
          uniform float uTouchStrength2;
          uniform vec3 uTouchPos3;
          uniform vec3 uTouchDisp3;
          uniform float uTouchStrength3;
          varying float vShellHeight;
          varying float vFurTipAO;
          varying vec2 vFurUv;

          vec3 evalFurRuffle(vec3 localP, vec3 nrm, vec3 tPos, vec3 tDisp, float tStr) {
            if (tStr <= 0.001) return vec3(0.0);
            vec3 toVert = localP - tPos;
            float dist = length(toVert);
            float influence = exp(-dist * dist * 20.0) * tStr;
            if (influence <= 0.0005) return vec3(0.0);
            vec3 radial = dist > 0.001 ? normalize(toVert) : vec3(0.0, 1.0, 0.0);
            vec3 radialTan = radial - nrm * dot(radial, nrm);
            vec3 dispTan = tDisp - nrm * dot(tDisp, nrm);
            return (dispTan * 7.5 + radialTan * 0.42) * influence;
          }
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          // Stage 1: Identical coupled skin deformation so hair follicles stay glued to skin
          vec3 skinDelta = evalSkinPull(position, objectNormal, uPullPos, uPullDisp, uPullInvR2);
          transformed += skinDelta;

          // Stage 2: Root-locked, tangent-constrained, arc-length-preserving cantilever fur
          float h = aShellHeight;
          float h2 = h * h;
          vShellHeight = h;
          vFurUv = uv;

          // Gentle organic breathing flutter + inertial sway (tangent-projected)
          vec3 rawBreeze = vec3(
            sin(uTime * 3.1 + position.x * 16.0 + position.z * 14.0) * 0.045,
            0.0,
            cos(uTime * 2.7 + position.x * 12.0 + position.z * 15.0) * 0.032
          );
          vec3 swayRaw = uGravitySway * 10.0 + rawBreeze;
          vec3 swayTan = swayRaw - objectNormal * dot(swayRaw, objectNormal);

          // Dynamic 64x64 UV comb-map for lingering brushed/parted paths (tangent-projected)
          vec4 combSample = texture2D(uCombMap, uv);
          vec3 combRaw = combSample.rgb * 2.0 - 1.0;
          vec3 combTan = combRaw - objectNormal * dot(combRaw, objectNormal);
          float combFlat = combSample.a;

          // 4-slot interactive ruffle ripples (strictly tangent-projected)
          vec3 ruffleTan = vec3(0.0);
          ruffleTan += evalFurRuffle(position, objectNormal, uTouchPos0, uTouchDisp0, uTouchStrength0);
          ruffleTan += evalFurRuffle(position, objectNormal, uTouchPos1, uTouchDisp1, uTouchStrength1);
          ruffleTan += evalFurRuffle(position, objectNormal, uTouchPos2, uTouchDisp2, uTouchStrength2);
          ruffleTan += evalFurRuffle(position, objectNormal, uTouchPos3, uTouchDisp3, uTouchStrength3);

          vec3 totalBend = combTan * 0.72 + ruffleTan * 0.85 + swayTan * 0.55;
          float bendMag = length(totalBend);
          float maxBend = 0.92;
          if (bendMag > maxBend) {
            totalBend *= maxBend / bendMag;
            bendMag = maxBend;
          }

          float L = uFurLength * aFurLength;
          float normalScale = sqrt(max(0.28, 1.0 - bendMag * bendMag * 0.52)) * mix(1.0, 0.68, combFlat);
          vec3 growDir = normalize(mix(objectNormal, aFurDir, 0.25 + 0.55 * h));
          vec3 furOffset = growDir * (h * L * normalScale) + totalBend * (h2 * L * 1.15);

          // Safety guarantee: shells never invert or sink beneath the skin surface
          float outProj = dot(furOffset, objectNormal);
          float minOut = h * L * 0.16;
          if (outProj < minOut) {
            furOffset += objectNormal * (minOut - outProj);
          }

          transformed += furOffset;
          vFurTipAO = aFurAO * mix(0.72, 1.08, h) * mix(1.0, 0.88, combFlat * (1.0 - h));
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uFurStrandMap;
          uniform float uFurTile;
          varying float vShellHeight;
          varying float vFurTipAO;
          varying vec2 vFurUv;
          `
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 strand = texture2D(uFurStrandMap, vFurUv * uFurTile).rgb;
          float threshold = vShellHeight * 0.9;
          float strandVal = strand.r * (0.42 + 0.58 * strand.b);
          float coverage = smoothstep(threshold - 0.08, threshold + 0.12, strandVal);
          if (coverage < 0.025) discard;
          diffuseColor.a *= coverage;
          diffuseColor.rgb *= vFurTipAO * mix(0.86, 1.08, strand.g);
          `
        );
    };
  }

  private createTorsoGeometry(): THREE.BufferGeometry {
    // Sculpt from an upright SphereGeometry so v=1 sits on the dorsal back and v=0 on the belly,
    // aligning breed coat gradients (cinnamon saddle, flanks, cream belly) and fur UVs seamlessly.
    const segTier = this.qualityProfile.hamsterSegments;
    const torsoSegs: [number, number] =
      segTier === 'low' ? [20, 14] : segTier === 'medium' ? [28, 20] : [36, 26];
    const geo = new THREE.SphereGeometry(1, torsoSegs[0], torsoSegs[1]);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const t = (pz + 1) * 0.5; // 0 at rump -> 1 at chest
      const pearBias = 1.0 + 0.16 * Math.sin((1 - t) * Math.PI * 0.85);
      const ySculpt = py < 0 ? 0.92 : 1.03;
      pos.setXYZ(i, px * 0.265 * pearBias, py * 0.232 * pearBias * ySculpt, pz * 0.335);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  private createEye(): THREE.Group {
    const g = new THREE.Group();
    const eyeMat = this.qualityProfile.usePhysicalMaterials
      ? new THREE.MeshPhysicalMaterial({
          color: '#120D0B',
          roughness: 0.05,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          reflectivity: 1.0,
        })
      : new THREE.MeshStandardMaterial({
          color: '#120D0B',
          roughness: 0.08,
          metalness: 0.1,
        });
    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), eyeMat);
    g.add(eyeball);

    const glintMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), glintMat);
    glint1.position.set(-0.01, 0.014, 0.03);
    g.add(glint1);

    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), glintMat);
    glint2.position.set(0.011, -0.008, 0.031);
    g.add(glint2);

    return g;
  }

  private createEar(side: -1 | 1): THREE.Group {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 10), this.baseFurMat);
    outer.scale.set(0.88, 1.05, 0.42);
    outer.castShadow = true;
    ear.add(outer);

    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8), this.earInnerMat);
    inner.scale.set(0.82, 0.96, 0.34);
    inner.position.set(0, -0.004, 0.014);
    ear.add(inner);

    ear.rotation.set(-0.18, side * 0.28, side * -0.34);
    return ear;
  }

  public applyBreedVisuals(breedId: HamsterBreedId): void {
    this.breedId = breedId;
    const spec = HAMSTER_BREEDS[breedId];

    const newCoat = createBreedCoatTexture(
      spec,
      this.maxAnisotropy,
      this.qualityProfile.textureScale
    );
    this.currentCoatTex.dispose();
    this.currentCoatTex = newCoat;

    this.baseFurMat.map = newCoat;
    this.baseFurMat.needsUpdate = true;
    this.torsoSkinMat.map = newCoat;
    this.torsoSkinMat.needsUpdate = true;
    this.headSkinMat.map = newCoat;
    this.headSkinMat.needsUpdate = true;
    this.torsoShellMat.map = newCoat;
    this.torsoShellMat.needsUpdate = true;
    this.headShellMat.map = newCoat;
    this.headShellMat.needsUpdate = true;

    this.bellyMat.color.set(spec.bellyColor);
    this.bellySkinMat.color.set(spec.bellyColor);
    this.bellyShellMat.color.set(spec.bellyColor);
    this.cheekShellMat.color.set(spec.bellyColor);
    this.tailShellMat.color.set(spec.bellyColor);
    this.earInnerMat.color.set(spec.earInnerColor);

    const showBrows = Boolean(spec.eyebrowColor);
    this.leftEyebrow.visible = showBrows;
    this.rightEyebrow.visible = showBrows;

    this.root.scale.set(spec.scale * spec.chubbiness, spec.scale, spec.scale);
  }

  private resolveRegion(hitMesh?: THREE.Object3D): FurRegion {
    const r = hitMesh?.userData?.region;
    if (r === 'head') return 'head';
    if (r === 'belly') return 'belly';
    return 'torso';
  }

  private getPullSpringForRegion(region: FurRegion): SoftBodyPullSpring {
    if (region === 'head') return this.headPullSpring;
    if (region === 'belly') return this.bellyPullSpring;
    return this.torsoPullSpring;
  }

  private getFurSpringsForRegion(region: FurRegion): FurTouchSpring[] {
    if (region === 'head') return this.headFurSprings;
    if (region === 'belly') return this.bellyFurSprings;
    return this.torsoFurSprings;
  }

  private getCombMapForRegion(region: FurRegion): FurCombMap {
    if (region === 'head') return this.headCombMap;
    if (region === 'belly') return this.bellyCombMap;
    return this.torsoCombMap;
  }

  private nextSpringIndexForRegion(region: FurRegion): number {
    if (region === 'head') {
      const idx = this.nextHeadSpringIdx;
      this.nextHeadSpringIdx = (idx + 1) % this.headFurSprings.length;
      return idx;
    }
    if (region === 'belly') {
      const idx = this.nextBellySpringIdx;
      this.nextBellySpringIdx = (idx + 1) % this.bellyFurSprings.length;
      return idx;
    }
    const idx = this.nextTorsoSpringIdx;
    this.nextTorsoSpringIdx = (idx + 1) % this.torsoFurSprings.length;
    return idx;
  }

  /**
   * Real-time 3D fur-ruffling / brushing impulse at an exact world-space contact point.
   * Used on mouse hover so gliding across the coat parts & combs the fur tangentially
   * WITHOUT squashing or detaching the body!
   */
  public applyFurTouch(
    worldPoint: THREE.Vector3,
    worldVelocity: THREE.Vector3,
    hitMesh?: THREE.Object3D,
    intensity = 1.0,
    hitUv?: THREE.Vector2
  ): void {
    const region = this.resolveRegion(hitMesh);
    const targetObj = hitMesh ?? this.furTouchTargets[0] ?? this.rumpGroup;
    _localPoint.copy(worldPoint);
    targetObj.worldToLocal(_localPoint);

    targetObj.getWorldQuaternion(_invQuat).invert();
    _localVel.copy(worldVelocity).applyQuaternion(_invQuat);
    const velMag = _localVel.length();
    if (velMag > 0.001) {
      _localVel.multiplyScalar(Math.min(0.11, velMag * 0.055) / velMag);
    }

    // Paint lingering directional brush path into the region's 64x64 UV comb-map
    if (hitUv) {
      const combMap = this.getCombMapForRegion(region);
      combMap.applyBrush(
        hitUv.x,
        hitUv.y,
        _localVel.x,
        _localVel.y,
        _localVel.z,
        intensity,
        region === 'head' ? 0.16 : 0.13
      );
    }

    const pool = this.getFurSpringsForRegion(region);
    let slot = pool.find(
      (s) => s.strength > 0.12 && s.pos.distanceToSquared(_localPoint) < 0.018
    );
    if (!slot) {
      slot = pool[this.nextSpringIndexForRegion(region)];
      slot.pos.copy(_localPoint);
      slot.disp.set(0, 0, 0);
      slot.vel.set(0, 0, 0);
    } else {
      slot.pos.lerp(_localPoint, 0.55);
    }

    slot.vel.addScaledVector(_localVel, 14.0 * intensity);
    slot.strength = Math.min(1.25, slot.strength + 0.72 * intensity);
    slot.targetStrength = 0;

    // Gentle sensory pleasure response (happy eyes + subtle ear twitch, NO pancake squashing!)
    this.earFlopVel = THREE.MathUtils.clamp(this.earFlopVel + 1.6 * intensity, -6, 6);
    this.happyEyeTimer = Math.max(this.happyEyeTimer, 1.35);
    this.petGlowTimer = Math.max(this.petGlowTimer, 1.0);
    this.groomTimer = 0;
  }

  /**
   * Begins a safe elastic pull-squeeze grab at an exact surface point on the hamster's body.
   * Both the base skin mesh and its attached instanced fur shells deform identically.
   */
  public startPullSqueeze(
    worldPoint: THREE.Vector3,
    worldNormal: THREE.Vector3,
    hitMesh: THREE.Object3D
  ): void {
    const region = this.resolveRegion(hitMesh);
    this.activePullMesh = hitMesh;
    this.activePullRegion = region;

    _localPoint.copy(worldPoint);
    hitMesh.worldToLocal(_localPoint);

    hitMesh.getWorldQuaternion(_invQuat).invert();
    _localNormal.copy(worldNormal).applyQuaternion(_invQuat).normalize();

    this.getPullSpringForRegion(region).startGrab(_localPoint, _localNormal);
    this.earFlopVel = THREE.MathUtils.clamp(this.earFlopVel + 2.8, -7, 7);
    this.happyEyeTimer = Math.max(this.happyEyeTimer, 1.8);
    this.petGlowTimer = Math.max(this.petGlowTimer, 1.4);
    this.groomTimer = 0;
  }

  /**
   * Updates the active safe pull-squeeze target from a world-space drag vector.
   * Pulling outward stretches the plush skin+fur gently; pushing inward squishes/dimples it.
   */
  public updatePullSqueeze(worldDelta: THREE.Vector3): void {
    if (!this.activePullMesh || !this.activePullRegion) return;

    // Transform world drag delta into the grabbed mesh's local space (accounting for scale & rotation)
    this.activePullMesh.updateWorldMatrix(true, false);
    _invMat.copy(this.activePullMesh.matrixWorld).invert();
    _localVel.copy(worldDelta).transformDirection(_invMat);
    // Preserve world-to-local scale factor so drag distance feels 1:1 in world space
    const worldScale = this.activePullMesh.getWorldScale(_pos);
    const avgScale = Math.max(0.05, (worldScale.x + worldScale.y + worldScale.z) / 3);
    _localVel.copy(worldDelta).applyQuaternion(
      this.activePullMesh.getWorldQuaternion(_invQuat).invert()
    ).divideScalar(avgScale);

    const spring = this.getPullSpringForRegion(this.activePullRegion);
    spring.updateGrabDelta(_localVel);

    // Subtle sympathetic whole-body lean toward the pull (gentle, never squashing flat)
    this.root.getWorldQuaternion(_invQuat).invert();
    _dir.copy(worldDelta).applyQuaternion(_invQuat);
    this.tiltZVel = THREE.MathUtils.clamp(this.tiltZVel - _dir.x * 1.4, -3.5, 3.5);
    this.tiltXVel = THREE.MathUtils.clamp(this.tiltXVel + _dir.z * 1.1, -3.0, 3.0);

    this.happyEyeTimer = Math.max(this.happyEyeTimer, 1.6);
    this.petGlowTimer = Math.max(this.petGlowTimer, 1.2);
    this.groomTimer = 0;
  }

  /**
   * Releases the active pull-squeeze grab so the plush skin & fur boing back elastically.
   */
  public endPullSqueeze(): void {
    if (!this.activePullRegion) return;
    const spring = this.getPullSpringForRegion(this.activePullRegion);
    const ratio = Math.abs(spring.getSignedNormalRatio());
    spring.endGrab();
    this.activePullMesh = null;
    this.activePullRegion = null;

    // Playful plush rebound jiggle & ear wiggle on release
    this.earFlopVel += 4.2 + ratio * 3.5;
    this.rumpJiggleVelY += 1.2 + ratio * 1.4;
    this.happyEyeTimer = Math.max(this.happyEyeTimer, 1.8);
    this.petGlowTimer = Math.max(this.petGlowTimer, 1.4);
  }

  /**
   * Quick tap on the hamster: localized plush pat dimple + gentle tangent fur ripple.
   */
  public applyGentlePat(
    worldPoint: THREE.Vector3,
    worldNormal: THREE.Vector3,
    hitMesh: THREE.Object3D,
    hitUv?: THREE.Vector2
  ): void {
    const region = this.resolveRegion(hitMesh);
    _localPoint.copy(worldPoint);
    hitMesh.worldToLocal(_localPoint);
    hitMesh.getWorldQuaternion(_invQuat).invert();
    _localNormal.copy(worldNormal).applyQuaternion(_invQuat).normalize();

    this.getPullSpringForRegion(region).applyGentlePat(_localPoint, _localNormal, 0.72);
    _localVel.set(0.25, 0.1, -0.25);
    this.applyFurTouch(worldPoint, _localVel, hitMesh, 0.85, hitUv);
    this.earFlopVel += 4.5;
    this.rumpJiggleVelY -= 1.1;
  }

  /**
   * Ruffle all fur cheerfully (e.g., Ruffle Fur button in Hug Mode).
   * Keeps fur 100% attached to the body with tangent-only comb swirls + a happy fluff shake!
   */
  public triggerFullFurRuffle(): void {
    const torsoSpots: Array<[number, number, number]> = [
      [0, 0.16, 0.08],
      [-0.14, 0.12, -0.04],
      [0.14, 0.12, -0.04],
      [0, 0.18, -0.14],
    ];
    const headSpots: Array<[number, number, number]> = [
      [0, 0.12, 0.05],
      [-0.11, 0.04, 0.04],
      [0.11, 0.04, 0.04],
      [0, 0.16, -0.06],
    ];
    torsoSpots.forEach(([x, y, z], i) => {
      const s = this.torsoFurSprings[i];
      s.pos.set(x, y, z);
      s.vel.set((Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.3);
      s.strength = 1.15;
      s.targetStrength = 0;
    });
    headSpots.forEach(([x, y, z], i) => {
      const s = this.headFurSprings[i];
      s.pos.set(x, y, z);
      s.vel.set((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.1);
      s.strength = 1.1;
      s.targetStrength = 0;
    });
    this.torsoCombMap.ruffleAll();
    this.bellyCombMap.ruffleAll();
    this.headCombMap.ruffleAll();

    // Cheerful fluff-shake wiggle (no heavy vertical squash!)
    this.tiltZVel += (Math.random() < 0.5 ? -1 : 1) * 4.2;
    this.rumpJiggleVelY -= 1.4;
    this.earFlopVel += 7.5;
    this.happyEyeTimer = 1.9;
    this.petGlowTimer = 1.5;
    this.groomTimer = 0;
  }

  /**
   * Playful joyful "popcorn" mini-hop with stretch on takeoff and plush jiggle on landing.
   */
  public triggerHappyHop(strength = 1.0): void {
    if (this.hopY > 0.02) return;
    this.hopVel = 2.05 * THREE.MathUtils.clamp(strength, 0.6, 1.35);
    this.squishVel += 3.8 * strength;
    this.earFlopVel -= 7.5 * strength;
    this.happyEyeTimer = Math.max(this.happyEyeTimer, 1.5);
    this.groomTimer = 0;
  }

  public applyPetImpulse(strokeDirX = 0, strokeDirZ = 0, intensity = 1): void {
    // Gentle, joyful bounce (toned down so petting never pancakes the hamster)
    this.squishVel -= 1.8 * intensity;
    this.rumpJiggleVelY -= 1.5 * intensity;
    this.tiltZVel += THREE.MathUtils.clamp(-strokeDirX * 5, -3.5, 3.5);
    this.tiltXVel += THREE.MathUtils.clamp(strokeDirZ * 4, -3, 3);
    this.earFlopVel += 6.5 * intensity;
    this.happyEyeTimer = 1.65;
    this.petGlowTimer = 1.2;
    this.groomTimer = 0;
  }

  public triggerCheekPuff(amount: number, asymmetry = 0): void {
    const base = THREE.MathUtils.clamp(amount, 0, 1);
    const asym = THREE.MathUtils.clamp(asymmetry, -1, 1);
    const leftScale = 1 - Math.max(0, asym) * 0.55;
    const rightScale = 1 - Math.max(0, -asym) * 0.55;
    this.cheekTargetLeft = THREE.MathUtils.clamp(base * leftScale, 0, 1.15);
    this.cheekTargetRight = THREE.MathUtils.clamp(base * rightScale, 0, 1.15);
  }

  /**
   * Gradually melts the hamster into a cozy "pancake" squish when gently petted or relaxed.
   */
  public addRelaxation(amount: number): void {
    this.pancakeTarget = THREE.MathUtils.clamp(this.pancakeTarget + amount, 0, 1);
  }

  public resetRelaxation(): void {
    this.pancakeTarget = 0;
  }

  public getPancakeAmount(): number {
    return this.pancakeAmount;
  }

  public getCheekPuffLevel(): number {
    return Math.max(this.cheekPuffLeft, this.cheekPuffRight);
  }

  private solveSpringPool(pool: FurTouchSpring[], safeDt: number): void {
    const kFur = 68;
    const dFur = 6.8;
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      s.vel.x += (-kFur * s.disp.x - dFur * s.vel.x) * safeDt;
      s.vel.y += (-kFur * s.disp.y - dFur * s.vel.y) * safeDt;
      s.vel.z += (-kFur * s.disp.z - dFur * s.vel.z) * safeDt;
      s.disp.addScaledVector(s.vel, safeDt);
      if (s.disp.lengthSq() > 0.018) {
        s.disp.setLength(0.134);
      }
      s.strength = THREE.MathUtils.damp(s.strength, s.targetStrength, 1.35, safeDt);
    }
  }

  private syncFurUniforms(
    u: FurShaderUniforms,
    pool: FurTouchSpring[] | null,
    pullSpring: SoftBodyPullSpring | null,
    furLen: number
  ): void {
    u.uTime.value = this.phase;
    u.uFurLength.value = furLen;
    u.uGravitySway.value.copy(this.bodyInertialSway);

    if (pullSpring) {
      u.uPullPos.value.copy(pullSpring.grabPos);
      u.uPullDisp.value.copy(pullSpring.disp);
      u.uPullInvR2.value = pullSpring.invRadiusSq;
    }

    if (pool) {
      u.uTouchPos0.value.copy(pool[0].pos);
      u.uTouchDisp0.value.copy(pool[0].disp);
      u.uTouchStrength0.value = pool[0].strength;

      u.uTouchPos1.value.copy(pool[1].pos);
      u.uTouchDisp1.value.copy(pool[1].disp);
      u.uTouchStrength1.value = pool[1].strength;

      u.uTouchPos2.value.copy(pool[2].pos);
      u.uTouchDisp2.value.copy(pool[2].disp);
      u.uTouchStrength2.value = pool[2].strength;

      u.uTouchPos3.value.copy(pool[3].pos);
      u.uTouchDisp3.value.copy(pool[3].disp);
      u.uTouchStrength3.value = pool[3].strength;
    }
  }

  public update(dt: number, pose: HamsterPose, moveSpeed = 0, wheelRpm = 0): void {
    const safeDt = Math.min(dt, 0.05);
    this.phase += safeDt;

    // --- Playful hop physics (parabolic bounce + plush landing squish) ---
    if (this.hopY > 0 || this.hopVel > 0) {
      this.hopVel -= 14.5 * safeDt;
      this.hopY += this.hopVel * safeDt;
      if (this.hopY <= 0) {
        this.hopY = 0;
        this.hopVel = 0;
        this.squishVel -= 4.2;
        this.rumpJiggleVelY -= 3.6;
        this.earFlopVel += 8.0;
      }
    }

    // --- Contact shadow fades out in Hug Mode (including while hand-feeding lifted) and shrinks subtly during happy hops ---
    const isLiftedInHug = pose === 'hug' || this.root.position.y > 0.75;
    const shadowMat = this.shadowPlane.material as THREE.MeshBasicMaterial;
    const hopShadowFactor = THREE.MathUtils.clamp(1 - this.hopY * 2.2, 0.45, 1);
    const targetShadowOp = isLiftedInHug ? 0.0 : 0.48 * hopShadowFactor;
    shadowMat.opacity = THREE.MathUtils.damp(shadowMat.opacity, targetShadowOp, 9, safeDt);
    this.shadowPlane.scale.setScalar(0.84 + 0.16 * hopShadowFactor);

    // Slightly fluffier plush fur length when inspecting close-up in Hug Mode
    this.furLengthMultiplier = THREE.MathUtils.damp(
      this.furLengthMultiplier,
      isLiftedInHug ? 1.32 : 1.0,
      6,
      safeDt
    );

    // --- Real-time linear + angular inertial sway from movement & turning ---
    this.root.getWorldPosition(_worldPos);
    const curYaw = this.root.rotation.y;
    let yawVel = 0;
    if (this.hasPrevTransform) {
      _localVel.subVectors(_worldPos, this.prevWorldPos).divideScalar(Math.max(0.008, safeDt));
      if (_localVel.lengthSq() > 36) _localVel.set(0, 0, 0);
      yawVel = THREE.MathUtils.clamp(
        wrapAngleDelta(curYaw - this.prevYaw) / Math.max(0.008, safeDt),
        -7,
        7
      );
    } else {
      _localVel.set(0, 0, 0);
      this.hasPrevTransform = true;
    }
    this.prevWorldPos.copy(_worldPos);
    this.prevYaw = curYaw;

    this.root.getWorldQuaternion(_invQuat).invert();
    _localVel.applyQuaternion(_invQuat);

    // Spine S-curve bend spring driven by turning yaw velocity
    const targetSpineBend = THREE.MathUtils.clamp(yawVel * 0.095, -0.38, 0.38);
    const kSpine = 82;
    const dSpine = 8.8;
    this.spineBendVel += (kSpine * (targetSpineBend - this.spineBendPos) - dSpine * this.spineBendVel) * safeDt;
    this.spineBendPos += this.spineBendVel * safeDt;

    // Gravity + opposite of body linear & angular acceleration pulls outer fur tips
    const targetSwayX = THREE.MathUtils.clamp(
      -_localVel.x * 0.012 - yawVel * 0.0055 + this.tiltZPos * 0.014,
      -0.036,
      0.036
    );
    const targetSwayY = THREE.MathUtils.clamp(
      -0.012 - (_localVel.y + this.hopVel) * 0.012 - this.squishVel * 0.004,
      -0.04,
      0.028
    );
    const targetSwayZ = THREE.MathUtils.clamp(
      -_localVel.z * 0.015 - this.tiltXPos * 0.014 - wheelRpm * 0.014,
      -0.038,
      0.035
    );

    const kSway = 55;
    const dSway = 7.5;
    this.bodyInertialVel.x += (kSway * (targetSwayX - this.bodyInertialSway.x) - dSway * this.bodyInertialVel.x) * safeDt;
    this.bodyInertialVel.y += (kSway * (targetSwayY - this.bodyInertialSway.y) - dSway * this.bodyInertialVel.y) * safeDt;
    this.bodyInertialVel.z += (kSway * (targetSwayZ - this.bodyInertialSway.z) - dSway * this.bodyInertialVel.z) * safeDt;
    this.bodyInertialSway.addScaledVector(this.bodyInertialVel, safeDt);

    // Solve all region ruffle spring pools, pull-squeeze springs, UV comb maps & push uniforms
    this.solveSpringPool(this.torsoFurSprings, safeDt);
    this.solveSpringPool(this.bellyFurSprings, safeDt);
    this.solveSpringPool(this.headFurSprings, safeDt);
    this.torsoPullSpring.step(safeDt);
    this.bellyPullSpring.step(safeDt);
    this.headPullSpring.step(safeDt);
    this.torsoCombMap.update(safeDt);
    this.bellyCombMap.update(safeDt);
    this.headCombMap.update(safeDt);

    const furLen = 0.048 * this.furLengthMultiplier;
    this.syncFurUniforms(this.torsoUniforms, this.torsoFurSprings, this.torsoPullSpring, furLen);
    this.syncFurUniforms(this.bellyUniforms, this.bellyFurSprings, this.bellyPullSpring, furLen);
    this.syncFurUniforms(this.headUniforms, this.headFurSprings, this.headPullSpring, furLen);
    this.syncFurUniforms(this.accentUniforms, null, null, furLen);

    // --- Second-order spring-damper body, ear & plump rump jiggle solvers ---
    const kSquish = 115;
    const dSquish = 11;
    this.squishVel += (-kSquish * this.squishPos - dSquish * this.squishVel) * safeDt;
    this.squishPos += this.squishVel * safeDt;

    const kTilt = 90;
    const dTilt = 9.5;
    this.tiltXVel += (-kTilt * this.tiltXPos - dTilt * this.tiltXVel) * safeDt;
    this.tiltXPos += this.tiltXVel * safeDt;
    this.tiltZVel += (-kTilt * this.tiltZPos - dTilt * this.tiltZVel) * safeDt;
    this.tiltZPos += this.tiltZVel * safeDt;

    const kEar = 130;
    const dEar = 10;
    this.earFlopVel += (-kEar * this.earFlopPos - dEar * this.earFlopVel) * safeDt;
    this.earFlopPos += this.earFlopVel * safeDt;

    const kJiggle = 95;
    const dJiggle = 7.2;
    this.rumpJiggleVelY += (-kJiggle * this.rumpJiggleY - dJiggle * this.rumpJiggleVelY) * safeDt;
    this.rumpJiggleY += this.rumpJiggleVelY * safeDt;

    this.cheekPuffLeft = THREE.MathUtils.damp(this.cheekPuffLeft, this.cheekTargetLeft, 5, safeDt);
    this.cheekPuffRight = THREE.MathUtils.damp(this.cheekPuffRight, this.cheekTargetRight, 5, safeDt);
    const leftCheekScale = 1 + this.cheekPuffLeft * 0.44;
    const rightCheekScale = 1 + this.cheekPuffRight * 0.44;
    this.leftCheekGroup.scale.set(leftCheekScale, 0.9 * leftCheekScale, 1.05 * leftCheekScale);
    this.rightCheekGroup.scale.set(rightCheekScale, 0.9 * rightCheekScale, 1.05 * rightCheekScale);

    // Pancake / "liquid hamster" relaxation squish (floor lounge or sustained Hug petting)
    if (pose === 'pancake') {
      this.pancakeTarget = 1.0;
    } else if (pose === 'hug') {
      this.pancakeTarget *= Math.exp(-0.14 * safeDt);
    } else {
      this.pancakeTarget = 0;
    }
    const pancakeCap = pose === 'hug' ? 0.72 : 1.0;
    this.pancakeAmount = THREE.MathUtils.damp(
      this.pancakeAmount,
      Math.min(this.pancakeTarget, pancakeCap),
      pose === 'pancake' || pose === 'hug' ? 2.4 : 7.5,
      safeDt
    );

    // Occasional playful face-grooming micro-behavior during calm idle
    if (pose === 'idle' && this.petGlowTimer <= 0 && this.hopY <= 0.001) {
      if (this.groomTimer > 0) {
        this.groomTimer = Math.max(0, this.groomTimer - safeDt);
      } else {
        this.idleGroomCooldown -= safeDt;
        if (this.idleGroomCooldown <= 0) {
          this.groomTimer = 2.4;
          this.idleGroomCooldown = 8.5 + Math.random() * 6.5;
        }
      }
    } else {
      this.groomTimer = 0;
    }

    // Breathing rhythm
    const breathRate =
      pose === 'sleep' || pose === 'pancake'
        ? 2.1
        : pose === 'wheel_run'
          ? 11.0
          : pose === 'hug'
            ? 3.1
            : pose === 'meerkat'
              ? 6.4
              : 4.2;
    const breathAmp =
      pose === 'sleep' || pose === 'pancake'
        ? 0.042
        : pose === 'hug'
          ? 0.032
          : 0.022;
    const breath = Math.sin(this.phase * breathRate) * breathAmp;

    const sq = THREE.MathUtils.clamp(this.squishPos, -0.32, 0.25);
    const scaleY = 1 + sq + breath;
    const scaleXZ = 1 / Math.sqrt(Math.max(0.65, scaleY));

    // Pose-specific body kinematics & smooth phase-accumulated gait
    let targetBodyPitch = 0;
    let targetBodyY = 0;
    let targetHeadPitch = 0;
    let targetHeadYaw = Math.sin(this.phase * 1.15) * 0.08 + this.spineBendPos * 0.65;
    let targetHeadZ = 0.23;
    let targetSpineStretchZ = 1.0;
    let targetRumpYaw = -this.spineBendPos * 0.55;
    let targetChestYaw = this.spineBendPos * 0.32;
    let targetBodyRoll = 0;

    if (pose === 'hug') {
      targetBodyY = Math.sin(this.phase * 2.1) * 0.025;
      targetBodyPitch = -0.22 * (1 - this.pancakeAmount * 0.55);
      targetHeadPitch = 0.14 + Math.sin(this.phase * 1.9) * 0.05;
      targetHeadYaw = Math.sin(this.phase * 1.1) * 0.14;
      const pawL = 10;
      this.paws[0].position.set(
        THREE.MathUtils.damp(this.paws[0].position.x, -0.095 - this.pancakeAmount * 0.03, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.y, 0.13 - this.pancakeAmount * 0.06 + Math.sin(this.phase * 3.5) * 0.008, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.z, 0.23, pawL, safeDt)
      );
      this.paws[1].position.set(
        THREE.MathUtils.damp(this.paws[1].position.x, 0.095 + this.pancakeAmount * 0.03, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.y, 0.13 - this.pancakeAmount * 0.06 - Math.sin(this.phase * 3.5) * 0.008, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.z, 0.23, pawL, safeDt)
      );
      this.paws[2].position.set(
        THREE.MathUtils.damp(this.paws[2].position.x, -0.12 - this.pancakeAmount * 0.03, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.y, 0.04, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.z, -0.12, pawL, safeDt)
      );
      this.paws[3].position.set(
        THREE.MathUtils.damp(this.paws[3].position.x, 0.12 + this.pancakeAmount * 0.03, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.y, 0.04, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.z, -0.12, pawL, safeDt)
      );
      this.paws.forEach((p) => {
        p.rotation.x = THREE.MathUtils.damp(p.rotation.x, Math.PI / 2, pawL, safeDt);
      });
    } else if (pose === 'walk') {
      // Accumulated walk cycle avoids phase snapping when speed ramps up/down
      const strideRate = 10.5 + THREE.MathUtils.clamp(moveSpeed, 0.2, 2.2) * 11.5;
      this.walkCycle += safeDt * strideRate;
      const w = this.walkCycle;

      targetBodyY = Math.abs(Math.sin(w)) * 0.034;
      targetBodyPitch = Math.sin(w * 2) * 0.045;
      targetBodyRoll = Math.sin(w) * 0.055 - this.spineBendPos * 0.18;
      // Subtle inchworm scurry stretch & curious sniff-forward head lean
      targetSpineStretchZ = 1.0 + Math.sin(w * 2) * 0.042;
      targetHeadZ = 0.245 + Math.sin(w * 2) * 0.012;
      targetHeadPitch = 0.04 + Math.sin(w * 2 + 0.5) * 0.03;

      this.paws[0].position.set(-0.125, 0.05 + Math.max(0, Math.cos(w)) * 0.028, 0.16 + Math.sin(w) * 0.068);
      this.paws[1].position.set(0.125, 0.05 + Math.max(0, -Math.cos(w)) * 0.028, 0.16 - Math.sin(w) * 0.068);
      this.paws[2].position.set(-0.145, 0.05 + Math.max(0, -Math.cos(w)) * 0.028, -0.15 - Math.sin(w) * 0.072);
      this.paws[3].position.set(0.145, 0.05 + Math.max(0, Math.cos(w)) * 0.028, -0.15 + Math.sin(w) * 0.072);

      this.paws[0].rotation.x = Math.PI / 2 + Math.cos(w) * 0.36;
      this.paws[1].rotation.x = Math.PI / 2 - Math.cos(w) * 0.36;
      this.paws[2].rotation.x = Math.PI / 2 - Math.cos(w) * 0.42;
      this.paws[3].rotation.x = Math.PI / 2 + Math.cos(w) * 0.42;
    } else if (pose === 'wheel_run') {
      const runFreq = 13 + wheelRpm * 15;
      this.walkCycle += safeDt * runFreq;
      const w = this.walkCycle;

      targetBodyY = Math.abs(Math.sin(w)) * 0.038;
      targetBodyPitch = -0.06 + Math.sin(w * 2) * 0.045;
      targetBodyRoll = Math.sin(w) * 0.045;
      targetSpineStretchZ = 1.0 + Math.sin(w * 2) * 0.06;
      targetHeadPitch = 0.05;
      targetHeadZ = 0.25;

      this.paws[0].position.set(-0.125, 0.05 + Math.max(0, Math.cos(w)) * 0.04, 0.16 + Math.sin(w) * 0.09);
      this.paws[1].position.set(0.125, 0.05 + Math.max(0, -Math.cos(w)) * 0.04, 0.16 - Math.sin(w) * 0.09);
      this.paws[2].position.set(-0.145, 0.05 + Math.max(0, -Math.cos(w)) * 0.04, -0.15 - Math.sin(w) * 0.09);
      this.paws[3].position.set(0.145, 0.05 + Math.max(0, Math.cos(w)) * 0.04, -0.15 + Math.sin(w) * 0.09);

      this.paws[0].rotation.x = Math.PI / 2 + Math.cos(w) * 0.48;
      this.paws[1].rotation.x = Math.PI / 2 - Math.cos(w) * 0.48;
      this.paws[2].rotation.x = Math.PI / 2 - Math.cos(w) * 0.52;
      this.paws[3].rotation.x = Math.PI / 2 + Math.cos(w) * 0.52;
    } else if (pose === 'eat') {
      targetBodyPitch = -0.34;
      targetBodyY = 0.04;
      targetHeadPitch = 0.24 + Math.sin(this.phase * 18) * 0.065;
      targetHeadYaw = Math.sin(this.phase * 7) * 0.05;
      this.paws[0].position.set(-0.085, 0.16 + Math.sin(this.phase * 18) * 0.015, 0.25);
      this.paws[1].position.set(0.085, 0.16 - Math.sin(this.phase * 18) * 0.015, 0.25);
      this.paws[2].position.set(-0.145, 0.05, -0.15);
      this.paws[3].position.set(0.145, 0.05, -0.15);
      this.paws.forEach((p) => {
        p.rotation.x = THREE.MathUtils.damp(p.rotation.x, Math.PI / 2, 12, safeDt);
      });
    } else if (pose === 'drink') {
      targetBodyPitch = -0.22;
      targetHeadPitch = -0.25 + Math.sin(this.phase * 12) * 0.06;
      this.paws[0].position.set(-0.1, 0.12, 0.2);
      this.paws[1].position.set(0.1, 0.12, 0.2);
    } else if (pose === 'sleep') {
      // Cozy curled-up C-shape nap
      targetBodyY = -0.025;
      targetBodyPitch = 0.08;
      targetHeadPitch = 0.36;
      targetHeadYaw = 0.42;
      targetRumpYaw = -0.22;
      targetChestYaw = 0.16;
      targetHeadZ = 0.185;
      this.paws[0].position.set(-0.11, 0.04, 0.12);
      this.paws[1].position.set(0.11, 0.04, 0.12);
      this.paws[2].position.set(-0.13, 0.04, -0.13);
      this.paws[3].position.set(0.13, 0.04, -0.13);
    } else if (pose === 'sick') {
      // Unwell crouched posture with gentle shiver and droopy head
      targetBodyY = -0.022;
      targetBodyPitch = 0.14;
      targetBodyRoll = Math.sin(this.phase * 15) * 0.04;
      targetHeadPitch = 0.32 + Math.sin(this.phase * 2.4) * 0.04;
      targetHeadYaw = Math.sin(this.phase * 1.4) * 0.09;
      targetHeadZ = 0.2;
      this.paws[0].position.set(-0.11, 0.04, 0.13);
      this.paws[1].position.set(0.11, 0.04, 0.13);
      this.paws[2].position.set(-0.135, 0.04, -0.13);
      this.paws[3].position.set(0.135, 0.04, -0.13);
    } else if (pose === 'pancake') {
      // "Liquid hamster" relaxed splat: flat, wide, paws splayed, blissed-out
      targetBodyY = -0.048 * this.pancakeAmount;
      targetBodyPitch = 0.04;
      targetHeadPitch = 0.12;
      targetHeadYaw = Math.sin(this.phase * 0.7) * 0.06;
      targetHeadZ = 0.245;
      const pawL = 6;
      this.paws[0].position.set(
        THREE.MathUtils.damp(this.paws[0].position.x, -0.155, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.y, 0.032, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.z, 0.22, pawL, safeDt)
      );
      this.paws[1].position.set(
        THREE.MathUtils.damp(this.paws[1].position.x, 0.155, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.y, 0.032, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.z, 0.22, pawL, safeDt)
      );
      this.paws[2].position.set(
        THREE.MathUtils.damp(this.paws[2].position.x, -0.175, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.y, 0.032, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.z, -0.19, pawL, safeDt)
      );
      this.paws[3].position.set(
        THREE.MathUtils.damp(this.paws[3].position.x, 0.175, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.y, 0.032, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.z, -0.19, pawL, safeDt)
      );
      this.paws.forEach((p) => {
        p.rotation.x = THREE.MathUtils.damp(p.rotation.x, Math.PI / 2, pawL, safeDt);
      });
    } else if (pose === 'meerkat') {
      // Alert upright statue freeze: standing on hind legs, paws tucked, ears perked
      targetBodyPitch = -0.56;
      targetBodyY = 0.095;
      targetHeadPitch = 0.38;
      targetHeadYaw = Math.sin(this.phase * 1.4) * 0.16;
      targetHeadZ = 0.21;
      const pawL = 12;
      this.paws[0].position.set(
        THREE.MathUtils.damp(this.paws[0].position.x, -0.085, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.y, 0.185, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.z, 0.24, pawL, safeDt)
      );
      this.paws[1].position.set(
        THREE.MathUtils.damp(this.paws[1].position.x, 0.085, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.y, 0.185, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.z, 0.24, pawL, safeDt)
      );
      this.paws[2].position.set(
        THREE.MathUtils.damp(this.paws[2].position.x, -0.135, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.y, 0.045, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.z, -0.13, pawL, safeDt)
      );
      this.paws[3].position.set(
        THREE.MathUtils.damp(this.paws[3].position.x, 0.135, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.y, 0.045, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.z, -0.13, pawL, safeDt)
      );
      this.paws.forEach((p) => {
        p.rotation.x = THREE.MathUtils.damp(p.rotation.x, Math.PI / 2, pawL, safeDt);
      });
    } else if (pose === 'stretch_yawn') {
      // Wake-up big stretch & cozy yawn: elongated spine, front paws extended forward
      targetBodyPitch = 0.16;
      targetBodyY = -0.015;
      targetSpineStretchZ = 1.16;
      targetHeadPitch = -0.24 + Math.sin(this.phase * 4.5) * 0.04;
      targetHeadYaw = 0;
      targetHeadZ = 0.265;
      const pawL = 9;
      this.paws[0].position.set(
        THREE.MathUtils.damp(this.paws[0].position.x, -0.11, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.y, 0.045, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.z, 0.285, pawL, safeDt)
      );
      this.paws[1].position.set(
        THREE.MathUtils.damp(this.paws[1].position.x, 0.11, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.y, 0.045, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.z, 0.285, pawL, safeDt)
      );
      this.paws[2].position.set(
        THREE.MathUtils.damp(this.paws[2].position.x, -0.145, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.y, 0.05, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.z, -0.19, pawL, safeDt)
      );
      this.paws[3].position.set(
        THREE.MathUtils.damp(this.paws[3].position.x, 0.145, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.y, 0.05, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.z, -0.19, pawL, safeDt)
      );
      this.paws.forEach((p) => {
        p.rotation.x = THREE.MathUtils.damp(p.rotation.x, Math.PI / 2, pawL, safeDt);
      });
    } else if (pose === 'sand_roll') {
      // Joyful side-to-side sand bath rolling with wiggling paws
      const r = this.phase * 11;
      targetBodyRoll = Math.sin(r) * 1.15;
      targetBodyPitch = -0.1 + Math.cos(r * 2) * 0.08;
      targetBodyY = 0.05 + Math.abs(Math.sin(r)) * 0.035;
      targetHeadYaw = Math.sin(r) * 0.25;
      this.paws[0].position.set(-0.12, 0.11 + Math.sin(r * 2) * 0.03, 0.18);
      this.paws[1].position.set(0.12, 0.11 - Math.sin(r * 2) * 0.03, 0.18);
      this.paws[2].position.set(-0.14, 0.09 - Math.sin(r * 2) * 0.025, -0.14);
      this.paws[3].position.set(0.14, 0.09 + Math.sin(r * 2) * 0.025, -0.14);
    } else if (pose === 'dig') {
      // Enthusiastic nose-down burrowing dig with rapid alternating front paws
      const d = this.phase * 24;
      targetBodyPitch = 0.34 + Math.sin(d * 0.5) * 0.05;
      targetBodyY = -0.01;
      targetHeadPitch = 0.22;
      targetHeadYaw = Math.sin(d * 0.25) * 0.12;
      this.paws[0].position.set(-0.11, 0.05 + Math.max(0, Math.sin(d)) * 0.06, 0.2 + Math.cos(d) * 0.07);
      this.paws[1].position.set(0.11, 0.05 + Math.max(0, -Math.sin(d)) * 0.06, 0.2 - Math.cos(d) * 0.07);
      this.paws[2].position.set(-0.145, 0.05, -0.16);
      this.paws[3].position.set(0.145, 0.05, -0.16);
    } else if (pose === 'groove') {
      // Rhythmic head-bob & paw bounce to the vinyl turntable lo-fi beat!
      const b = this.phase * 10.1;
      targetBodyY = Math.abs(Math.sin(b)) * 0.042;
      targetBodyRoll = Math.sin(b * 0.5) * 0.14;
      targetBodyPitch = -0.2 + Math.sin(b) * 0.07;
      targetHeadPitch = 0.12 + Math.sin(b) * 0.14;
      targetHeadYaw = Math.sin(b * 0.5) * 0.2;
      this.paws[0].position.set(-0.1, 0.14 + Math.max(0, Math.sin(b)) * 0.04, 0.22);
      this.paws[1].position.set(0.1, 0.14 + Math.max(0, -Math.sin(b)) * 0.04, 0.22);
      this.paws[2].position.set(-0.14, 0.05, -0.15);
      this.paws[3].position.set(0.14, 0.05, -0.15);
    } else if (pose === 'groom' || this.groomTimer > 0) {
      // Dramatic face-wash grooming: sit upright on haunches and sweep both tiny paws over cheeks & ears
      const g = this.phase * 17;
      targetBodyPitch = -0.32;
      targetBodyY = 0.036;
      targetHeadPitch = 0.24 + Math.sin(g * 0.5) * 0.07;
      targetHeadYaw = Math.sin(g * 0.45) * 0.12;
      this.paws[0].position.set(-0.09 + Math.sin(g) * 0.022, 0.225 + Math.cos(g) * 0.032, 0.265);
      this.paws[1].position.set(0.09 - Math.sin(g) * 0.022, 0.225 - Math.cos(g) * 0.032, 0.265);
      this.paws[2].position.set(-0.145, 0.05, -0.15);
      this.paws[3].position.set(0.145, 0.05, -0.15);
      this.paws.forEach((p) => {
        p.rotation.x = THREE.MathUtils.damp(p.rotation.x, Math.PI / 2, 12, safeDt);
      });
    } else {
      const pawLambda = 10;
      this.paws[0].position.set(
        THREE.MathUtils.damp(this.paws[0].position.x, -0.125, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.y, 0.05, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.z, 0.16, pawLambda, safeDt)
      );
      this.paws[1].position.set(
        THREE.MathUtils.damp(this.paws[1].position.x, 0.125, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.y, 0.05, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.z, 0.16, pawLambda, safeDt)
      );
      this.paws[2].position.set(
        THREE.MathUtils.damp(this.paws[2].position.x, -0.145, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.y, 0.05, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.z, -0.15, pawLambda, safeDt)
      );
      this.paws[3].position.set(
        THREE.MathUtils.damp(this.paws[3].position.x, 0.145, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.y, 0.05, pawLambda, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.z, -0.15, pawLambda, safeDt)
      );
      this.paws.forEach((p) => {
        p.rotation.x = THREE.MathUtils.damp(p.rotation.x, Math.PI / 2, pawLambda, safeDt);
      });
      if (this.petGlowTimer > 0) {
        targetHeadPitch = -0.14 + Math.sin(this.phase * 9) * 0.04;
        targetHeadYaw = Math.sin(this.phase * 6.5) * 0.16;
      }
    }

    // Apply body squash/stretch + pancake melt + scurry extension + happy hop elevation
    const hopStretch = 1 + THREE.MathUtils.clamp(this.hopVel * 0.06, -0.08, 0.14);
    const pancakeX = 1 + this.pancakeAmount * 0.28;
    const pancakeY = 1 - this.pancakeAmount * 0.34;
    const pancakeZ = 1 + this.pancakeAmount * 0.14;
    this.bodyPivot.scale.set(
      (scaleXZ * (pose === 'sleep' ? 1.08 : 1.0) * pancakeX) / Math.sqrt(hopStretch),
      scaleY * (pose === 'sleep' ? 0.86 : pose === 'sick' ? 0.92 : 1.0) * pancakeY * hopStretch,
      scaleXZ * (pose === 'sleep' ? 0.92 : targetSpineStretchZ) * pancakeZ
    );
    this.baseBodyY = THREE.MathUtils.damp(this.baseBodyY, targetBodyY, 12, safeDt);
    this.bodyPivot.position.y = this.baseBodyY + this.hopY;
    this.bodyPivot.rotation.x = THREE.MathUtils.damp(
      this.bodyPivot.rotation.x,
      targetBodyPitch + this.tiltXPos * 0.18,
      12,
      safeDt
    );
    this.bodyPivot.rotation.z = THREE.MathUtils.damp(
      this.bodyPivot.rotation.z,
      this.tiltZPos * 0.22 + targetBodyRoll,
      12,
      safeDt
    );

    // Apply soft-coupled spine S-curve & plush rump jiggle
    this.rumpGroup.rotation.y = THREE.MathUtils.damp(this.rumpGroup.rotation.y, targetRumpYaw, 11, safeDt);
    this.chestGroup.rotation.y = THREE.MathUtils.damp(this.chestGroup.rotation.y, targetChestYaw, 12, safeDt);
    const jiggleScaleY = 1 + THREE.MathUtils.clamp(this.rumpJiggleY * 0.12, -0.14, 0.14);
    this.rumpGroup.scale.set(1 / Math.sqrt(jiggleScaleY), jiggleScaleY, 1);

    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, targetHeadPitch, 10, safeDt);
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, targetHeadYaw, 9, safeDt);
    this.headGroup.position.z = THREE.MathUtils.damp(this.headGroup.position.z, targetHeadZ, 8, safeDt);

    const sniffRate = pose === 'meerkat' ? 28 : pose === 'walk' ? 22 : 16;
    const sniffAmp =
      pose === 'sleep' || pose === 'pancake' || pose === 'sick'
        ? 0
        : pose === 'meerkat'
        ? 0.014
        : pose === 'walk'
        ? 0.01
        : 0.008;
    this.nose.position.y = -0.005 + Math.sin(this.phase * sniffRate) * sniffAmp;
    this.whiskerGroup.rotation.z =
      Math.sin(this.phase * (pose === 'meerkat' ? 26 : pose === 'walk' ? 20 : 14)) *
      (pose === 'sleep' || pose === 'pancake' || pose === 'sick'
        ? 0.01
        : pose === 'meerkat'
        ? 0.085
        : 0.055);

    const earPerk =
      pose === 'meerkat'
        ? -0.22
        : pose === 'stretch_yawn'
        ? 0.24
        : pose === 'pancake'
        ? 0.18
        : pose === 'sick'
        ? 0.42
        : 0;
    const earFold = THREE.MathUtils.clamp(this.earFlopPos * 0.24 + earPerk, -0.38, 0.72);
    const earTwitch =
      pose === 'sleep' || pose === 'pancake' || pose === 'sick'
        ? 0
        : Math.sin(this.phase * 5.3) * 0.055;
    this.leftEar.rotation.z = 0.34 + earFold + earTwitch;
    this.rightEar.rotation.z = -0.34 - earFold - earTwitch;
    this.leftEar.rotation.x = -0.18 - earFold * 0.4;
    this.rightEar.rotation.x = -0.18 - earFold * 0.4;

    const wagAmp = this.petGlowTimer > 0 || this.hopY > 0.01 ? 0.3 : 0.06;
    this.tailGroup.position.x = Math.sin(this.phase * (this.petGlowTimer > 0 ? 22 : 4)) * wagAmp * 0.12;

    if (this.happyEyeTimer > 0) this.happyEyeTimer = Math.max(0, this.happyEyeTimer - safeDt);
    if (this.petGlowTimer > 0) this.petGlowTimer = Math.max(0, this.petGlowTimer - safeDt);

    this.blinkTimer -= safeDt;
    if (this.blinkTimer <= 0) {
      this.blinkDur = 0.13;
      this.blinkTimer = 2.4 + Math.random() * 3.2;
    }
    if (this.blinkDur > 0) this.blinkDur = Math.max(0, this.blinkDur - safeDt);

    const showHappyArcs =
      pose === 'sleep' ||
      pose === 'pancake' ||
      pose === 'stretch_yawn' ||
      pose === 'groom' ||
      pose === 'sand_roll' ||
      this.pancakeAmount > 0.48 ||
      this.happyEyeTimer > 0;
    this.leftEyeHappy.visible = showHappyArcs;
    this.rightEyeHappy.visible = showHappyArcs;
    this.leftEyeOpen.visible = !showHappyArcs;
    this.rightEyeOpen.visible = !showHappyArcs;

    if (!showHappyArcs) {
      const eyeScaleY = this.blinkDur > 0 ? 0.12 : 1.0;
      this.leftEyeOpen.scale.y = eyeScaleY;
      this.rightEyeOpen.scale.y = eyeScaleY;
    }
  }

  public dispose(): void {
    this.currentCoatTex.dispose();
    this.furBumpTex.dispose();
    this.furStrandTex.dispose();
    this.torsoCombMap.dispose();
    this.bellyCombMap.dispose();
    this.headCombMap.dispose();
    this.accentCombMap.dispose();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (!disposedGeos.has(mesh.geometry)) {
          mesh.geometry.dispose();
          disposedGeos.add(mesh.geometry);
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        });
      }
    });
  }
}
