import * as THREE from 'three';
import { HAMSTER_BREEDS } from '../game/catalog';
import { HamsterBreedId } from '../game/types';
import {
  createBreedCoatTexture,
  createFurBumpTexture,
  createFurShellAlphaTexture,
} from './textures';

export type HamsterPose =
  | 'idle'
  | 'walk'
  | 'petted'
  | 'eat'
  | 'drink'
  | 'sleep'
  | 'wheel_run'
  | 'hug';

interface FurTouchSpring {
  pos: THREE.Vector3; // local space on bodyPivot
  disp: THREE.Vector3; // current bent fur displacement vector
  vel: THREE.Vector3; // spring velocity
  strength: number; // 0..1 active indentation / parting energy
  targetStrength: number;
}

interface FurShaderUniforms {
  uTime: { value: number };
  uShellHeight: { value: number };
  uFurLength: { value: number };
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

// Pre-allocated scratch vectors for zero-GC fur physics updates
const _localPoint = new THREE.Vector3();
const _localVel = new THREE.Vector3();
const _invQuat = new THREE.Quaternion();
const _worldPos = new THREE.Vector3();

export class ProceduralHamster {
  public readonly root: THREE.Group;
  public readonly bodyPivot: THREE.Group;
  public readonly headGroup: THREE.Group;
  public readonly hitProxy: THREE.Mesh;
  public readonly furTouchTargets: THREE.Mesh[] = [];
  public readonly shadowPlane: THREE.Mesh;

  private breedId: HamsterBreedId;
  private maxAnisotropy: number;

  // Articulated parts
  private leftEar: THREE.Group;
  private rightEar: THREE.Group;
  private leftCheek: THREE.Mesh;
  private rightCheek: THREE.Mesh;
  private nose: THREE.Mesh;
  private leftEyeOpen: THREE.Group;
  private rightEyeOpen: THREE.Group;
  private leftEyeHappy: THREE.Mesh;
  private rightEyeHappy: THREE.Mesh;
  private leftEyebrow: THREE.Mesh;
  private rightEyebrow: THREE.Mesh;
  private paws: THREE.Mesh[];
  private tail: THREE.Mesh;
  private whiskerGroup: THREE.Group;

  // Fur materials & real-time physics shader uniforms
  private baseFurMat: THREE.MeshPhysicalMaterial;
  private shellFurMats: THREE.MeshPhysicalMaterial[] = [];
  private furUniformSets: FurShaderUniforms[] = [];
  private earInnerMat: THREE.MeshStandardMaterial;
  private bellyMat: THREE.MeshPhysicalMaterial;
  private furBumpTex: THREE.CanvasTexture;
  private shellAlphaTextures: THREE.CanvasTexture[] = [];
  private currentCoatTex: THREE.CanvasTexture;

  // 4-slot spring-damper fur touch physics ring buffer
  private furSprings: FurTouchSpring[] = [];
  private nextSpringIdx = 0;
  private prevWorldPos = new THREE.Vector3();
  private bodyInertialSway = new THREE.Vector3();
  private bodyInertialVel = new THREE.Vector3();
  private furLengthMultiplier = 1.0;

  // Second-order spring-damper physics for petting & motion bounce
  private squishPos = 0;
  private squishVel = 0;
  private tiltXPos = 0;
  private tiltXVel = 0;
  private tiltZPos = 0;
  private tiltZVel = 0;
  private earFlopPos = 0;
  private earFlopVel = 0;
  private cheekPuff = 0;
  private cheekTarget = 0;
  private happyEyeTimer = 0;
  private petGlowTimer = 0;
  private blinkTimer = 2.6;
  private blinkDur = 0;
  private phase = 0;

  constructor(
    breedId: HamsterBreedId,
    maxAnisotropy: number,
    contactShadowTex: THREE.CanvasTexture
  ) {
    this.breedId = breedId;
    this.maxAnisotropy = maxAnisotropy;
    const spec = HAMSTER_BREEDS[breedId];

    // Initialize 4 interactive fur touch springs
    for (let i = 0; i < 4; i++) {
      this.furSprings.push({
        pos: new THREE.Vector3(0, 10, 0),
        disp: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        strength: 0,
        targetStrength: 0,
      });
    }

    this.root = new THREE.Group();
    this.root.name = 'HamsterRoot';

    // Soft radial contact shadow grounded at y = 0.015 (fades out when picked up in Hug Mode)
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

    // Shared fur textures & PBR materials with velvet sheen
    this.currentCoatTex = createBreedCoatTexture(spec, maxAnisotropy);
    this.furBumpTex = createFurBumpTexture();

    this.baseFurMat = new THREE.MeshPhysicalMaterial({
      map: this.currentCoatTex,
      bumpMap: this.furBumpTex,
      bumpScale: 0.02,
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.88,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color('#FFF5E8'),
    });

    this.bellyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.bellyColor),
      bumpMap: this.furBumpTex,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.72,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color('#FFFFFF'),
    });

    this.earInnerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.earInnerColor),
      roughness: 0.68,
      metalness: 0.0,
    });

    // 6 concentric physics-reactive PBR fur shells (richer plush depth in Hug Mode close-up!)
    const shellCount = 6;
    for (let s = 0; s < shellCount; s++) {
      const frac = (s + 1) / shellCount; // 1/6 .. 1.0
      const alphaTex = createFurShellAlphaTexture(frac * 0.92, 200 + s * 41);
      this.shellAlphaTextures.push(alphaTex);

      const uniforms: FurShaderUniforms = {
        uTime: { value: 0 },
        uShellHeight: { value: frac },
        uFurLength: { value: 0.044 },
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
      this.furUniformSets.push(uniforms);

      const shellMat = new THREE.MeshPhysicalMaterial({
        map: this.currentCoatTex,
        alphaMap: alphaTex,
        alphaTest: 0.2,
        transparent: false,
        side: THREE.DoubleSide,
        roughness: 0.94,
        metalness: 0.0,
        sheen: 0.95,
        sheenRoughness: 0.62,
        sheenColor: new THREE.Color('#FFF6EA'),
      });

      this.attachFurPhysicsShader(shellMat, uniforms, s);
      this.shellFurMats.push(shellMat);
    }

    // --- 1. Plump sculpted torso (pear-shaped via LatheGeometry) ---
    const torsoGeo = this.createTorsoGeometry();
    const torsoMesh = new THREE.Mesh(torsoGeo, this.baseFurMat);
    torsoMesh.position.set(0, 0.24, -0.02);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoMesh.userData = { role: 'hamster_fur' };
    this.bodyPivot.add(torsoMesh);
    this.furTouchTargets.push(torsoMesh);

    // Add physics-displaced fur shells around torso (shader offsets vertices along normal!)
    for (let s = 0; s < this.shellFurMats.length; s++) {
      const shell = new THREE.Mesh(torsoGeo, this.shellFurMats[s]);
      shell.position.copy(torsoMesh.position);
      this.bodyPivot.add(shell);
    }

    // Soft belly puff underneath
    const bellyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 18), this.bellyMat);
    bellyMesh.scale.set(0.95, 0.72, 1.18);
    bellyMesh.position.set(0, 0.17, 0.02);
    bellyMesh.userData = { role: 'hamster_fur' };
    this.bodyPivot.add(bellyMesh);
    this.furTouchTargets.push(bellyMesh);

    // --- 2. Articulated Head Group ---
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.31, 0.23);
    this.bodyPivot.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(0.205, 28, 22);
    const headMesh = new THREE.Mesh(headGeo, this.baseFurMat);
    headMesh.scale.set(1.06, 0.94, 1.04);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headMesh.userData = { role: 'hamster_fur' };
    this.headGroup.add(headMesh);
    this.furTouchTargets.push(headMesh);

    // Physics-displaced fur shells on head
    for (let s = 0; s < this.shellFurMats.length; s++) {
      const shell = new THREE.Mesh(headGeo, this.shellFurMats[s]);
      shell.scale.set(1.06, 0.94, 1.04);
      this.headGroup.add(shell);
    }

    // --- 3. Snout & Twitching Pink Nose ---
    const snoutMesh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), this.bellyMat);
    snoutMesh.scale.set(1.08, 0.84, 0.92);
    snoutMesh.position.set(0, -0.028, 0.165);
    this.headGroup.add(snoutMesh);

    const noseMat = new THREE.MeshPhysicalMaterial({
      color: '#EA8D96',
      roughness: 0.26,
      metalness: 0.0,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
    });
    this.nose = new THREE.Mesh(new THREE.SphereGeometry(0.031, 14, 12), noseMat);
    this.nose.scale.set(1.18, 0.82, 0.85);
    this.nose.position.set(0, -0.005, 0.255);
    this.headGroup.add(this.nose);

    // --- 4. Independently Puffing Cheek Pouches ---
    const cheekGeo = new THREE.SphereGeometry(0.095, 16, 14);
    this.leftCheek = new THREE.Mesh(cheekGeo, this.bellyMat);
    this.leftCheek.position.set(-0.145, -0.045, 0.095);
    this.leftCheek.scale.set(1.0, 0.9, 1.05);
    this.headGroup.add(this.leftCheek);

    this.rightCheek = new THREE.Mesh(cheekGeo, this.bellyMat);
    this.rightCheek.position.set(0.145, -0.045, 0.095);
    this.rightCheek.scale.set(1.0, 0.9, 1.05);
    this.headGroup.add(this.rightCheek);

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
        const wGeo = new THREE.TubeGeometry(curve, 8, 0.0032, 5, false);
        const wMesh = new THREE.Mesh(wGeo, whiskerMat);
        this.whiskerGroup.add(wMesh);
      }
    }

    // --- 8. Tiny Articulated Pink Paws ---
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
      if (idx >= 2) paw.scale.set(1.15, 1.25, 1.0);
      this.bodyPivot.add(paw);
      return paw;
    });

    // --- 9. Stubby Fluffy Cotton Tail ---
    this.tail = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), this.bellyMat);
    this.tail.position.set(0, 0.17, -0.34);
    this.tail.scale.set(0.95, 0.9, 1.15);
    this.tail.castShadow = true;
    this.bodyPivot.add(this.tail);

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

  /**
   * Extends MeshPhysicalMaterial with real-time vertex-displaced fur physics:
   * - Extrudes each shell along the surface normal by uShellHeight * uFurLength
   * - Applies quadratic tip gravity & body motion inertia sway
   * - Applies 4 simultaneous interactive spring-damper brush/parting fields when stroked!
   * - Darkens inner root shells slightly for realistic fur self-shadowing (ambient occlusion)
   */
  private attachFurPhysicsShader(
    mat: THREE.MeshPhysicalMaterial,
    uniforms: FurShaderUniforms,
    shellIndex: number
  ): void {
    mat.customProgramCacheKey = () => `hamster_fur_shell_${shellIndex}`;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uShellHeight;
          uniform float uFurLength;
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
          varying float vFurTipAO;

          vec3 evalFurTouch(vec3 localP, vec3 nrm, vec3 tPos, vec3 tDisp, float tStr) {
            if (tStr <= 0.001) return vec3(0.0);
            vec3 toVert = localP - tPos;
            float dist = length(toVert);
            float influence = exp(-dist * dist * 16.5) * tStr;
            if (influence <= 0.0005) return vec3(0.0);
            // Soft directional brushing + radial parting away from finger press + gentle compression
            vec3 radial = dist > 0.001 ? normalize(toVert) : vec3(0.0, 1.0, 0.0);
            vec3 partPush = (radial - nrm * dot(radial, nrm)) * 0.032 * influence;
            vec3 pressIn = -nrm * (0.022 * influence);
            return (tDisp * influence + partPush + pressIn);
          }
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float h = uShellHeight;
          float h2 = h * h;
          // Gentle organic breathing flutter in tips
          float breeze = sin(uTime * 3.1 + position.x * 16.0 + position.z * 14.0) * 0.0022 * h2;
          // Base shell extrusion along normal + quadratic gravity & inertial sway
          vec3 furOffset = objectNormal * (h * uFurLength);
          furOffset += (uGravitySway + vec3(breeze, 0.0, breeze * 0.6)) * h2;

          // Accumulate 4 interactive spring-physics touch impulses
          vec3 touchAccum = vec3(0.0);
          touchAccum += evalFurTouch(position, objectNormal, uTouchPos0, uTouchDisp0, uTouchStrength0);
          touchAccum += evalFurTouch(position, objectNormal, uTouchPos1, uTouchDisp1, uTouchStrength1);
          touchAccum += evalFurTouch(position, objectNormal, uTouchPos2, uTouchDisp2, uTouchStrength2);
          touchAccum += evalFurTouch(position, objectNormal, uTouchPos3, uTouchDisp3, uTouchStrength3);

          // Fur tips bend dramatically more than roots (quadratic flex curve)
          transformed += furOffset + touchAccum * (0.35 + 0.95 * h2);
          vFurTipAO = mix(0.76, 1.06, h);
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vFurTipAO;
          `
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          diffuseColor.rgb *= vFurTipAO;
          `
        );
    };
  }

  private createTorsoGeometry(): THREE.BufferGeometry {
    const points: THREE.Vector2[] = [];
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = (t - 0.5) * 0.66;
      const sinCurve = Math.sin(t * Math.PI);
      const pearBias = 1.0 + 0.18 * Math.sin((1 - t) * Math.PI * 0.85);
      const radius = Math.max(0.005, sinCurve * 0.255 * pearBias);
      points.push(new THREE.Vector2(radius, y));
    }
    const geo = new THREE.LatheGeometry(points, 32);
    geo.rotateX(Math.PI / 2);
    geo.scale(1.04, 0.9, 1.0);
    geo.computeVertexNormals();
    return geo;
  }

  private createEye(): THREE.Group {
    const g = new THREE.Group();
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: '#120D0B',
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
    });
    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), eyeMat);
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
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), this.baseFurMat);
    outer.scale.set(0.88, 1.05, 0.42);
    outer.castShadow = true;
    ear.add(outer);

    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), this.earInnerMat);
    inner.scale.set(0.82, 0.96, 0.34);
    inner.position.set(0, -0.004, 0.014);
    ear.add(inner);

    ear.rotation.set(-0.18, side * 0.28, side * -0.34);
    return ear;
  }

  public applyBreedVisuals(breedId: HamsterBreedId): void {
    this.breedId = breedId;
    const spec = HAMSTER_BREEDS[breedId];

    const newCoat = createBreedCoatTexture(spec, this.maxAnisotropy);
    this.currentCoatTex.dispose();
    this.currentCoatTex = newCoat;

    this.baseFurMat.map = newCoat;
    this.baseFurMat.needsUpdate = true;
    for (const mat of this.shellFurMats) {
      mat.map = newCoat;
      mat.needsUpdate = true;
    }

    this.bellyMat.color.set(spec.bellyColor);
    this.earInnerMat.color.set(spec.earInnerColor);

    const showBrows = Boolean(spec.eyebrowColor);
    this.leftEyebrow.visible = showBrows;
    this.rightEyebrow.visible = showBrows;

    this.root.scale.set(spec.scale * spec.chubbiness, spec.scale, spec.scale);
  }

  /**
   * Real 3D fur-brushing physics impulse at an exact world-space contact point on the hamster's coat.
   * Converts the world contact point and drag velocity into local shell coordinates so hairs bend,
   * part along the brush direction, and spring elastically back with damped oscillation.
   */
  public applyFurTouch(
    worldPoint: THREE.Vector3,
    worldVelocity: THREE.Vector3,
    hitMesh?: THREE.Object3D,
    intensity = 1.0
  ): void {
    const targetObj = hitMesh ?? this.bodyPivot;
    _localPoint.copy(worldPoint);
    targetObj.worldToLocal(_localPoint);

    // Transform world drag velocity into targetObj local orientation
    targetObj.getWorldQuaternion(_invQuat).invert();
    _localVel.copy(worldVelocity).applyQuaternion(_invQuat);
    const velMag = _localVel.length();
    if (velMag > 0.001) {
      _localVel.multiplyScalar(Math.min(0.11, velMag * 0.055) / velMag);
    }

    // Reuse an existing spring if very close, otherwise advance ring buffer
    let slot = this.furSprings.find(
      (s) => s.strength > 0.12 && s.pos.distanceToSquared(_localPoint) < 0.018
    );
    if (!slot) {
      slot = this.furSprings[this.nextSpringIdx];
      this.nextSpringIdx = (this.nextSpringIdx + 1) % this.furSprings.length;
      slot.pos.copy(_localPoint);
      slot.disp.set(0, 0, 0);
      slot.vel.set(0, 0, 0);
    } else {
      slot.pos.lerp(_localPoint, 0.55);
    }

    slot.vel.addScaledVector(_localVel, 14.0 * intensity);
    slot.strength = Math.min(1.35, slot.strength + 0.85 * intensity);
    slot.targetStrength = 0;

    // Also impart gentle affectionate body spring response & ear wiggle
    this.squishVel -= 2.4 * intensity;
    this.earFlopVel += 6.5 * intensity;
    this.happyEyeTimer = 1.8;
    this.petGlowTimer = 1.4;
  }

  /**
   * Ruffle all fur cheerfully (e.g., Tickle Belly button in Hug Mode).
   */
  public triggerFullFurRuffle(): void {
    const spots: Array<[number, number, number]> = [
      [0, 0.16, 0.08],
      [-0.14, 0.22, -0.04],
      [0.14, 0.22, -0.04],
      [0, 0.28, 0.14],
    ];
    spots.forEach(([x, y, z], i) => {
      const s = this.furSprings[i];
      s.pos.set(x, y, z);
      s.vel.set((Math.random() - 0.5) * 1.4, 0.9, (Math.random() - 0.5) * 1.4);
      s.strength = 1.25;
      s.targetStrength = 0;
    });
    this.applyPetImpulse(0.25, 0.25, 1.35);
  }

  public applyPetImpulse(strokeDirX = 0, strokeDirZ = 0, intensity = 1): void {
    this.squishVel -= 4.8 * intensity;
    this.tiltZVel += THREE.MathUtils.clamp(-strokeDirX * 8, -5, 5);
    this.tiltXVel += THREE.MathUtils.clamp(strokeDirZ * 6, -4, 4);
    this.earFlopVel += 9.5 * intensity;
    this.happyEyeTimer = 1.65;
    this.petGlowTimer = 1.2;
  }

  public triggerCheekPuff(amount: number): void {
    this.cheekTarget = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public update(dt: number, pose: HamsterPose, moveSpeed = 0, wheelRpm = 0): void {
    const safeDt = Math.min(dt, 0.05);
    this.phase += safeDt;

    // --- Contact shadow fades out seamlessly while held up in Hug Mode ---
    const shadowMat = this.shadowPlane.material as THREE.MeshBasicMaterial;
    const targetShadowOp = pose === 'hug' ? 0.0 : 0.48;
    shadowMat.opacity = THREE.MathUtils.damp(shadowMat.opacity, targetShadowOp, 9, safeDt);

    // Slightly fluffier plush fur length when inspecting close-up in Hug Mode
    this.furLengthMultiplier = THREE.MathUtils.damp(
      this.furLengthMultiplier,
      pose === 'hug' ? 1.38 : 1.0,
      6,
      safeDt
    );

    // --- Real-time inertial sway from hamster movement & spring squish ---
    this.root.getWorldPosition(_worldPos);
    _localVel.subVectors(_worldPos, this.prevWorldPos).divideScalar(Math.max(0.008, safeDt));
    this.prevWorldPos.copy(_worldPos);
    // Clamp velocity spike on teleports
    if (_localVel.lengthSq() > 36) _localVel.set(0, 0, 0);

    this.root.getWorldQuaternion(_invQuat).invert();
    _localVel.applyQuaternion(_invQuat);

    // Gravity + opposite of body acceleration pulls outer fur tips realistically
    const targetSwayX = THREE.MathUtils.clamp(-_localVel.x * 0.012 + this.tiltZPos * 0.014, -0.032, 0.032);
    const targetSwayY = THREE.MathUtils.clamp(-0.012 - _localVel.y * 0.012 - this.squishVel * 0.004, -0.038, 0.025);
    const targetSwayZ = THREE.MathUtils.clamp(-_localVel.z * 0.014 - this.tiltXPos * 0.014, -0.035, 0.035);

    const kSway = 55;
    const dSway = 7.5;
    this.bodyInertialVel.x += (kSway * (targetSwayX - this.bodyInertialSway.x) - dSway * this.bodyInertialVel.x) * safeDt;
    this.bodyInertialVel.y += (kSway * (targetSwayY - this.bodyInertialSway.y) - dSway * this.bodyInertialVel.y) * safeDt;
    this.bodyInertialVel.z += (kSway * (targetSwayZ - this.bodyInertialSway.z) - dSway * this.bodyInertialVel.z) * safeDt;
    this.bodyInertialSway.addScaledVector(this.bodyInertialVel, safeDt);

    // --- Solve 4 fur-touch springs (elastic hair deflection + smooth memory decay) ---
    const kFur = 68;
    const dFur = 6.8;
    for (let i = 0; i < this.furSprings.length; i++) {
      const s = this.furSprings[i];
      // Damped harmonic spring pulls displaced fur back to rest with soft bounce
      s.vel.x += (-kFur * s.disp.x - dFur * s.vel.x) * safeDt;
      s.vel.y += (-kFur * s.disp.y - dFur * s.vel.y) * safeDt;
      s.vel.z += (-kFur * s.disp.z - dFur * s.vel.z) * safeDt;
      s.disp.addScaledVector(s.vel, safeDt);
      // Clamp displacement so fur stretches plausibly
      if (s.disp.lengthSq() > 0.018) {
        s.disp.setLength(0.134);
      }
      // Gentle decay of parting impression so brushed fur lingers briefly then fluffs back
      s.strength = THREE.MathUtils.damp(s.strength, s.targetStrength, 1.35, safeDt);
    }

    // Push updated physics uniforms into all 6 fur shell shaders
    const furLen = 0.045 * this.furLengthMultiplier;
    for (let i = 0; i < this.furUniformSets.length; i++) {
      const u = this.furUniformSets[i];
      u.uTime.value = this.phase;
      u.uFurLength.value = furLen;
      u.uGravitySway.value.copy(this.bodyInertialSway);

      u.uTouchPos0.value.copy(this.furSprings[0].pos);
      u.uTouchDisp0.value.copy(this.furSprings[0].disp);
      u.uTouchStrength0.value = this.furSprings[0].strength;

      u.uTouchPos1.value.copy(this.furSprings[1].pos);
      u.uTouchDisp1.value.copy(this.furSprings[1].disp);
      u.uTouchStrength1.value = this.furSprings[1].strength;

      u.uTouchPos2.value.copy(this.furSprings[2].pos);
      u.uTouchDisp2.value.copy(this.furSprings[2].disp);
      u.uTouchStrength2.value = this.furSprings[2].strength;

      u.uTouchPos3.value.copy(this.furSprings[3].pos);
      u.uTouchDisp3.value.copy(this.furSprings[3].disp);
      u.uTouchStrength3.value = this.furSprings[3].strength;
    }

    // --- Second-order spring-damper body physics solver ---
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

    this.cheekPuff = THREE.MathUtils.damp(this.cheekPuff, this.cheekTarget, 5, safeDt);
    const cheekScale = 1 + this.cheekPuff * 0.42;
    this.leftCheek.scale.set(cheekScale, 0.9 * cheekScale, 1.05 * cheekScale);
    this.rightCheek.scale.set(cheekScale, 0.9 * cheekScale, 1.05 * cheekScale);

    // Breathing rhythm
    const breathRate = pose === 'sleep' ? 2.1 : pose === 'wheel_run' ? 11.0 : pose === 'hug' ? 3.3 : 4.2;
    const breathAmp = pose === 'sleep' ? 0.045 : pose === 'hug' ? 0.032 : 0.022;
    const breath = Math.sin(this.phase * breathRate) * breathAmp;

    const sq = THREE.MathUtils.clamp(this.squishPos, -0.32, 0.25);
    const scaleY = 1 + sq + breath;
    const scaleXZ = 1 / Math.sqrt(Math.max(0.65, scaleY));

    // Pose-specific body kinematics
    let targetBodyPitch = 0;
    let targetBodyY = 0;
    let targetHeadPitch = 0;
    let targetHeadYaw = Math.sin(this.phase * 1.15) * 0.08;
    let targetHeadZ = 0.23;

    if (pose === 'hug') {
      // Cradled & picked up: gentle floating warmth, tiny front paws tucked near tummy
      targetBodyY = Math.sin(this.phase * 2.1) * 0.025;
      targetBodyPitch = -0.22;
      targetHeadPitch = 0.14 + Math.sin(this.phase * 1.9) * 0.05;
      targetHeadYaw = Math.sin(this.phase * 1.1) * 0.14;
      const pawL = 10;
      this.paws[0].position.set(
        THREE.MathUtils.damp(this.paws[0].position.x, -0.095, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.y, 0.13 + Math.sin(this.phase * 3.5) * 0.008, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[0].position.z, 0.23, pawL, safeDt)
      );
      this.paws[1].position.set(
        THREE.MathUtils.damp(this.paws[1].position.x, 0.095, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.y, 0.13 - Math.sin(this.phase * 3.5) * 0.008, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[1].position.z, 0.23, pawL, safeDt)
      );
      this.paws[2].position.set(
        THREE.MathUtils.damp(this.paws[2].position.x, -0.12, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.y, 0.04, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[2].position.z, -0.12, pawL, safeDt)
      );
      this.paws[3].position.set(
        THREE.MathUtils.damp(this.paws[3].position.x, 0.12, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.y, 0.04, pawL, safeDt),
        THREE.MathUtils.damp(this.paws[3].position.z, -0.12, pawL, safeDt)
      );
    } else if (pose === 'walk') {
      const stride = Math.min(1.6, Math.max(0.6, moveSpeed * 1.3));
      const w = this.phase * 15 * stride;
      targetBodyY = Math.abs(Math.sin(w)) * 0.032;
      targetBodyPitch = Math.sin(w * 2) * 0.04;
      this.paws[0].position.z = 0.16 + Math.sin(w) * 0.06;
      this.paws[1].position.z = 0.16 - Math.sin(w) * 0.06;
      this.paws[2].position.z = -0.15 - Math.sin(w) * 0.065;
      this.paws[3].position.z = -0.15 + Math.sin(w) * 0.065;
      this.paws[0].position.y = 0.05 + Math.max(0, Math.cos(w)) * 0.025;
      this.paws[1].position.y = 0.05 + Math.max(0, -Math.cos(w)) * 0.025;
    } else if (pose === 'wheel_run') {
      const runFreq = 13 + wheelRpm * 14;
      const w = this.phase * runFreq;
      targetBodyY = Math.abs(Math.sin(w)) * 0.036;
      targetBodyPitch = -0.05 + Math.sin(w * 2) * 0.035;
      targetHeadPitch = 0.04;
      this.paws[0].position.set(-0.125, 0.05 + Math.max(0, Math.cos(w)) * 0.038, 0.16 + Math.sin(w) * 0.085);
      this.paws[1].position.set(0.125, 0.05 + Math.max(0, -Math.cos(w)) * 0.038, 0.16 - Math.sin(w) * 0.085);
      this.paws[2].position.set(-0.145, 0.05 + Math.max(0, -Math.cos(w)) * 0.038, -0.15 - Math.sin(w) * 0.085);
      this.paws[3].position.set(0.145, 0.05 + Math.max(0, Math.cos(w)) * 0.038, -0.15 + Math.sin(w) * 0.085);
    } else if (pose === 'eat') {
      targetBodyPitch = -0.34;
      targetBodyY = 0.04;
      targetHeadPitch = 0.24 + Math.sin(this.phase * 18) * 0.065;
      targetHeadYaw = Math.sin(this.phase * 7) * 0.05;
      this.paws[0].position.set(-0.085, 0.16 + Math.sin(this.phase * 18) * 0.015, 0.25);
      this.paws[1].position.set(0.085, 0.16 - Math.sin(this.phase * 18) * 0.015, 0.25);
      this.paws[2].position.set(-0.145, 0.05, -0.15);
      this.paws[3].position.set(0.145, 0.05, -0.15);
    } else if (pose === 'drink') {
      targetBodyPitch = -0.22;
      targetHeadPitch = -0.25 + Math.sin(this.phase * 12) * 0.06;
      this.paws[0].position.set(-0.1, 0.12, 0.2);
      this.paws[1].position.set(0.1, 0.12, 0.2);
    } else if (pose === 'sleep') {
      targetBodyY = -0.025;
      targetBodyPitch = 0.08;
      targetHeadPitch = 0.34;
      targetHeadYaw = 0.32;
      targetHeadZ = 0.19;
      this.paws[0].position.set(-0.11, 0.04, 0.12);
      this.paws[1].position.set(0.11, 0.04, 0.12);
      this.paws[2].position.set(-0.13, 0.04, -0.13);
      this.paws[3].position.set(0.13, 0.04, -0.13);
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
      if (this.petGlowTimer > 0) {
        targetHeadPitch = -0.14 + Math.sin(this.phase * 9) * 0.04;
        targetHeadYaw = Math.sin(this.phase * 6.5) * 0.16;
      }
    }

    this.bodyPivot.scale.set(
      scaleXZ * (pose === 'sleep' ? 1.08 : 1.0),
      scaleY * (pose === 'sleep' ? 0.86 : 1.0),
      scaleXZ * (pose === 'sleep' ? 0.92 : 1.0)
    );
    this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, targetBodyY, 12, safeDt);
    this.bodyPivot.rotation.x = THREE.MathUtils.damp(
      this.bodyPivot.rotation.x,
      targetBodyPitch + this.tiltXPos * 0.18,
      12,
      safeDt
    );
    this.bodyPivot.rotation.z = THREE.MathUtils.damp(
      this.bodyPivot.rotation.z,
      this.tiltZPos * 0.22 + (pose === 'walk' ? Math.sin(this.phase * 15) * 0.05 : 0),
      12,
      safeDt
    );

    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, targetHeadPitch, 10, safeDt);
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, targetHeadYaw, 8, safeDt);
    this.headGroup.position.z = THREE.MathUtils.damp(this.headGroup.position.z, targetHeadZ, 8, safeDt);

    const sniff = pose === 'sleep' ? 0 : Math.sin(this.phase * 16) * 0.008;
    this.nose.position.y = -0.005 + sniff;
    this.whiskerGroup.rotation.z = Math.sin(this.phase * 14) * (pose === 'sleep' ? 0.01 : 0.05);

    const earFold = THREE.MathUtils.clamp(this.earFlopPos * 0.24, -0.35, 0.55);
    const earTwitch = pose === 'sleep' ? 0 : Math.sin(this.phase * 5.3) * 0.05;
    this.leftEar.rotation.z = 0.34 + earFold + earTwitch;
    this.rightEar.rotation.z = -0.34 - earFold - earTwitch;
    this.leftEar.rotation.x = -0.18 - earFold * 0.4;
    this.rightEar.rotation.x = -0.18 - earFold * 0.4;

    const wagAmp = this.petGlowTimer > 0 ? 0.28 : 0.06;
    this.tail.position.x = Math.sin(this.phase * (this.petGlowTimer > 0 ? 22 : 4)) * wagAmp * 0.12;

    if (this.happyEyeTimer > 0) this.happyEyeTimer = Math.max(0, this.happyEyeTimer - safeDt);
    if (this.petGlowTimer > 0) this.petGlowTimer = Math.max(0, this.petGlowTimer - safeDt);

    this.blinkTimer -= safeDt;
    if (this.blinkTimer <= 0) {
      this.blinkDur = 0.13;
      this.blinkTimer = 2.4 + Math.random() * 3.2;
    }
    if (this.blinkDur > 0) this.blinkDur = Math.max(0, this.blinkDur - safeDt);

    const showHappyArcs = pose === 'sleep' || this.happyEyeTimer > 0;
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
    this.shellAlphaTextures.forEach((t) => t.dispose());
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  }
}
