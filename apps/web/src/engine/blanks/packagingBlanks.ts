import * as THREE from 'three';
import type { LoadedModelBundle } from '../tumblerStarter.js';
import { addFlatLabelPatch, addMeshPart, finalizeBlankBundle } from './blankUtils.js';

export function createMailerBoxBlank(): LoadedModelBundle {
  const group = new THREE.Group();
  group.name = 'BlankMailerBox';
  const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  // Upright commercial packaging box (1.24W x 1.56H x 0.56D, resting on Y = 0)
  const boxGeo = new THREE.BoxGeometry(1.24, 1.56, 0.56);
  boxGeo.translate(0, 0.78, 0);
  addMeshPart(group, orig, 'MailerBoxBody', 'Box', boxGeo, new THREE.MeshPhysicalMaterial({
    name: 'Box', color: '#C86B4B', roughness: 0.76, metalness: 0.02, clearcoat: 0.04,
  }));

  // Subtle recessed top lid trim band
  const trimGeo = new THREE.BoxGeometry(1.255, 0.06, 0.575);
  trimGeo.translate(0, 1.38, 0);
  addMeshPart(group, orig, 'MailerBoxTrim', 'Lid Trim', trimGeo, new THREE.MeshStandardMaterial({
    name: 'Lid Trim', color: '#EAE5DC', roughness: 0.52, metalness: 0.06,
  }));

  addFlatLabelPatch(group, orig, 1.06, 1.04, [0, 0.76, 0.285]);

  return finalizeBlankBundle(group, ['Box', 'Lid Trim'], orig);
}

export function createPouchBlank(): LoadedModelBundle {
  const group = new THREE.Group();
  group.name = 'BlankStandUpPouch';
  const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  // Stand-up pouch with gusseted base tapering smoothly to heat-sealed top header
  const pouchGeo = new THREE.BoxGeometry(1.18, 1.72, 0.46, 16, 24, 6);
  pouchGeo.translate(0, 0.86, 0);

  const pos = pouchGeo.getAttribute('position');
  if (pos) {
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);

      const t = Math.max(0, Math.min(1, y / 1.72));
      const widthCurve = 1.0 + 0.045 * Math.sin(t * Math.PI);
      const zScale = t >= 0.86 ? 0.12 : 1.0 - Math.pow(t / 0.86, 1.55) * 0.86;
      const pillow = 1.0 - Math.pow(Math.abs(x) / 0.62, 2) * 0.14;

      pos.setX(i, x * widthCurve);
      pos.setZ(i, z * zScale * pillow);
    }
    pos.needsUpdate = true;
  }
  pouchGeo.computeVertexNormals();

  addMeshPart(group, orig, 'PouchBody', 'Pouch', pouchGeo, new THREE.MeshPhysicalMaterial({
    name: 'Pouch', color: '#24292E', roughness: 0.46, metalness: 0.08, clearcoat: 0.12,
  }));

  const zipGeo = new THREE.BoxGeometry(1.19, 0.035, 0.062);
  zipGeo.translate(0, 1.46, 0);
  addMeshPart(group, orig, 'PouchZipper', 'Zipper Trim', zipGeo, new THREE.MeshStandardMaterial({
    name: 'Zipper Trim', color: '#D4B47B', roughness: 0.32, metalness: 0.65,
  }));

  addFlatLabelPatch(group, orig, 0.96, 0.88, [0, 0.8, 0.238]);

  return finalizeBlankBundle(group, ['Pouch', 'Zipper Trim'], orig);
}
