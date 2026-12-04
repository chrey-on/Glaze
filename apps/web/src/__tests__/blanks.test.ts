import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PRODUCT_BLANKS } from '@glaze/shared';
import { createBlankModel } from '../engine/blanks/index.js';

describe('Built-in 3D Product Blanks', () => {
  it('builds every registered blank with valid bounds, slots, label overlay, and clean disposal', () => {
    for (const meta of PRODUCT_BLANKS) {
      const bundle = createBlankModel(meta.id);
      expect(bundle.slots.length).toBeGreaterThanOrEqual(2);
      expect(bundle.slots).toEqual([...meta.slots]);

      let hasLabelOverlay = false;
      bundle.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.userData.isLabelOverlay === true) {
          hasLabelOverlay = true;
        }
      });
      expect(hasLabelOverlay).toBe(true);

      const box = new THREE.Box3().setFromObject(bundle.group);
      const size = box.getSize(new THREE.Vector3());
      expect(Number.isFinite(size.x) && size.x > 0.2).toBe(true);
      expect(Number.isFinite(size.y) && size.y > 0.5).toBe(true);
      expect(Number.isFinite(size.z) && size.z > 0.1).toBe(true);
      expect(box.min.y).toBeGreaterThanOrEqual(-0.02);

      expect(() => bundle.dispose()).not.toThrow();
    }
  });
});
