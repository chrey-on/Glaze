import * as THREE from 'three';
import { LIGHTING_PRESETS, type LightingPresetId, type SceneConfig } from '@glaze/shared';
import type { PedestalStage } from './pedestalStage.js';

export interface CaptureResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  bgRgb: [number, number, number];
}

export async function captureStudioPng(params: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  pedestalStage: PedestalStage;
  lastConfig: SceneConfig | null;
  opts: {
    width: number;
    height: number;
    transparentBg: boolean;
    shadowCatcher: boolean;
  };
}): Promise<CaptureResult> {
  const { renderer, scene, camera, canvas, pedestalStage, lastConfig, opts } = params;
  const gl = renderer.getContext();
  const maxDim = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, 4096);
  const width = Math.min(opts.width, maxDim);
  const height = Math.min(opts.height, maxDim);

  const prevBg = scene.background;
  const prevGridVis = pedestalStage.gridHelper.visible;
  const prevCatcherVis = pedestalStage.shadowCatcher.visible;
  const prevAspect = camera.aspect;
  const prevFov = camera.fov;
  const prevSize = new THREE.Vector2();
  renderer.getSize(prevSize);
  const prevPixelRatio = renderer.getPixelRatio();
  const prevClearAlpha = renderer.getClearAlpha();

  try {
    pedestalStage.gridHelper.visible = false;
    if (opts.transparentBg && lastConfig) {
      scene.background = null;
      renderer.setClearAlpha(0);
      pedestalStage.applyConfig(lastConfig.pedestal, true);
      pedestalStage.shadowCatcher.visible = opts.shadowCatcher;
    }

    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    const targetAspect = width / height;
    camera.aspect = targetAspect;
    if (targetAspect < 1.15) {
      const baseHoriz = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(prevFov) * 0.5) * 1.45);
      const neededVert = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(baseHoriz * 0.5) / targetAspect));
      camera.fov = Math.min(62, Math.max(prevFov, neededVert));
    }
    camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width;
    exportCanvas.height = height;
    exportCanvas.getContext('2d')!.drawImage(canvas, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      exportCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG'))),
        'image/png'
      );
    });
    const dataUrl = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsDataURL(blob);
    });

    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 320;
    sampleCanvas.height = 180;
    sampleCanvas.getContext('2d')!.drawImage(exportCanvas, 0, 0, 320, 180);
    const rgba = sampleCanvas.getContext('2d')!.getImageData(0, 0, 320, 180).data;

    const bgColor = new THREE.Color(lastConfig?.lighting.backdropHex ?? '#121317');
    return {
      blob,
      dataUrl,
      width,
      height,
      rgba,
      bgRgb: [
        Math.round(bgColor.r * 255),
        Math.round(bgColor.g * 255),
        Math.round(bgColor.b * 255),
      ],
    };
  } finally {
    scene.background = prevBg;
    renderer.setClearAlpha(prevClearAlpha);
    if (lastConfig) pedestalStage.applyConfig(lastConfig.pedestal, false);
    pedestalStage.gridHelper.visible = prevGridVis;
    pedestalStage.shadowCatcher.visible = prevCatcherVis;
    camera.aspect = prevAspect;
    camera.fov = prevFov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(prevSize.x, prevSize.y, false);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
}

export async function renderPresetThumbs(
  baseConfig: SceneConfig,
  applyFn: (cfg: SceneConfig) => void,
  captureFn: (opts: {
    width: number;
    height: number;
    transparentBg: boolean;
    shadowCatcher: boolean;
  }) => Promise<CaptureResult>
): Promise<Record<LightingPresetId, string>> {
  const out = {} as Record<LightingPresetId, string>;
  const saved = structuredClone(baseConfig);
  for (const presetId of ['studio_softbox', 'warm_rim', 'daylight'] as const) {
    applyFn({ ...saved, lighting: { ...LIGHTING_PRESETS[presetId].config } });
    const cap = await captureFn({
      width: 240,
      height: 160,
      transparentBg: false,
      shadowCatcher: false,
    });
    out[presetId] = cap.dataUrl;
  }
  applyFn(saved);
  return out;
}
