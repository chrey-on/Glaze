import * as THREE from 'three';
import type { MaterialOverride } from '@glaze/shared';
import type { LoadedModelBundle } from './tumblerStarter.js';

function disposeMaterial(mat: THREE.Material | THREE.Material[] | null | undefined): void {
  if (!mat) return;
  if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
  else mat.dispose();
}

export function applyMaterialOverrides(
  bundle: LoadedModelBundle,
  overrides: MaterialOverride[],
  brushedRoughnessMap: THREE.Texture
): void {
  const allOverride = overrides.find((o) => o.slot.toLowerCase() === 'all');

  bundle.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.isLabelOverlay === true) return;
    const slotName = String(obj.userData.slotName ?? '');
    const slotOverride =
      overrides.find((o) => o.slot.toLowerCase() === slotName.toLowerCase()) ?? allOverride;

    const original = bundle.originalMaterials.get(obj);

    if (!slotOverride) {
      if (original) {
        if (obj.material !== original) {
          disposeMaterial(obj.material);
        }
        obj.material = Array.isArray(original)
          ? original.map((m) => m.clone())
          : original.clone();
      }
      return;
    }

    const useBrushed = slotOverride.metalness >= 0.5 ? brushedRoughnessMap : null;

    // Mutate existing override material in-place to eliminate slider stutter & GPU churn
    if (
      !Array.isArray(obj.material) &&
      obj.material instanceof THREE.MeshPhysicalMaterial &&
      obj.material.userData.isGlazeOverride === true
    ) {
      obj.material.color.set(slotOverride.baseColorHex);
      obj.material.roughness = slotOverride.roughness;
      obj.material.metalness = slotOverride.metalness;
      obj.material.clearcoat = slotOverride.clearcoat;
      obj.material.clearcoatRoughness = Math.max(0.08, slotOverride.roughness * 0.5);
      if (obj.material.roughnessMap !== useBrushed) {
        obj.material.roughnessMap = useBrushed;
        obj.material.needsUpdate = true;
      }
      return;
    }

    const nextMat = new THREE.MeshPhysicalMaterial({
      name: slotName,
      color: new THREE.Color(slotOverride.baseColorHex),
      roughness: slotOverride.roughness,
      metalness: slotOverride.metalness,
      clearcoat: slotOverride.clearcoat,
      clearcoatRoughness: Math.max(0.08, slotOverride.roughness * 0.5),
      roughnessMap: useBrushed,
    });
    nextMat.userData.isGlazeOverride = true;

    disposeMaterial(obj.material);
    obj.material = nextMat;
  });
}
