import {
  clampAndNormalizeSceneConfig,
  createSwatchOverride,
  DEFAULT_SCENE_CONFIG,
  enforceBackdropContrast,
  LIGHTING_PRESETS,
  VARIATION_BLUEPRINTS,
  type CritiqueRequest,
  type CritiqueResult,
  type ProviderSettings,
  type SceneConfig,
  type StageRequest,
  type StageResponse,
} from '@glaze/shared';
import { runCritique } from './critiqueEngine.js';
import { deterministicFallbackStage } from './fallbackStager.js';
import { LlmClient, stripMarkdownFences, type FetchLike, type ProviderProbeResult } from './llmClient.js';

export { stripMarkdownFences, deterministicFallbackStage, type FetchLike, type ProviderProbeResult };

export class AiDirector {
  private readonly client: LlmClient;

  constructor(fetchFn: FetchLike = fetch, allowPrivateHosts = false) {
    this.client = new LlmClient(fetchFn, allowPrivateHosts);
  }

  public probeProvider(settings: ProviderSettings, force = false): Promise<ProviderProbeResult> {
    return this.client.probeProvider(settings, force);
  }

  public async stageScene(req: StageRequest, settings: ProviderSettings): Promise<StageResponse> {
    const start = performance.now();
    const base = req.baseConfig ?? DEFAULT_SCENE_CONFIG;

    const systemPrompt = [
      'You are glaze AI Scene Director. Return ONLY valid JSON matching SceneConfig v1 (no markdown).',
      'Use spherical camera coordinates (azimuthDeg -180..180, elevationDeg 5..75, distanceFactor 1.25..3.6, fov 22..65, targetYOffset -0.4..0.4).',
      'Allowed lighting.preset: "studio_softbox" | "warm_rim" | "daylight".',
      'Allowed pedestal.style: "concrete_block" | "cylinder" | "none".',
      `Available material slots: ${JSON.stringify(req.slots)}.`,
      `Brand palette hexes: ${JSON.stringify(req.brandPalette)}.`,
    ].join('\n');

    const userPrompt = JSON.stringify({ prompt: req.prompt, currentConfig: base });

    try {
      const rawContent = await this.client.chatCompletion(settings, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ]);

      try {
        const parsed = JSON.parse(stripMarkdownFences(rawContent)) as unknown;
        const config = enforceBackdropContrast(
          clampAndNormalizeSceneConfig(parsed, { ...base, prompt: req.prompt })
        );
        return {
          config,
          source: 'llm',
          notes: 'Staged by live AI Scene Director',
          durationMs: Math.round(performance.now() - start),
        };
      } catch (parseErr) {
        const repaired = await this.client.chatCompletion(settings, [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
          { role: 'assistant', content: rawContent },
          {
            role: 'user',
            content: `Invalid JSON (${parseErr instanceof Error ? parseErr.message : 'parse error'}). Return ONLY raw JSON.`,
          },
        ]);
        const repairedJson = JSON.parse(stripMarkdownFences(repaired)) as unknown;
        const config = enforceBackdropContrast(
          clampAndNormalizeSceneConfig(repairedJson, { ...base, prompt: req.prompt })
        );
        return {
          config,
          source: 'llm',
          notes: 'Staged by live AI Scene Director (repaired JSON)',
          durationMs: Math.round(performance.now() - start),
        };
      }
    } catch {
      const config = deterministicFallbackStage(req.prompt, req.brandPalette, req.slots, base);
      return {
        config,
        source: 'fallback',
        notes: 'Provider offline — applied deterministic studio staging heuristic',
        durationMs: Math.round(performance.now() - start),
      };
    }
  }

  public async generateVariationConfigs(
    prompt: string,
    brandPalette: string[],
    slots: string[],
    baseConfig: SceneConfig,
    settings: ProviderSettings
  ): Promise<Array<{ index: number; label: string; config: SceneConfig; source: 'llm' | 'fallback' }>> {
    const primarySlot = slots.find((s) => /body|main|shell/i.test(s)) ?? slots[0] ?? 'all';
    const accentSlot = slots.find((s) => /accent|rim|ring|trim|collar/i.test(s));
    const probe = await this.probeProvider(settings);

    const tasks = VARIATION_BLUEPRINTS.map(async (bp) => {
      const seededBase = clampAndNormalizeSceneConfig(
        {
          ...baseConfig,
          camera: {
            ...baseConfig.camera,
            azimuthDeg: Math.max(-180, Math.min(180, baseConfig.camera.azimuthDeg + bp.azimuthDelta)),
            elevationDeg: bp.elevationDeg,
            distanceFactor: bp.distanceFactor,
          },
          lighting: { ...LIGHTING_PRESETS[bp.lightingPreset].config },
          materialOverrides: [
            createSwatchOverride(primarySlot, bp.primarySwatch),
            ...(accentSlot ? [createSwatchOverride(accentSlot, bp.accentSwatch)] : []),
          ],
        },
        baseConfig
      );

      if (!probe.online) {
        const merged = prompt.trim()
          ? deterministicFallbackStage(`${prompt} — ${bp.directive}`, brandPalette, slots, seededBase)
          : seededBase;
        return {
          index: bp.index,
          label: bp.label,
          config: { ...merged, lighting: { ...LIGHTING_PRESETS[bp.lightingPreset].config } },
          source: 'fallback' as const,
        };
      }

      const res = await this.stageScene(
        {
          prompt: prompt.trim() ? `${prompt}. Variation style: ${bp.directive}` : bp.directive,
          brandPalette,
          slots,
          baseConfig: seededBase,
        },
        settings
      );

      return { index: bp.index, label: bp.label, config: res.config, source: res.source };
    });

    const settled = await Promise.allSettled(tasks);
    return settled.map((item, i) => {
      if (item.status === 'fulfilled') return item.value;
      const bp = VARIATION_BLUEPRINTS[i]!;
      return { index: bp.index, label: bp.label, config: baseConfig, source: 'fallback' as const };
    });
  }

  public critiqueRender(req: CritiqueRequest, settings: ProviderSettings): Promise<CritiqueResult> {
    return runCritique(req, settings, this.client);
  }
}
