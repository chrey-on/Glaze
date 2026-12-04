import type { SceneConfig } from './sceneSchema.js';

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  if (!Number.isFinite(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function linearizeChannel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function enforceBackdropContrast(config: SceneConfig): SceneConfig {
  const primary =
    config.materialOverrides.find((m) => /body|box|pouch|bottle|cup|all/i.test(m.slot)) ??
    config.materialOverrides[0];
  if (!primary) return config;

  const productHex = primary.baseColorHex;
  const bgHex = config.lighting.backdropHex;
  const ratio = contrastRatio(productHex, bgHex);
  if (ratio >= 1.55) return config;

  const lProd = relativeLuminance(productHex);
  const lBg = relativeLuminance(bgHex);

  if (lProd < 0.09 && lBg < 0.09) {
    return {
      ...config,
      lighting: {
        ...config.lighting,
        rimIntensity: Math.max(config.lighting.rimIntensity, 2.8),
        backdropHex: lBg < 0.008 ? '#1E222B' : bgHex,
      },
    };
  }

  if (lProd > 0.7 && lBg > 0.7) {
    return {
      ...config,
      lighting: { ...config.lighting, backdropHex: '#D2DAE4' },
    };
  }

  return {
    ...config,
    lighting: {
      ...config.lighting,
      backdropHex: lProd >= 0.35 ? '#1A1D24' : '#E2E6EC',
    },
  };
}
