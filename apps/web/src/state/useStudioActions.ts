import { useCallback, useRef, useState } from 'react';
import {
  PRODUCT_BLANKS,
  type BlankId,
  type CritiqueResult,
  type JobRecord,
  type RenderRecord,
  type SceneConfig,
} from '@glaze/shared';
import { ApiClientError, apiClient } from '../api/apiClient.js';
import type { StudioEngine } from '../engine/StudioEngine.js';
import { runCritiqueFlow, runExportPngFlow } from '../engine/exportAndCritique.js';
import { enqueueJobRender } from '../engine/renderJobRunner.js';
import type { RenderQueue } from '../engine/renderQueue.js';

interface ActionDeps {
  engineRef: React.RefObject<StudioEngine | null>;
  renderQueueRef: React.RefObject<RenderQueue>;
  configRef: React.RefObject<SceneConfig>;
  assetIdRef: React.RefObject<string>;
  brandPaletteRef: React.RefObject<string[]>;
  slots: string[];
  visionModel: string;
  setSlots: (slots: string[]) => void;
  setSelectedSlot: (slot: string) => void;
  setAssetId: (id: string) => void;
  setJobs: React.Dispatch<React.SetStateAction<JobRecord[]>>;
  setRenders: React.Dispatch<React.SetStateAction<RenderRecord[]>>;
  setDrawerOpen: (open: boolean) => void;
  setLlmOnline: (online: boolean) => void;
  setLastStageSource: (src: 'llm' | 'fallback') => void;
  setLastCritique: (c: CritiqueResult | null) => void;
  commitConfig: (next: SceneConfig, updateCamera?: boolean) => void;
  refreshPresetThumbnails: (cfg: SceneConfig) => void;
  pushToast: (kind: 'info' | 'success' | 'error', msg: string) => void;
}

export function useStudioActions(deps: ActionDeps) {
  const stageReqIdRef = useRef(0);
  const stageAbortRef = useRef<AbortController | null>(null);
  const [stagingBusy, setStagingBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [variationsBusy, setVariationsBusy] = useState(false);
  const [critiqueBusy, setCritiqueBusy] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [progressValue, setProgressValue] = useState<number | null>(null);

  const fmtErr = (err: unknown, fallback: string) =>
    err instanceof ApiClientError ? `${err.message} (${err.code})` : fallback;

  const executeQueuedJobRender = useCallback(
    (job: JobRecord, targetConfig: SceneConfig, source: 'variation' | 'watch') => {
      enqueueJobRender({
        queue: deps.renderQueueRef.current,
        engine: deps.engineRef.current,
        getSavedConfig: () => deps.configRef.current,
        job,
        targetConfig,
        source,
        onRenderSaved: (r) => deps.setRenders((prev) => [r, ...prev.filter((x) => x.id !== r.id)]),
      });
    },
    [deps]
  );

  const handleSelectBlank = (blankId: BlankId) => {
    const meta = PRODUCT_BLANKS.find((b) => b.id === blankId);
    if (!meta) return;
    const discovered = deps.engineRef.current?.loadBlank(blankId);
    if (discovered?.length) {
      deps.setSlots(discovered);
      deps.setSelectedSlot('all');
    }
    deps.setAssetId(meta.assetId);
    const nextCfg: SceneConfig = {
      ...deps.configRef.current,
      title: meta.defaultTitle,
      materialOverrides: [],
    };
    deps.commitConfig(nextCfg, true);
    deps.refreshPresetThumbnails(nextCfg);
    deps.pushToast('info', `Switched blank: ${meta.label}`);
  };

  const handleUploadFile = async (file: File) => {
    setBusyMessage(`Loading ${file.name}...`);
    setProgressValue(35);
    try {
      const discovered = await deps.engineRef.current?.loadAssetFromBuffer(await file.arrayBuffer(), file.name);
      if (discovered?.length) { deps.setSlots(discovered); deps.setSelectedSlot('all'); }
      const data = await apiClient.uploadAsset(file);
      deps.setAssetId(data.asset.id);
      const nextCfg: SceneConfig = { ...deps.configRef.current, title: file.name.replace(/\.[^.]+$/, ''), materialOverrides: [] };
      deps.commitConfig(nextCfg, true);
      deps.refreshPresetThumbnails(nextCfg);
      deps.pushToast('success', `Loaded ${file.name}`);
    } catch (err) {
      deps.pushToast('error', fmtErr(err, 'Failed to load model'));
    } finally {
      setBusyMessage(null); setProgressValue(null);
    }
  };

  const handleAutoStage = async (brandPalette: string[]) => {
    const reqId = ++stageReqIdRef.current;
    stageAbortRef.current?.abort();
    const controller = new AbortController();
    stageAbortRef.current = controller;
    setStagingBusy(true);
    setBusyMessage('AI Scene Director staging...');
    setProgressValue(null);
    try {
      const data = await apiClient.stageScene({
        prompt: deps.configRef.current.prompt || 'Studio product shot',
        brandPalette,
        slots: deps.slots,
        baseConfig: deps.configRef.current,
      }, controller.signal);
      if (reqId !== stageReqIdRef.current) return;
      deps.setLastStageSource(data.source);
      deps.setLlmOnline(data.source === 'llm');
      deps.commitConfig(data.config, true);
      deps.pushToast('success', data.notes);
    } catch (err) {
      if ((err as Error).name !== 'AbortError' && reqId === stageReqIdRef.current) {
        deps.pushToast('error', fmtErr(err, 'Staging request failed'));
      }
    } finally {
      if (reqId === stageReqIdRef.current) { setStagingBusy(false); setBusyMessage(null); }
    }
  };

  const handleGenerateVariations = async () => {
    setVariationsBusy(true);
    deps.setDrawerOpen(true);
    setBusyMessage('Generating 4 variations...');
    setProgressValue(20);
    try {
      const data = await apiClient.createVariationBatch({
        prompt: deps.configRef.current.prompt,
        brandPalette: deps.brandPaletteRef.current,
        slots: deps.slots,
        assetId: deps.assetIdRef.current,
        baseConfig: deps.configRef.current,
      });
      deps.setJobs((prev) => {
        const byId = new Map(prev.map((j) => [j.id, j]));
        for (const j of data.jobs) if (!byId.has(j.id)) byId.set(j.id, j);
        return Array.from(byId.values());
      });
      for (const job of data.jobs) if (job.config) executeQueuedJobRender(job, job.config, 'variation');
      deps.pushToast('info', '4 variations queued for sequential rendering');
    } catch (err) {
      deps.pushToast('error', fmtErr(err, 'Failed to generate variations'));
    } finally {
      setVariationsBusy(false); setBusyMessage(null); setProgressValue(null);
    }
  };

  const handleExportPng = async () => {
    setExportBusy(true);
    const exp = deps.configRef.current.export;
    setBusyMessage(`Rendering ${exp.width}×${exp.height} PNG...`);
    setProgressValue(50);
    try {
      await deps.renderQueueRef.current.enqueue(async () => {
        const engine = deps.engineRef.current;
        if (!engine) return;
        const render = await runExportPngFlow(engine, deps.configRef.current, deps.assetIdRef.current);
        deps.setRenders((prev) => [render, ...prev.filter((x) => x.id !== render.id)]);
        deps.pushToast('success', `Exported ${render.width}×${render.height} PNG`);
      });
    } catch (err) {
      deps.pushToast('error', fmtErr(err, '4K PNG export failed'));
    } finally {
      setExportBusy(false); setBusyMessage(null); setProgressValue(null);
    }
  };

  const handleRunCritique = async () => {
    setCritiqueBusy(true);
    try {
      await deps.renderQueueRef.current.enqueue(async () => {
        const engine = deps.engineRef.current;
        if (!engine) return;
        const result = await runCritiqueFlow(engine, deps.configRef.current, deps.visionModel);
        deps.setLastCritique(result);
        deps.pushToast('info', result.summary);
      });
    } catch (err) {
      deps.pushToast('error', fmtErr(err, 'Self-critique failed'));
    } finally {
      setCritiqueBusy(false);
    }
  };

  return {
    stagingBusy,
    exportBusy,
    variationsBusy,
    critiqueBusy,
    busyMessage,
    progressValue,
    executeQueuedJobRender,
    handleSelectBlank,
    handleUploadFile,
    handleAutoStage,
    handleGenerateVariations,
    handleExportPng,
    handleRunCritique,
  };
}
