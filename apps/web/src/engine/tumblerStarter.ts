import * as THREE from 'three';

export interface LoadedModelBundle {
  group: THREE.Group;
  slots: string[];
  originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]>;
  dispose: () => void;
}

export function createTumblerStarter(): LoadedModelBundle {
  const group = new THREE.Group();
  group.name = 'StarterTumbler';

  // Insulated tapered tumbler body (total height ~1.88 units, base at Y = 0)
  const bodyProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.06),
    new THREE.Vector2(0.41, 0.06),
    new THREE.Vector2(0.435, 0.14),
    new THREE.Vector2(0.455, 0.55),
    new THREE.Vector2(0.49, 1.15),
    new THREE.Vector2(0.515, 1.56),
    new THREE.Vector2(0.495, 1.58),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 72);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    name: 'Body',
    color: new THREE.Color('#17181C'),
    roughness: 0.52,
    metalness: 0.14,
    clearcoat: 0.06,
    clearcoatRoughness: 0.4,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = 'TumblerBody';
  bodyMesh.userData.slotName = 'Body';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Recessed stainless dark base ring
  const baseProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.39, 0.0),
    new THREE.Vector2(0.415, 0.025),
    new THREE.Vector2(0.415, 0.065),
    new THREE.Vector2(0.0, 0.065),
  ];
  const baseGeo = new THREE.LatheGeometry(baseProfile, 64);
  const baseMat = new THREE.MeshStandardMaterial({
    name: 'Base',
    color: new THREE.Color('#1D1F24'),
    roughness: 0.42,
    metalness: 0.45,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.name = 'TumblerBase';
  baseMesh.userData.slotName = 'Base';
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Brushed gold collar band
  const rimProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.48, 1.56),
    new THREE.Vector2(0.516, 1.56),
    new THREE.Vector2(0.522, 1.72),
    new THREE.Vector2(0.518, 1.745),
    new THREE.Vector2(0.475, 1.745),
  ];
  const rimGeo = new THREE.LatheGeometry(rimProfile, 72);
  const rimMat = new THREE.MeshPhysicalMaterial({
    name: 'Accent Rim',
    color: new THREE.Color('#C9A467'),
    roughness: 0.24,
    metalness: 0.92,
    clearcoat: 0.08,
    clearcoatRoughness: 0.18,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.name = 'AccentRim';
  rimMesh.userData.slotName = 'Accent Rim';
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  // Smoked translucent press-fit lid
  const lidProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 1.76),
    new THREE.Vector2(0.42, 1.76),
    new THREE.Vector2(0.445, 1.74),
    new THREE.Vector2(0.508, 1.74),
    new THREE.Vector2(0.512, 1.80),
    new THREE.Vector2(0.475, 1.835),
    new THREE.Vector2(0.42, 1.835),
    new THREE.Vector2(0.40, 1.79),
    new THREE.Vector2(0.0, 1.79),
  ];
  const lidGeo = new THREE.LatheGeometry(lidProfile, 72);
  const lidMat = new THREE.MeshPhysicalMaterial({
    name: 'Lid',
    color: new THREE.Color('#202329'),
    transparent: true,
    opacity: 0.88,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    reflectivity: 0.9,
  });
  const lidMesh = new THREE.Mesh(lidGeo, lidMat);
  lidMesh.name = 'TumblerLid';
  lidMesh.userData.slotName = 'Lid';
  lidMesh.castShadow = true;
  lidMesh.receiveShadow = true;
  group.add(lidMesh);

  // Conformal 180-degree front label wrap sleeve (offset radially +0.0035 to avoid z-fighting)
  const labelProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.453, 0.44),
    new THREE.Vector2(0.464, 0.65),
    new THREE.Vector2(0.478, 0.90),
    new THREE.Vector2(0.493, 1.15),
    new THREE.Vector2(0.506, 1.38),
  ];
  const labelGeo = new THREE.LatheGeometry(labelProfile, 64, -Math.PI * 0.5, Math.PI);
  const labelMat = new THREE.MeshPhysicalMaterial({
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
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.name = 'TumblerLabel';
  labelMesh.userData.slotName = 'Label';
  labelMesh.userData.isLabelOverlay = true;
  labelMesh.visible = false;
  labelMesh.castShadow = false;
  labelMesh.receiveShadow = true;
  group.add(labelMesh);

  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  originalMaterials.set(bodyMesh, bodyMat.clone());
  originalMaterials.set(baseMesh, baseMat.clone());
  originalMaterials.set(rimMesh, rimMat.clone());
  originalMaterials.set(lidMesh, lidMat.clone());
  originalMaterials.set(labelMesh, labelMat.clone());

  return {
    group,
    slots: ['Body', 'Accent Rim', 'Lid', 'Base'],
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
