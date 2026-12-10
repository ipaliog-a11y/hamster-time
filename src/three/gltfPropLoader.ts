import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GltfPropSpec {
  url: string;
  maxWidth: number;
  maxDepth: number;
  maxHeight: number;
  shadowW: number;
  shadowD: number;
  shadowOpacity?: number;
  yRotationOffset?: number;
  isTableLamp?: boolean;
}

/**
 * Curated CC0 3D props sourced from KayKit Furniture Bits 1.0 & Restaurant Bits 1.0.
 * Assets are served from public/models/kaykit/{furniture,restaurant}/ alongside their
 * shared palette texture and CC0 LICENSE.txt.
 */
export const KAYKIT_PROP_SPECS: Record<string, GltfPropSpec> = {
  // ---- KayKit Furniture Bits (CC0) ----
  kaykit_armchair: {
    url: '/models/kaykit/furniture/armchair_pillows.gltf',
    maxWidth: 0.92,
    maxDepth: 0.9,
    maxHeight: 0.78,
    shadowW: 0.96,
    shadowD: 0.94,
    shadowOpacity: 0.4,
  },
  kaykit_cactus: {
    url: '/models/kaykit/furniture/cactus_medium_A.gltf',
    maxWidth: 0.68,
    maxDepth: 0.68,
    maxHeight: 0.72,
    shadowW: 0.72,
    shadowD: 0.72,
    shadowOpacity: 0.34,
  },
  kaykit_table_lamp: {
    url: '/models/kaykit/furniture/lamp_table.gltf',
    maxWidth: 0.62,
    maxDepth: 0.62,
    maxHeight: 0.74,
    shadowW: 0.68,
    shadowD: 0.68,
    shadowOpacity: 0.34,
    isTableLamp: true,
  },
  kaykit_cabinet: {
    url: '/models/kaykit/furniture/cabinet_small_decorated.gltf',
    maxWidth: 0.84,
    maxDepth: 0.84,
    maxHeight: 1.08,
    shadowW: 0.88,
    shadowD: 0.88,
    shadowOpacity: 0.4,
  },
  kaykit_bed: {
    url: '/models/kaykit/furniture/bed_single_A.gltf',
    maxWidth: 1.82,
    maxDepth: 0.92,
    maxHeight: 0.76,
    shadowW: 1.88,
    shadowD: 0.98,
    shadowOpacity: 0.42,
    yRotationOffset: Math.PI / 2,
  },

  // ---- KayKit Restaurant Bits (CC0) ----
  kaykit_carrot_crate: {
    url: '/models/kaykit/restaurant/crate_carrots.gltf',
    maxWidth: 0.84,
    maxDepth: 0.84,
    maxHeight: 0.52,
    shadowW: 0.88,
    shadowD: 0.88,
    shadowOpacity: 0.38,
  },
  kaykit_lettuce_crate: {
    url: '/models/kaykit/restaurant/crate_lettuce.gltf',
    maxWidth: 0.84,
    maxDepth: 0.84,
    maxHeight: 0.54,
    shadowW: 0.88,
    shadowD: 0.88,
    shadowOpacity: 0.38,
  },
  kaykit_treat_jar: {
    url: '/models/kaykit/restaurant/jar_A_large.gltf',
    maxWidth: 0.54,
    maxDepth: 0.54,
    maxHeight: 0.68,
    shadowW: 0.58,
    shadowD: 0.58,
    shadowOpacity: 0.32,
  },
  kaykit_cafe_table: {
    url: '/models/kaykit/restaurant/table_round_A_small_decorated.gltf',
    maxWidth: 0.88,
    maxDepth: 0.88,
    maxHeight: 0.94,
    shadowW: 0.9,
    shadowD: 0.9,
    shadowOpacity: 0.38,
  },
  kaykit_kitchen_stool: {
    url: '/models/kaykit/restaurant/chair_stool.gltf',
    maxWidth: 0.62,
    maxDepth: 0.62,
    maxHeight: 0.48,
    shadowW: 0.66,
    shadowD: 0.66,
    shadowOpacity: 0.34,
  },
};

const TEXTURE_PROPS = [
  'map',
  'alphaMap',
  'bumpMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
] as const;

const loader = new GLTFLoader();
const templateCache = new Map<string, Promise<THREE.Group>>();

function markSharedResources(root: THREE.Object3D, maxAnisotropy: number): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry.userData = { ...mesh.geometry.userData, sharedAsset: true };
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const rec = m as unknown as Record<string, unknown>;
        for (const prop of TEXTURE_PROPS) {
          const tex = rec[prop];
          if (tex instanceof THREE.Texture) {
            tex.userData = { ...tex.userData, sharedAsset: true };
            tex.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
            if (prop === 'map') {
              tex.colorSpace = THREE.SRGBColorSpace;
            }
          }
        }
      }
    }
  });
}

function loadGltfTemplate(url: string, maxAnisotropy: number): Promise<THREE.Group> {
  let pending = templateCache.get(url);
  if (!pending) {
    pending = loader
      .loadAsync(url)
      .then((gltf) => {
        const root = gltf.scene;
        markSharedResources(root, maxAnisotropy);
        return root;
      })
      .catch((err) => {
        templateCache.delete(url);
        throw err;
      });
    templateCache.set(url, pending);
  }
  return pending;
}

function applyGhostStyle(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        m.transparent = true;
        m.opacity = Math.min(m.opacity ?? 1, 0.62);
        m.depthWrite = false;
      });
    }
  });
}

/**
 * Asynchronously loads, normalizes, and attaches a cached KayKit glTF prop to `parentGroup`
 * so its bounding box fits within the item's grid footprint with bottom-center at y = 0.
 */
export function attachNormalizedGltfProp(
  parentGroup: THREE.Group,
  spec: GltfPropSpec,
  maxAnisotropy: number
): void {
  loadGltfTemplate(spec.url, maxAnisotropy)
    .then((template) => {
      if (parentGroup.userData.disposed) return;

      const wrapper = new THREE.Group();
      const instance = template.clone(true);

      // Clone materials per instance so ghost translucency never mutates other instances.
      instance.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => m.clone());
          } else if (mesh.material) {
            mesh.material = mesh.material.clone();
          }
        }
      });

      if (spec.yRotationOffset) {
        instance.rotation.y = spec.yRotationOffset;
      }

      wrapper.add(instance);
      wrapper.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(wrapper);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const scaleX = size.x > 1e-4 ? spec.maxWidth / size.x : 1;
      const scaleY = size.y > 1e-4 ? spec.maxHeight / size.y : 1;
      const scaleZ = size.z > 1e-4 ? spec.maxDepth / size.z : 1;
      const uniformScale = Math.min(scaleX, scaleY, scaleZ);

      wrapper.scale.setScalar(uniformScale);
      wrapper.position.set(
        -center.x * uniformScale,
        -box.min.y * uniformScale,
        -center.z * uniformScale
      );

      if (parentGroup.userData.isGhost) {
        applyGhostStyle(wrapper);
      } else {
        wrapper.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
      }

      parentGroup.add(wrapper);
    })
    .catch((err) => {
      console.warn(`[gltfPropLoader] Failed to load ${spec.url}:`, err);
    });
}
