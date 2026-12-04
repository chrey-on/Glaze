import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { computeSphericalCameraPosition, type SceneConfig } from '@glaze/shared';

export class StudioCameraController {
  public readonly controls: OrbitControls;
  private lerpState: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    startFov: number;
    endFov: number;
    startTime: number;
    durationMs: number;
  } | null = null;

  private inTick = false;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    canvas: HTMLCanvasElement,
    private readonly onDirty: (dampFrames?: number) => void
  ) {
    this.controls = new OrbitControls(camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.18;
    this.controls.rotateSpeed = 0.85;
    this.controls.minDistance = 1.3;
    this.controls.maxDistance = 16;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.target.set(0, 0.95, 0);
    this.controls.addEventListener('change', this.onControlsChange);
  }

  private onControlsChange = () => {
    if (!this.inTick) this.onDirty(8);
  };

  public setMode(mode: 'orbit' | 'zoom'): void {
    this.controls.mouseButtons.LEFT = mode === 'orbit' ? THREE.MOUSE.ROTATE : THREE.MOUSE.DOLLY;
  }

  public cancelLerp(): void {
    this.lerpState = null;
  }

  public isLerping(): boolean {
    return this.lerpState !== null;
  }

  public resetToConfig(cfg: SceneConfig, radius: number, centerY: number, instant = false): void {
    const { position, target } = computeSphericalCameraPosition(cfg.camera, radius, centerY);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (instant || reduced) {
      this.lerpState = null;
      this.camera.fov = cfg.camera.fov;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(...position);
      this.controls.target.set(...target);
      this.controls.update();
      this.onDirty(2);
      return;
    }

    this.lerpState = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...position),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...target),
      startFov: this.camera.fov,
      endFov: cfg.camera.fov,
      startTime: performance.now(),
      durationMs: 260,
    };
    this.onDirty(20);
  }

  public tick(now: number): boolean {
    let changed = false;
    if (this.lerpState) {
      const t = Math.min(1, (now - this.lerpState.startTime) / this.lerpState.durationMs);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.lerpState.startPos, this.lerpState.endPos, ease);
      this.controls.target.lerpVectors(this.lerpState.startTarget, this.lerpState.endTarget, ease);
      this.camera.fov = this.lerpState.startFov + (this.lerpState.endFov - this.lerpState.startFov) * ease;
      this.camera.updateProjectionMatrix();
      if (t >= 1) this.lerpState = null;
      changed = true;
    }
    this.inTick = true;
    try {
      if (this.controls.update()) changed = true;
    } finally {
      this.inTick = false;
    }
    return changed;
  }

  public dispose(): void {
    this.controls.removeEventListener('change', this.onControlsChange);
    this.controls.dispose();
  }
}
