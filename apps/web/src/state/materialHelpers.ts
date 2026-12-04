import {
  createSwatchOverride,
  type MaterialOverride,
  type SceneConfig,
  type SwatchId,
} from '@glaze/shared';

export function withSwatchOverride(
  config: SceneConfig,
  selectedSlot: string,
  swatchId: Exclude<SwatchId, 'custom'>
): SceneConfig {
  const nextOverride = createSwatchOverride(selectedSlot, swatchId);
  const filtered = config.materialOverrides.filter(
    (o) => o.slot.toLowerCase() !== selectedSlot.toLowerCase() && selectedSlot !== 'all'
  );
  return {
    ...config,
    materialOverrides: selectedSlot === 'all' ? [nextOverride] : [...filtered, nextOverride],
  };
}

export function withCustomColorOverride(
  config: SceneConfig,
  selectedSlot: string,
  hex: string
): SceneConfig {
  const existing = config.materialOverrides.find(
    (o) => o.slot.toLowerCase() === selectedSlot.toLowerCase()
  );
  const nextOverride: MaterialOverride = {
    slot: selectedSlot,
    presetId: 'custom',
    baseColorHex: hex,
    roughness: existing?.roughness ?? 0.45,
    metalness: existing?.metalness ?? 0.16,
    clearcoat: existing?.clearcoat ?? 0.08,
  };
  const filtered = config.materialOverrides.filter(
    (o) => o.slot.toLowerCase() !== selectedSlot.toLowerCase() && selectedSlot !== 'all'
  );
  return {
    ...config,
    materialOverrides: selectedSlot === 'all' ? [nextOverride] : [...filtered, nextOverride],
  };
}

export function withSlotPbrPatch(
  config: SceneConfig,
  selectedSlot: string,
  patch: Partial<Pick<MaterialOverride, 'roughness' | 'metalness'>>
): SceneConfig {
  const existing =
    config.materialOverrides.find((o) => o.slot.toLowerCase() === selectedSlot.toLowerCase()) ??
    createSwatchOverride(selectedSlot, 'matte_black');
  const nextOverride: MaterialOverride = { ...existing, ...patch };
  const filtered = config.materialOverrides.filter(
    (o) => o.slot.toLowerCase() !== selectedSlot.toLowerCase()
  );
  return {
    ...config,
    materialOverrides: [...filtered, nextOverride],
  };
}
