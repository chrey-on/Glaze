import * as THREE from 'three';
import type { LightingConfig, LightingPresetId } from '@glaze/shared';
import {
  createBackdropTexture,
  createStudioEnvironment,
  type StudioEnvResult,
} from './studioEnvironment.js';

export class StudioLightingRig {
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly keyLight: THREE.DirectionalLight;
  public readonly fillLight: THREE.DirectionalLight;
  public readonly rimLight: THREE.SpotLight;
  public readonly rimSecondary: THREE.PointLight;

  private readonly envCache = new Map<LightingPresetId, StudioEnvResult>();
  private activeEnvPreset: LightingPresetId | null = null;
  private backdropTexture: THREE.CanvasTexture | null = null;
  private activeBackdropKey = '';

  constructor(private readonly scene: THREE.Scene) {
    this.hemiLight = new THREE.HemisphereLight(0xd8e2f0, 0x1c1d22, 0.35);

    this.keyLight = new THREE.DirectionalLight(0xfff5e8, 2.25);
    this.keyLight.position.set(3.4, 5.2, 3.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 16;
    this.keyLight.shadow.camera.left = -2.8;
    this.keyLight.shadow.camera.right = 2.8;
    this.keyLight.shadow.camera.top = 3.4;
    this.keyLight.shadow.camera.bottom = -1.8;
    this.keyLight.shadow.bias = -0.0003;
    this.keyLight.shadow.normalBias = 0.02;

    this.fillLight = new THREE.DirectionalLight(0xc2d3ea, 0.72);
    this.fillLight.position.set(-4.0, 2.4, 3.2);

    this.rimLight = new THREE.SpotLight(0xe8b973, 3.15, 22, Math.PI / 4, 0.55, 1.0);
    this.rimLight.position.set(-3.2, 3.8, -3.5);
    this.rimLight.target.position.set(0, 0.9, 0);

    this.rimSecondary = new THREE.PointLight(0xe8b973, 2.2, 14, 1.4);
    this.rimSecondary.position.set(2.4, 1.9, -2.6);

    scene.add(
      this.hemiLight,
      this.keyLight,
      this.fillLight,
      this.rimLight,
      this.rimLight.target,
      this.rimSecondary
    );
  }

  public resetEnvironment(): void {
    for (const env of this.envCache.values()) env.dispose();
    this.envCache.clear();
    this.activeEnvPreset = null;
  }

  public apply(renderer: THREE.WebGLRenderer, lighting: LightingConfig): void {
    if (this.activeEnvPreset !== lighting.preset) {
      let cached = this.envCache.get(lighting.preset);
      if (!cached) {
        cached = createStudioEnvironment(renderer, lighting.preset);
        this.envCache.set(lighting.preset, cached);
      }
      this.scene.environment = cached.envMap;
      this.activeEnvPreset = lighting.preset;
    }

    this.scene.environmentRotation = new THREE.Euler(
      0,
      (lighting.envRotationDeg * Math.PI) / 180,
      0
    );

    const bgKey = `${lighting.preset}:${lighting.backdropHex}`;
    if (this.activeBackdropKey !== bgKey) {
      this.backdropTexture?.dispose();
      this.backdropTexture = createBackdropTexture(lighting.preset, lighting.backdropHex);
      this.scene.background = this.backdropTexture;
      this.activeBackdropKey = bgKey;
    }

    renderer.toneMappingExposure = lighting.exposure;
    this.keyLight.intensity = lighting.keyIntensity;
    this.fillLight.intensity = lighting.fillIntensity;
    this.rimLight.intensity = lighting.rimIntensity;
    this.rimLight.color.set(lighting.rimColorHex);
    this.rimSecondary.color.set(lighting.rimColorHex);
    this.rimSecondary.intensity = lighting.rimIntensity * 0.72;
    this.hemiLight.intensity = lighting.preset === 'daylight' ? 0.9 : 0.32;
  }

  public dispose(): void {
    for (const env of this.envCache.values()) env.dispose();
    this.envCache.clear();
    this.backdropTexture?.dispose();
  }
}
