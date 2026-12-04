import {
  clampAndNormalizeSceneConfig,
  createSwatchOverride,
  DEFAULT_SCENE_CONFIG,
  enforceBackdropContrast,
  LIGHTING_PRESETS,
  type LightingPresetId,
  type PedestalStyle,
  type SceneConfig,
  type SwatchId,
} from '@glaze/shared';

export function deterministicFallbackStage(
  prompt: string,
  brandPalette: string[],
  slots: string[],
  baseConfig: SceneConfig = DEFAULT_SCENE_CONFIG
): SceneConfig {
  const lower = prompt.toLowerCase();

  let preset: LightingPresetId = baseConfig.lighting.preset;
  if (/\b(daylight|sun|bright|natural|outdoor|architectural|sky)\b/.test(lower)) {
    preset = 'daylight';
  } else if (/\b(softbox|clean|neutral|even|catalog|white\s*studio)\b/.test(lower)) {
    preset = 'studio_softbox';
  } else if (/\b(warm|gold|amber|rim|dramatic|luxury|moody|obsidian)\b/.test(lower)) {
    preset = 'warm_rim';
  }

  let pedestalStyle: PedestalStyle = baseConfig.pedestal.style;
  if (/\b(no pedestal|floating|transparent|isolated)\b/.test(lower)) {
    pedestalStyle = 'none';
  } else if (/\b(cylinder|round|pillar|column)\b/.test(lower)) {
    pedestalStyle = 'cylinder';
  } else if (/\b(concrete|block|plinth|stone|minimalist)\b/.test(lower)) {
    pedestalStyle = 'concrete_block';
  }

  const camera = { ...baseConfig.camera };
  if (/\b(top|overhead|flatlay|high angle)\b/.test(lower)) {
    camera.elevationDeg = 48;
  } else if (/\b(low|hero|monumental)\b/.test(lower)) {
    camera.elevationDeg = 9;
  }
  if (/\b(close|macro|tight|detail)\b/.test(lower)) {
    camera.distanceFactor = 1.55;
  } else if (/\b(wide|far|full)\b/.test(lower)) {
    camera.distanceFactor = 2.65;
  }

  const primarySlot = slots.find((s) => /body|main|shell/i.test(s)) ?? slots[0] ?? 'all';
  const accentSlot = slots.find((s) => /accent|rim|ring|trim|collar/i.test(s));

  let primarySwatch: Exclude<SwatchId, 'custom'> | null = null;
  if (/\b(ceramic|white|ivory|porcelain)\b/.test(lower)) primarySwatch = 'ceramic_white';
  else if (/\b(gold|brass|champagne)\b/.test(lower)) primarySwatch = 'brushed_gold';
  else if (/\b(slate|grey|gray|blue-grey)\b/.test(lower)) primarySwatch = 'slate';
  else if (/\b(matte black|obsidian|charcoal|black)\b/.test(lower)) primarySwatch = 'matte_black';

  const overrides = [...baseConfig.materialOverrides];
  const upsert = (override: ReturnType<typeof createSwatchOverride> | (typeof overrides)[number]) => {
    const idx = overrides.findIndex((o) => o.slot.toLowerCase() === override.slot.toLowerCase());
    if (idx >= 0) overrides[idx] = override;
    else overrides.push(override);
  };

  if (brandPalette[0]) {
    upsert({
      slot: primarySlot,
      presetId: 'custom',
      baseColorHex: brandPalette[0],
      roughness: 0.45,
      metalness: 0.18,
      clearcoat: 0.12,
    });
  } else if (primarySwatch) {
    upsert(createSwatchOverride(primarySlot, primarySwatch));
  }

  if (accentSlot && brandPalette[1]) {
    upsert({
      slot: accentSlot,
      presetId: 'custom',
      baseColorHex: brandPalette[1],
      roughness: 0.24,
      metalness: 0.85,
      clearcoat: 0.1,
    });
  }

  const lightingPreset = { ...LIGHTING_PRESETS[preset].config };
  if (brandPalette[1]) {
    lightingPreset.rimColorHex = brandPalette[1];
  }

  return enforceBackdropContrast(
    clampAndNormalizeSceneConfig(
      {
        ...baseConfig,
        prompt,
        pedestal: { ...baseConfig.pedestal, style: pedestalStyle },
        camera,
        lighting: lightingPreset,
        materialOverrides: overrides,
      },
      baseConfig
    )
  );
}
