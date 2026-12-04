import type { LabelConfig, LightingPresetId, PedestalStyle } from './schema.js';

export interface VibeChip {
  id: string;
  label: string;
  promptHint: string;
  lightingPreset: LightingPresetId;
  pedestalStyle: PedestalStyle;
}

export const DEFAULT_LABEL_CONFIG: LabelConfig = {
  text: '',
  finish: 'foil',
  scale: 0.85,
  offsetY: 0,
  accentHex: '#D4B47B',
};

export const VIBE_CHIPS: readonly VibeChip[] = [
  {
    id: 'luxury_matte',
    label: 'Luxury Matte',
    promptHint: 'Minimalist concrete pedestal, dramatic warm gold rim light, matte black finish',
    lightingPreset: 'warm_rim',
    pedestalStyle: 'concrete_block',
  },
  {
    id: 'warm_cafe',
    label: 'Warm Café',
    promptHint: 'Natural morning daylight on warm concrete plinth, earthy café tones, soft shadows',
    lightingPreset: 'daylight',
    pedestalStyle: 'concrete_block',
  },
  {
    id: 'studio_softbox',
    label: 'Studio Softbox',
    promptHint: 'Balanced diffused studio softbox lighting on cylinder pedestal, glossy ceramic finish',
    lightingPreset: 'studio_softbox',
    pedestalStyle: 'cylinder',
  },
  {
    id: 'clean_ecom',
    label: 'Clean E-Com',
    promptHint: 'Clean white catalog studio softbox, isolated floating product, crisp even lighting',
    lightingPreset: 'studio_softbox',
    pedestalStyle: 'none',
  },
];
