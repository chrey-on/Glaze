import type { CritiqueResult, RenderRecord, SceneConfig } from '@glaze/shared';
import { apiClient } from '../api/apiClient.js';
import type { StudioEngine } from '../engine/StudioEngine.js';
import { analyzeRenderedPixels } from '../engine/pixelCritique.js';
import { triggerBlobDownload } from '../engine/renderJobRunner.js';

export async function runExportPngFlow(
  engine: StudioEngine,
  config: SceneConfig,
  assetId: string
): Promise<RenderRecord> {
  const cap = await engine.capturePng(config.export);
  const safeName = config.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
  triggerBlobDownload(cap.blob, `${safeName}_${cap.width}x${cap.height}.png`);
  const saved = await apiClient.uploadRenderBlob(cap.blob, {
    jobId: null,
    assetId,
    width: cap.width,
    height: cap.height,
    transparent: config.export.transparentBg,
    source: 'export',
    config,
  });
  return saved.render;
}

export async function runCritiqueFlow(
  engine: StudioEngine,
  config: SceneConfig,
  visionModel: string
): Promise<CritiqueResult> {
  const cap = await engine.capturePng({
    width: 640,
    height: 360,
    transparentBg: true,
    shadowCatcher: false,
  });
  const metrics = await analyzeRenderedPixels(cap.rgba, 320, 180, cap.bgRgb, true);
  return apiClient.runCritique({
    config,
    metrics,
    previewDataUrl: visionModel ? cap.dataUrl : undefined,
  });
}
