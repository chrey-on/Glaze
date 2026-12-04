import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { unzipSync } from 'fflate';
import { computeNormalizationTransform } from '@glaze/shared';
import type { LoadedModelBundle } from './tumblerStarter.js';

function normalizeAndIndexGroup(rawGroup: THREE.Group, pedestalTopY = 0): LoadedModelBundle {
  rawGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawGroup);

  const min: [number, number, number] = [box.min.x, box.min.y, box.min.z];
  const max: [number, number, number] = [box.max.x, box.max.y, box.max.z];
  const norm = computeNormalizationTransform(min, max, 1.9, pedestalTopY);

  const wrapper = new THREE.Group();
  wrapper.name = 'LoadedAsset';
  rawGroup.scale.multiplyScalar(norm.scale);
  rawGroup.position.set(norm.offset[0], norm.offset[1], norm.offset[2]);
  wrapper.add(rawGroup);
  wrapper.updateMatrixWorld(true);

  const slotSet = new Set<string>();
  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  let meshIdx = 0;
  wrapper.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshIdx += 1;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const matName = !Array.isArray(obj.material) && obj.material?.name ? obj.material.name : '';
      const slotName = (matName || obj.name || `Part_${meshIdx}`).trim().slice(0, 60);
      obj.userData.slotName = slotName;
      slotSet.add(slotName);

      if (Array.isArray(obj.material)) {
        originalMaterials.set(
          obj,
          obj.material.map((m) => m.clone())
        );
      } else if (obj.material) {
        originalMaterials.set(obj, obj.material.clone());
      }
    }
  });

  return {
    group: wrapper,
    slots: Array.from(slotSet),
    originalMaterials,
    dispose: () => {
      for (const mat of originalMaterials.values()) {
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
      wrapper.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else if (obj.material) obj.material.dispose();
        }
      });
    },
  };
}

export async function loadModelFromBuffer(
  buffer: ArrayBuffer,
  filename: string,
  pedestalTopY = 0
): Promise<LoadedModelBundle> {
  const lower = filename.toLowerCase();

  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const loader = new GLTFLoader();
    const gltf = await loader.parseAsync(buffer, '');
    return normalizeAndIndexGroup(gltf.scene, pedestalTopY);
  }

  if (lower.endsWith('.obj')) {
    const text = new TextDecoder().decode(buffer);
    const loader = new OBJLoader();
    const obj = loader.parse(text);
    return normalizeAndIndexGroup(obj, pedestalTopY);
  }

  if (lower.endsWith('.zip')) {
    const files = unzipSync(new Uint8Array(buffer));
    const entries = Object.entries(files);
    const objEntry = entries.find(([name]) => name.toLowerCase().endsWith('.obj'));
    if (!objEntry) {
      throw new Error('ZIP archive does not contain an .obj model');
    }

    const blobUrls = new Map<string, string>();
    try {
      for (const [name, data] of entries) {
        const cleanBytes = new Uint8Array(data.byteLength);
        cleanBytes.set(data);
        const blob = new Blob([cleanBytes]);
        const url = URL.createObjectURL(blob);
        blobUrls.set(name.replace(/\\/g, '/').toLowerCase(), url);
        const base = name.split(/[\\/]/).pop()?.toLowerCase();
        if (base) blobUrls.set(base, url);
      }

      const manager = new THREE.LoadingManager();
      manager.setURLModifier((url) => {
        const key = url.replace(/^\.\//, '').replace(/\\/g, '/').toLowerCase();
        const base = key.split('/').pop() ?? key;
        return blobUrls.get(key) ?? blobUrls.get(base) ?? url;
      });

      const objLoader = new OBJLoader(manager);
      const mtlEntry = entries.find(([name]) => name.toLowerCase().endsWith('.mtl'));
      if (mtlEntry) {
        const mtlLoader = new MTLLoader(manager);
        const mtlText = new TextDecoder().decode(mtlEntry[1]);
        const materials = mtlLoader.parse(mtlText, '');
        materials.preload();
        objLoader.setMaterials(materials);
      }

      const objText = new TextDecoder().decode(objEntry[1]);
      const obj = objLoader.parse(objText);
      return normalizeAndIndexGroup(obj, pedestalTopY);
    } finally {
      for (const url of blobUrls.values()) {
        URL.revokeObjectURL(url);
      }
    }
  }

  throw new Error(`Unsupported model format: ${filename}`);
}
