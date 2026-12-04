import { describe, expect, it } from 'vitest';
import {
  clampAndNormalizeSceneConfig,
  contrastRatio,
  DEFAULT_SCENE_CONFIG,
  enforceBackdropContrast,
  EXPORT_PRESETS,
  normalizeHexColor,
  PRODUCT_BLANKS,
  resolveBlankIdFromAssetId,
  VIBE_CHIPS,
} from '../index.js';

describe('schema & clamping', () => {
  it('normalizes 3-digit and unprefixed hex colors', () => {
    expect(normalizeHexColor('abc', '#000000')).toBe('#AABBCC');
    expect(normalizeHexColor('#ff00aa', '#000000')).toBe('#FF00AA');
    expect(normalizeHexColor('not-a-color', '#123456')).toBe('#123456');
  });

  it('clamps out-of-range LLM camera and lighting numbers safely', () => {
    const result = clampAndNormalizeSceneConfig(
      {
        title: '  Custom Bottle  ',
        camera: {
          azimuthDeg: 999,
          elevationDeg: -40,
          distanceFactor: 0.2,
          fov: 120,
          targetYOffset: 5,
        },
        lighting: {
          preset: 'invalid_preset',
          exposure: 10,
          rimColorHex: 'f90',
        },
        materialOverrides: [
          {
            slot: 'Body',
            presetId: 'unknown',
            baseColorHex: '112233',
            roughness: -2,
            metalness: 4,
          },
        ],
      },
      DEFAULT_SCENE_CONFIG
    );

    expect(result.title).toBe('Custom Bottle');
    expect(result.camera.azimuthDeg).toBe(180);
    expect(result.camera.elevationDeg).toBe(5);
    expect(result.camera.distanceFactor).toBe(1.25);
    expect(result.camera.fov).toBe(65);
    expect(result.camera.targetYOffset).toBe(0.4);
    expect(result.lighting.preset).toBe('warm_rim');
    expect(result.lighting.exposure).toBe(2.2);
    expect(result.lighting.rimColorHex).toBe('#FF9900');
    expect(result.materialOverrides[0]?.presetId).toBe('custom');
    expect(result.materialOverrides[0]?.baseColorHex).toBe('#112233');
    expect(result.materialOverrides[0]?.roughness).toBe(0.04);
    expect(result.materialOverrides[0]?.metalness).toBe(1);
  });

  it('returns fallback config when raw payload is null/primitive', () => {
    expect(clampAndNormalizeSceneConfig(null, DEFAULT_SCENE_CONFIG)).toEqual(DEFAULT_SCENE_CONFIG);
    expect(clampAndNormalizeSceneConfig('bad', DEFAULT_SCENE_CONFIG)).toEqual(DEFAULT_SCENE_CONFIG);
  });

  it('clamps label config and exposes 4 curated vibe chips', () => {
    const res = clampAndNormalizeSceneConfig(
      {
        label: {
          text: '  GLAZE STUDIO  ',
          finish: 'invalid',
          scale: 4.5,
          offsetY: -2,
          accentHex: 'f0a',
        },
      },
      DEFAULT_SCENE_CONFIG
    );

    expect(res.label).toEqual({
      text: 'GLAZE STUDIO',
      finish: 'foil',
      scale: 1.5,
      offsetY: -0.35,
      accentHex: '#FF00AA',
    });
    expect(VIBE_CHIPS.length).toBe(4);
  });

  it('registers 6 unique product blanks and resolves asset IDs', () => {
    expect(PRODUCT_BLANKS.length).toBe(6);
    expect(new Set(PRODUCT_BLANKS.map((b) => b.id)).size).toBe(6);
    expect(new Set(PRODUCT_BLANKS.map((b) => b.assetId)).size).toBe(6);
    expect(resolveBlankIdFromAssetId('starter-tumbler')).toBe('tumbler');
    expect(resolveBlankIdFromAssetId('blank-can')).toBe('can');
    expect(resolveBlankIdFromAssetId('blank-pouch')).toBe('pouch');
    expect(resolveBlankIdFromAssetId('custom-uuid-123')).toBeNull();
  });

  it('enforces product-vs-backdrop contrast and validates export presets', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 0);

    const darkOnDark = enforceBackdropContrast({
      ...DEFAULT_SCENE_CONFIG,
      lighting: { ...DEFAULT_SCENE_CONFIG.lighting, backdropHex: '#050506', rimIntensity: 1.0 },
      materialOverrides: [
        { slot: 'Body', presetId: 'custom', baseColorHex: '#09090B', roughness: 0.5, metalness: 0.1, clearcoat: 0 },
      ],
    });
    expect(darkOnDark.lighting.rimIntensity).toBeGreaterThanOrEqual(2.8);
    expect(darkOnDark.lighting.backdropHex).toBe('#1E222B');

    const whiteOnWhite = enforceBackdropContrast({
      ...DEFAULT_SCENE_CONFIG,
      lighting: { ...DEFAULT_SCENE_CONFIG.lighting, backdropHex: '#FFFFFF' },
      materialOverrides: [
        { slot: 'Body', presetId: 'custom', baseColorHex: '#F9FAFB', roughness: 0.3, metalness: 0.0, clearcoat: 0.2 },
      ],
    });
    expect(whiteOnWhite.lighting.backdropHex).toBe('#D2DAE4');

    expect(EXPORT_PRESETS.length).toBe(5);
    for (const p of EXPORT_PRESETS) {
      expect(p.width).toBeGreaterThanOrEqual(1024);
      expect(p.width).toBeLessThanOrEqual(3840);
      expect(p.height).toBeGreaterThanOrEqual(576);
      expect(p.height).toBeLessThanOrEqual(2160);
    }
  });
});
