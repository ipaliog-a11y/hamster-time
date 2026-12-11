import * as THREE from 'three';
import {
  GYM_PIECES_BY_ID,
  PortDir,
  dirOffset,
  getOccupiedVoxels,
} from '../game/gymTrack';
import { GymPieceId, GymTrackPiece } from '../game/types';

export interface GymPieceMeshBuild {
  group: THREE.Group;
  hitBoxes: THREE.Mesh[];
  spinnerRotor?: THREE.Object3D;
  boosterMat?: THREE.MeshStandardMaterial;
  flagMesh?: THREE.Object3D;
  bounceSpring?: THREE.Object3D;
}

const TUBE_RADIUS = 0.34;
const RING_RADIUS = 0.375;

function createAcrylicMaterial(tintHex: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: tintHex,
    transparent: true,
    opacity: 0.42,
    roughness: 0.16,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function createCollarRing(colorHex: string): THREE.Mesh {
  const geo = new THREE.TorusGeometry(RING_RADIUS, 0.045, 10, 22);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.42,
    metalness: 0.12,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function orientRingForDir(mesh: THREE.Mesh, dir: PortDir): void {
  // Torus lies in XY plane by default (axis along Z)
  if (dir === '+x' || dir === '-x') {
    mesh.rotation.y = Math.PI / 2;
  } else if (dir === '+y' || dir === '-y') {
    mesh.rotation.x = Math.PI / 2;
  }
}

function addPortCollars(group: THREE.Group, pieceId: GymPieceId, colorHex: string): void {
  const def = GYM_PIECES_BY_ID[pieceId];
  for (const p of def.ports) {
    const off = dirOffset(p.dir);
    const ring = createCollarRing(colorHex);
    ring.position.set(
      p.dx + off.dx * 0.48,
      p.dy + 0.5 + off.dy * 0.48,
      p.dz + off.dz * 0.48
    );
    orientRingForDir(ring, p.dir);
    group.add(ring);
  }
}

function addOpenDeck(
  group: THREE.Group,
  deckColor: string,
  railColor: string,
  length = 1.0
): void {
  const deckMat = new THREE.MeshStandardMaterial({ color: deckColor, roughness: 0.65 });
  const railMat = new THREE.MeshStandardMaterial({ color: railColor, roughness: 0.5 });

  // Deck sits at y = 0.22 so hamster feet (~y=0.25..0.5) look grounded on elevated & floor tracks
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, length), deckMat);
  deck.position.set(0, 0.2, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  for (const sx of [-0.35, 0.35]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, length), railMat);
    rail.position.set(sx, 0.29, 0);
    rail.castShadow = true;
    group.add(rail);
  }
}

function buildCurvedTube(
  p0: THREE.Vector3,
  ctrl: THREE.Vector3,
  p2: THREE.Vector3,
  tintHex: string
): THREE.Mesh {
  const curve = new THREE.QuadraticBezierCurve3(p0, ctrl, p2);
  const geo = new THREE.TubeGeometry(curve, 18, TUBE_RADIUS, 16, false);
  const mesh = new THREE.Mesh(geo, createAcrylicMaterial(tintHex));
  mesh.renderOrder = 2;
  return mesh;
}

export function buildGymPieceMesh(pieceId: GymPieceId): GymPieceMeshBuild {
  const def = GYM_PIECES_BY_ID[pieceId];
  const group = new THREE.Group();
  const hitBoxes: THREE.Mesh[] = [];
  let spinnerRotor: THREE.Object3D | undefined;
  let boosterMat: THREE.MeshStandardMaterial | undefined;
  let flagMesh: THREE.Object3D | undefined;
  let bounceSpring: THREE.Object3D | undefined;

  // Add invisible raycast hitboxes for each local cell
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  for (const cell of def.cells) {
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.94, 0.94), hitMat);
    hb.position.set(cell.dx, cell.dy + 0.5, cell.dz);
    group.add(hb);
    hitBoxes.push(hb);
  }

  switch (pieceId) {
    case 'start_gate': {
      addOpenDeck(group, '#D8EFE0', '#3B8A56', 0.96);
      const padMat = new THREE.MeshStandardMaterial({
        color: '#46B36B',
        emissive: '#1E6E3A',
        emissiveIntensity: 0.35,
        roughness: 0.4,
      });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.56), padMat);
      pad.position.set(0, 0.26, -0.05);
      group.add(pad);

      const postMat = new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.45 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: '#3B8A56', roughness: 0.45 });
      for (const sx of [-0.36, 0.36]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.72, 10), postMat);
        post.position.set(sx, 0.58, 0.28);
        post.castShadow = true;
        group.add(post);
      }
      const header = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.1), stripeMat);
      header.position.set(0, 0.92, 0.28);
      header.castShadow = true;
      group.add(header);

      // Checkered accents on header
      const checkDark = new THREE.MeshStandardMaterial({ color: '#24352B', roughness: 0.5 });
      for (let i = -3; i <= 3; i++) {
        const sq = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.07, 0.11),
          i % 2 === 0 ? postMat : checkDark
        );
        sq.position.set(i * 0.105, 0.92 + (i % 2 === 0 ? 0.02 : -0.02), 0.28);
        group.add(sq);
      }
      addPortCollars(group, pieceId, '#3B8A56');
      break;
    }

    case 'finish_arch': {
      addOpenDeck(group, '#FBF1D6', '#D4922A', 0.96);
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#E8B23A',
        roughness: 0.3,
        metalness: 0.55,
      });
      const creamMat = new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.45 });
      for (const sx of [-0.36, 0.36]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.76, 10), creamMat);
        post.position.set(sx, 0.6, -0.22);
        post.castShadow = true;
        group.add(post);
      }
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.11), goldMat);
      arch.position.set(0, 0.95, -0.22);
      arch.castShadow = true;
      group.add(arch);

      // Mini golden trophy cup on the finish podium
      const cupBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.08, 12), goldMat);
      cupBase.position.set(0, 0.29, 0.24);
      group.add(cupBase);
      const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.16, 12), goldMat);
      cupBody.position.set(0, 0.41, 0.24);
      cupBody.castShadow = true;
      group.add(cupBody);

      addPortCollars(group, pieceId, '#D4922A');
      break;
    }

    case 'tube_straight': {
      const tubeGeo = new THREE.CylinderGeometry(TUBE_RADIUS, TUBE_RADIUS, 0.96, 18, 1, true);
      tubeGeo.rotateX(Math.PI / 2);
      const tube = new THREE.Mesh(tubeGeo, createAcrylicMaterial('#B8E2FA'));
      tube.position.set(0, 0.5, 0);
      tube.renderOrder = 2;
      group.add(tube);

      // Inner cozy floor runner strip inside the bottom of the tube
      const runner = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.03, 0.94),
        new THREE.MeshStandardMaterial({ color: '#E8F4FC', roughness: 0.7 })
      );
      runner.position.set(0, 0.2, 0);
      group.add(runner);

      addPortCollars(group, pieceId, '#4E98C8');
      break;
    }

    case 'tube_corner': {
      const mesh = buildCurvedTube(
        new THREE.Vector3(0, 0.5, -0.5),
        new THREE.Vector3(0, 0.5, 0),
        new THREE.Vector3(0.5, 0.5, 0),
        '#BFEBF2'
      );
      group.add(mesh);
      addPortCollars(group, pieceId, '#52A4B5');
      break;
    }

    case 'tube_vertical': {
      const tubeGeo = new THREE.CylinderGeometry(TUBE_RADIUS, TUBE_RADIUS, 0.96, 18, 1, true);
      const tube = new THREE.Mesh(tubeGeo, createAcrylicMaterial('#C7D3FA'));
      tube.position.set(0, 0.5, 0);
      tube.renderOrder = 2;
      group.add(tube);

      // Cozy interior paw-grip ladder rungs
      const rungMat = new THREE.MeshStandardMaterial({ color: '#6E82C9', roughness: 0.5 });
      for (const ry of [0.22, 0.5, 0.78]) {
        const rung = new THREE.Mesh(new THREE.TorusGeometry(TUBE_RADIUS - 0.03, 0.024, 8, 18), rungMat);
        rung.rotation.x = Math.PI / 2;
        rung.position.set(0, ry, 0);
        group.add(rung);
      }

      addPortCollars(group, pieceId, '#6E82C9');
      break;
    }

    case 'tube_elbow_up': {
      const mesh = buildCurvedTube(
        new THREE.Vector3(0, 0.5, -0.5),
        new THREE.Vector3(0, 0.5, 0),
        new THREE.Vector3(0, 1.0, 0),
        '#C4DBFA'
      );
      group.add(mesh);
      addPortCollars(group, pieceId, '#5D8BC8');
      break;
    }

    case 'tube_elbow_top': {
      const mesh = buildCurvedTube(
        new THREE.Vector3(0, 0.0, 0),
        new THREE.Vector3(0, 0.5, 0),
        new THREE.Vector3(0, 0.5, 0.5),
        '#C4DBFA'
      );
      group.add(mesh);
      addPortCollars(group, pieceId, '#5D8BC8');
      break;
    }

    case 'tube_ramp_up': {
      const curve = new THREE.LineCurve3(
        new THREE.Vector3(0, 0.5, -0.5),
        new THREE.Vector3(0, 1.5, 1.5)
      );
      const geo = new THREE.TubeGeometry(curve, 12, TUBE_RADIUS, 16, false);
      const mesh = new THREE.Mesh(geo, createAcrylicMaterial('#BEEFD9'));
      mesh.renderOrder = 2;
      group.add(mesh);

      // Traction ribs along the sloped interior
      const ribMat = new THREE.MeshStandardMaterial({ color: '#4FA689', roughness: 0.5 });
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.06), ribMat);
        rib.position.set(0, 0.24 + t * 1.0, -0.4 + t * 1.8);
        rib.rotation.x = -Math.atan2(1, 2);
        group.add(rib);
      }

      addPortCollars(group, pieceId, '#4FA689');
      break;
    }

    case 'trap_booster': {
      addOpenDeck(group, '#3A312C', '#E07A22', 0.98);
      boosterMat = new THREE.MeshStandardMaterial({
        color: '#FFAE34',
        emissive: '#FF7A14',
        emissiveIntensity: 0.75,
        roughness: 0.3,
      });
      // Three forward-pointing chevron arrows
      for (const cz of [-0.26, 0.0, 0.26]) {
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.07), boosterMat);
        left.position.set(-0.08, 0.265, cz);
        left.rotation.y = -0.55;
        group.add(left);

        const right = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.07), boosterMat);
        right.position.set(0.08, 0.265, cz);
        right.rotation.y = 0.55;
        group.add(right);
      }
      addPortCollars(group, pieceId, '#E07A22');
      break;
    }

    case 'trap_mud': {
      addOpenDeck(group, '#C99B58', '#8C5E26', 0.98);
      const honeyMat = new THREE.MeshStandardMaterial({
        color: '#D9911E',
        roughness: 0.14,
        metalness: 0.12,
      });
      const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.34, 0.04, 18), honeyMat);
      puddle.scale.set(1, 1, 1.2);
      puddle.position.set(0, 0.26, 0);
      group.add(puddle);

      for (const [bx, bz, br] of [
        [-0.14, -0.18, 0.055],
        [0.16, 0.12, 0.048],
        [0.04, -0.22, 0.038],
      ]) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), honeyMat);
        drop.scale.y = 0.55;
        drop.position.set(bx, 0.28, bz);
        group.add(drop);
      }
      addPortCollars(group, pieceId, '#B87624');
      break;
    }

    case 'trap_bounce': {
      // Lower launch deck at (0,0,0)
      addOpenDeck(group, '#F7E7E2', '#C9484B', 0.96);

      // Coiled spring pad
      const springGroup = new THREE.Group();
      springGroup.position.set(0, 0.26, 0.08);
      const coilMat = new THREE.MeshStandardMaterial({
        color: '#88949E',
        roughness: 0.3,
        metalness: 0.75,
      });
      for (const cy of [0.04, 0.11, 0.18]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 16), coilMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = cy;
        springGroup.add(coil);
      }
      const padTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.26, 0.06, 16),
        new THREE.MeshStandardMaterial({ color: '#D64548', roughness: 0.38 })
      );
      padTop.position.y = 0.24;
      padTop.rotation.x = 0.24;
      padTop.castShadow = true;
      springGroup.add(padTop);
      group.add(springGroup);
      bounceSpring = springGroup;

      // Upper landing deck at (0, 1, 1)
      const upperDeck = new THREE.Group();
      upperDeck.position.set(0, 1.0, 1.0);
      addOpenDeck(upperDeck, '#F7E7E2', '#C9484B', 0.96);
      group.add(upperDeck);

      addPortCollars(group, pieceId, '#C9484B');
      break;
    }

    case 'trap_spinner': {
      addOpenDeck(group, '#EFE3F5', '#9457A6', 0.98);
      const rotor = new THREE.Group();
      rotor.position.set(0, 0.56, 0);
      const hubMat = new THREE.MeshStandardMaterial({ color: '#7D4191', roughness: 0.4 });
      const barMat = new THREE.MeshStandardMaterial({ color: '#F7D24C', roughness: 0.45 });
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.46, 12), hubMat);
      rotor.add(hub);
      for (let i = 0; i < 4; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), barMat);
        const angle = (i * Math.PI) / 2;
        bar.position.set(Math.sin(angle) * 0.17, 0, Math.cos(angle) * 0.17);
        bar.rotation.y = angle;
        bar.castShadow = true;
        rotor.add(bar);
      }
      group.add(rotor);
      spinnerRotor = rotor;

      addPortCollars(group, pieceId, '#9457A6');
      break;
    }

    case 'prop_hoop': {
      addOpenDeck(group, '#F8EDE4', '#D95D39', 0.98);
      const hoopMat = new THREE.MeshStandardMaterial({
        color: '#E86138',
        emissive: '#7A250C',
        emissiveIntensity: 0.18,
        roughness: 0.35,
      });
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 12, 24), hoopMat);
      hoop.position.set(0, 0.62, 0);
      hoop.castShadow = true;
      group.add(hoop);

      const standMat = new THREE.MeshStandardMaterial({ color: '#8C623D', roughness: 0.6 });
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.12), standMat);
      stem.position.set(0, 0.27, 0);
      group.add(stem);

      addPortCollars(group, pieceId, '#D95D39');
      break;
    }

    case 'prop_pillar': {
      const woodMat = new THREE.MeshStandardMaterial({ color: '#B5885B', roughness: 0.62 });
      const steelMat = new THREE.MeshStandardMaterial({
        color: '#7E8A94',
        roughness: 0.35,
        metalness: 0.55,
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.66), steelMat);
      base.position.set(0, 0.05, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.84, 14), woodMat);
      col.position.set(0, 0.5, 0);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.66), steelMat);
      cap.position.set(0, 0.95, 0);
      cap.castShadow = true;
      cap.receiveShadow = true;
      group.add(cap);
      break;
    }

    case 'prop_banner': {
      const baseMat = new THREE.MeshStandardMaterial({ color: '#6E5643', roughness: 0.6 });
      const poleMat = new THREE.MeshStandardMaterial({
        color: '#CBD4DC',
        roughness: 0.3,
        metalness: 0.65,
      });
      const flagMat = new THREE.MeshStandardMaterial({
        color: '#3E7A9E',
        roughness: 0.6,
        side: THREE.DoubleSide,
      });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.1, 14), baseMat);
      base.position.set(0, 0.05, 0);
      base.castShadow = true;
      group.add(base);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.88, 10), poleMat);
      pole.position.set(0, 0.5, 0);
      pole.castShadow = true;
      group.add(pole);

      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(0.42, 0.12);
      shape.lineTo(0, 0.26);
      shape.closePath();
      const flagGeo = new THREE.ShapeGeometry(shape);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(0.02, 0.65, 0);
      flag.castShadow = true;
      group.add(flag);
      flagMesh = flag;
      break;
    }
  }

  return { group, hitBoxes, spinnerRotor, boosterMat, flagMesh, bounceSpring };
}

/**
 * Adds slender vertical auto-support stilts under elevated track pieces (y > 0)
 * when no other piece sits directly below a cell, so elevated 3D tracks look grounded.
 */
export function buildAutoSupportStilts(pieces: readonly GymTrackPiece[]): THREE.Group {
  const group = new THREE.Group();
  const occupied = new Set<string>();
  for (const p of pieces) {
    for (const v of getOccupiedVoxels(p)) {
      occupied.add(`${v.x},${v.y},${v.z}`);
    }
  }

  const stiltMat = new THREE.MeshStandardMaterial({
    color: '#A79989',
    transparent: true,
    opacity: 0.55,
    roughness: 0.5,
    metalness: 0.25,
  });

  for (const p of pieces) {
    if (p.pieceId === 'prop_pillar') continue;
    for (const v of getOccupiedVoxels(p)) {
      if (v.y <= 0) continue;
      // If something is immediately underneath this voxel, no stilt needed
      if (occupied.has(`${v.x},${v.y - 1},${v.z}`)) continue;

      // Drop stilt down until hitting floor (y=0) or an occupied voxel below
      let stopY = 0;
      for (let cy = v.y - 1; cy >= 0; cy--) {
        if (occupied.has(`${v.x},${cy},${v.z}`)) {
          stopY = cy + 1;
          break;
        }
      }
      const topY = v.y + 0.16;
      const height = topY - stopY;
      if (height <= 0.1) continue;

      const worldX = v.x - 5 + 0.5;
      const worldZ = v.z - 5 + 0.5;
      const stilt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.04, height, 8),
        stiltMat
      );
      stilt.position.set(worldX, stopY + height * 0.5, worldZ);
      group.add(stilt);
    }
  }

  return group;
}
