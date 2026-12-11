import * as THREE from 'three';
import { CATALOG_BY_ID, getItemVariant } from '../game/catalog';
import { attachNormalizedGltfProp, KAYKIT_PROP_SPECS } from './gltfPropLoader';
import {
  createChalkboardDoodleTexture,
  createHopscotchMatTexture,
  createRectCarpetTexture,
  createWorldGlobeTexture,
  createWovenRugTexture,
} from './textures';
import { getQualityProfile, QualityProfile } from './performance';

export interface FurnitureBuildResult {
  group: THREE.Group;
  wheelDrum?: THREE.Object3D;
  carouselPlatter?: THREE.Object3D;
  seesawPlank?: THREE.Object3D;
  swingPendulum?: THREE.Object3D;
  hingedDoor?: THREE.Object3D;
  perchHeight?: number;
  perchOffsetX?: number;
  lampLight?: THREE.PointLight;
  lampSpot?: THREE.SpotLight;
  lampShadeMat?: THREE.MeshStandardMaterial;
  lampBulbMat?: THREE.MeshStandardMaterial;
  lampHaloMat?: THREE.MeshBasicMaterial;
  lampKind?: 'floor' | 'lantern';
  rollingBall?: THREE.Object3D;
  waterFillMesh?: THREE.Mesh;
  foodFillGroup?: THREE.Group;
  sandClumpsGroup?: THREE.Group;
  chewSpraysGroup?: THREE.Group;
  turntablePlatter?: THREE.Object3D;
}

function addContactShadow(
  parent: THREE.Group,
  shadowTex: THREE.CanvasTexture,
  w: number,
  d: number,
  opacity = 0.38
): void {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.012;
  parent.add(plane);
}

function enableShadows(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if ((m.material as THREE.MeshBasicMaterial)?.depthWrite !== false) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    }
  });
}

function darkenHex(hex: string, factor = 0.72): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function lightenHex(hex: string, amount = 0.14): string {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color('#FFFBF5'), amount);
  return `#${c.getHexString()}`;
}

/**
 * Builds detailed 3-12 part procedural furniture & interactive toy groups,
 * each pivoted at bottom-center (y = 0) so every object sits flush on the room floor.
 */
export function buildFurnitureModel(
  itemId: string,
  shadowTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  variantId?: string,
  qualityProfile?: QualityProfile
): FurnitureBuildResult {
  const profile =
    qualityProfile ?? getQualityProfile(isSoftwareGl ? 'low' : 'high', isSoftwareGl);
  const group = new THREE.Group();
  group.name = `Item_${itemId}`;
  const result: FurnitureBuildResult = { group };

  const catItem = CATALOG_BY_ID[itemId];
  const variant = catItem ? getItemVariant(catItem, variantId) : null;

  const primaryWoodHex =
    variant &&
    (itemId === 'cedar_wheel' ||
      itemId === 'wooden_seesaw' ||
      itemId === 'mini_bookshelf' ||
      itemId === 'coffee_table' ||
      itemId === 'record_console' ||
      itemId === 'hideout_bed' ||
      itemId === 'wooden_loft' ||
      itemId === 'dig_box' ||
      itemId === 'chew_stand' ||
      itemId === 'rolling_pin_chew')
      ? variant.primaryHex
      : '#BC8C5B';

  const secondaryWoodHex =
    variant &&
    (itemId === 'cedar_wheel' ||
      itemId === 'wooden_seesaw' ||
      itemId === 'mini_bookshelf' ||
      itemId === 'coffee_table' ||
      itemId === 'record_console' ||
      itemId === 'dig_box' ||
      itemId === 'chew_stand' ||
      itemId === 'rolling_pin_chew')
      ? variant.secondaryHex
      : darkenHex(primaryWoodHex, 0.72);

  const oakMat = new THREE.MeshStandardMaterial({ color: primaryWoodHex, roughness: 0.72, metalness: 0.0 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: secondaryWoodHex, roughness: 0.68, metalness: 0.0 });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: lightenHex(primaryWoodHex, 0.1),
    roughness: 0.76,
    metalness: 0.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#D4A84E', roughness: 0.24, metalness: 0.88 });
  const creamFabricMat = new THREE.MeshStandardMaterial({ color: '#F3EAD9', roughness: 0.92, metalness: 0.0 });

  const kaykitSpec = KAYKIT_PROP_SPECS[itemId];
  if (kaykitSpec) {
    addContactShadow(
      group,
      shadowTex,
      kaykitSpec.shadowW,
      kaykitSpec.shadowD,
      kaykitSpec.shadowOpacity ?? 0.36
    );
    attachNormalizedGltfProp(group, kaykitSpec, maxAnisotropy);

    if (kaykitSpec.isTableLamp) {
      const lampHaloMat = new THREE.MeshBasicMaterial({
        color: '#FFD788',
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), lampHaloMat);
      halo.position.y = 0.52;
      group.add(halo);

      const lampLight = new THREE.PointLight('#FFB960', 0, 5.2, 1.45);
      lampLight.position.set(0, 0.56, 0);
      lampLight.castShadow = false;
      group.add(lampLight);

      result.lampLight = lampLight;
      result.lampHaloMat = lampHaloMat;
      result.lampKind = 'lantern';
    }

    return result;
  }

  switch (itemId) {
    case 'cedar_wheel': {
      // Spacious ergonomic 2x1 deluxe wheel:
      // Outer drum radius 0.76 (diameter 1.52), inner cork running track radius 0.735, width 0.56.
      // Axle height y = 0.88 so inner running track bottom sits comfortably at y = 0.145
      // with generous headroom above even the largest Golden Syrian hamster.
      addContactShadow(group, shadowTex, 1.56, 0.92, 0.44);

      // Heavy chamfered wooden base plate
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.74), darkWoodMat);
      base.position.set(0, 0.04, 0);
      group.add(base);

      // Base top inlay strip
      const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.02, 0.62), oakMat);
      baseTrim.position.set(0, 0.085, 0);
      group.add(baseTrim);

      // Sturdy rear A-frame support pillars rising to axle height (y = 0.88)
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.11), oakMat);
      pillarL.position.set(-0.24, 0.48, -0.27);
      pillarL.rotation.z = -0.22;
      group.add(pillarL);

      const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.11), oakMat);
      pillarR.position.set(0.24, 0.48, -0.27);
      pillarR.rotation.z = 0.22;
      group.add(pillarR);

      // Rear bracing crossbar
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.09), darkWoodMat);
      brace.position.set(0, 0.44, -0.27);
      group.add(brace);

      // Rear bearing block & brushed brass axle shaft
      const bearingBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 18), darkWoodMat);
      bearingBlock.rotation.x = Math.PI / 2;
      bearingBlock.position.set(0, 0.88, -0.26);
      group.add(bearingBlock);

      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.34, 16), brassMat);
      axle.rotation.x = Math.PI / 2;
      axle.position.set(0, 0.88, -0.09);
      group.add(axle);

      // Rotating Wheel Drum Group (centered at y = 0.88, z = 0.06)
      const wheelDrum = new THREE.Group();
      wheelDrum.position.set(0, 0.88, 0.06);
      group.add(wheelDrum);

      const drumRadius = 0.76;
      const trackRadius = 0.735;
      const drumDepth = 0.56;

      // Outer wooden barrel (open-ended cylinder)
      const drumOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(drumRadius, drumRadius, drumDepth, 36, 1, true),
        cedarMat
      );
      drumOuter.rotation.x = Math.PI / 2;
      wheelDrum.add(drumOuter);

      // Soft warm cork inner running track
      const corkMat = new THREE.MeshStandardMaterial({
        color: '#A87C50',
        roughness: 0.95,
        side: THREE.BackSide,
      });
      const drumInner = new THREE.Mesh(
        new THREE.CylinderGeometry(trackRadius, trackRadius, drumDepth - 0.02, 36, 1, true),
        corkMat
      );
      drumInner.rotation.x = Math.PI / 2;
      wheelDrum.add(drumInner);

      // Front sculpted rounded lip ring
      const frontRim = new THREE.Mesh(new THREE.TorusGeometry(drumRadius - 0.012, 0.032, 12, 36), darkWoodMat);
      frontRim.position.z = drumDepth * 0.5;
      wheelDrum.add(frontRim);

      // Rear rim accent
      const backRim = new THREE.Mesh(new THREE.TorusGeometry(drumRadius - 0.012, 0.026, 10, 36), darkWoodMat);
      backRim.position.z = -drumDepth * 0.5;
      wheelDrum.add(backRim);

      // Back solid wooden disc
      const backDisc = new THREE.Mesh(new THREE.CylinderGeometry(drumRadius - 0.01, drumRadius - 0.01, 0.035, 36), oakMat);
      backDisc.rotation.x = Math.PI / 2;
      backDisc.position.z = -drumDepth * 0.5 + 0.01;
      wheelDrum.add(backDisc);

      // 16 low-profile grip slats inside the cork track so rotation reads vividly
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, drumDepth - 0.06), darkWoodMat);
        slat.position.set(Math.cos(ang) * (trackRadius - 0.014), Math.sin(ang) * (trackRadius - 0.014), 0.01);
        slat.rotation.z = ang;
        wheelDrum.add(slat);
      }

      // Decorative spoke inlays on the back plate so motion is also readable from side/rear angles
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(drumRadius * 1.65, 0.045, 0.012), darkWoodMat);
        spoke.rotation.z = (i * Math.PI) / 4;
        spoke.position.z = -drumDepth * 0.5 + 0.032;
        wheelDrum.add(spoke);
      }

      // Turned brass center hub cap
      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.05, 18), brassMat);
      hubCap.rotation.x = Math.PI / 2;
      hubCap.position.z = -drumDepth * 0.5 + 0.045;
      wheelDrum.add(hubCap);

      result.wheelDrum = wheelDrum;
      break;
    }

    case 'rect_carpet': {
      // Plush 3x2 rectangular woven area carpet with braided fringe tassels
      const primary = variant?.primaryHex ?? '#EFE6D8';
      const secondary = variant?.secondaryHex ?? '#9C7E63';
      const pat =
        variant?.pattern === 'kilim' ||
        variant?.pattern === 'botanical' ||
        variant?.pattern === 'plaid'
          ? variant.pattern
          : 'diamond';

      const carpetTex = createRectCarpetTexture(
        primary,
        secondary,
        pat,
        maxAnisotropy,
        profile.textureScale
      );
      const carpetMat = new THREE.MeshStandardMaterial({
        map: carpetTex,
        roughness: 0.96,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

      const carpetBody = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.026, 1.78), carpetMat);
      carpetBody.position.y = 0.016;
      group.add(carpetBody);

      // Subtle bound edge welt
      const weltMat = new THREE.MeshStandardMaterial({
        color: secondary,
        roughness: 0.95,
      });
      const weltTop = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.022, 0.032), weltMat);
      weltTop.position.set(0, 0.016, -0.89);
      group.add(weltTop);
      const weltBot = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.022, 0.032), weltMat);
      weltBot.position.set(0, 0.016, 0.89);
      group.add(weltBot);

      // Braided ivory cotton fringe tassels along both ±X short edges
      const tasselMat = new THREE.MeshStandardMaterial({ color: '#F3ECE0', roughness: 0.96 });
      const tasselCount = 11;
      for (let i = 0; i < tasselCount; i++) {
        const z = -0.78 + (i / (tasselCount - 1)) * 1.56;
        const tL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.038), tasselMat);
        tL.position.set(-1.41, 0.01, z);
        group.add(tL);

        const tR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.038), tasselMat);
        tR.position.set(1.41, 0.01, z);
        group.add(tR);
      }
      break;
    }

    case 'cozy_sofa': {
      // Scandinavian 2x1 lounge sofa with fabric finish variants & contrasting pillows
      addContactShadow(group, shadowTex, 1.84, 0.94, 0.42);

      const fabricHex = variant?.primaryHex ?? '#78967E';
      const frameHex = variant?.secondaryHex ?? '#6F4C35';
      const isCorduroy = variant?.pattern === 'corduroy';

      const sofaFrameMat = new THREE.MeshStandardMaterial({ color: frameHex, roughness: 0.68 });
      const upholsteryMat = new THREE.MeshStandardMaterial({
        color: fabricHex,
        roughness: isCorduroy ? 0.96 : 0.88,
      });
      const cushionLightMat = new THREE.MeshStandardMaterial({
        color: lightenHex(fabricHex, 0.12),
        roughness: isCorduroy ? 0.96 : 0.86,
      });
      const pillowMat = new THREE.MeshStandardMaterial({
        color: fabricHex === '#E9DFCF' ? '#C87D55' : '#F4EBDC',
        roughness: 0.92,
      });

      // Four tapered wooden legs
      const legCoords: Array<[number, number]> = [
        [-0.74, -0.3],
        [0.74, -0.3],
        [-0.74, 0.3],
        [0.74, 0.3],
      ];
      for (const [lx, lz] of legCoords) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.16, 10), sofaFrameMat);
        leg.position.set(lx, 0.08, lz);
        group.add(leg);
      }

      // Timber plinth base
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.78), sofaFrameMat);
      plinth.position.set(0, 0.19, 0);
      group.add(plinth);

      // Twin plush seat cushions
      for (const sx of [-0.41, 0.41]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.18, 0.68), upholsteryMat);
        seat.position.set(sx, 0.32, 0.04);
        group.add(seat);
      }

      // Angled plush backrest cushions
      const backFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.5, 0.14), upholsteryMat);
      backFrame.position.set(0, 0.48, -0.32);
      group.add(backFrame);

      for (const bx of [-0.41, 0.41]) {
        const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.18), cushionLightMat);
        backCushion.position.set(bx, 0.54, -0.19);
        backCushion.rotation.x = -0.16;
        group.add(backCushion);
      }

      // Left & right padded armrests
      for (const ax of [-0.81, 0.81]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.78), upholsteryMat);
        arm.position.set(ax, 0.4, 0);
        group.add(arm);

        const armCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.78, 12), cushionLightMat);
        armCap.rotation.x = Math.PI / 2;
        armCap.position.set(ax, 0.56, 0);
        group.add(armCap);
      }

      // Two cozy angled throw pillows
      const pillowL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.1), pillowMat);
      pillowL.position.set(-0.56, 0.5, -0.02);
      pillowL.rotation.set(-0.18, 0.42, 0.12);
      group.add(pillowL);

      const pillowR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.1), brassMat);
      pillowR.material = new THREE.MeshStandardMaterial({ color: '#DDA86B', roughness: 0.9 });
      pillowR.position.set(0.56, 0.49, -0.01);
      pillowR.rotation.set(-0.16, -0.38, -0.1);
      group.add(pillowR);
      break;
    }

    case 'coffee_table': {
      // Low 2x1 slatted oak tea coffee table with ceramic mug & stacked books
      addContactShadow(group, shadowTex, 1.68, 0.86, 0.38);

      // Four splayed tapered legs
      const legCoords: Array<[number, number, number, number]> = [
        [-0.68, -0.26, 0.08, -0.06],
        [0.68, -0.26, -0.08, -0.06],
        [-0.68, 0.26, 0.08, 0.06],
        [0.68, 0.26, -0.08, 0.06],
      ];
      for (const [lx, lz, rz, rx] of legCoords) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.36, 10), darkWoodMat);
        leg.position.set(lx, 0.18, lz);
        leg.rotation.set(rx, 0, rz);
        group.add(leg);
      }

      // Lower slatted shelf
      for (let i = -2; i <= 2; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.024, 0.075), darkWoodMat);
        slat.position.set(0, 0.13, i * 0.11);
        group.add(slat);
      }

      // Chamfered tabletop
      const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.055, 0.72), oakMat);
      tabletop.position.set(0, 0.36, 0);
      group.add(tabletop);

      // Tabletop accent tray
      const trayMat = new THREE.MeshStandardMaterial({ color: '#EFE5D6', roughness: 0.45 });
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.022, 20), trayMat);
      tray.position.set(0.36, 0.398, 0.02);
      group.add(tray);

      // Glazed stoneware tea mug
      const mugMat = new THREE.MeshPhysicalMaterial({
        color: '#628578',
        roughness: 0.25,
        clearcoat: 0.75,
      });
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.11, 16), mugMat);
      mug.position.set(0.35, 0.46, 0.02);
      group.add(mug);

      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.01, 8, 14), mugMat);
      handle.position.set(0.42, 0.46, 0.02);
      group.add(handle);

      // Two tiny stacked art books on left side of table
      const book1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.042, 0.26),
        new THREE.MeshStandardMaterial({ color: '#C46F52', roughness: 0.8 })
      );
      book1.position.set(-0.32, 0.408, 0.03);
      book1.rotation.y = 0.12;
      group.add(book1);

      const book2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.036, 0.22),
        new THREE.MeshStandardMaterial({ color: '#E8DFCF', roughness: 0.82 })
      );
      book2.position.set(-0.31, 0.446, 0.02);
      book2.rotation.y = -0.08;
      group.add(book2);
      break;
    }

    case 'record_console': {
      // Mid-century 2x1 vinyl hi-fi credenza with turntable & colorful LP spines
      addContactShadow(group, shadowTex, 1.72, 0.72, 0.42);

      // Four brass-tipped angled mid-century legs
      const legCoords: Array<[number, number]> = [
        [-0.68, -0.22],
        [0.68, -0.22],
        [-0.68, 0.22],
        [0.68, 0.22],
      ];
      for (const [lx, lz] of legCoords) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.2, 10), darkWoodMat);
        leg.position.set(lx, 0.1, lz);
        group.add(leg);

        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.05, 10), brassMat);
        tip.position.set(lx, 0.025, lz);
        group.add(tip);
      }

      // Main cabinet shell
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.48, 0.56), oakMat);
      cabinet.position.set(0, 0.44, 0);
      group.add(cabinet);

      // Left sliding speaker grille door with slatted brass trim
      const doorMat = new THREE.MeshStandardMaterial({ color: '#EFE5D5', roughness: 0.9 });
      const speakerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.04), doorMat);
      speakerPanel.position.set(-0.44, 0.44, 0.27);
      group.add(speakerPanel);

      const knobL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), brassMat);
      knobL.position.set(-0.22, 0.44, 0.3);
      group.add(knobL);

      // Right recessed vinyl storage cubby
      const cubbyBg = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.06), darkWoodMat);
      cubbyBg.position.set(0.32, 0.44, 0.26);
      group.add(cubbyBg);

      // Colorful stacked vinyl LP spines
      const lpColors = ['#C9684B', '#547D8F', '#D9A84E', '#6C8F6B', '#B87A8E', '#E3D5BE', '#495C78', '#CC8B4B'];
      for (let i = 0; i < 8; i++) {
        const lp = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.31, 0.08),
          new THREE.MeshStandardMaterial({ color: lpColors[i], roughness: 0.72 })
        );
        lp.position.set(0.02 + i * 0.075, 0.42, 0.27);
        if (i === 7) {
          lp.rotation.z = -0.18;
          lp.position.x += 0.03;
        }
        group.add(lp);
      }

      // Top Hi-Fi Turntable plinth
      const ttPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.44), darkWoodMat);
      ttPlinth.position.set(-0.24, 0.715, 0);
      group.add(ttPlinth);

      // Matte black vinyl platter & warm orange center label (grouped for spinning)
      const platter = new THREE.Group();
      platter.position.set(-0.3, 0.76, 0);

      const vinyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.018, 24),
        new THREE.MeshPhysicalMaterial({ color: '#1E1D1C', roughness: 0.25, clearcoat: 0.85 })
      );
      platter.add(vinyl);

      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.022, 16),
        new THREE.MeshStandardMaterial({ color: '#D97B48', roughness: 0.55 })
      );
      label.position.y = 0.002;
      platter.add(label);

      // Subtle glossy highlight mark on the vinyl so rotation is clearly visible
      const grooveMark = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.004, 0.014),
        new THREE.MeshStandardMaterial({ color: '#4B4742', roughness: 0.35 })
      );
      grooveMark.position.set(0.1, 0.01, 0);
      platter.add(grooveMark);

      group.add(platter);
      result.turntablePlatter = platter;

      // Brass tonearm
      const tonearm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 8), brassMat);
      tonearm.rotation.z = Math.PI / 2 - 0.3;
      tonearm.rotation.y = 0.35;
      tonearm.position.set(-0.08, 0.78, -0.05);
      group.add(tonearm);

      // Companion brushed tabletop speaker on the right side
      const miniAmp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.28), darkWoodMat);
      miniAmp.position.set(0.46, 0.77, -0.02);
      group.add(miniAmp);

      const ampDial1 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 12), brassMat);
      ampDial1.rotation.x = Math.PI / 2;
      ampDial1.position.set(0.38, 0.77, 0.13);
      group.add(ampDial1);

      const ampDial2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 12), brassMat);
      ampDial2.rotation.x = Math.PI / 2;
      ampDial2.position.set(0.52, 0.77, 0.13);
      group.add(ampDial2);
      break;
    }

    case 'wooden_loft': {
      // Elevated 1x1 timber play loft with climbing ramp & soft felt perch cushion
      addContactShadow(group, shadowTex, 0.96, 0.96, 0.42);

      const cushionHex = variant?.secondaryHex ?? '#849E88';
      const feltMat = new THREE.MeshStandardMaterial({ color: cushionHex, roughness: 0.94 });

      // Four corner timber legs
      const postCoords: Array<[number, number]> = [
        [-0.36, -0.36],
        [0.36, -0.36],
        [-0.36, 0.36],
        [0.36, 0.36],
      ];
      for (const [px, pz] of postCoords) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.72, 0.065), oakMat);
        post.position.set(px, 0.36, pz);
        group.add(post);
      }

      // Elevated lookout deck
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.055, 0.8), cedarMat);
      deck.position.set(0, 0.52, 0);
      group.add(deck);

      // Soft top felt cushion pad
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.68), feltMat);
      cushion.position.set(0, 0.57, -0.02);
      group.add(cushion);

      // Three protective wooden top railings (back, left, right)
      const railBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.045), darkWoodMat);
      railBack.position.set(0, 0.7, -0.36);
      group.add(railBack);

      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.76), darkWoodMat);
      railL.position.set(-0.36, 0.7, 0);
      group.add(railL);

      const railR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.76), darkWoodMat);
      railR.position.set(0.36, 0.7, 0);
      group.add(railR);

      // Slatted angled climbing ramp along the front edge
      const rampGroup = new THREE.Group();
      rampGroup.position.set(0, 0.27, 0.38);
      rampGroup.rotation.x = 0.62;
      group.add(rampGroup);

      const rampBoard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.68, 0.04), oakMat);
      rampGroup.add(rampBoard);

      for (let i = -3; i <= 3; i++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.022), darkWoodMat);
        rung.position.set(0, i * 0.09, 0.025);
        rampGroup.add(rung);
      }
      break;
    }

    case 'hideout_bed': {
      addContactShadow(group, shadowTex, 1.04, 1.02, 0.44);
      const cushionHex = variant?.secondaryHex ?? '#D98B7C';
      // Plush quilted cushion base inside (generous clearance for Golden Syrian)
      const cushionMat = new THREE.MeshStandardMaterial({ color: cushionHex, roughness: 0.92 });
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.44, 0.09, 22), cushionMat);
      cushion.position.set(0, 0.045, 0.04);
      group.add(cushion);

      // Sculpted wood-domed hideout shell (wide cozy front opening)
      const domeWall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.47, 0.49, 0.52, 22, 1, true, 0.68, Math.PI * 2 - 1.36),
        oakMat
      );
      domeWall.position.set(0, 0.26, 0);
      domeWall.material.side = THREE.DoubleSide;
      group.add(domeWall);

      // Sloped chalet roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.34, 8), darkWoodMat);
      roof.position.set(0, 0.67, 0);
      roof.rotation.y = Math.PI / 8;
      group.add(roof);

      // Roof finial & chimney accent
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), cedarMat);
      chimney.position.set(0.2, 0.72, -0.12);
      group.add(chimney);

      // Arch doorframe trim pillars
      const frameL = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.52, 10), cedarMat);
      frameL.position.set(-0.29, 0.26, 0.38);
      group.add(frameL);

      const frameR = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.52, 10), cedarMat);
      frameR.position.set(0.29, 0.26, 0.38);
      group.add(frameR);

      // Tiny cream entrance mat
      const mat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.024, 0.22), creamFabricMat);
      mat.position.set(0, 0.012, 0.46);
      group.add(mat);
      break;
    }

    case 'plush_donut_bed': {
      addContactShadow(group, shadowTex, 1.0, 1.0, 0.42);
      const outerHex = variant?.primaryHex ?? '#CF8F84';
      const innerHex = variant?.secondaryHex ?? '#F5ECE2';
      const outerMat = new THREE.MeshPhysicalMaterial({
        color: outerHex,
        roughness: 0.92,
        sheen: 0.8,
        sheenRoughness: 0.65,
      });
      const innerMat = new THREE.MeshPhysicalMaterial({
        color: innerHex,
        roughness: 0.94,
        sheen: 0.7,
        sheenRoughness: 0.7,
      });

      // Plump outer bolster ring (0.94 diameter, roomy 0.62 inner sleep well)
      const bolster = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.135, 16, 28), outerMat);
      bolster.rotation.x = Math.PI / 2;
      bolster.position.set(0, 0.145, 0);
      bolster.scale.set(1.0, 1.0, 0.92);
      group.add(bolster);

      // Soft sunken inner pillow pad
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.09, 22), innerMat);
      pad.position.set(0, 0.05, 0);
      group.add(pad);

      // Tiny accent ribbon bow at front
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), innerMat);
      bow.scale.set(1.4, 0.7, 0.7);
      bow.position.set(0, 0.14, 0.47);
      group.add(bow);
      break;
    }

    case 'mushroom_house': {
      // Spacious 2x2 fairytale toadstool cottage (fits hamster with generous headroom)
      addContactShadow(group, shadowTex, 1.78, 1.78, 0.48);
      const capHex = variant?.primaryHex ?? '#C85D4F';
      const stemHex = variant?.secondaryHex ?? '#F6EDE0';
      const capMat = new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.72 });
      const stemMat = new THREE.MeshStandardMaterial({ color: stemHex, roughness: 0.88 });
      const spotMat = new THREE.MeshStandardMaterial({ color: '#FFFBF2', roughness: 0.85 });
      const hayMat = new THREE.MeshStandardMaterial({ color: '#E3C78F', roughness: 0.95 });

      // Cozy interior hay cushion
      const floorPad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.1, 24), hayMat);
      floorPad.position.set(0, 0.05, 0.02);
      group.add(floorPad);

      // Hollow cream stem wall with wide open front arch
      const stemWall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.64, 0.72, 0.72, 26, 1, true, 0.56, Math.PI * 2 - 1.12),
        stemMat
      );
      stemWall.position.set(0, 0.36, 0);
      stemWall.material.side = THREE.DoubleSide;
      group.add(stemWall);

      // Doorway arch trim posts
      const doorL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.68, 10), darkWoodMat);
      doorL.position.set(-0.37, 0.34, 0.58);
      group.add(doorL);
      const doorR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.68, 10), darkWoodMat);
      doorR.position.set(0.37, 0.34, 0.58);
      group.add(doorR);
      const lintel = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.055, 10, 18, Math.PI), darkWoodMat);
      lintel.position.set(0, 0.64, 0.58);
      group.add(lintel);

      // Big domed mushroom cap roof
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.98, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
        capMat
      );
      cap.scale.set(1.0, 0.68, 1.0);
      cap.position.set(0, 0.66, 0);
      group.add(cap);

      // Cream underside gills ring
      const gills = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.66, 0.07, 26), stemMat);
      gills.position.set(0, 0.68, 0);
      group.add(gills);

      // Playful cream spots on mushroom cap
      const spots: Array<[number, number, number, number]> = [
        [-0.45, 1.05, 0.42, 0.14],
        [0.42, 1.08, 0.38, 0.12],
        [0.02, 1.26, 0.22, 0.15],
        [-0.52, 0.96, -0.35, 0.13],
        [0.48, 0.98, -0.38, 0.14],
        [0.0, 1.04, -0.58, 0.12],
      ];
      for (const [sx, sy, sz, sr] of spots) {
        const spot = new THREE.Mesh(new THREE.SphereGeometry(sr, 12, 10), spotMat);
        spot.scale.set(1, 0.42, 1);
        spot.position.set(sx, sy, sz);
        group.add(spot);
      }
      break;
    }

    case 'cedar_cabin': {
      // Roomy 2x2 pitched-roof timber log cabin
      addContactShadow(group, shadowTex, 1.82, 1.78, 0.48);
      const wallHex = variant?.primaryHex ?? '#A67247';
      const roofHex = variant?.secondaryHex ?? '#6E4A2F';
      const cabinWallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78 });
      const cabinRoofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.82 });
      const bedMat = new THREE.MeshStandardMaterial({ color: '#EFE4D0', roughness: 0.94 });

      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.48), darkWoodMat);
      deck.position.set(0, 0.04, 0);
      group.add(deck);

      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.09, 1.12), bedMat);
      mattress.position.set(0, 0.11, -0.04);
      group.add(mattress);

      const backW = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.72, 0.12), cabinWallMat);
      backW.position.set(0, 0.44, -0.66);
      group.add(backW);

      const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 1.38), cabinWallMat);
      leftW.position.set(-0.68, 0.44, 0);
      group.add(leftW);

      const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 1.38), cabinWallMat);
      rightW.position.set(0.68, 0.44, 0);
      group.add(rightW);

      const frontL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.12), cabinWallMat);
      frontL.position.set(-0.56, 0.44, 0.64);
      group.add(frontL);

      const frontR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.12), cabinWallMat);
      frontR.position.set(0.56, 0.44, 0.64);
      group.add(frontR);

      const roofL = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.09, 1.66), cabinRoofMat);
      roofL.position.set(-0.44, 0.98, 0);
      roofL.rotation.z = 0.48;
      group.add(roofL);

      const roofR = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.09, 1.66), cabinRoofMat);
      roofR.position.set(0.44, 0.98, 0);
      roofR.rotation.z = -0.48;
      group.add(roofR);

      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), darkWoodMat);
      chim.position.set(0.38, 1.15, -0.28);
      group.add(chim);
      break;
    }

    case 'canopy_bed': {
      // Roomy 2x1 four-poster oak hamster bed with draped linen canopy
      addContactShadow(group, shadowTex, 1.84, 0.96, 0.42);
      const fabricHex = variant?.primaryHex ?? '#78967E';
      const canopyHex = variant?.secondaryHex ?? '#E9DFCF';
      const blanketMat = new THREE.MeshPhysicalMaterial({
        color: fabricHex,
        roughness: 0.9,
        sheen: 0.7,
        sheenRoughness: 0.7,
      });
      const canopyMat = new THREE.MeshStandardMaterial({
        color: canopyHex,
        roughness: 0.88,
        side: THREE.DoubleSide,
      });

      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 0.84), oakMat);
      frame.position.set(0, 0.13, 0);
      group.add(frame);

      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 0.74), canopyMat);
      mattress.position.set(0, 0.24, 0);
      group.add(mattress);

      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.13, 0.76), blanketMat);
      blanket.position.set(0.22, 0.245, 0);
      group.add(blanket);

      const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), canopyMat);
      pillow.scale.set(0.85, 0.48, 1.5);
      pillow.position.set(-0.52, 0.32, 0);
      group.add(pillow);

      const postCoords: Array<[number, number]> = [
        [-0.78, -0.38],
        [0.78, -0.38],
        [-0.78, 0.38],
        [0.78, 0.38],
      ];
      for (const [px, pz] of postCoords) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 1.05, 10), darkWoodMat);
        post.position.set(px, 0.525, pz);
        group.add(post);
      }

      const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.05, 0.84), canopyMat);
      canopyTop.position.set(0, 1.04, 0);
      group.add(canopyTop);

      const backDrape = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.78, 0.03), blanketMat);
      backDrape.position.set(0, 0.64, -0.39);
      group.add(backDrape);
      break;
    }

    case 'water_station': {
      addContactShadow(group, shadowTex, 0.72, 0.72, 0.35);
      // Oak platform base
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.06, 20), oakMat);
      base.position.set(0, 0.03, 0);
      group.add(base);

      // Upright wooden post & bracket
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.78, 12), oakMat);
      post.position.set(0, 0.42, -0.12);
      group.add(post);

      const holder = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 10, 20), brassMat);
      holder.rotation.x = Math.PI / 2;
      holder.position.set(0, 0.54, 0.04);
      group.add(holder);

      // Glass water bottle (respects QualityProfile transmission & physical material flags)
      const useTrans = profile.usePhysicalTransmission && !isSoftwareGl;
      const glassMat = profile.usePhysicalMaterials
        ? new THREE.MeshPhysicalMaterial({
            color: '#DFF3FA',
            roughness: 0.08,
            metalness: 0.0,
            transmission: useTrans ? 0.82 : 0,
            transparent: true,
            opacity: useTrans ? 1.0 : 0.55,
            ior: 1.48,
            thickness: 0.2,
            clearcoat: 1.0,
            depthWrite: false,
          })
        : new THREE.MeshStandardMaterial({
            color: '#DFF3FA',
            roughness: 0.12,
            metalness: 0.0,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
          });
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.38, 18), glassMat);
      bottle.position.set(0, 0.56, 0.04);
      bottle.renderOrder = 2;
      group.add(bottle);

      // Inner crisp blue water column pivoted at its bottom (y = 0.38) so scale.y tracks tank %
      const waterMat = profile.usePhysicalMaterials
        ? new THREE.MeshPhysicalMaterial({
            color: '#6BB8D9',
            roughness: 0.12,
            clearcoat: 0.9,
          })
        : new THREE.MeshStandardMaterial({
            color: '#6BB8D9',
            roughness: 0.15,
          });
      const waterGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.32, 16);
      waterGeo.translate(0, 0.16, 0);
      const waterFill = new THREE.Mesh(waterGeo, waterMat);
      waterFill.position.set(0, 0.38, 0.04);
      group.add(waterFill);
      result.waterFillMesh = waterFill;

      // Bottle cap & angled stainless drinking spout
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.05, 16), brassMat);
      cap.position.set(0, 0.76, 0.04);
      group.add(cap);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10), brassMat);
      nozzle.position.set(0, 0.32, 0.09);
      nozzle.rotation.x = 0.45;
      group.add(nozzle);

      // Ceramic drip dish underneath
      const dishMat = new THREE.MeshPhysicalMaterial({
        color: '#E8E2D6',
        roughness: 0.25,
        clearcoat: 0.6,
      });
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.05, 18), dishMat);
      dish.position.set(0, 0.085, 0.12);
      group.add(dish);
      break;
    }

    case 'food_bowl': {
      addContactShadow(group, shadowTex, 0.66, 0.66, 0.35);
      // Glazed stoneware lathe bowl
      const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.19, 0.0),
        new THREE.Vector2(0.25, 0.11),
        new THREE.Vector2(0.24, 0.17),
        new THREE.Vector2(0.205, 0.17),
        new THREE.Vector2(0.19, 0.06),
        new THREE.Vector2(0.0, 0.05),
      ];
      const bowlGeo = new THREE.LatheGeometry(pts, 24);
      const ceramicMat = new THREE.MeshPhysicalMaterial({
        color: '#5E8075',
        roughness: 0.24,
        metalness: 0.0,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
      });
      const bowl = new THREE.Mesh(bowlGeo, ceramicMat);
      group.add(bowl);

      // Cream stoneware rim trim
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.225, 0.018, 10, 24),
        new THREE.MeshStandardMaterial({ color: '#EAE1CF', roughness: 0.35 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.165;
      group.add(rim);

      // Fillable grain & seed group pivoted at the bowl interior bottom (y = 0.055)
      const foodFillGroup = new THREE.Group();
      foodFillGroup.position.y = 0.055;
      group.add(foodFillGroup);

      // Mound of wholesome golden grain & seeds
      const grainMat = new THREE.MeshStandardMaterial({ color: '#D7AE6E', roughness: 0.88 });
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10), grainMat);
      mound.scale.set(1, 0.38, 1);
      mound.position.y = 0.055;
      foodFillGroup.add(mound);

      // Decorative seed accents on top
      const seedMat = new THREE.MeshStandardMaterial({ color: '#4A433C', roughness: 0.65 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.03, 4, 6), seedMat);
        s.position.set(Math.cos(a) * 0.08, 0.11, Math.sin(a) * 0.08);
        s.rotation.set(0.8, a, 0.4);
        foodFillGroup.add(s);
      }
      result.foodFillGroup = foodFillGroup;
      break;
    }

    case 'floor_lamp': {
      addContactShadow(group, shadowTex, 0.72, 0.72, 0.36);
      // Weighted turned oak & brass tripod/base
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.07, 22), darkWoodMat);
      base.position.y = 0.035;
      group.add(base);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.06, 16), brassMat);
      collar.position.y = 0.09;
      group.add(collar);

      // Slender brushed brass stem
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.48, 12), brassMat);
      stem.position.y = 0.82;
      group.add(stem);

      // Linen drum lampshade with warm emissive glow driven by Day/Night cycle
      const shadeMat = new THREE.MeshStandardMaterial({
        color: '#F5ECDC',
        emissive: new THREE.Color('#FFB85C'),
        emissiveIntensity: 0.15,
        roughness: 0.88,
        side: THREE.DoubleSide,
      });
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.32, 0.36, 24, 1, true),
        shadeMat
      );
      shade.position.y = 1.56;
      group.add(shade);

      const shadeRimTop = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 8, 24), brassMat);
      shadeRimTop.rotation.x = Math.PI / 2;
      shadeRimTop.position.y = 1.74;
      group.add(shadeRimTop);

      const shadeRimBot = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.012, 8, 24), brassMat);
      shadeRimBot.rotation.x = Math.PI / 2;
      shadeRimBot.position.y = 1.38;
      group.add(shadeRimBot);

      // Glowing warm Edison bulb inside shade
      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#FFF4D4',
        emissive: new THREE.Color('#FFC266'),
        emissiveIntensity: 0.4,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), bulbMat);
      bulb.position.y = 1.52;
      group.add(bulb);

      // Subtle downward warm light-cone halo beneath the linen shade
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#FFD18A',
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const haloCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 1.35, 20, 1, true),
        haloMat
      );
      haloCone.position.y = 0.72;
      group.add(haloCone);

      // Soft warm ambient bounce around the shade
      const pointLight = new THREE.PointLight('#FFB45C', 0.4, 7.2, 1.65);
      pointLight.position.set(0, 1.5, 0);
      group.add(pointLight);

      result.lampLight = pointLight;
      if (profile.useSpotLampLights) {
        // Realistic downward tungsten SpotLight casting a cozy warm pool onto floor & furniture
        const spotLight = new THREE.SpotLight('#FFC374', 0.6, 8.0, Math.PI / 2.5, 0.78, 1.55);
        spotLight.position.set(0, 1.48, 0);
        spotLight.target.position.set(0, 0, 0);
        group.add(spotLight);
        group.add(spotLight.target);
        result.lampSpot = spotLight;
      }
      result.lampShadeMat = shadeMat;
      result.lampBulbMat = bulbMat;
      result.lampHaloMat = haloMat;
      result.lampKind = 'floor';
      break;
    }

    case 'fairy_lantern': {
      addContactShadow(group, shadowTex, 0.68, 0.68, 0.36);
      // Walnut lantern plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), darkWoodMat);
      plinth.position.y = 0.04;
      group.add(plinth);

      // Four slender corner wood posts
      const corners = [
        [-0.16, -0.16],
        [0.16, -0.16],
        [-0.16, 0.16],
        [0.16, 0.16],
      ];
      for (const [cx, cz] of corners) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.56, 0.035), darkWoodMat);
        post.position.set(cx, 0.34, cz);
        group.add(post);
      }

      // Roof cap & brass handle ring
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.16, 4), darkWoodMat);
      cap.position.y = 0.68;
      cap.rotation.y = Math.PI / 4;
      group.add(cap);

      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 16), brassMat);
      handle.position.y = 0.78;
      group.add(handle);

      // Warm glowing frosted glass core
      const shadeMat = new THREE.MeshStandardMaterial({
        color: '#FFF1CE',
        emissive: new THREE.Color('#FFBE55'),
        emissiveIntensity: 0.35,
        roughness: 0.45,
        transparent: true,
        opacity: 0.85,
      });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.44, 16), shadeMat);
      core.position.y = 0.32;
      group.add(core);

      // Tiny warm firefly filaments inside the lantern
      const bulbMat = new THREE.MeshStandardMaterial({
        color: '#FFF9E2',
        emissive: new THREE.Color('#FFD275'),
        emissiveIntensity: 1.2,
      });
      const beads: Array<[number, number, number]> = [
        [-0.04, 0.25, 0.03],
        [0.05, 0.36, -0.02],
        [-0.02, 0.42, -0.04],
      ];
      for (const [bx, by, bz] of beads) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), bulbMat);
        bead.position.set(bx, by, bz);
        group.add(bead);
      }

      const pointLight = new THREE.PointLight('#FFBA57', 0.3, 6.2, 1.65);
      pointLight.position.set(0, 0.42, 0);
      group.add(pointLight);

      result.lampLight = pointLight;
      result.lampShadeMat = shadeMat;
      result.lampBulbMat = bulbMat;
      result.lampKind = 'lantern';
      break;
    }

    case 'play_ball': {
      addContactShadow(group, shadowTex, 0.55, 0.55, 0.34);
      const ballGroup = new THREE.Group();
      ballGroup.position.y = 0.21;
      group.add(ballGroup);

      const ballHex = variant?.primaryHex ?? '#E08F63';
      const bandHex = variant?.secondaryHex ?? '#F3EAD9';

      const ballMat = new THREE.MeshPhysicalMaterial({
        color: ballHex,
        roughness: 0.28,
        clearcoat: 0.65,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), ballMat);
      ballGroup.add(sphere);

      // Two contrasting bands so rolling motion reads cleanly
      const band1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.208, 0.022, 8, 24),
        new THREE.MeshStandardMaterial({ color: bandHex, roughness: 0.72 })
      );
      ballGroup.add(band1);

      const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.208, 0.022, 8, 24), brassMat);
      band2.rotation.y = Math.PI / 2;
      ballGroup.add(band2);

      result.rollingBall = ballGroup;
      break;
    }

    case 'cork_tunnel': {
      addContactShadow(group, shadowTex, 1.65, 0.85, 0.4);
      const corkMat = new THREE.MeshStandardMaterial({
        color: '#7B5C43',
        roughness: 0.94,
        side: THREE.DoubleSide,
      });
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 1.48, 18, 1, true),
        corkMat
      );
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, 0.31, 0);
      group.add(tube);

      // Beveled wood end collars
      const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 10, 20), darkWoodMat);
      ringL.rotation.y = Math.PI / 2;
      ringL.position.set(-0.73, 0.31, 0);
      group.add(ringL);

      const ringR = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.032, 10, 20), darkWoodMat);
      ringR.rotation.y = Math.PI / 2;
      ringR.position.set(0.73, 0.31, 0);
      group.add(ringR);

      // Soft botanical moss tufts along top
      const mossMat = new THREE.MeshStandardMaterial({ color: '#6E8F5B', roughness: 0.95 });
      const mossPositions: Array<[number, number, number, number]> = [
        [-0.35, 0.62, 0.06, 0.08],
        [-0.24, 0.63, -0.04, 0.065],
        [0.28, 0.62, 0.05, 0.09],
        [0.4, 0.6, -0.05, 0.06],
      ];
      for (const [mx, my, mz, mr] of mossPositions) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(mr, 10, 8), mossMat);
        m.scale.set(1.3, 0.55, 1.1);
        m.position.set(mx, my, mz);
        group.add(m);
      }
      break;
    }

    case 'wooden_seesaw': {
      addContactShadow(group, shadowTex, 1.65, 0.65, 0.36);
      // Fulcrum base & triangular cradle
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.44), darkWoodMat);
      base.position.y = 0.025;
      group.add(base);

      const pivotBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.24, 3), oakMat);
      pivotBlock.position.y = 0.15;
      pivotBlock.rotation.y = Math.PI / 6;
      group.add(pivotBlock);

      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 10), brassMat);
      axle.rotation.x = Math.PI / 2;
      axle.position.y = 0.24;
      group.add(axle);

      // Tilting plank group
      const plankGroup = new THREE.Group();
      plankGroup.position.set(0, 0.26, 0);
      plankGroup.rotation.z = 0.14;
      group.add(plankGroup);

      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 0.36), cedarMat);
      plankGroup.add(plank);

      // Tactile grip cleats along plank
      for (let i = -5; i <= 5; i++) {
        const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.34), darkWoodMat);
        cleat.position.set(i * 0.13, 0.036, 0);
        plankGroup.add(cleat);
      }

      result.seesawPlank = plankGroup;
      break;
    }

    case 'climbing_bridge': {
      addContactShadow(group, shadowTex, 1.68, 0.72, 0.38);
      const pastelColors = ['#8AA890', '#D9A773', '#D48A78', '#7FA5B8', '#E2C383'];
      const count = 11;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const x = (t - 0.5) * 1.48;
        const y = 0.07 + Math.sin(t * Math.PI) * 0.42;
        const tilt = Math.cos(t * Math.PI) * 0.65;
        const mat = new THREE.MeshStandardMaterial({
          color: pastelColors[i % pastelColors.length],
          roughness: 0.75,
        });
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.48, 12), mat);
        rung.rotation.x = Math.PI / 2;
        rung.rotation.z = tilt;
        rung.position.set(x, y, 0);
        group.add(rung);
      }
      // Side rope arches via TubeGeometry
      const ropeMat = new THREE.MeshStandardMaterial({ color: '#D6C2A3', roughness: 0.92 });
      for (const zSide of [-0.21, 0.21]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.74, 0.07, zSide),
          new THREE.Vector3(-0.36, 0.38, zSide),
          new THREE.Vector3(0, 0.49, zSide),
          new THREE.Vector3(0.36, 0.38, zSide),
          new THREE.Vector3(0.74, 0.07, zSide),
        ]);
        const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.016, 6, false), ropeMat);
        group.add(rope);
      }
      break;
    }

    case 'woven_rug': {
      const primary = variant?.primaryHex ?? '#C87D55';
      const secondary = variant?.secondaryHex ?? '#EBDCC8';
      const rugTex = createWovenRugTexture(maxAnisotropy, primary, secondary);
      const rugMat = new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.96,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      // Offset Y = 0.022 so zero coplanar Z-fighting with floor tiles
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.94, 0.022, 36), rugMat);
      disc.position.y = 0.018;
      group.add(disc);

      // Raised outer braided cord edge matching colorway
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(0.92, 0.018, 8, 36),
        new THREE.MeshStandardMaterial({ color: darkenHex(primary, 0.88), roughness: 0.95 })
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.026;
      group.add(trim);
      break;
    }

    case 'monstera_plant': {
      addContactShadow(group, shadowTex, 0.68, 0.68, 0.36);
      const terraMat = new THREE.MeshStandardMaterial({ color: '#C26D4A', roughness: 0.82 });
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.36, 20), terraMat);
      pot.position.y = 0.18;
      group.add(pot);

      const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 10, 20), terraMat);
      potRim.rotation.x = Math.PI / 2;
      potRim.position.y = 0.35;
      group.add(potRim);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.21, 0.21, 0.04, 16),
        new THREE.MeshStandardMaterial({ color: '#4A372B', roughness: 0.96 })
      );
      soil.position.y = 0.33;
      group.add(soil);

      // Botanical arched stems & layered sculpted leaves
      const leafMat = new THREE.MeshStandardMaterial({
        color: '#4E7D57',
        roughness: 0.54,
        side: THREE.DoubleSide,
      });
      const leafAltMat = new THREE.MeshStandardMaterial({
        color: '#3F6A48',
        roughness: 0.58,
        side: THREE.DoubleSide,
      });

      const leafConfigs = [
        { ang: 0, h: 0.72, r: 0.22, tilt: 0.55 },
        { ang: 1.25, h: 0.84, r: 0.24, tilt: 0.45 },
        { ang: 2.5, h: 0.68, r: 0.2, tilt: 0.62 },
        { ang: 3.8, h: 0.78, r: 0.22, tilt: 0.5 },
        { ang: 5.1, h: 0.62, r: 0.18, tilt: 0.65 },
      ];
      leafConfigs.forEach((cfg, idx) => {
        const stemCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.34, 0),
          new THREE.Vector3(Math.cos(cfg.ang) * 0.08, cfg.h * 0.75, Math.sin(cfg.ang) * 0.08),
          new THREE.Vector3(Math.cos(cfg.ang) * cfg.r, cfg.h, Math.sin(cfg.ang) * cfg.r),
        ]);
        const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.012, 6, false), leafAltMat);
        group.add(stem);

        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 12, 8),
          idx % 2 === 0 ? leafMat : leafAltMat
        );
        leaf.scale.set(1.1, 0.12, 1.35);
        leaf.position.set(Math.cos(cfg.ang) * (cfg.r + 0.06), cfg.h, Math.sin(cfg.ang) * (cfg.r + 0.06));
        leaf.rotation.set(cfg.tilt, -cfg.ang + Math.PI / 2, 0);
        group.add(leaf);
      });
      break;
    }

    case 'mini_bookshelf': {
      addContactShadow(group, shadowTex, 0.88, 0.56, 0.4);
      // Outer timber cabinet
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.04, 0.04), darkWoodMat);
      back.position.set(0, 0.52, -0.18);
      group.add(back);

      for (const sx of [-0.36, 0.36]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.04, 0.4), oakMat);
        side.position.set(sx, 0.52, 0);
        group.add(side);
      }
      for (const sy of [0.04, 0.38, 0.71, 1.02]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.4), oakMat);
        shelf.position.set(0, sy, 0);
        group.add(shelf);
      }

      // Colorful clothbound miniature books
      const bookColors = ['#B85D4C', '#567B8C', '#C99B48', '#6D8C6A', '#8D6E8A', '#D1875C'];
      for (let shelfIdx = 0; shelfIdx < 2; shelfIdx++) {
        const baseY = shelfIdx === 0 ? 0.062 : 0.402;
        for (let b = 0; b < 6; b++) {
          const bh = 0.2 + ((b * 37 + shelfIdx * 13) % 7) * 0.014;
          const bw = 0.075;
          const bookMat = new THREE.MeshStandardMaterial({
            color: bookColors[(b + shelfIdx * 2) % bookColors.length],
            roughness: 0.78,
          });
          const book = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.24), bookMat);
          book.position.set(-0.24 + b * 0.088, baseY + bh / 2, 0.02);
          if (b === 5 && shelfIdx === 1) {
            book.rotation.z = -0.22;
            book.position.x += 0.03;
          }
          group.add(book);
        }
      }

      // Tiny ceramic vase trinket on top shelf
      const vase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.075, 0.18, 14),
        new THREE.MeshPhysicalMaterial({ color: '#E8DFCF', roughness: 0.22, clearcoat: 0.7 })
      );
      vase.position.set(0.15, 0.82, 0.02);
      group.add(vase);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.035), darkWoodMat);
      frame.position.set(-0.14, 0.84, -0.02);
      frame.rotation.y = 0.16;
      group.add(frame);
      break;
    }

    case 'cushion_pouf': {
      addContactShadow(group, shadowTex, 0.76, 0.76, 0.36);
      const poufHex = variant?.primaryHex ?? '#7D9985';
      const pipingHex = variant?.secondaryHex ?? '#F3EAD9';
      const poufMat = new THREE.MeshStandardMaterial({ color: poufHex, roughness: 0.94 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), poufMat);
      body.scale.set(1.06, 0.68, 1.06);
      body.position.y = 0.22;
      group.add(body);

      const piping = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.018, 8, 28),
        new THREE.MeshStandardMaterial({ color: pipingHex, roughness: 0.92 })
      );
      piping.rotation.x = Math.PI / 2;
      piping.position.y = 0.24;
      group.add(piping);

      const button = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 14), oakMat);
      button.position.y = 0.44;
      group.add(button);
      break;
    }

    case 'sand_bath': {
      addContactShadow(group, shadowTex, 0.94, 0.94, 0.36);
      const glazeHex = variant?.primaryHex ?? '#7D9985';
      const rimHex = variant?.secondaryHex ?? '#EFE6D8';
      const ceramicMat = new THREE.MeshStandardMaterial({
        color: glazeHex,
        roughness: 0.28,
        metalness: 0.04,
      });
      const rimMat = new THREE.MeshStandardMaterial({
        color: rimHex,
        roughness: 0.32,
      });
      const sandMat = new THREE.MeshStandardMaterial({
        color: '#E7D3AD',
        roughness: 0.95,
      });

      // Outer glazed ceramic basin
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.36, 0.2, 28), ceramicMat);
      basin.position.y = 0.1;
      group.add(basin);

      // Soft rolled ceramic rim
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.036, 10, 28), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.2;
      group.add(rim);

      // Fine golden bathing sand bed + gentle dunes
      const sandBed = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.35, 0.05, 24), sandMat);
      sandBed.position.y = 0.155;
      group.add(sandBed);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const dune = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), sandMat);
        dune.scale.set(1.2, 0.28, 1.0);
        dune.position.set(Math.cos(a) * 0.14, 0.18, Math.sin(a) * 0.14);
        group.add(dune);
      }

      // Clumps group shown progressively as sandBathDirtiness increases
      const clumps = new THREE.Group();
      const clumpMat = new THREE.MeshStandardMaterial({ color: '#B39464', roughness: 0.98 });
      const clumpCoords: Array<[number, number, number]> = [
        [-0.14, 0.185, 0.08],
        [0.12, 0.185, -0.11],
        [0.04, 0.185, 0.16],
        [-0.17, 0.185, -0.09],
        [0.18, 0.185, 0.06],
      ];
      clumpCoords.forEach(([cx, cy, cz], idx) => {
        const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036 + (idx % 2) * 0.012, 0), clumpMat);
        c.scale.set(1.1, 0.55, 1.0);
        c.position.set(cx, cy, cz);
        clumps.add(c);
      });
      clumps.visible = false;
      group.add(clumps);
      result.sandClumpsGroup = clumps;
      break;
    }

    case 'dig_box': {
      addContactShadow(group, shadowTex, 1.78, 0.94, 0.38);
      const wallThick = 0.06;
      const boxW = 1.62;
      const boxD = 0.8;
      const boxH = 0.34;

      // Wooden base & three timber walls
      const base = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.05, boxD), darkWoodMat);
      base.position.y = 0.025;
      group.add(base);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, wallThick), oakMat);
      backWall.position.set(0, boxH * 0.5 + 0.04, -boxD * 0.5 + wallThick * 0.5);
      group.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, boxH, boxD), oakMat);
      leftWall.position.set(-boxW * 0.5 + wallThick * 0.5, boxH * 0.5 + 0.04, 0);
      group.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, boxH, boxD), oakMat);
      rightWall.position.set(boxW * 0.5 - wallThick * 0.5, boxH * 0.5 + 0.04, 0);
      group.add(rightWall);

      // Front low rail + clear acrylic peek panel
      const frontRail = new THREE.Mesh(new THREE.BoxGeometry(boxW, 0.09, wallThick), oakMat);
      frontRail.position.set(0, 0.085, boxD * 0.5 - wallThick * 0.5);
      group.add(frontRail);

      const acrylicMat = new THREE.MeshPhysicalMaterial({
        color: '#F5FAFC',
        transparent: true,
        opacity: 0.32,
        roughness: 0.12,
        metalness: 0.02,
      });
      const frontPane = new THREE.Mesh(new THREE.BoxGeometry(boxW - 0.12, 0.22, 0.025), acrylicMat);
      frontPane.position.set(0, 0.24, boxD * 0.5 - wallThick * 0.5);
      group.add(frontPane);

      // Deep layered paper bedding + fluffy mounds on top
      const beddingBaseMat = new THREE.MeshStandardMaterial({ color: '#EAE0CE', roughness: 0.96 });
      const beddingAccentMat = new THREE.MeshStandardMaterial({ color: '#D7CBB6', roughness: 0.96 });
      const beddingBlock = new THREE.Mesh(
        new THREE.BoxGeometry(boxW - 0.13, 0.24, boxD - 0.13),
        beddingBaseMat
      );
      beddingBlock.position.y = 0.17;
      group.add(beddingBlock);

      for (let i = 0; i < 11; i++) {
        const px = -0.58 + (i / 10) * 1.16;
        const pz = Math.sin(i * 2.1) * 0.19;
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.12 + (i % 3) * 0.025, 1),
          i % 3 === 0 ? beddingAccentMat : beddingBaseMat
        );
        puff.scale.set(1.15, 0.62, 1.05);
        puff.position.set(px, 0.3 + (i % 2) * 0.03, pz);
        group.add(puff);
      }
      break;
    }

    case 'chew_stand': {
      addContactShadow(group, shadowTex, 0.66, 0.66, 0.34);
      // Heavy wooden block base with drilled holes
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.1, 20), oakMat);
      base.position.y = 0.05;
      group.add(base);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 16), darkWoodMat);
      collar.position.y = 0.12;
      group.add(collar);

      const spraysGroup = new THREE.Group();
      spraysGroup.position.y = 0.13;

      const stemMat = new THREE.MeshStandardMaterial({ color: '#9C8B5A', roughness: 0.85 });
      const milletMat = new THREE.MeshStandardMaterial({ color: '#DFAF4F', roughness: 0.78 });
      const twigMat = new THREE.MeshStandardMaterial({ color: '#7D5436', roughness: 0.9 });

      // 3 upright golden millet sprays
      const spraySpecs: Array<[number, number, number, number, number]> = [
        [-0.07, 0.04, 0.14, 0.06, 0.56],
        [0.06, -0.05, -0.12, 0.08, 0.62],
        [0.01, 0.07, 0.04, -0.14, 0.52],
      ];
      spraySpecs.forEach(([sx, sz, rz, rx, h]) => {
        const stalk = new THREE.Group();
        stalk.position.set(sx, 0, sz);
        stalk.rotation.set(rx, 0, rz);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, h, 7), stemMat);
        stem.position.y = h * 0.5;
        stalk.add(stem);

        // Plump millet seed clusters along upper half
        for (let b = 0; b < 6; b++) {
          const t = 0.45 + (b / 5) * 0.5;
          const rad = 0.036 - Math.abs(b - 2.5) * 0.004;
          const cluster = new THREE.Mesh(new THREE.SphereGeometry(rad, 8, 7), milletMat);
          cluster.scale.set(1.0, 1.25, 1.0);
          cluster.position.set(Math.sin(b * 2.3) * 0.014, h * t, Math.cos(b * 2.3) * 0.014);
          stalk.add(cluster);
        }
        spraysGroup.add(stalk);
      });

      // 2 crisp applewood chew twigs
      const twigSpecs: Array<[number, number, number, number]> = [
        [-0.09, -0.06, 0.22, -0.12],
        [0.09, 0.05, -0.2, 0.14],
      ];
      twigSpecs.forEach(([tx, tz, rz, rx]) => {
        const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.38, 8), twigMat);
        twig.position.set(tx, 0.18, tz);
        twig.rotation.set(rx, 0, rz);
        spraysGroup.add(twig);
      });

      group.add(spraysGroup);
      result.chewSpraysGroup = spraysGroup;
      break;
    }

    // ==================== KITCHEN ROOM PROPS ====================
    case 'mini_fridge': {
      addContactShadow(group, shadowTex, 0.84, 0.82, 0.4);
      const mintMat = new THREE.MeshPhysicalMaterial({
        color: '#8EC3B0',
        roughness: 0.24,
        clearcoat: 0.55,
      });
      const creamInnerMat = new THREE.MeshStandardMaterial({ color: '#FAF5EB', roughness: 0.55 });
      const chromeMat = new THREE.MeshStandardMaterial({
        color: '#E3E7EA',
        roughness: 0.18,
        metalness: 0.86,
      });

      // Chrome retro feet
      for (const fx of [-0.28, 0.28]) {
        for (const fz of [-0.26, 0.26]) {
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.07, 10), chromeMat);
          foot.position.set(fx, 0.035, fz);
          group.add(foot);
        }
      }

      // Main cabinet shell (hollow-feeling interior visible when door swings open)
      const carcass = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.04, 0.62), mintMat);
      carcass.position.set(0, 0.58, -0.04);
      group.add(carcass);

      const interior = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.04), creamInnerMat);
      interior.position.set(0, 0.58, 0.26);
      group.add(interior);

      // Two interior shelves + tiny orange juice carton & cheese wedge inside
      for (const sy of [0.44, 0.72]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.022, 0.12), chromeMat);
        shelf.position.set(0, sy, 0.24);
        group.add(shelf);
      }
      const carton = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.18, 0.09),
        new THREE.MeshStandardMaterial({ color: '#E8904C', roughness: 0.5 })
      );
      carton.position.set(-0.14, 0.54, 0.23);
      group.add(carton);

      // Rounded top cap
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.6), mintMat);
      topCap.position.set(0, 1.12, -0.04);
      group.add(topCap);

      // Hinged front door pivoted on its right edge (+0.34, 0.58, 0.28) so positive Y rotation swings it open
      const doorPivot = new THREE.Group();
      doorPivot.position.set(0.34, 0.58, 0.28);
      group.add(doorPivot);

      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.08), mintMat);
      doorPanel.position.set(-0.34, 0, 0.03);
      doorPivot.add(doorPanel);

      // Freezer seam strip & retro chrome latch handle
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.018, 0.085), chromeMat);
      seam.position.set(-0.34, 0.2, 0.032);
      doorPivot.add(seam);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.055), chromeMat);
      handle.position.set(-0.58, -0.04, 0.09);
      doorPivot.add(handle);

      result.hingedDoor = doorPivot;
      break;
    }

    case 'toy_stove': {
      addContactShadow(group, shadowTex, 0.86, 0.82, 0.4);
      const enamelMat = new THREE.MeshPhysicalMaterial({
        color: '#D9725B',
        roughness: 0.28,
        clearcoat: 0.48,
      });
      const ironMat = new THREE.MeshStandardMaterial({
        color: '#342E2B',
        roughness: 0.62,
        metalness: 0.35,
      });
      const copperMat = new THREE.MeshStandardMaterial({
        color: '#C87544',
        roughness: 0.26,
        metalness: 0.82,
      });

      // Range body + splashback
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.72, 0.7), enamelMat);
      body.position.set(0, 0.36, 0);
      group.add(body);

      const splash = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.18, 0.08), enamelMat);
      splash.position.set(0, 0.81, -0.31);
      group.add(splash);

      // Cream cooktop deck + 4 cast-iron burner grates
      const topDeck = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.72), creamFabricMat);
      topDeck.position.set(0, 0.74, 0);
      group.add(topDeck);

      for (const bx of [-0.19, 0.19]) {
        for (const bz of [-0.15, 0.16]) {
          const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.025, 16), ironMat);
          burner.position.set(bx, 0.77, bz);
          group.add(burner);
        }
      }

      // Copper stockpot with lid on front-left burner
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.14, 18), copperMat);
      pot.position.set(-0.19, 0.85, 0.16);
      group.add(pot);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.022, 18), copperMat);
      lid.position.set(-0.19, 0.93, 0.16);
      group.add(lid);
      const lidKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), brassMat);
      lidKnob.position.set(-0.19, 0.955, 0.16);
      group.add(lidKnob);

      // Front oven window & brass rail + 4 control knobs
      const ovenDoor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.04), enamelMat);
      ovenDoor.position.set(0, 0.31, 0.36);
      group.add(ovenDoor);
      const ovenWindow = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.22, 0.045),
        new THREE.MeshStandardMaterial({ color: '#4A392E', roughness: 0.2, metalness: 0.25 })
      );
      ovenWindow.position.set(0, 0.31, 0.365);
      group.add(ovenWindow);
      const ovenBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 10), brassMat);
      ovenBar.rotation.z = Math.PI / 2;
      ovenBar.position.set(0, 0.47, 0.4);
      group.add(ovenBar);

      for (let i = 0; i < 4; i++) {
        const kx = -0.24 + i * 0.16;
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.035, 12), brassMat);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(kx, 0.63, 0.365);
        group.add(knob);
      }
      break;
    }

    case 'counter_sink': {
      addContactShadow(group, shadowTex, 1.84, 0.86, 0.42);
      const cabinetMat = new THREE.MeshStandardMaterial({ color: '#E8DFD1', roughness: 0.68 });
      const porcelainMat = new THREE.MeshPhysicalMaterial({
        color: '#FAF8F4',
        roughness: 0.18,
        clearcoat: 0.7,
      });

      // Lower 2x1 cabinet box + toe-kick plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.68), darkWoodMat);
      plinth.position.set(0, 0.04, 0);
      group.add(plinth);

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.6, 0.72), cabinetMat);
      cabinet.position.set(0, 0.38, 0);
      group.add(cabinet);

      // Butcher-block oak countertop
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.78), oakMat);
      counter.position.set(0, 0.71, 0);
      group.add(counter);

      // 3 Shaker front cabinet doors with brass pulls
      for (const dx of [-0.54, 0, 0.54]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.03), creamFabricMat);
        door.position.set(dx, 0.38, 0.365);
        group.add(door);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), brassMat);
        knob.position.set(dx + 0.17, 0.42, 0.39);
        group.add(knob);
      }

      // Farmhouse apron sink basin on left + gooseneck brass faucet
      const basin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.16, 0.52), porcelainMat);
      basin.position.set(-0.38, 0.72, 0.02);
      group.add(basin);

      // Dynamic water fill column inside sink & side drinking dispenser so waterTankLevel scales cleanly
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: '#6BB8D9',
        roughness: 0.12,
        clearcoat: 0.9,
      });
      const waterGeo = new THREE.BoxGeometry(0.54, 0.1, 0.42);
      waterGeo.translate(0, 0.05, 0);
      const waterFill = new THREE.Mesh(waterGeo, waterMat);
      waterFill.position.set(-0.38, 0.71, 0.02);
      group.add(waterFill);
      result.waterFillMesh = waterFill;

      const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 10), brassMat);
      faucetStem.position.set(-0.38, 0.85, -0.2);
      group.add(faucetStem);
      const faucetArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.02, 8, 16, Math.PI),
        brassMat
      );
      faucetArch.rotation.y = Math.PI / 2;
      faucetArch.position.set(-0.38, 0.95, -0.12);
      group.add(faucetArch);

      // Low hamster drinking dish + spout on front right
      const lowDish = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.05, 16), porcelainMat);
      lowDish.position.set(0.46, 0.025, 0.44);
      group.add(lowDish);
      break;
    }

    case 'teacup_hideout': {
      addContactShadow(group, shadowTex, 0.92, 0.92, 0.38);
      const cupMat = new THREE.MeshPhysicalMaterial({
        color: '#E6A49A',
        roughness: 0.22,
        clearcoat: 0.75,
        side: THREE.DoubleSide,
      });
      const saucerMat = new THREE.MeshPhysicalMaterial({
        color: '#FAF3E8',
        roughness: 0.2,
        clearcoat: 0.72,
      });

      // Porcelain saucer base with gold rim
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.06, 26), saucerMat);
      saucer.position.y = 0.03;
      group.add(saucer);
      const saucerRim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.014, 8, 28), brassMat);
      saucerRim.rotation.x = Math.PI / 2;
      saucerRim.position.y = 0.06;
      group.add(saucerRim);

      // Oversized open teacup shell (270° arc leaving a cozy front entrance for napping!)
      const cupWall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.27, 0.48, 24, 1, true, Math.PI * 0.26, Math.PI * 1.48),
        cupMat
      );
      cupWall.position.y = 0.29;
      group.add(cupWall);

      // Curved porcelain ear handle on right side
      const ear = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.032, 10, 18, Math.PI * 1.15),
        saucerMat
      );
      ear.rotation.z = -Math.PI / 2;
      ear.position.set(0.33, 0.31, 0);
      group.add(ear);

      // Plush tufted fleece nap cushion tucked inside the teacup
      const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 12), creamFabricMat);
      cushion.scale.set(1, 0.38, 1);
      cushion.position.set(0, 0.11, 0);
      group.add(cushion);
      break;
    }

    case 'fruit_bowl_table': {
      addContactShadow(group, shadowTex, 0.78, 0.78, 0.36);
      // Low hamster-accessible kitchen pedestal table
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 20), darkWoodMat);
      foot.position.y = 0.025;
      group.add(foot);
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.22, 14), oakMat);
      pedestal.position.y = 0.15;
      group.add(pedestal);
      const tabletop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.35, 0.05, 24), oakMat);
      tabletop.position.y = 0.28;
      group.add(tabletop);

      // Glazed ceramic fruit & grain bowl on top
      const bowlMat = new THREE.MeshPhysicalMaterial({
        color: '#FAF3E6',
        roughness: 0.24,
        clearcoat: 0.65,
      });
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.11, 20), bowlMat);
      bowl.position.y = 0.355;
      group.add(bowl);

      // Fillable fruit & golden grain mound
      const foodFillGroup = new THREE.Group();
      foodFillGroup.position.y = 0.36;
      group.add(foodFillGroup);

      const grain = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 14, 10),
        new THREE.MeshStandardMaterial({ color: '#D7AE6E', roughness: 0.86 })
      );
      grain.scale.set(1, 0.38, 1);
      grain.position.y = 0.04;
      foodFillGroup.add(grain);

      const fruitSpecs: Array<[number, number, string]> = [
        [-0.07, 0.04, '#D9534F'],
        [0.08, 0.03, '#F2C14E'],
        [0.01, -0.07, '#7BB66E'],
      ];
      for (const [fx, fz, col] of fruitSpecs) {
        const fr = new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 12, 10),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
        );
        fr.position.set(fx, 0.09, fz);
        foodFillGroup.add(fr);
      }
      result.foodFillGroup = foodFillGroup;
      break;
    }

    case 'rolling_pin_chew': {
      addContactShadow(group, shadowTex, 0.72, 0.52, 0.34);
      // Low baker cradle base
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.34), darkWoodMat);
      base.position.y = 0.03;
      group.add(base);
      for (const sx of [-0.22, 0.22]) {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.24), darkWoodMat);
        upright.position.set(sx, 0.12, 0);
        group.add(upright);
      }

      // Chewable rolling pin + colorful oat-straw rings (vibrates when gnawed!)
      const chewGroup = new THREE.Group();
      chewGroup.position.set(0, 0.2, 0);
      group.add(chewGroup);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.38, 18), cedarMat);
      barrel.rotation.z = Math.PI / 2;
      chewGroup.add(barrel);

      const handleMat = new THREE.MeshStandardMaterial({ color: '#C95B48', roughness: 0.55 });
      for (const hx of [-0.26, 0.26]) {
        const h = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.14, 12), handleMat);
        h.rotation.z = Math.PI / 2;
        h.position.x = hx;
        chewGroup.add(h);
      }

      const ringColors = ['#E5B85B', '#88AB75', '#D97F54'];
      ringColors.forEach((col, idx) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.096, 0.022, 10, 18),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.x = (idx - 1) * 0.11;
        chewGroup.add(ring);
      });

      result.chewSpraysGroup = chewGroup;
      break;
    }

    // ==================== PLAYGROUND ROOM PROPS ====================
    case 'mini_slide': {
      addContactShadow(group, shadowTex, 1.8, 0.82, 0.4);
      const deckMat = new THREE.MeshStandardMaterial({ color: '#5B9279', roughness: 0.62 });
      const chuteMat = new THREE.MeshPhysicalMaterial({
        color: '#E28743',
        roughness: 0.26,
        clearcoat: 0.58,
      });

      // 4 cedar tower posts supporting the top lookout platform at (-0.52, 0.62, 0)
      for (const px of [-0.76, -0.28]) {
        for (const pz of [-0.26, 0.26]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.92, 10), oakMat);
          post.position.set(px, 0.46, pz);
          group.add(post);
        }
      }

      const platform = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.58), deckMat);
      platform.position.set(-0.52, 0.62, 0);
      group.add(platform);

      // Guard rails on platform sides
      for (const rz of [-0.26, 0.26]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.045, 0.04), cedarMat);
        rail.position.set(-0.52, 0.86, rz);
        group.add(rail);
      }

      // Wooden ladder rungs on left (-X)
      for (let i = 0; i < 4; i++) {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.48, 8), cedarMat);
        rung.rotation.x = Math.PI / 2;
        rung.position.set(-0.79, 0.14 + i * 0.14, 0);
        group.add(rung);
      }

      // Angled glossy tangerine slide chute + raised side rails descending toward +X
      const chuteGroup = new THREE.Group();
      chuteGroup.position.set(0.24, 0.33, 0);
      chuteGroup.rotation.z = -0.54;
      group.add(chuteGroup);

      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 0.44), chuteMat);
      chuteGroup.add(bed);
      for (const sz of [-0.22, 0.22]) {
        const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.11, 0.04), chuteMat);
        sideWall.position.set(0, 0.045, sz);
        chuteGroup.add(sideWall);
      }

      result.perchHeight = 0.65;
      result.perchOffsetX = -0.52;
      break;
    }

    case 'swing_set': {
      addContactShadow(group, shadowTex, 1.82, 0.88, 0.38);
      const frameMat = new THREE.MeshStandardMaterial({ color: '#6E9887', roughness: 0.55 });
      const ropeMat = new THREE.MeshStandardMaterial({ color: '#E2D2B5', roughness: 0.9 });

      // Two A-frame side supports at x = -0.74 and x = +0.74
      for (const sx of [-0.74, 0.74]) {
        for (const tilt of [-0.26, 0.26]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 1.22, 10), oakMat);
          leg.position.set(sx, 0.58, Math.sin(tilt) * 0.58);
          leg.rotation.x = -tilt;
          group.add(leg);
        }
      }

      // Top sage crossbar at y = 1.14
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.64, 12), frameMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0, 1.14, 0);
      group.add(crossbar);

      // Swinging pendulum group pivoted at the top crossbar so rotation.x rocks the swing naturally!
      const pendulum = new THREE.Group();
      pendulum.position.set(0, 1.14, 0);
      pendulum.rotation.x = 0.12;
      group.add(pendulum);

      for (const rx of [-0.26, 0.26]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.84, 8), ropeMat);
        rope.position.set(rx, -0.42, 0);
        pendulum.add(rope);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.048, 0.28), cedarMat);
      seat.position.set(0, -0.84, 0);
      pendulum.add(seat);

      result.swingPendulum = pendulum;
      break;
    }

    case 'sandbox': {
      addContactShadow(group, shadowTex, 1.88, 1.88, 0.4);
      const sandMat = new THREE.MeshStandardMaterial({ color: '#E7D3AD', roughness: 0.95 });
      const wallL = 1.76;
      const wallH = 0.22;
      const wallT = 0.09;

      // 4 cedar timber perimeter beams (2x2 footprint)
      for (const sz of [-wallL / 2 + wallT / 2, wallL / 2 - wallT / 2]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(wallL, wallH, wallT), oakMat);
        beam.position.set(0, wallH / 2, sz);
        group.add(beam);
      }
      for (const sx of [-wallL / 2 + wallT / 2, wallL / 2 - wallT / 2]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, wallL - wallT * 2), oakMat);
        beam.position.set(sx, wallH / 2, 0);
        group.add(beam);
      }

      // 4 painted corner bench seats
      const seatColors = ['#E07A5F', '#81B29A', '#F2CC8F', '#6D9DC5'];
      const corners: Array<[number, number, number]> = [
        [-0.72, -0.72, Math.PI / 4],
        [0.72, -0.72, -Math.PI / 4],
        [-0.72, 0.72, -Math.PI / 4],
        [0.72, 0.72, Math.PI / 4],
      ];
      corners.forEach(([cx, cz, rot], idx) => {
        const cornerSeat = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.035, 0.18),
          new THREE.MeshStandardMaterial({ color: seatColors[idx], roughness: 0.6 })
        );
        cornerSeat.position.set(cx, wallH + 0.018, cz);
        cornerSeat.rotation.y = rot;
        group.add(cornerSeat);
      });

      // Fluffy golden sand fill + gentle sculpted sandcastle & bucket
      const sandBed = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 1.58), sandMat);
      sandBed.position.y = 0.08;
      group.add(sandBed);

      const castle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.14, 14), sandMat);
      castle.position.set(-0.42, 0.2, -0.38);
      group.add(castle);

      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.07, 0.13, 14),
        new THREE.MeshStandardMaterial({ color: '#D95D4E', roughness: 0.38 })
      );
      bucket.position.set(0.46, 0.21, -0.44);
      bucket.rotation.z = 0.24;
      group.add(bucket);

      // Siftable sand clumps group
      const clumps = new THREE.Group();
      const clumpMat = new THREE.MeshStandardMaterial({ color: '#B39464', roughness: 0.98 });
      const coords: Array<[number, number]> = [
        [-0.25, 0.2],
        [0.3, 0.18],
        [0.05, -0.28],
        [-0.36, -0.05],
        [0.24, 0.42],
      ];
      coords.forEach(([cx, cz], idx) => {
        const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045 + (idx % 2) * 0.015, 0), clumpMat);
        c.scale.set(1.1, 0.55, 1.0);
        c.position.set(cx, 0.165, cz);
        clumps.add(c);
      });
      clumps.visible = false;
      group.add(clumps);
      result.sandClumpsGroup = clumps;
      break;
    }

    case 'merry_go_round': {
      addContactShadow(group, shadowTex, 0.9, 0.9, 0.38);
      // Grounded park pivot plate
      const basePlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.05, 22),
        new THREE.MeshStandardMaterial({ color: '#64727A', roughness: 0.6, metalness: 0.3 })
      );
      basePlate.position.y = 0.025;
      group.add(basePlate);

      // Horizontal spinning carousel platter + rainbow grab arches!
      const platterGroup = new THREE.Group();
      platterGroup.position.y = 0.12;
      group.add(platterGroup);

      const segColors = ['#E06D53', '#F2C14E', '#6EA887', '#5B9AC4'];
      for (let i = 0; i < 4; i++) {
        const startA = (i / 4) * Math.PI * 2;
        const wedge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.41, 0.055, 12, 1, false, startA, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: segColors[i], roughness: 0.45 })
        );
        platterGroup.add(wedge);

        // Curved chrome/painted grab bar arch per quadrant
        const bar = new THREE.Mesh(
          new THREE.TorusGeometry(0.16, 0.018, 8, 16, Math.PI),
          new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.25, metalness: 0.35 })
        );
        bar.position.set(Math.cos(startA) * 0.2, 0.03, Math.sin(startA) * 0.2);
        bar.rotation.y = -startA;
        platterGroup.add(bar);
      }

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 14), brassMat);
      hub.position.y = 0.16;
      platterGroup.add(hub);

      result.carouselPlatter = platterGroup;
      break;
    }

    case 'hopscotch_mat': {
      const matTex = createHopscotchMatTexture(maxAnisotropy);
      const rugMat = new THREE.MeshStandardMaterial({
        map: matTex,
        roughness: 0.9,
        metalness: 0.0,
      });
      const matMesh = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.024, 1.84), rugMat);
      matMesh.position.y = 0.012;
      group.add(matMesh);
      break;
    }

    case 'park_bench': {
      addContactShadow(group, shadowTex, 1.76, 0.8, 0.4);
      const ironMat = new THREE.MeshStandardMaterial({
        color: '#38463D',
        roughness: 0.5,
        metalness: 0.55,
      });

      // Wrought-iron leg frames & armrests
      for (const lx of [-0.72, 0, 0.72]) {
        const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.06), ironMat);
        frontLeg.position.set(lx, 0.17, 0.22);
        group.add(frontLeg);
        const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.06), ironMat);
        backLeg.position.set(lx, 0.36, -0.2);
        backLeg.rotation.x = -0.1;
        group.add(backLeg);
        const seatBrace = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.48), ironMat);
        seatBrace.position.set(lx, 0.33, 0.01);
        group.add(seatBrace);
      }
      for (const ax of [-0.72, 0.72]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.46), ironMat);
        arm.position.set(ax, 0.5, 0.02);
        group.add(arm);
      }

      // Warm oak seat slats & backrest slats
      for (let i = 0; i < 4; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.035, 0.095), oakMat);
        slat.position.set(0, 0.365, -0.14 + i * 0.12);
        group.add(slat);
      }
      for (let i = 0; i < 3; i++) {
        const bSlat = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 0.035), cedarMat);
        bSlat.position.set(0, 0.48 + i * 0.11, -0.21 - i * 0.012);
        bSlat.rotation.x = -0.1;
        group.add(bSlat);
      }
      break;
    }

    // ==================== CLASSROOM ROOM PROPS ====================
    case 'school_desk': {
      addContactShadow(group, shadowTex, 0.86, 0.78, 0.38);
      const steelMat = new THREE.MeshStandardMaterial({
        color: '#5A6D7C',
        roughness: 0.42,
        metalness: 0.55,
      });

      // 4 tubular slate-blue steel legs
      for (const lx of [-0.33, 0.33]) {
        for (const lz of [-0.24, 0.24]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.44, 10), steelMat);
          leg.position.set(lx, 0.22, lz);
          group.add(leg);
        }
      }

      // Open book cubby box + honey-oak desktop at y = 0.48
      const cubby = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.11, 0.52), steelMat);
      cubby.position.set(0, 0.41, 0);
      group.add(cubby);

      const desktop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.045, 0.62), oakMat);
      desktop.position.set(0, 0.48, 0);
      group.add(desktop);

      // Tiny open notebook & yellow pencil on the corner of the desktop
      const notebook = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.02, 0.3),
        new THREE.MeshStandardMaterial({ color: '#FAF6EC', roughness: 0.85 })
      );
      notebook.position.set(-0.18, 0.515, -0.05);
      notebook.rotation.y = 0.15;
      group.add(notebook);

      const pencil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8),
        new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.5 })
      );
      pencil.rotation.z = Math.PI / 2;
      pencil.position.set(0.08, 0.515, -0.22);
      group.add(pencil);

      result.perchHeight = 0.51;
      break;
    }

    case 'easel_chalkboard': {
      addContactShadow(group, shadowTex, 0.82, 0.68, 0.36);
      // A-frame oak easel legs
      for (const lx of [-0.32, 0.32]) {
        const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.24, 0.045), oakMat);
        frontLeg.position.set(lx, 0.6, 0.12);
        frontLeg.rotation.x = -0.14;
        group.add(frontLeg);

        const rearLeg = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.18, 0.042), darkWoodMat);
        rearLeg.position.set(lx * 0.85, 0.57, -0.16);
        rearLeg.rotation.x = 0.22;
        group.add(rearLeg);
      }

      // Framed slate-green chalkboard with chalk math & sunflower doodle
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.05), oakMat);
      boardFrame.position.set(0, 0.84, 0.07);
      boardFrame.rotation.x = -0.14;
      group.add(boardFrame);

      const chalkTex = createChalkboardDoodleTexture(maxAnisotropy);
      const slate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.5),
        new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.88 })
      );
      slate.position.set(0, 0.84, 0.1);
      slate.rotation.x = -0.14;
      group.add(slate);

      // Chalk tray ledge + colored chalk sticks & felt eraser
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.035, 0.11), darkWoodMat);
      ledge.position.set(0, 0.55, 0.15);
      group.add(ledge);

      const eraser = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.035, 0.048),
        new THREE.MeshStandardMaterial({ color: '#4A433E', roughness: 0.9 })
      );
      eraser.position.set(-0.2, 0.585, 0.16);
      group.add(eraser);

      ['#FAF8F0', '#F4D35E', '#E8998D'].forEach((c, idx) => {
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 })
        );
        stick.rotation.z = Math.PI / 2 + idx * 0.12;
        stick.position.set(0.08 + idx * 0.09, 0.578, 0.16);
        group.add(stick);
      });
      break;
    }

    case 'spinning_globe': {
      addContactShadow(group, shadowTex, 0.55, 0.55, 0.34);
      const globeGroup = new THREE.Group();
      globeGroup.position.y = 0.21;
      group.add(globeGroup);

      const globeTex = createWorldGlobeTexture(maxAnisotropy);
      const globeMat = new THREE.MeshPhysicalMaterial({
        map: globeTex,
        roughness: 0.3,
        clearcoat: 0.6,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.21, 22, 16), globeMat);
      sphere.rotation.z = 0.41; // 23.5° axial tilt!
      globeGroup.add(sphere);

      const meridian = new THREE.Mesh(new THREE.TorusGeometry(0.214, 0.014, 8, 24), brassMat);
      meridian.rotation.z = 0.41;
      globeGroup.add(meridian);

      result.rollingBall = globeGroup;
      break;
    }

    case 'pencil_cup_hideout': {
      addContactShadow(group, shadowTex, 0.88, 0.88, 0.38);
      const cupMat = new THREE.MeshStandardMaterial({
        color: '#E6B84D',
        roughness: 0.52,
        side: THREE.DoubleSide,
      });

      // Floor disc + open-front mustard organizer cup with arched doorway gap
      const floorDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 24), darkWoodMat);
      floorDisc.position.y = 0.02;
      group.add(floorDisc);

      const cupShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.34, 0.58, 24, 1, true, Math.PI * 0.24, Math.PI * 1.52),
        cupMat
      );
      cupShell.position.y = 0.31;
      group.add(cupShell);

      // Plush fleece cushion inside for cozy classroom naps
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.09, 20), creamFabricMat);
      cushion.position.y = 0.08;
      group.add(cushion);

      // 3 oversized colored pencils + wooden ruler rising cheerfully from the back of the cup!
      const pencilSpecs: Array<[number, number, number, number, string]> = [
        [-0.16, -0.14, 0.14, -0.08, '#D96B52'],
        [0.02, -0.19, -0.05, -0.12, '#5B9AC4'],
        [0.18, -0.12, -0.16, -0.06, '#6EA887'],
      ];
      for (const [px, pz, rz, rx, col] of pencilSpecs) {
        const pGroup = new THREE.Group();
        pGroup.position.set(px, 0.54, pz);
        pGroup.rotation.set(rx, 0, rz);
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.045, 0.52, 6),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })
        );
        pGroup.add(shaft);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 6), cedarMat);
        cone.position.y = 0.315;
        pGroup.add(cone);
        const lead = new THREE.Mesh(
          new THREE.ConeGeometry(0.018, 0.045, 6),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
        );
        lead.position.y = 0.35;
        pGroup.add(lead);
        group.add(pGroup);
      }
      break;
    }

    case 'book_stack_stairs': {
      addContactShadow(group, shadowTex, 0.86, 0.86, 0.38);
      const pageMat = new THREE.MeshStandardMaterial({ color: '#F5EFE0', roughness: 0.86 });
      const books: Array<{ w: number; d: number; h: number; rot: number; color: string }> = [
        { w: 0.74, d: 0.56, h: 0.14, rot: 0.05, color: '#8B4F4B' },
        { w: 0.68, d: 0.52, h: 0.14, rot: 0.48, color: '#4F778B' },
        { w: 0.62, d: 0.48, h: 0.14, rot: 0.92, color: '#587A5A' },
        { w: 0.56, d: 0.44, h: 0.13, rot: 1.32, color: '#C89648' },
      ];
      let curY = 0;
      for (const bk of books) {
        const bGroup = new THREE.Group();
        bGroup.position.set(0, curY + bk.h / 2, 0);
        bGroup.rotation.y = bk.rot;
        const coverMat = new THREE.MeshStandardMaterial({ color: bk.color, roughness: 0.65 });
        const cover = new THREE.Mesh(new THREE.BoxGeometry(bk.w, bk.h, bk.d), coverMat);
        bGroup.add(cover);
        // Cream page block slightly inset on 3 sides
        const pages = new THREE.Mesh(
          new THREE.BoxGeometry(bk.w - 0.04, bk.h - 0.03, bk.d - 0.03),
          pageMat
        );
        pages.position.set(0.022, 0, 0.015);
        bGroup.add(pages);
        // Gold spine foil band
        const foil = new THREE.Mesh(new THREE.BoxGeometry(0.015, bk.h * 0.7, 0.05), brassMat);
        foil.position.set(-bk.w / 2 - 0.002, 0, 0);
        bGroup.add(foil);
        group.add(bGroup);
        curY += bk.h;
      }
      result.perchHeight = curY + 0.01;
      break;
    }

    case 'abacus': {
      addContactShadow(group, shadowTex, 0.8, 0.46, 0.36);
      // Standing oak counting frame + stability feet
      for (const fx of [-0.32, 0.32]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.36), darkWoodMat);
        foot.position.set(fx, 0.025, 0);
        group.add(foot);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.74, 0.075), oakMat);
        post.position.set(fx, 0.41, 0);
        group.add(post);
      }
      for (const fy of [0.1, 0.76]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.055, 0.075), oakMat);
        bar.position.set(0, fy, 0);
        group.add(bar);
      }

      // 4 brass rods with colorful wooden counting beads
      const rowColors = ['#D96B52', '#E6B84D', '#6EA887', '#5B9AC4'];
      rowColors.forEach((col, rIdx) => {
        const ry = 0.24 + rIdx * 0.14;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.62, 8), brassMat);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, ry, 0);
        group.add(rod);

        const beadMat = new THREE.MeshPhysicalMaterial({
          color: col,
          roughness: 0.34,
          clearcoat: 0.45,
        });
        for (let b = 0; b < 5; b++) {
          const offset = b < 2 + (rIdx % 2) ? -0.24 + b * 0.07 : 0.05 + (b - 2) * 0.07;
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), beadMat);
          bead.scale.set(0.82, 1, 1);
          bead.position.set(offset, ry, 0);
          group.add(bead);
        }
      });
      break;
    }

    default: {
      // Fallback small side stool
      addContactShadow(group, shadowTex, 0.65, 0.65, 0.34);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 18), oakMat);
      top.position.y = 0.36;
      group.add(top);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.36, 8), darkWoodMat);
        leg.position.set(Math.cos(a) * 0.16, 0.18, Math.sin(a) * 0.16);
        group.add(leg);
      }
      break;
    }
  }

  if (profile.shadowsEnabled) {
    enableShadows(group);
  }
  return result;
}

/**
 * Builds distinct 3D physical treat meshes tossed into the cozy room.
 */
export function buildTreatMesh(treatId: string): THREE.Group {
  const g = new THREE.Group();

  if (treatId === 'sunflower_seed') {
    const shellMat = new THREE.MeshStandardMaterial({ color: '#453F38', roughness: 0.55 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#EFE6D5', roughness: 0.65 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 10), shellMat);
    body.rotation.x = Math.PI / 2;
    body.scale.set(0.75, 1.0, 1.0);
    g.add(body);
    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.075, 4, 6), stripeMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = 0.026;
    g.add(stripe);
  } else if (treatId === 'carrot_coin') {
    const carrotMat = new THREE.MeshStandardMaterial({ color: '#E27A34', roughness: 0.58 });
    const coreMat = new THREE.MeshStandardMaterial({ color: '#F39D56', roughness: 0.5 });
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.042, 16), carrotMat);
    g.add(coin);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.046, 12), coreMat);
    g.add(core);
  } else if (treatId === 'strawberry_slice') {
    const berryMat = new THREE.MeshPhysicalMaterial({
      color: '#C94343',
      roughness: 0.32,
      clearcoat: 0.45,
    });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#5A8C4F', roughness: 0.72 });
    const berry = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.15, 12), berryMat);
    berry.rotation.x = Math.PI;
    berry.position.y = 0.075;
    g.add(berry);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.03, 0.025, 6), leafMat);
    crown.position.y = 0.145;
    g.add(crown);
  } else if (treatId === 'yogurt_drop') {
    const yogMat = new THREE.MeshPhysicalMaterial({
      color: '#F6EBD8',
      roughness: 0.25,
      clearcoat: 0.55,
    });
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), yogMat);
    base.scale.set(1, 0.72, 1);
    base.position.y = 0.05;
    g.add(base);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.09, 12), yogMat);
    peak.position.y = 0.1;
    g.add(peak);
  } else if (treatId === 'cheese_cube') {
    const cheeseMat = new THREE.MeshStandardMaterial({ color: '#F2C14E', roughness: 0.52 });
    const rindMat = new THREE.MeshStandardMaterial({ color: '#D99B26', roughness: 0.6 });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.13), cheeseMat);
    cube.position.y = 0.05;
    g.add(cube);
    const dimple = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), rindMat);
    dimple.position.set(0.035, 0.095, 0.025);
    g.add(dimple);
  } else if (treatId === 'picnic_berry') {
    const berryMat = new THREE.MeshPhysicalMaterial({
      color: '#5058A8',
      roughness: 0.28,
      clearcoat: 0.5,
    });
    const crownMat = new THREE.MeshStandardMaterial({ color: '#39407B', roughness: 0.7 });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), berryMat);
    sphere.scale.set(1, 0.88, 1);
    sphere.position.y = 0.075;
    g.add(sphere);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.025, 5), crownMat);
    crown.position.y = 0.148;
    g.add(crown);
  } else if (treatId === 'teachers_apple') {
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: '#D1493F',
      roughness: 0.24,
      clearcoat: 0.65,
    });
    const fleshMat = new THREE.MeshStandardMaterial({ color: '#F7E7C2', roughness: 0.65 });
    const wedge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.055, 14, 1, false, 0, Math.PI),
      skinMat
    );
    wedge.rotation.z = Math.PI / 2;
    wedge.position.y = 0.06;
    g.add(wedge);
    const flesh = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.09, 0.18), fleshMat);
    flesh.position.y = 0.065;
    g.add(flesh);
  } else {
    // Honey Oat Biscuit
    const biscMat = new THREE.MeshStandardMaterial({ color: '#CC8E3E', roughness: 0.82 });
    const glazeMat = new THREE.MeshPhysicalMaterial({
      color: '#F1D49A',
      roughness: 0.3,
      clearcoat: 0.5,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 8), biscMat);
    disc.position.y = 0.024;
    g.add(disc);
    const glaze = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.016, 8), glazeMat);
    glaze.position.y = 0.05;
    g.add(glaze);
  }

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
