import type { JobRecord, RenderRecord, SceneConfig } from '@glaze/shared';
import { apiClient } from '../api/apiClient.js';
import type { StudioEngine } from '../engine/StudioEngine.js';
import type { RenderQueue } from '../engine/renderQueue.js';

export function enqueueJobRender(params: {
  queue: RenderQueue;
  engine: StudioEngine | null;
  getSavedConfig: () => SceneConfig;
  job: JobRecord;
  targetConfig: SceneConfig;
  source: 'variation' | 'watch';
  onRenderSaved: (render: RenderRecord) => void;
}): void {
  const { queue, engine, getSavedConfig, job, targetConfig, source, onRenderSaved } = params;
  void queue.enqueue(async () => {
    if (!engine) return;
    const saved = getSavedConfig();
    try {
      engine.applySceneConfig(targetConfig, true, true);
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      const cap = await engine.capturePng({
        width: 1280,
        height: 720,
        transparentBg: false,
        shadowCatcher: false,
      });
      const payload = await apiClient.uploadRenderBlob(cap.blob, {
        jobId: job.id,
        assetId: job.assetId,
        width: cap.width,
        height: cap.height,
        transparent: false,
        source,
        config: targetConfig,
      });
      onRenderSaved(payload.render);
    } finally {
      engine.applySceneConfig(saved, false, true);
    }
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
