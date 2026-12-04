import {
  LabelFinishSchema,
  LightingPresetIdSchema,
  PedestalStyleSchema,
  SceneConfigSchema,
  SwatchIdSchema,
  type LabelConfig,
  type MaterialOverride,
  type SceneConfig,
} from './sceneSchema.js';

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function normalizeHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  let cleaned = val.trim();
  if (!cleaned.startsWith('#')) cleaned = `#${cleaned}`;
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1]!;
    const g = cleaned[2]!;
    const b = cleaned[3]!;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  return fallback;
}

export function clampAndNormalizeSceneConfig(raw: unknown, base?: SceneConfig): SceneConfig {
  const seed =
    base ??
    SceneConfigSchema.parse({
      pedestal: {},
      camera: {},
      lighting: {},
      export: {},
    });

  if (!raw || typeof raw !== 'object') {
    return seed;
  }

  const obj = raw as Record<string, unknown>;
  const ped = (obj.pedestal && typeof obj.pedestal === 'object' ? obj.pedestal : {}) as Record<string, unknown>;
  const cam = (obj.camera && typeof obj.camera === 'object' ? obj.camera : {}) as Record<string, unknown>;
  const lit = (obj.lighting && typeof obj.lighting === 'object' ? obj.lighting : {}) as Record<string, unknown>;
  const exp = (obj.export && typeof obj.export === 'object' ? obj.export : {}) as Record<string, unknown>;

  const pedStyleParsed = PedestalStyleSchema.safeParse(ped.style);
  const presetParsed = LightingPresetIdSchema.safeParse(lit.preset);

  const rawOverrides = Array.isArray(obj.materialOverrides)
    ? obj.materialOverrides.slice(0, 16)
    : seed.materialOverrides;
  const materialOverrides: MaterialOverride[] = rawOverrides
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((m) => {
      const sw = SwatchIdSchema.safeParse(m.presetId);
      const slot = typeof m.slot === 'string' && m.slot.trim().length > 0 ? m.slot.trim().slice(0, 80) : 'all';
      return {
        slot,
        presetId: sw.success ? sw.data : 'custom',
        baseColorHex: normalizeHexColor(m.baseColorHex, '#17181C'),
        roughness: clampNum(m.roughness, 0.04, 1.0, 0.52),
        metalness: clampNum(m.metalness, 0.0, 1.0, 0.14),
        clearcoat: clampNum(m.clearcoat, 0.0, 1.0, 0.06),
      };
    });

  let label: LabelConfig | undefined = seed.label;
  if (obj.label && typeof obj.label === 'object') {
    const lbl = obj.label as Record<string, unknown>;
    const fin = LabelFinishSchema.safeParse(lbl.finish);
    label = {
      text: typeof lbl.text === 'string' ? lbl.text.trim().slice(0, 48) : (seed.label?.text ?? ''),
      finish: fin.success ? fin.data : (seed.label?.finish ?? 'foil'),
      scale: clampNum(lbl.scale, 0.25, 1.5, seed.label?.scale ?? 0.85),
      offsetY: clampNum(lbl.offsetY, -0.35, 0.35, seed.label?.offsetY ?? 0),
      accentHex: normalizeHexColor(lbl.accentHex, seed.label?.accentHex ?? '#D4B47B'),
    };
  }

  return SceneConfigSchema.parse({
    version: 1,
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 100) : seed.title,
    prompt: typeof obj.prompt === 'string' ? obj.prompt.slice(0, 1000) : seed.prompt,
    pedestal: {
      style: pedStyleParsed.success ? pedStyleParsed.data : seed.pedestal.style,
      colorHex: normalizeHexColor(ped.colorHex, seed.pedestal.colorHex),
      roughness: clampNum(ped.roughness, 0.2, 1.0, seed.pedestal.roughness),
    },
    camera: {
      azimuthDeg: clampNum(cam.azimuthDeg, -180, 180, seed.camera.azimuthDeg),
      elevationDeg: clampNum(cam.elevationDeg, 5, 75, seed.camera.elevationDeg),
      distanceFactor: clampNum(cam.distanceFactor, 1.25, 3.6, seed.camera.distanceFactor),
      fov: clampNum(cam.fov, 22, 65, seed.camera.fov),
      targetYOffset: clampNum(cam.targetYOffset, -0.4, 0.4, seed.camera.targetYOffset),
    },
    lighting: {
      preset: presetParsed.success ? presetParsed.data : seed.lighting.preset,
      exposure: clampNum(lit.exposure, 0.5, 2.2, seed.lighting.exposure),
      keyIntensity: clampNum(lit.keyIntensity, 0.2, 5.0, seed.lighting.keyIntensity),
      fillIntensity: clampNum(lit.fillIntensity, 0.0, 3.0, seed.lighting.fillIntensity),
      rimIntensity: clampNum(lit.rimIntensity, 0.0, 5.0, seed.lighting.rimIntensity),
      rimColorHex: normalizeHexColor(lit.rimColorHex, seed.lighting.rimColorHex),
      envRotationDeg: clampNum(lit.envRotationDeg, 0, 360, seed.lighting.envRotationDeg),
      backdropHex: normalizeHexColor(lit.backdropHex, seed.lighting.backdropHex),
    },
    materialOverrides,
    ...(label !== undefined ? { label } : {}),
    export: {
      width: Math.round(clampNum(exp.width, 1024, 3840, seed.export.width)),
      height: Math.round(clampNum(exp.height, 576, 2160, seed.export.height)),
      transparentBg: typeof exp.transparentBg === 'boolean' ? exp.transparentBg : seed.export.transparentBg,
      shadowCatcher: typeof exp.shadowCatcher === 'boolean' ? exp.shadowCatcher : seed.export.shadowCatcher,
    },
  });
}
