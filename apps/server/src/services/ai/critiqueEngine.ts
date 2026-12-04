import type { CritiqueRequest, CritiqueResult, ProviderSettings, SceneConfig } from '@glaze/shared';
import { stripMarkdownFences, type LlmClient } from './llmClient.js';

export async function runCritique(
  req: CritiqueRequest,
  settings: ProviderSettings,
  client: LlmClient
): Promise<CritiqueResult> {
  const issues: string[] = [];
  const cameraPatch: Partial<SceneConfig['camera']> = {};
  const lightingPatch: Partial<SceneConfig['lighting']> = {};

  if (req.metrics.clippedEdges.length > 0) {
    issues.push(`Subject touches frame edge (${req.metrics.clippedEdges.join(', ')})`);
    cameraPatch.distanceFactor = Math.min(3.5, Number((req.config.camera.distanceFactor * 1.18).toFixed(2)));
  }
  if (req.metrics.fillRatio < 0.05) {
    issues.push('Subject appears too small in frame');
    cameraPatch.distanceFactor = Math.max(1.35, Number((req.config.camera.distanceFactor * 0.82).toFixed(2)));
  } else if (req.metrics.fillRatio > 0.72) {
    issues.push('Subject fills too much of the frame');
    cameraPatch.distanceFactor = Math.min(3.5, Number((req.config.camera.distanceFactor * 1.15).toFixed(2)));
  }
  if (req.metrics.medianLuminance < 0.05) {
    issues.push('Scene appears under-exposed; boosting exposure');
    lightingPatch.exposure = Math.min(2.0, Number((req.config.lighting.exposure + 0.22).toFixed(2)));
  } else if (req.metrics.highlightClipRatio > 0.14) {
    issues.push('Highlights are clipping; reducing exposure');
    lightingPatch.exposure = Math.max(0.65, Number((req.config.lighting.exposure - 0.18).toFixed(2)));
  }

  const suggestedPatch =
    Object.keys(cameraPatch).length > 0 || Object.keys(lightingPatch).length > 0
      ? {
          ...(Object.keys(cameraPatch).length > 0 ? { camera: cameraPatch } : {}),
          ...(Object.keys(lightingPatch).length > 0 ? { lighting: lightingPatch } : {}),
        }
      : undefined;

  if (settings.visionModel && req.previewDataUrl) {
    const probe = await client.probeProvider(settings);
    if (probe.online) {
      try {
        const content = await client.chatCompletion(
          settings,
          [
            {
              role: 'system',
              content:
                'Inspect this 3D product studio render for framing, exposure, and rim contrast. Return JSON: { "issues": string[], "summary": string }.',
            },
            {
              role: 'user',
              content: [
                { type: 'text', text: `Metrics: ${JSON.stringify(req.metrics)}` },
                { type: 'image_url', image_url: { url: req.previewDataUrl } },
              ],
            },
          ],
          settings.visionModel,
          0.2
        );
        const parsed = JSON.parse(stripMarkdownFences(content)) as {
          issues?: string[];
          summary?: string;
        };
        const mergedIssues = [...new Set([...issues, ...(parsed.issues ?? [])])];
        return {
          issues: mergedIssues,
          summary:
            parsed.summary ??
            (mergedIssues.length === 0 ? 'Framing and exposure look balanced.' : mergedIssues.join('; ')),
          source: 'vision+deterministic',
          suggestedPatch,
        };
      } catch {
        // Fall back gracefully to deterministic critique
      }
    }
  }

  return {
    issues,
    summary:
      issues.length === 0
        ? 'Framing, margins, and exposure look studio-balanced.'
        : issues.join(' • '),
    source: 'deterministic',
    suggestedPatch,
  };
}
