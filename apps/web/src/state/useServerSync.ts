import { useEffect, useRef } from 'react';
import {
  clampAndNormalizeSceneConfig,
  resolveBlankIdFromAssetId,
  type JobRecord,
  type ProviderSettingsPublic,
  type RenderRecord,
  type SceneConfig,
} from '@glaze/shared';
import { apiClient } from '../api/apiClient.js';
import { connectJobsWebSocket } from '../api/wsClient.js';
import type { StudioEngine } from '../engine/StudioEngine.js';

interface ServerSyncDeps {
  assetId: string;
  config: SceneConfig;
  engineRef: React.RefObject<StudioEngine | null>;
  setLlmOnline: (v: boolean) => void;
  setWatchDir: (v: string) => void;
  resetHistory: (cfg: SceneConfig) => void;
  setAssetId: (id: string) => void;
  setJobs: React.Dispatch<React.SetStateAction<JobRecord[]>>;
  setRenders: React.Dispatch<React.SetStateAction<RenderRecord[]>>;
  setSettings: (s: ProviderSettingsPublic) => void;
  setSlots: (slots: string[]) => void;
  setWatchBadgeCount: React.Dispatch<React.SetStateAction<number>>;
  pushToast: (kind: 'info' | 'success' | 'error', msg: string) => void;
  executeQueuedJobRender: (job: JobRecord, cfg: SceneConfig, source: 'variation' | 'watch') => void;
}

export function useServerSync(deps: ServerSyncDeps): void {
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const handledWatchJobsRef = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [health, scene, jobList, renderList, setRes] = await Promise.all([
          apiClient.getHealth(),
          apiClient.getActiveScene(),
          apiClient.listJobs(),
          apiClient.listRenders(),
          apiClient.getSettings(),
        ]);
        if (!active) return;
        const d = depsRef.current;
        d.setLlmOnline(Boolean(health.llm?.online));
        if (health.watchDir) d.setWatchDir(health.watchDir);
        const norm = clampAndNormalizeSceneConfig(scene.config);
        const blankId = resolveBlankIdFromAssetId(scene.assetId);
        if (blankId && blankId !== 'tumbler') {
          const blankSlots = d.engineRef.current?.loadBlank(blankId);
          if (blankSlots) d.setSlots(blankSlots);
        }
        d.resetHistory(norm);
        d.engineRef.current?.applySceneConfig(norm, true, true);
        d.setAssetId(scene.assetId);
        d.setJobs(jobList.jobs);
        d.setRenders(renderList.renders);
        d.setSettings(setRes.settings);
        d.setWatchDir(setRes.watchDir);
      } catch {
        // Optional when running standalone preview
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void apiClient.saveActiveScene(deps.assetId, deps.config).catch(() => undefined);
    }, 500);
    return () => clearTimeout(timer);
  }, [deps.assetId, deps.config]);

  useEffect(() => {
    return connectJobsWebSocket((event) => {
      const d = depsRef.current;
      if (event.type === 'job:updated') {
        d.setJobs((prev) => {
          const idx = prev.findIndex((j) => j.id === event.job.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = event.job;
            return copy;
          }
          return [event.job, ...prev];
        });
      } else if (event.type === 'render:created') {
        d.setRenders((prev) => [event.render, ...prev.filter((r) => r.id !== event.render.id)]);
      } else if (event.type === 'watch:new_asset') {
        if (handledWatchJobsRef.current.has(event.job.id)) return;
        handledWatchJobsRef.current.add(event.job.id);

        d.setWatchBadgeCount((c) => c + 1);
        d.pushToast('info', `Watched asset detected: ${event.asset.originalName}`);
        d.setJobs((prev) => [event.job, ...prev.filter((j) => j.id !== event.job.id)]);
        if (event.asset.fileUrl && event.job.config) {
          void (async () => {
            try {
              const buf = await apiClient.fetchAssetBuffer(event.asset.fileUrl!);
              const discovered = await d.engineRef.current?.loadAssetFromBuffer(
                buf,
                event.asset.originalName
              );
              if (discovered) d.setSlots(discovered);
              d.setAssetId(event.asset.id);
              d.executeQueuedJobRender(event.job, event.job.config!, 'watch');
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Failed to load watched model';
              d.pushToast('error', `Watch failed (${event.asset.originalName}): ${msg}`);
              void apiClient.patchJob(event.job.id, { status: 'failed', error: msg }).catch(() => undefined);
            }
          })();
        }
      }
    });
  }, []);
}
