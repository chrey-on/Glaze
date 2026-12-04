import {
  BlankIdSchema,
  DEFAULT_LABEL_CONFIG,
  DEFAULT_SCENE_CONFIG,
  LIGHTING_PRESETS,
  LightingPresetIdSchema,
  PedestalStyleSchema,
  clampAndNormalizeSceneConfig,
  type BlankId,
  type SceneConfig,
} from '@glaze/shared';

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildEmbedUrl(
  origin: string,
  blankId: BlankId | null,
  config: SceneConfig
): string {
  const params = new URLSearchParams();
  params.set('embed', '1');
  params.set('blank', blankId ?? 'tumbler');
  params.set('preset', config.lighting.preset);
  params.set('ped', config.pedestal.style);
  params.set('bg', config.lighting.backdropHex.replace('#', ''));

  const body = config.materialOverrides[0];
  if (body) {
    params.set('body', body.baseColorHex.replace('#', ''));
  }
  if (config.label?.text.trim()) {
    params.set('text', config.label.text.trim());
    params.set('finish', config.label.finish);
    params.set('accent', config.label.accentHex.replace('#', ''));
  }

  return `${origin.replace(/\/+$/, '')}/?${params.toString()}`;
}

export function buildEmbedSnippet(
  origin: string,
  blankId: BlankId | null,
  config: SceneConfig
): string {
  const url = buildEmbedUrl(origin, blankId, config);
  const title = escapeHtmlAttr(`${config.title} — Glaze 3D`);
  return `<iframe src="${escapeHtmlAttr(url)}" width="640" height="480" style="border:0;border-radius:12px;overflow:hidden" loading="lazy" title="${title}"></iframe>`;
}

export function parseEmbedParams(search: string): {
  isEmbed: boolean;
  blankId: BlankId;
  config: SceneConfig;
} {
  const sp = new URLSearchParams(search);
  const isEmbed = sp.get('embed') === '1';
  const blankParsed = BlankIdSchema.safeParse(sp.get('blank'));
  const blankId: BlankId = blankParsed.success ? blankParsed.data : 'tumbler';

  const presetParsed = LightingPresetIdSchema.safeParse(sp.get('preset'));
  const preset = presetParsed.success ? presetParsed.data : DEFAULT_SCENE_CONFIG.lighting.preset;
  const pedParsed = PedestalStyleSchema.safeParse(sp.get('ped'));
  const pedStyle = pedParsed.success ? pedParsed.data : DEFAULT_SCENE_CONFIG.pedestal.style;

  const bgParam = sp.get('bg');
  const bodyParam = sp.get('body');
  const textParam = sp.get('text');

  const baseLighting = { ...LIGHTING_PRESETS[preset].config };
  const raw: Record<string, unknown> = {
    ...DEFAULT_SCENE_CONFIG,
    pedestal: { ...DEFAULT_SCENE_CONFIG.pedestal, style: pedStyle },
    lighting: {
      ...baseLighting,
      ...(bgParam ? { backdropHex: bgParam } : {}),
    },
  };

  if (bodyParam) {
    raw.materialOverrides = [
      {
        slot: 'all',
        presetId: 'custom',
        baseColorHex: bodyParam,
        roughness: 0.45,
        metalness: 0.18,
        clearcoat: 0.1,
      },
    ];
  }

  if (textParam) {
    raw.label = {
      ...DEFAULT_LABEL_CONFIG,
      text: textParam,
      finish: sp.get('finish') ?? DEFAULT_LABEL_CONFIG.finish,
      accentHex: sp.get('accent') ?? DEFAULT_LABEL_CONFIG.accentHex,
    };
  }

  return {
    isEmbed,
    blankId,
    config: clampAndNormalizeSceneConfig(raw, DEFAULT_SCENE_CONFIG),
  };
}
