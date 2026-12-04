import * as THREE from 'three';
import type { LoadedModelBundle } from '../tumblerStarter.js';

export function addMeshPart(
  group: THREE.Group,
  originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>,
  name: string,
  slotName: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.userData.slotName = slotName;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  originalMaterials.set(mesh, material.clone());
  return mesh;
}

function createLabelOverlayMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name: 'Label',
    transparent: true,
    alphaTest: 0.02,
    roughness: 0.24,
    metalness: 0.85,
    clearcoat: 0.15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    side: THREE.FrontSide,
  });
}

export function addCurvedLabelSleeve(
  group: THREE.Group,
  originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>,
  profile: THREE.Vector2[],
  segments = 64
): THREE.Mesh {
  const geo = new THREE.LatheGeometry(profile, segments, -Math.PI * 0.5, Math.PI);
  const mat = createLabelOverlayMaterial();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'BlankLabel';
  mesh.userData.slotName = 'Label';
  mesh.userData.isLabelOverlay = true;
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  originalMaterials.set(mesh, mat.clone());
  return mesh;
}

export function addFlatLabelPatch(
  group: THREE.Group,
  originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>,
  width: number,
  height: number,
  position: [number, number, number]
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height);
  const mat = createLabelOverlayMaterial();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'BlankLabel';
  mesh.userData.slotName = 'Label';
  mesh.userData.isLabelOverlay = true;
  mesh.position.set(position[0], position[1], position[2]);
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  originalMaterials.set(mesh, mat.clone());
  return mesh;
}

export function finalizeBlankBundle(
  group: THREE.Group,
  slots: string[],
  originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>
): LoadedModelBundle {
  return {
    group,
    slots,
    originalMaterials,
    dispose: () => {
      for (const mat of originalMaterials.values()) {
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          }
        }
      });
    },
  };
}
