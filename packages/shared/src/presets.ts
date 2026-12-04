import type { LightingConfig, LightingPresetId, MaterialOverride, SceneConfig, SwatchId } from './schema.js';

export interface SwatchPreset {
  id: Exclude<SwatchId, 'custom'>;
  label: string;
  baseColorHex: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  previewGradient: string;
}

export const MATERIAL_SWATCHES: readonly SwatchPreset[] = [
  {
    id: 'matte_black',
    label: 'Matte Black',
    baseColorHex: '#17181C',
    roughness: 0.52,
    metalness: 0.14,
    clearcoat: 0.06,
    previewGradient: 'radial-gradient(circle at 32% 28%, #484C56 0%, #1C1E24 55%, #090A0D 100%)',
  },
  {
    id: 'brushed_gold',
    label: 'Brushed Gold',
    baseColorHex: '#C9A467',
    roughness: 0.24,
    metalness: 0.92,
    clearcoat: 0.08,
    previewGradient: 'radial-gradient(circle at 30% 26%, #F7E1B5 0%, #C69C58 52%, #6D4E24 100%)',
  },
  {
    id: 'ceramic_white',
    label: 'Ceramic White',
    baseColorHex: '#ECECE8',
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: 0.55,
    previewGradient: 'radial-gradient(circle at 30% 26%, #FFFFFF 0%, #DFDFDA 60%, #9FA19D 100%)',
  },
  {
    id: 'slate',
    label: 'Slate',
    baseColorHex: '#525D6B',
    roughness: 0.72,
    metalness: 0.10,
    clearcoat: 0.0,
    previewGradient: 'radial-gradient(circle at 32% 28%, #7C8897 0%, #4E5866 58%, #282F39 100%)',
  },
];

export interface LightingPresetMeta {
  id: LightingPresetId;
  label: string;
  config: LightingConfig;
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPresetMeta> = {
  studio_softbox: {
    id: 'studio_softbox',
    label: 'Studio Softbox',
    config: {
      preset: 'studio_softbox',
      exposure: 1.06,
      keyIntensity: 2.55,
      fillIntensity: 1.15,
      rimIntensity: 1.65,
      rimColorHex: '#F2F5FA',
      envRotationDeg: 15,
      backdropHex: '#1B1D23',
    },
  },
  warm_rim: {
    id: 'warm_rim',
    label: 'Warm Rim',
    config: {
      preset: 'warm_rim',
      exposure: 1.08,
      keyIntensity: 2.25,
      fillIntensity: 0.72,
      rimIntensity: 3.15,
      rimColorHex: '#E8B973',
      envRotationDeg: 35,
      backdropHex: '#121317',
    },
  },
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    config: {
      preset: 'daylight',
      exposure: 1.14,
      keyIntensity: 2.85,
      fillIntensity: 1.45,
      rimIntensity: 1.5,
      rimColorHex: '#DCE9F9',
      envRotationDeg: 110,
      backdropHex: '#8FA4BC',
    },
  },
};

export function createSwatchOverride(slot: string, swatchId: Exclude<SwatchId, 'custom'>): MaterialOverride {
  const swatch = MATERIAL_SWATCHES.find((s) => s.id === swatchId) ?? MATERIAL_SWATCHES[0]!;
  return {
    slot,
    presetId: swatch.id,
    baseColorHex: swatch.baseColorHex,
    roughness: swatch.roughness,
    metalness: swatch.metalness,
    clearcoat: swatch.clearcoat,
  };
}

export const DEFAULT_SCENE_CONFIG: SceneConfig = {
  version: 1,
  title: 'Tumbler Studio — Scene 04',
  prompt: 'Minimalist concrete pedestal, warm gold rim light, matte black finish',
  pedestal: {
    style: 'concrete_block',
    colorHex: '#B8B5AE',
    roughness: 0.88,
  },
  camera: {
    azimuthDeg: 22,
    elevationDeg: 14,
    distanceFactor: 2.02,
    fov: 34,
    targetYOffset: 0.04,
  },
  lighting: { ...LIGHTING_PRESETS.warm_rim.config },
  materialOverrides: [
    createSwatchOverride('Body', 'matte_black'),
    createSwatchOverride('Accent Rim', 'brushed_gold'),
  ],
  export: {
    width: 3840,
    height: 2160,
    transparentBg: false,
    shadowCatcher: true,
  },
};

export interface VariationBlueprint {
  index: number;
  label: string;
  directive: string;
  lightingPreset: LightingPresetId;
  azimuthDelta: number;
  elevationDeg: number;
  distanceFactor: number;
  primarySwatch: Exclude<SwatchId, 'custom'>;
  accentSwatch: Exclude<SwatchId, 'custom'>;
}

export const VARIATION_BLUEPRINTS: readonly VariationBlueprint[] = [
  {
    index: 0,
    label: 'Warm Rim Hero',
    directive: 'Hero three-quarter angle with warm gold rim edge highlight and matte black body',
    lightingPreset: 'warm_rim',
    azimuthDelta: 0,
    elevationDeg: 14,
    distanceFactor: 2.02,
    primarySwatch: 'matte_black',
    accentSwatch: 'brushed_gold',
  },
  {
    index: 1,
    label: 'Softbox Ceramic',
    directive: 'Clean diffused studio softbox lighting with glossy ceramic white finish and gold accent',
    lightingPreset: 'studio_softbox',
    azimuthDelta: -36,
    elevationDeg: 18,
    distanceFactor: 2.15,
    primarySwatch: 'ceramic_white',
    accentSwatch: 'brushed_gold',
  },
  {
    index: 2,
    label: 'Architectural Daylight',
    directive: 'Crisp natural daylight backdrop with slate finish and elevated editorial framing',
    lightingPreset: 'daylight',
    azimuthDelta: 42,
    elevationDeg: 24,
    distanceFactor: 2.25,
    primarySwatch: 'slate',
    accentSwatch: 'ceramic_white',
  },
  {
    index: 3,
    label: 'Low-Key Gold',
    directive: 'Dramatic low-angle brushed gold product shot with warm rim contrast',
    lightingPreset: 'warm_rim',
    azimuthDelta: -18,
    elevationDeg: 9,
    distanceFactor: 1.85,
    primarySwatch: 'brushed_gold',
    accentSwatch: 'matte_black',
  },
];
