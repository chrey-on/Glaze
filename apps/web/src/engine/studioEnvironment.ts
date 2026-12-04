import * as THREE from 'three';
import type { LightingPresetId } from '@glaze/shared';

export interface StudioEnvResult {
  envMap: THREE.Texture;
  dispose: () => void;
}

export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  preset: LightingPresetId
): StudioEnvResult {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(
    preset === 'daylight' ? 0x627388 : preset === 'studio_softbox' ? 0x161920 : 0x0b0c10
  );

  const addPanel = (
    color: number,
    intensity: number,
    size: [number, number],
    pos: [number, number, number],
    lookAt: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  if (preset === 'warm_rim') {
    addPanel(0xfff6ea, 3.2, [6, 4], [0, 6, 1], [0, 0, 0]);
    addPanel(0xf3be72, 6.5, [1.8, 7], [-5.2, 2.2, -2.5], [0, 1, 0]);
    addPanel(0xe5a856, 7.2, [1.5, 7], [4.6, 2.0, -3.2], [0, 1, 0]);
    addPanel(0x9fb2cc, 1.4, [4, 4], [4.5, 1.5, 4.5], [0, 1, 0]);
  } else if (preset === 'studio_softbox') {
    addPanel(0xffffff, 4.6, [8, 6], [0, 6.5, 0], [0, 0, 0]);
    addPanel(0xf4f7fc, 3.8, [4, 6], [-5.5, 2.5, 2.5], [0, 1, 0]);
    addPanel(0xe4eaf4, 3.2, [4, 6], [5.5, 2.5, 2.0], [0, 1, 0]);
    addPanel(0xdbe3f0, 2.2, [5, 5], [0, 2.0, -6.0], [0, 1, 0]);
  } else {
    addPanel(0xdbe8f8, 4.8, [12, 10], [0, 7, 0], [0, 0, 0]);
    addPanel(0xfff4e0, 5.2, [5, 6], [5.5, 4.0, 3.5], [0, 1, 0]);
    addPanel(0xbad0e8, 3.0, [8, 6], [-6.0, 2.5, 0], [0, 1, 0]);
    addPanel(0xc8daee, 2.2, [8, 4], [0, 2.0, -6.0], [0, 1, 0]);
  }

  const target = pmrem.fromScene(envScene, 0.035);

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (obj.material instanceof THREE.Material) obj.material.dispose();
    }
  });
  pmrem.dispose();

  return {
    envMap: target.texture,
    dispose: () => target.dispose(),
  };
}

export interface ConcreteTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createConcreteTextures(): ConcreteTextures {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const aData = aImg.data;
  const bData = bImg.data;
  for (let i = 0; i < aData.length; i += 4) {
    const grain = (rand() - 0.5) * 28;
    const pit = rand() < 0.012 ? -42 : 0;
    const baseA = Math.max(40, Math.min(240, Math.round(194 + grain + pit)));
    aData[i] = baseA;
    aData[i + 1] = Math.max(40, baseA - 3);
    aData[i + 2] = Math.max(40, baseA - 8);
    aData[i + 3] = 255;

    const baseB = Math.max(15, Math.min(245, Math.round(128 + grain * 1.6 + pit * 1.8)));
    bData[i] = baseB;
    bData[i + 1] = baseB;
    bData[i + 2] = baseB;
    bData[i + 3] = 255;
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 1.5);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.5, 1.5);

  const roughnessMap = new THREE.CanvasTexture(bumpCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1.5, 1.5);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createBrushedMetalRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 88421;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y += 1) {
    const v = Math.floor(110 + rand() * 48);
    ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

export function createBackdropTexture(preset: LightingPresetId, backdropHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const base = new THREE.Color(backdropHex);
  const lighter = base.clone().offsetHSL(0, 0, preset === 'daylight' ? 0.14 : 0.08);
  const darker = base.clone().offsetHSL(0, 0, -0.05);

  const grad = ctx.createRadialGradient(256, 225, 30, 256, 256, 360);
  grad.addColorStop(0, `#${lighter.getHexString()}`);
  grad.addColorStop(0.65, `#${base.getHexString()}`);
  grad.addColorStop(1, `#${darker.getHexString()}`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
