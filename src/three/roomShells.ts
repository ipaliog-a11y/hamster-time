import * as THREE from 'three';
import { CATALOG_BY_ID, GRID_SIZE } from '../game/catalog';
import { FloorStyle, RoomId, WallArtStyle, WallpaperStyle } from '../game/types';
import {
  createChalkboardDoodleTexture,
  createFloorTextures,
  createWallArtTexture,
  createWallpaperTexture,
} from './textures';

export interface RoomShellOptions {
  wallpaperId: string;
  floorId: string;
  wallArtId: string;
  maxAnisotropy: number;
}

export interface RoomShell {
  room: RoomId;
  group: THREE.Group;
  floorMat: THREE.MeshStandardMaterial;
  wallMat?: THREE.MeshStandardMaterial;
  wallArtMat?: THREE.MeshStandardMaterial;
  windowSkyMat?: THREE.MeshBasicMaterial;
  windowStarGroup?: THREE.Group;
  sunbeam?: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial };
  outdoor: boolean;
  setWallpaper(wallpaperId: string, maxAnisotropy: number): void;
  setFloor(floorId: string, maxAnisotropy: number): void;
  setWallArt(wallArtId: string, maxAnisotropy: number): void;
  dispose(): void;
}

function floorRoughnessForStyle(style: FloorStyle): number {
  if (style === 'terracotta_tile' || style === 'tatami_weave' || style === 'park_grass') {
    return 0.86;
  }
  if (style === 'school_linoleum' || style === 'kitchen_checker') {
    return 0.56;
  }
  return 0.66;
}

function buildIndoorWindowAndWalls(
  roomGroup: THREE.Group,
  wallMat: THREE.MeshStandardMaterial,
  opts: {
    exteriorHex: string;
    trimHex: string;
    sillHex: string;
    addCafeCurtains?: boolean;
    windowSillProp?: 'succulent' | 'apple';
  }
): {
  windowSkyMat: THREE.MeshBasicMaterial;
  windowStarGroup: THREE.Group;
  sunbeam: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial };
} {
  const floorSize = GRID_SIZE;
  const wallHeight = 3.25;
  const wallThick = 0.24;
  const half = floorSize / 2;

  const exteriorMat = new THREE.MeshStandardMaterial({ color: opts.exteriorHex, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: opts.trimHex, roughness: 0.55 });
  const sillWoodMat = new THREE.MeshStandardMaterial({ color: opts.sillHex, roughness: 0.62 });

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(floorSize + wallThick, wallHeight, wallThick),
    [exteriorMat, exteriorMat, exteriorMat, exteriorMat, wallMat, exteriorMat]
  );
  backWall.position.set(-wallThick * 0.5, wallHeight * 0.5, -half - wallThick * 0.5);
  backWall.receiveShadow = true;
  backWall.castShadow = true;
  roomGroup.add(backWall);

  const leftWallParts: Array<{ y: number; z: number; h: number; d: number }> = [
    { y: 0.525, z: 0, h: 1.05, d: floorSize },
    { y: 2.9, z: 0, h: 0.7, d: floorSize },
    { y: 1.8, z: -2.025, h: 1.5, d: 1.95 },
    { y: 1.8, z: 2.025, h: 1.5, d: 1.95 },
  ];
  for (const seg of leftWallParts) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, seg.h, seg.d),
      [wallMat, exteriorMat, exteriorMat, exteriorMat, exteriorMat, exteriorMat]
    );
    m.position.set(-half - wallThick * 0.5, seg.y, seg.z);
    m.receiveShadow = true;
    m.castShadow = true;
    roomGroup.add(m);
  }

  const baseBack = new THREE.Mesh(new THREE.BoxGeometry(floorSize, 0.22, 0.05), trimMat);
  baseBack.position.set(0, 0.11, -half + 0.025);
  roomGroup.add(baseBack);

  const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, floorSize), trimMat);
  baseLeft.position.set(-half + 0.025, 0.11, 0);
  roomGroup.add(baseLeft);

  const crownBack = new THREE.Mesh(new THREE.BoxGeometry(floorSize + 0.28, 0.1, 0.28), trimMat);
  crownBack.position.set(-0.12, wallHeight + 0.04, -half - 0.12);
  roomGroup.add(crownBack);

  const crownLeft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, floorSize + 0.06), trimMat);
  crownLeft.position.set(-half - 0.12, wallHeight + 0.04, 0.02);
  roomGroup.add(crownLeft);

  // Mullioned Window on Left Wall (-X)
  const winFrame = new THREE.Group();
  winFrame.position.set(-half - 0.04, 1.8, 0);
  roomGroup.add(winFrame);

  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 2.18), trimMat);
  frameTop.position.set(0, 0.75, 0);
  winFrame.add(frameTop);

  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 2.28), sillWoodMat);
  frameBot.position.set(0.05, -0.75, 0);
  frameBot.castShadow = true;
  winFrame.add(frameBot);

  for (const fz of [-1.05, 1.05]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.56, 0.09), trimMat);
    jamb.position.set(0, 0, fz);
    winFrame.add(jamb);
  }

  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.055), trimMat);
  mullionV.position.set(0.02, 0, 0);
  winFrame.add(mullionV);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 2.06), trimMat);
  mullionH.position.set(0.02, 0.05, 0);
  winFrame.add(mullionH);

  const windowSkyMat = new THREE.MeshBasicMaterial({ color: '#AED6F1' });
  const skyBack = new THREE.Mesh(new THREE.PlaneGeometry(2.06, 1.46), windowSkyMat);
  skyBack.rotation.y = Math.PI / 2;
  skyBack.position.set(-0.16, 0, 0);
  winFrame.add(skyBack);

  const windowStarGroup = new THREE.Group();
  windowStarGroup.position.set(-0.145, 0, 0);
  winFrame.add(windowStarGroup);

  const moonMat = new THREE.MeshBasicMaterial({ color: '#FFF3C4' });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), moonMat);
  moon.rotation.y = Math.PI / 2;
  moon.position.set(0, 0.36, -0.45);
  windowStarGroup.add(moon);

  const starCoords: Array<[number, number, number]> = [
    [0.44, 0.35, 0.024],
    [0.18, 0.65, 0.02],
    [0.52, -0.1, 0.018],
    [-0.12, -0.68, 0.022],
    [0.25, 0.15, 0.016],
    [-0.22, 0.52, 0.02],
  ];
  for (const [sy, sz, sr] of starCoords) {
    const st = new THREE.Mesh(new THREE.CircleGeometry(sr, 8), moonMat);
    st.rotation.y = Math.PI / 2;
    st.position.set(0, sy, sz);
    windowStarGroup.add(st);
  }

  if (opts.addCafeCurtains) {
    // Cheerful country kitchen valance & gathered side café curtains
    const rodMat = new THREE.MeshStandardMaterial({
      color: '#C89B54',
      roughness: 0.3,
      metalness: 0.78,
    });
    const curtainMat = new THREE.MeshStandardMaterial({ color: '#F5E6CE', roughness: 0.9 });
    const stripeTrimMat = new THREE.MeshStandardMaterial({ color: '#D47B5A', roughness: 0.85 });

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.34, 10), rodMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0.11, 0.68, 0);
    winFrame.add(rod);

    const valance = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 2.16), curtainMat);
    valance.position.set(0.11, 0.58, 0);
    winFrame.add(valance);
    const valanceHem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 2.16), stripeTrimMat);
    valanceHem.position.set(0.11, 0.48, 0);
    winFrame.add(valanceHem);

    for (const cz of [-0.82, 0.82]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.18, 0.42), curtainMat);
      panel.position.set(0.1, -0.06, cz);
      winFrame.add(panel);
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.44), stripeTrimMat);
      tie.position.set(0.1, -0.22, cz);
      winFrame.add(tie);
    }
  }

  // Translucent sunbeam shaft streaming through the window
  const sunbeamMat = new THREE.MeshBasicMaterial({
    color: '#FFF2CC',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sunbeamMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), sunbeamMat);
  sunbeamMesh.position.set(-1.65, 1.15, 0.15);
  sunbeamMesh.rotation.set(-0.14, 0.18, -0.66);
  roomGroup.add(sunbeamMesh);

  if (opts.windowSillProp === 'apple') {
    const apple = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      new THREE.MeshPhysicalMaterial({ color: '#D1493F', roughness: 0.25, clearcoat: 0.6 })
    );
    apple.position.set(-half + 0.04, 1.16, 0.72);
    roomGroup.add(apple);
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#5D8F54', roughness: 0.7 })
    );
    leaf.scale.set(1.4, 0.5, 0.8);
    leaf.position.set(-half + 0.04, 1.24, 0.74);
    roomGroup.add(leaf);
  } else {
    const miniPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.065, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#C6704B', roughness: 0.8 })
    );
    miniPot.position.set(-half + 0.04, 1.15, 0.72);
    roomGroup.add(miniPot);
    const succ = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({ color: '#6E9A74', roughness: 0.75 })
    );
    succ.position.set(-half + 0.04, 1.24, 0.72);
    roomGroup.add(succ);
  }

  return {
    windowSkyMat,
    windowStarGroup,
    sunbeam: { mesh: sunbeamMesh, mat: sunbeamMat },
  };
}

function createGymCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm maple/birch athletic court base
  ctx.fillStyle = '#E6D4B8';
  ctx.fillRect(0, 0, size, size);

  // Subtle plank striping
  const plankCount = 40;
  const plankH = size / plankCount;
  for (let i = 0; i < plankCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(176, 134, 86, 0.08)' : 'rgba(255, 250, 240, 0.07)';
    ctx.fillRect(0, i * plankH, size, plankH);
  }

  // Painted outer court border
  ctx.strokeStyle = '#4A7C59';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  // Subtle 10x10 tile alignment lines
  const step = size / 10;
  ctx.strokeStyle = 'rgba(120, 96, 72, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 10; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Center agility circle
  ctx.strokeStyle = 'rgba(201, 122, 43, 0.28)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.16, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createGymBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2C3D34';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#E8B23A';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#FAF3E0';
  ctx.font = 'bold 82px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HAMSTER GYM', 512, 114);

  ctx.fillStyle = '#F2C14E';
  ctx.font = '600 34px system-ui, -apple-system, sans-serif';
  ctx.fillText('3D OBSTACLE TRACK ARENA', 512, 188);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function buildGymShell(maxAnisotropy: number): RoomShell {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'RoomShell_gym';

  const floorSize = 10;
  const half = floorSize / 2;
  const wallHeight = 5.5;
  const wallThick = 0.28;

  const extraTextures: THREE.Texture[] = [];
  const courtTex = createGymCourtTexture(maxAnisotropy);
  extraTextures.push(courtTex);

  const floorMat = new THREE.MeshStandardMaterial({
    map: courtTex,
    roughness: 0.52,
    metalness: 0.04,
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(floorSize, 0.28, floorSize), floorMat);
  floor.position.set(0, -0.14, 0);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  const plinthMat = new THREE.MeshStandardMaterial({ color: '#4A5D51', roughness: 0.72 });
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(floorSize + 0.56, 0.4, floorSize + 0.56),
    plinthMat
  );
  plinth.position.set(-0.08, -0.44, -0.08);
  plinth.receiveShadow = true;
  roomGroup.add(plinth);

  const upperWallMat = new THREE.MeshStandardMaterial({ color: '#F3ECE0', roughness: 0.85 });
  const lowerPadMat = new THREE.MeshStandardMaterial({ color: '#5A8568', roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#D6B892', roughness: 0.58 });
  const extMat = new THREE.MeshStandardMaterial({ color: '#C5B8A5', roughness: 0.88 });

  // Back wall (-Z)
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(floorSize + wallThick, wallHeight, wallThick),
    [extMat, extMat, extMat, extMat, upperWallMat, extMat]
  );
  backWall.position.set(-wallThick * 0.5, wallHeight * 0.5, -half - wallThick * 0.5);
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  // Left wall (-X)
  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, wallHeight, floorSize),
    [upperWallMat, extMat, extMat, extMat, extMat, extMat]
  );
  leftWall.position.set(-half - wallThick * 0.5, wallHeight * 0.5, 0);
  leftWall.receiveShadow = true;
  roomGroup.add(leftWall);

  // Padded gym wainscoting along lower 1.4u of both walls
  const backPad = new THREE.Mesh(new THREE.BoxGeometry(floorSize, 1.4, 0.08), lowerPadMat);
  backPad.position.set(0, 0.7, -half + 0.04);
  backPad.receiveShadow = true;
  roomGroup.add(backPad);

  const leftPad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, floorSize), lowerPadMat);
  leftPad.position.set(-half + 0.04, 0.7, 0);
  leftPad.receiveShadow = true;
  roomGroup.add(leftPad);

  // Wood chair rail & crown molding
  const backRail = new THREE.Mesh(new THREE.BoxGeometry(floorSize, 0.1, 0.12), trimMat);
  backRail.position.set(0, 1.44, -half + 0.05);
  roomGroup.add(backRail);

  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, floorSize), trimMat);
  leftRail.position.set(-half + 0.05, 1.44, 0);
  roomGroup.add(leftRail);

  // "HAMSTER GYM" scoreboard banner on back wall
  const bannerTex = createGymBannerTexture(maxAnisotropy);
  extraTextures.push(bannerTex);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.45 });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), bannerMat);
  banner.position.set(0.2, 4.35, -half + 0.04);
  roomGroup.add(banner);

  // Clerestory bright windows along upper left wall
  const windowSkyMat = new THREE.MeshBasicMaterial({ color: '#B7DCF5' });
  for (const wz of [-2.8, 0, 2.8]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 2.05), trimMat);
    winFrame.position.set(-half + 0.03, 4.25, wz);
    roomGroup.add(winFrame);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.96), windowSkyMat);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-half + 0.09, 4.25, wz);
    roomGroup.add(pane);
  }

  return {
    room: 'gym',
    group: roomGroup,
    floorMat,
    wallMat: upperWallMat,
    windowSkyMat,
    outdoor: false,
    setWallpaper: () => {},
    setFloor: () => {},
    setWallArt: () => {},
    dispose: () => {
      extraTextures.forEach((t) => t.dispose());
      roomGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat?.dispose());
        }
      });
    },
  };
}

export function buildRoomShell(room: RoomId, opts: RoomShellOptions): RoomShell {
  if (room === 'gym') {
    return buildGymShell(opts.maxAnisotropy);
  }

  const roomGroup = new THREE.Group();
  roomGroup.name = `RoomShell_${room}`;

  const floorSize = GRID_SIZE;
  const half = floorSize / 2;

  const floorItem = CATALOG_BY_ID[opts.floorId];
  const initialFloorStyle: FloorStyle =
    room === 'playground'
      ? 'park_grass'
      : floorItem?.floorStyle ?? 'warm_oak';

  let { map: currentFloorMap, bumpMap: currentFloorBump } = createFloorTextures(
    initialFloorStyle,
    opts.maxAnisotropy
  );

  const floorMat = new THREE.MeshStandardMaterial({
    map: currentFloorMap,
    bumpMap: currentFloorBump,
    bumpScale: 0.014,
    roughness: floorRoughnessForStyle(initialFloorStyle),
    metalness: 0.02,
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(floorSize, 0.24, floorSize), floorMat);
  floor.position.set(0, -0.12, 0);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  let currentWallpaperTex: THREE.CanvasTexture | null = null;
  let currentWallArtTex: THREE.CanvasTexture | null = null;
  const extraTextures: THREE.Texture[] = [];

  if (room === 'playground') {
    // ==================== OUTDOOR PLAYGROUND SHELL ====================
    // Expanded meadow lawn plinth & stone park curb outside the 6x6 play grid
    const turfApronMat = new THREE.MeshStandardMaterial({ color: '#5E8E47', roughness: 0.9 });
    const turfApron = new THREE.Mesh(
      new THREE.BoxGeometry(floorSize + 1.5, 0.2, floorSize + 1.5),
      turfApronMat
    );
    turfApron.position.set(-0.18, -0.16, -0.18);
    turfApron.receiveShadow = true;
    roomGroup.add(turfApron);

    const earthPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(floorSize + 1.72, 0.34, floorSize + 1.72),
      new THREE.MeshStandardMaterial({ color: '#7D6349', roughness: 0.85 })
    );
    earthPlinth.position.set(-0.18, -0.4, -0.18);
    earthPlinth.receiveShadow = true;
    roomGroup.add(earthPlinth);

    // Crisp white picket fence along back (-Z) and left (-X) edges so front camera stays open
    const picketMat = new THREE.MeshStandardMaterial({ color: '#F7F3EA', roughness: 0.62 });
    const railZ = -half - 0.16;
    const railX = -half - 0.16;

    for (const ry of [0.22, 0.54]) {
      const backRail = new THREE.Mesh(new THREE.BoxGeometry(floorSize + 0.36, 0.055, 0.045), picketMat);
      backRail.position.set(-0.08, ry, railZ);
      backRail.castShadow = true;
      roomGroup.add(backRail);

      const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, floorSize + 0.36), picketMat);
      leftRail.position.set(railX, ry, -0.08);
      leftRail.castShadow = true;
      roomGroup.add(leftRail);
    }

    const picketCount = 19;
    for (let i = 0; i < picketCount; i++) {
      const t = -half - 0.16 + (i / (picketCount - 1)) * (floorSize + 0.24);
      // Back fence picket
      const pBack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.035), picketMat);
      pBack.position.set(t, 0.36, railZ + 0.025);
      pBack.castShadow = true;
      pBack.receiveShadow = true;
      roomGroup.add(pBack);

      const tipBack = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.12, 4), picketMat);
      tipBack.rotation.y = Math.PI / 4;
      tipBack.position.set(t, 0.78, railZ + 0.025);
      roomGroup.add(tipBack);

      // Left fence picket
      const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.72, 0.11), picketMat);
      pLeft.position.set(railX + 0.025, 0.36, t);
      pLeft.castShadow = true;
      pLeft.receiveShadow = true;
      roomGroup.add(pLeft);

      const tipLeft = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.12, 4), picketMat);
      tipLeft.rotation.y = Math.PI / 4;
      tipLeft.position.set(railX + 0.025, 0.78, t);
      roomGroup.add(tipLeft);
    }

    // Two cozy park shade trees & flowering shrubs outside the grid
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7C583A', roughness: 0.86 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: '#588B48', roughness: 0.82 });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: '#74A95B', roughness: 0.8 });

    const addParkTree = (tx: number, tz: number, scale: number) => {
      const tree = new THREE.Group();
      tree.position.set(tx, -0.05, tz);
      tree.scale.setScalar(scale);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.45, 10), trunkMat);
      trunk.position.y = 0.72;
      trunk.castShadow = true;
      tree.add(trunk);

      const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), leafDarkMat);
      canopy1.position.set(0, 1.65, 0);
      canopy1.castShadow = true;
      tree.add(canopy1);

      const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), leafLightMat);
      canopy2.position.set(0.32, 1.95, 0.18);
      canopy2.castShadow = true;
      tree.add(canopy2);

      const canopy3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), leafLightMat);
      canopy3.position.set(-0.28, 1.82, -0.2);
      canopy3.castShadow = true;
      tree.add(canopy3);
      roomGroup.add(tree);
    };

    addParkTree(-3.55, -3.45, 1.08);
    addParkTree(2.85, -3.55, 0.88);

    // Flowering bushes with pastel blossoms along outer park apron
    const blossomMat = new THREE.MeshStandardMaterial({ color: '#F2A297', roughness: 0.65 });
    const bushCoords: Array<[number, number, number]> = [
      [-3.55, 1.45, 0.42],
      [-3.52, 2.25, 0.34],
      [-1.1, -3.52, 0.38],
    ];
    for (const [bx, bz, br] of bushCoords) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), leafDarkMat);
      bush.scale.set(1.15, 0.78, 1.1);
      bush.position.set(bx, br * 0.6, bz);
      bush.castShadow = true;
      roomGroup.add(bush);

      for (let f = 0; f < 3; f++) {
        const a = (f / 3) * Math.PI * 2 + bx;
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), blossomMat);
        fl.position.set(bx + Math.cos(a) * br * 0.65, br * 0.85, bz + Math.sin(a) * br * 0.65);
        roomGroup.add(fl);
      }
    }

    // Evening star & firefly cluster visible in night sky
    const windowStarGroup = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ color: '#FFF4C8' });
    const outdoorStars: Array<[number, number, number, number]> = [
      [-4.2, 3.1, -3.8, 0.055],
      [-2.1, 3.45, -4.4, 0.045],
      [0.6, 3.3, -4.5, 0.05],
      [2.4, 3.55, -4.3, 0.04],
      [-4.4, 2.85, -0.8, 0.048],
      [-4.3, 3.25, 1.6, 0.042],
    ];
    for (const [sx, sy, sz, sr] of outdoorStars) {
      const st = new THREE.Mesh(new THREE.SphereGeometry(sr, 8, 8), starMat);
      st.position.set(sx, sy, sz);
      windowStarGroup.add(st);
    }
    windowStarGroup.visible = false;
    roomGroup.add(windowStarGroup);

    return {
      room,
      group: roomGroup,
      floorMat,
      windowStarGroup,
      outdoor: true,
      setWallpaper: () => {
        // Outdoor playground has no walls
      },
      setFloor: (floorId: string, maxAniso: number) => {
        const item = CATALOG_BY_ID[floorId];
        if (!item?.floorStyle) return;
        const { map, bumpMap } = createFloorTextures(item.floorStyle, maxAniso);
        currentFloorMap.dispose();
        currentFloorBump?.dispose();
        currentFloorMap = map;
        currentFloorBump = bumpMap;
        floorMat.map = map;
        floorMat.bumpMap = bumpMap;
        floorMat.roughness = floorRoughnessForStyle(item.floorStyle);
        floorMat.needsUpdate = true;
      },
      setWallArt: () => {
        // Outdoor playground has no wall art
      },
      dispose: () => {
        currentFloorMap.dispose();
        currentFloorBump?.dispose();
        extraTextures.forEach((t) => t.dispose());
        roomGroup.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => mat?.dispose());
          }
        });
      },
    };
  }

  // ==================== INDOOR SHELLS (BEDROOM / KITCHEN / CLASSROOM) ====================
  const plinthColor =
    room === 'kitchen' ? '#5E4637' : room === 'classroom' ? '#635343' : '#6E4D36';
  const plinthMat = new THREE.MeshStandardMaterial({ color: plinthColor, roughness: 0.72 });
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(floorSize + 0.44, 0.34, floorSize + 0.44),
    plinthMat
  );
  plinth.position.set(-0.08, -0.34, -0.08);
  plinth.receiveShadow = true;
  roomGroup.add(plinth);

  const wpItem = CATALOG_BY_ID[opts.wallpaperId];
  const wpStyle: WallpaperStyle = wpItem?.wallpaperStyle ?? 'oat_linen';
  currentWallpaperTex = createWallpaperTexture(wpStyle, opts.maxAnisotropy);
  const wallMat = new THREE.MeshStandardMaterial({
    map: currentWallpaperTex,
    roughness: wpStyle === 'kitchen_tile' ? 0.58 : 0.9,
    metalness: 0.0,
  });

  const { windowSkyMat, windowStarGroup, sunbeam } = buildIndoorWindowAndWalls(roomGroup, wallMat, {
    exteriorHex: room === 'classroom' ? '#CFC8BA' : '#D4C7B7',
    trimHex: room === 'classroom' ? '#EFE8DA' : '#F6F0E6',
    sillHex: '#A5754A',
    addCafeCurtains: room === 'kitchen',
    windowSillProp: room === 'classroom' ? 'apple' : 'succulent',
  });

  const sillWoodMat = new THREE.MeshStandardMaterial({ color: '#A5754A', roughness: 0.62 });
  const artItem = CATALOG_BY_ID[opts.wallArtId];
  const artStyle: WallArtStyle = artItem?.wallArtStyle ?? 'sun_hills';
  currentWallArtTex = createWallArtTexture(artStyle, opts.maxAnisotropy);
  const wallArtMat = new THREE.MeshStandardMaterial({
    map: currentWallArtTex,
    roughness: 0.78,
    metalness: 0.0,
  });

  if (room === 'kitchen') {
    // High wall-mounted Shaker upper cabinets & hanging copper skillets above the 6x6 floor grid
    const cabMat = new THREE.MeshStandardMaterial({ color: '#F3ECE0', roughness: 0.62 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D4A84E',
      roughness: 0.25,
      metalness: 0.85,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: '#C87544',
      roughness: 0.28,
      metalness: 0.82,
    });

    const upperCab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.78, 0.34), cabMat);
    upperCab.position.set(-1.35, 2.52, -half + 0.17);
    upperCab.castShadow = true;
    roomGroup.add(upperCab);

    for (const dx of [-1.92, -1.35, -0.78]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.03), sillWoodMat);
      door.position.set(dx, 2.52, -half + 0.35);
      roomGroup.add(door);
      const pull = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), brassMat);
      pull.position.set(dx + 0.18, 2.34, -half + 0.375);
      roomGroup.add(pull);
    }

    // Brass pot rack + 2 hanging copper frying pans
    const potRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.35, 10), brassMat);
    potRail.rotation.z = Math.PI / 2;
    potRail.position.set(0.55, 2.48, -half + 0.12);
    roomGroup.add(potRail);

    for (const [px, pr] of [
      [0.24, 0.17],
      [0.82, 0.14],
    ] as const) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.018), brassMat);
      handle.position.set(px, 2.35, -half + 0.11);
      roomGroup.add(handle);
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr * 0.88, 0.045, 18), copperMat);
      pan.rotation.x = Math.PI / 2;
      pan.position.set(px, 2.14, -half + 0.11);
      pan.castShadow = true;
      roomGroup.add(pan);
    }

    // Framed wall art mounted cleanly on the right side of the kitchen back wall
    const artGroup = new THREE.Group();
    artGroup.position.set(1.88, 2.12, -half + 0.03);
    roomGroup.add(artGroup);
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.82, 0.055), sillWoodMat);
    artFrame.castShadow = true;
    artGroup.add(artFrame);
    const artCanvas = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.7), wallArtMat);
    artCanvas.position.z = 0.03;
    artGroup.add(artCanvas);
  } else if (room === 'classroom') {
    // Built-in wide green homeroom chalkboard + chalk ledge + wall clock + cork bulletin board
    const chalkGroup = new THREE.Group();
    chalkGroup.position.set(-0.55, 1.96, -half + 0.035);
    roomGroup.add(chalkGroup);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.54, 1.18, 0.06), sillWoodMat);
    frame.castShadow = true;
    chalkGroup.add(frame);

    const chalkTex = createChalkboardDoodleTexture(opts.maxAnisotropy);
    extraTextures.push(chalkTex);
    const slate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.38, 1.02),
      new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.88 })
    );
    slate.position.z = 0.033;
    chalkGroup.add(slate);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.045, 0.12), sillWoodMat);
    ledge.position.set(0, -0.58, 0.05);
    chalkGroup.add(ledge);

    // Round schoolhouse wall clock above the chalkboard
    const clockGroup = new THREE.Group();
    clockGroup.position.set(-0.55, 2.86, -half + 0.04);
    roomGroup.add(clockGroup);
    const clockRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: '#4A3B31', roughness: 0.5 })
    );
    clockRim.rotation.x = Math.PI / 2;
    clockGroup.add(clockRim);
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.2, 24),
      new THREE.MeshStandardMaterial({ color: '#FAF6EC', roughness: 0.65 })
    );
    clockFace.position.z = 0.028;
    clockGroup.add(clockFace);
    const handMat = new THREE.MeshStandardMaterial({ color: '#2B2520', roughness: 0.5 });
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.01), handMat);
    hourHand.position.set(0.03, 0.03, 0.033);
    hourHand.rotation.z = -0.7;
    clockGroup.add(hourHand);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.15, 0.01), handMat);
    minHand.position.set(-0.02, 0.06, 0.035);
    minHand.rotation.z = 0.3;
    clockGroup.add(minHand);

    // Cork bulletin board on right holding the player's customizable Wall Art poster + sticky notes!
    const corkGroup = new THREE.Group();
    corkGroup.position.set(1.75, 1.98, -half + 0.035);
    roomGroup.add(corkGroup);
    const corkFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.02, 0.05), sillWoodMat);
    corkFrame.castShadow = true;
    corkGroup.add(corkFrame);
    const corkBacking = new THREE.Mesh(
      new THREE.PlaneGeometry(1.26, 0.9),
      new THREE.MeshStandardMaterial({ color: '#C29363', roughness: 0.94 })
    );
    corkBacking.position.z = 0.027;
    corkGroup.add(corkBacking);

    const posterCanvas = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.62), wallArtMat);
    posterCanvas.position.set(-0.12, 0.04, 0.032);
    corkGroup.add(posterCanvas);

    // Colorful sticky notes pinned beside the poster
    const noteColors = ['#F4D35E', '#E8998D', '#9CC5A1'];
    noteColors.forEach((nc, idx) => {
      const note = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.2),
        new THREE.MeshStandardMaterial({ color: nc, roughness: 0.85 })
      );
      note.position.set(0.45, 0.24 - idx * 0.25, 0.033);
      note.rotation.z = (idx - 1) * 0.08;
      corkGroup.add(note);
    });
  } else {
    // Classic Bedroom framed wall art
    const artGroup = new THREE.Group();
    artGroup.position.set(-0.32, 2.02, -half + 0.03);
    roomGroup.add(artGroup);

    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.92, 0.055), sillWoodMat);
    artFrame.castShadow = true;
    artGroup.add(artFrame);

    const artCanvas = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.8), wallArtMat);
    artCanvas.position.z = 0.03;
    artGroup.add(artCanvas);
  }

  return {
    room,
    group: roomGroup,
    floorMat,
    wallMat,
    wallArtMat,
    windowSkyMat,
    windowStarGroup,
    sunbeam,
    outdoor: false,
    setWallpaper: (wallpaperId: string, maxAniso: number) => {
      const item = CATALOG_BY_ID[wallpaperId];
      if (!item?.wallpaperStyle) return;
      const nextTex = createWallpaperTexture(item.wallpaperStyle, maxAniso);
      currentWallpaperTex?.dispose();
      currentWallpaperTex = nextTex;
      wallMat.map = nextTex;
      wallMat.roughness = item.wallpaperStyle === 'kitchen_tile' ? 0.58 : 0.9;
      wallMat.needsUpdate = true;
    },
    setFloor: (floorId: string, maxAniso: number) => {
      const item = CATALOG_BY_ID[floorId];
      if (!item?.floorStyle) return;
      const { map, bumpMap } = createFloorTextures(item.floorStyle, maxAniso);
      currentFloorMap.dispose();
      currentFloorBump?.dispose();
      currentFloorMap = map;
      currentFloorBump = bumpMap;
      floorMat.map = map;
      floorMat.bumpMap = bumpMap;
      floorMat.roughness = floorRoughnessForStyle(item.floorStyle);
      floorMat.needsUpdate = true;
    },
    setWallArt: (wallArtId: string, maxAniso: number) => {
      const item = CATALOG_BY_ID[wallArtId];
      if (!item?.wallArtStyle) return;
      const nextTex = createWallArtTexture(item.wallArtStyle, maxAniso);
      currentWallArtTex?.dispose();
      currentWallArtTex = nextTex;
      wallArtMat.map = nextTex;
      wallArtMat.needsUpdate = true;
    },
    dispose: () => {
      currentWallpaperTex?.dispose();
      currentFloorMap.dispose();
      currentFloorBump?.dispose();
      currentWallArtTex?.dispose();
      extraTextures.forEach((t) => t.dispose());
      roomGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat?.dispose());
        }
      });
    },
  };
}
