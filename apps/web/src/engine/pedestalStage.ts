import * as THREE from 'three';
import type { PedestalConfig } from '@glaze/shared';
import { createConcreteTextures, type ConcreteTextures } from './studioEnvironment.js';

function createBeveledPlinthGeometry(): THREE.ExtrudeGeometry {
  const half = 1.24;
  const shape = new THREE.Shape();
  shape.moveTo(-half, -half);
  shape.lineTo(half, -half);
  shape.lineTo(half, half);
  shape.lineTo(-half, half);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.38,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  const maxY = geo.boundingBox?.max.y ?? 0;
  geo.translate(0, -maxY, 0);
  return geo;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PedestalStage {
  public readonly group = new THREE.Group();
  public readonly shadowCatcher: THREE.Mesh;
  public readonly gridHelper: THREE.GridHelper;

  private readonly concreteTextures: ConcreteTextures;
  private readonly concreteMat: THREE.MeshStandardMaterial;
  private readonly blockMesh: THREE.Mesh;
  private readonly cylinderMesh: THREE.Mesh;
  private readonly contactAoMesh: THREE.Mesh;
  private readonly contactAoTex: THREE.CanvasTexture;

  constructor(scene: THREE.Scene) {
    this.concreteTextures = createConcreteTextures();
    this.concreteMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#B8B5AE'),
      map: this.concreteTextures.map,
      bumpMap: this.concreteTextures.bumpMap,
      bumpScale: 0.012,
      roughnessMap: this.concreteTextures.roughnessMap,
      roughness: 0.88,
      metalness: 0.03,
    });

    this.blockMesh = new THREE.Mesh(createBeveledPlinthGeometry(), this.concreteMat);
    this.blockMesh.receiveShadow = true;
    this.blockMesh.castShadow = true;
    this.group.add(this.blockMesh);

    const cylGeo = new THREE.CylinderGeometry(1.22, 1.26, 1.4, 64);
    this.cylinderMesh = new THREE.Mesh(cylGeo, this.concreteMat);
    this.cylinderMesh.position.set(0, -0.7, 0);
    this.cylinderMesh.receiveShadow = true;
    this.cylinderMesh.castShadow = true;
    this.cylinderMesh.visible = false;
    this.group.add(this.cylinderMesh);

    this.contactAoTex = createContactShadowTexture();
    this.contactAoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 1.35),
      new THREE.MeshBasicMaterial({
        map: this.contactAoTex,
        transparent: true,
        depthWrite: false,
      })
    );
    this.contactAoMesh.rotation.x = -Math.PI / 2;
    this.contactAoMesh.position.y = 0.001;
    this.group.add(this.contactAoMesh);
    scene.add(this.group);

    this.shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShadowMaterial({ opacity: 0.42 })
    );
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.position.y = -0.002;
    this.shadowCatcher.receiveShadow = true;
    this.shadowCatcher.visible = false;
    scene.add(this.shadowCatcher);

    this.gridHelper = new THREE.GridHelper(10, 20, 0x4b5568, 0x262b36);
    this.gridHelper.position.y = 0.002;
    this.gridHelper.visible = false;
    scene.add(this.gridHelper);
  }

  public applyConfig(pedestal: PedestalConfig, transparentMode = false): void {
    this.concreteMat.color.set(pedestal.colorHex);
    this.concreteMat.roughness = pedestal.roughness;

    if (transparentMode) {
      this.blockMesh.visible = false;
      this.cylinderMesh.visible = false;
      this.contactAoMesh.visible = false;
    } else {
      this.blockMesh.visible = pedestal.style === 'concrete_block';
      this.cylinderMesh.visible = pedestal.style === 'cylinder';
      this.contactAoMesh.visible = pedestal.style !== 'none';
    }
  }

  public dispose(): void {
    this.concreteTextures.dispose();
    this.concreteMat.dispose();
    this.blockMesh.geometry.dispose();
    this.cylinderMesh.geometry.dispose();
    this.contactAoTex.dispose();
    this.contactAoMesh.geometry.dispose();
    (this.contactAoMesh.material as THREE.Material).dispose();
    this.shadowCatcher.geometry.dispose();
    (this.shadowCatcher.material as THREE.Material).dispose();
    this.gridHelper.geometry.dispose();
    (this.gridHelper.material as THREE.Material).dispose();
  }
}
