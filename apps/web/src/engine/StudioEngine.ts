import * as THREE from 'three';
import type { BlankId, LightingPresetId, SceneConfig } from '@glaze/shared';
import { createBlankModel } from './blanks/index.js';
import { StudioCameraController } from './cameraController.js';
import { captureStudioPng, renderPresetThumbs, type CaptureResult } from './capturePipeline.js';
import { drawAxisGizmo } from './gizmoRenderer.js';
import { StudioLightingRig } from './lightingRig.js';
import { LabelTextureManager } from './labelTextureManager.js';
import { applyMaterialOverrides } from './materialManager.js';
import { PedestalStage } from './pedestalStage.js';
import { createBrushedMetalRoughnessTexture } from './studioEnvironment.js';
import { createTumblerStarter, type LoadedModelBundle } from './tumblerStarter.js';

export type ViewportMode = 'orbit' | 'zoom';
export type { CaptureResult };

export interface StudioEngineCallbacks {
  onSlotSelected?: (slotName: string) => void;
  onContextStatus?: (lost: boolean) => void;
}

export class StudioEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraCtrl: StudioCameraController;
  private readonly resizeObserver: ResizeObserver;
  private readonly lightingRig: StudioLightingRig;
  private readonly labelMgr = new LabelTextureManager();
  private readonly pedestalStage: PedestalStage;
  private readonly brushedRoughnessMap: THREE.CanvasTexture;

  private modelBundle: LoadedModelBundle;
  private modelRadius = 1.05;
  private modelCenterY = 0.92;
  private lastConfig: SceneConfig | null = null;
  private rafId = 0;
  private disposed = false;
  private needsRender = true;
  private dampFramesLeft = 0;
  private pointerDownPos: { x: number; y: number } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gizmoCanvas: HTMLCanvasElement | null,
    private readonly callbacks: StudioEngineCallbacks = {}
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);
    this.camera.position.set(1.8, 2.0, 4.2);
    this.cameraCtrl = new StudioCameraController(this.camera, canvas, (d) => this.requestRender(d));

    this.lightingRig = new StudioLightingRig(this.scene);
    this.brushedRoughnessMap = createBrushedMetalRoughnessTexture();
    this.pedestalStage = new PedestalStage(this.scene);
    this.modelBundle = createTumblerStarter();
    this.scene.add(this.modelBundle.group);
    this.recomputeModelBounds();

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (canvas.parentElement) this.resizeObserver.observe(canvas.parentElement);
    this.handleResize();
    this.requestRender(12);
  }

  public requestRender(dampFrames = 4): void {
    if (this.disposed) return;
    this.needsRender = true;
    this.dampFramesLeft = Math.max(this.dampFramesLeft, dampFrames);
    if (!this.rafId) this.rafId = requestAnimationFrame(this.renderFrame);
  }

  public setViewportMode(mode: ViewportMode): void { this.cameraCtrl.setMode(mode); }
  public setGridVisible(visible: boolean): void { this.pedestalStage.gridHelper.visible = visible; this.requestRender(2); }

  public resetCamera(config?: SceneConfig, instant = false): void {
    const cfg = config ?? this.lastConfig;
    if (cfg) this.cameraCtrl.resetToConfig(cfg, this.modelRadius, this.modelCenterY, instant);
  }

  public loadBlank(blankId: BlankId): string[] {
    return this.swapModelBundle(createBlankModel(blankId));
  }

  public async loadAssetFromBuffer(buffer: ArrayBuffer, filename: string): Promise<string[]> {
    const { loadModelFromBuffer } = await import('./assetLoader.js');
    return this.swapModelBundle(await loadModelFromBuffer(buffer, filename, 0));
  }

  private swapModelBundle(nextBundle: LoadedModelBundle): string[] {
    this.scene.remove(this.modelBundle.group);
    this.modelBundle.dispose();
    this.modelBundle = nextBundle;
    this.scene.add(this.modelBundle.group);
    this.recomputeModelBounds();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.lastConfig) this.applySceneConfig(this.lastConfig, true, true);
    return this.modelBundle.slots;
  }

  private recomputeModelBounds(): void {
    this.modelBundle.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.modelBundle.group);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    this.modelRadius = Math.max(size.length() * 0.5, 0.35);
    this.modelCenterY = Number.isFinite(center.y) ? center.y : 0.85;
  }

  public setLabelArtwork(dataUrl: string | null): void {
    this.labelMgr.setArtwork(dataUrl, this.modelBundle, this.lastConfig?.label, () => this.requestRender(3));
  }

  public applySceneConfig(config: SceneConfig, updateCamera = false, instantCamera = false): void {
    this.lastConfig = config;
    this.lightingRig.apply(this.renderer, config.lighting);
    this.pedestalStage.applyConfig(config.pedestal, false);
    applyMaterialOverrides(this.modelBundle, config.materialOverrides, this.brushedRoughnessMap);
    this.labelMgr.applyConfig(this.modelBundle, config.label, () => this.requestRender(3));
    this.renderer.shadowMap.needsUpdate = true;
    if (updateCamera) this.resetCamera(config, instantCamera);
    this.requestRender(4);
  }

  public capturePng(opts: { width: number; height: number; transparentBg: boolean; shadowCatcher: boolean }): Promise<CaptureResult> {
    return captureStudioPng({ renderer: this.renderer, scene: this.scene, camera: this.camera, canvas: this.canvas, pedestalStage: this.pedestalStage, lastConfig: this.lastConfig, opts });
  }

  public renderLightingPresetThumbnails(baseConfig: SceneConfig): Promise<Record<LightingPresetId, string>> {
    return renderPresetThumbs(baseConfig, (c) => this.applySceneConfig(c, false), (o) => this.capturePng(o));
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.cameraCtrl.cancelLerp();
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.pointerDownPos || !this.callbacks.onSlotSelected) return;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    this.pointerDownPos = null;
    if (dist > 5) return;

    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, this.camera);
    const hit = rc.intersectObjects(this.modelBundle.group.children, true).find((h) => h.object instanceof THREE.Mesh && h.object.userData.isLabelOverlay !== true)?.object;
    if (hit?.userData.slotName) this.callbacks.onSlotSelected(String(hit.userData.slotName));
  };

  private handleContextLost = (e: Event) => { e.preventDefault(); this.callbacks.onContextStatus?.(true); };
  private handleContextRestored = () => {
    this.callbacks.onContextStatus?.(false);
    this.lightingRig.resetEnvironment();
    this.renderer.shadowMap.needsUpdate = true;
    if (this.lastConfig) this.applySceneConfig(this.lastConfig, false);
  };

  private handleResize = () => {
    const p = this.canvas.parentElement;
    if (!p) return;
    this.camera.aspect = Math.max(1, p.clientWidth) / Math.max(1, p.clientHeight);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(Math.max(1, p.clientWidth), Math.max(1, p.clientHeight), false);
    this.requestRender(2);
  };

  private renderFrame = (now: number) => {
    this.rafId = 0;
    if (this.disposed) return;
    if (this.cameraCtrl.tick(now)) this.needsRender = true;
    if (this.needsRender) {
      this.renderer.render(this.scene, this.camera);
      drawAxisGizmo(this.gizmoCanvas, this.camera.quaternion);
      this.needsRender = false;
    }
    if (this.cameraCtrl.isLerping() || this.dampFramesLeft > 0) {
      this.dampFramesLeft = Math.max(0, this.dampFramesLeft - 1);
      this.rafId = requestAnimationFrame(this.renderFrame);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.cameraCtrl.dispose();
    this.modelBundle.dispose();
    this.labelMgr.dispose();
    this.lightingRig.dispose();
    this.brushedRoughnessMap.dispose();
    this.pedestalStage.dispose();
    this.renderer.dispose();
  }
}
