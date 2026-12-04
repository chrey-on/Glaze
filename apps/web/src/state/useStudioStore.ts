import { useCallback, useRef, useState } from 'react';
import {
  DEFAULT_SCENE_CONFIG,
  LIGHTING_PRESETS,
  clampAndNormalizeSceneConfig,
  resolveBlankIdFromAssetId,
  type CritiqueResult,
  type JobRecord,
  type LightingPresetId,
  type MaterialOverride,
  type ProviderSettings,
  type ProviderSettingsPublic,
  type RenderRecord,
  type SceneConfig,
  type SwatchId,
} from '@glaze/shared';
import { apiClient } from '../api/apiClient.js';
import type { StudioEngine, ViewportMode } from '../engine/StudioEngine.js';
import { RenderQueue } from '../engine/renderQueue.js';
import { buildEmbedSnippet } from '../utils/embedCodec.js';
import { createHistoryState, pushHistory, redoHistory, undoHistory, type HistoryState } from './history.js';
import { withCustomColorOverride, withSlotPbrPatch, withSwatchOverride } from './materialHelpers.js';
import { useEngineLifecycle } from './useEngineLifecycle.js';
import { useBrandLabel } from './useBrandLabel.js';
import { useServerSync } from './useServerSync.js';
import { useStudioActions } from './useStudioActions.js';
import { useStudioHotkeys } from './useStudioHotkeys.js';
import { useToast } from './useToast.js';

export function useStudioStore(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  gizmoRef: React.RefObject<HTMLCanvasElement | null>
) {
  const engineRef = useRef<StudioEngine | null>(null);
  const renderQueueRef = useRef(new RenderQueue());

  const [history, setHistory] = useState<HistoryState<SceneConfig>>(() => createHistoryState(DEFAULT_SCENE_CONFIG));
  const config = history.present;
  const configRef = useRef(config);
  configRef.current = config;

  const [assetId, setAssetId] = useState('starter-tumbler');
  const assetIdRef = useRef(assetId);
  assetIdRef.current = assetId;

  const [slots, setSlots] = useState<string[]>(['Body', 'Accent Rim', 'Lid', 'Base']);
  const [selectedSlot, setSelectedSlot] = useState('all');
  const [viewportMode, setViewportMode] = useState<ViewportMode>('orbit');
  const [gridVisible, setGridVisible] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [llmOnline, setLlmOnline] = useState<boolean | null>(null);
  const [lastStageSource, setLastStageSource] = useState<'llm' | 'fallback' | null>(null);
  const [lastCritique, setLastCritique] = useState<CritiqueResult | null>(null);
  const [presetThumbnails, setPresetThumbnails] = useState<Partial<Record<LightingPresetId, string>>>({});
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [renders, setRenders] = useState<RenderRecord[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [watchBadgeCount, setWatchBadgeCount] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [watchDir, setWatchDir] = useState('./data/watch');
  const [settings, setSettings] = useState<ProviderSettingsPublic>({
    baseUrl: 'http://127.0.0.1:31415/v1',
    apiKey: 'no-key-required',
    model: 'auto',
    visionModel: '',
    hasApiKey: false,
    apiKeyMasked: 'no-key-required',
  });

  const { toasts, politeMsg, alertMsg, pushToast, dismissToast } = useToast();

  const commitConfig = useCallback((next: SceneConfig, updateCamera = false) => {
    setHistory((prev) => pushHistory(prev, next));
    engineRef.current?.applySceneConfig(next, updateCamera);
  }, []);

  const resetHistory = useCallback((cfg: SceneConfig) => setHistory(createHistoryState(cfg)), []);

  const refreshPresetThumbnails = useCallback((cfg: SceneConfig) => {
    const engine = engineRef.current;
    if (!engine) return;
    void renderQueueRef.current.enqueue(async () => {
      setPresetThumbnails(await engine.renderLightingPresetThumbnails(cfg));
    });
  }, []);

  const brandLabel = useBrandLabel({ engineRef, configRef, commitConfig, pushToast });

  const actions = useStudioActions({
    engineRef,
    renderQueueRef,
    configRef,
    assetIdRef,
    brandPaletteRef: brandLabel.brandPaletteRef,
    slots,
    visionModel: settings.visionModel,
    setSlots,
    setSelectedSlot,
    setAssetId,
    setJobs,
    setRenders,
    setDrawerOpen,
    setLlmOnline,
    setLastStageSource,
    setLastCritique,
    commitConfig,
    refreshPresetThumbnails,
    pushToast,
  });

  useEngineLifecycle({
    canvasRef,
    gizmoRef,
    engineRef,
    renderQueueRef,
    configRef,
    setSelectedSlot,
    setContextLost,
    refreshPresetThumbnails,
    pushToast,
  });

  useServerSync({
    assetId,
    config,
    engineRef,
    setLlmOnline,
    setWatchDir,
    resetHistory,
    setAssetId,
    setJobs,
    setRenders,
    setSettings,
    setSlots,
    setWatchBadgeCount,
    pushToast,
    executeQueuedJobRender: actions.executeQueuedJobRender,
  });

  const undo = useCallback(() => {
    setHistory((prev) => {
      const next = undoHistory(prev);
      engineRef.current?.applySceneConfig(next.present, true);
      return next;
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      const next = redoHistory(prev);
      engineRef.current?.applySceneConfig(next.present, true);
      return next;
    });
  }, []);

  const resetCamera = useCallback(() => engineRef.current?.resetCamera(configRef.current), []);
  useStudioHotkeys({ onUndo: undo, onRedo: redo, onResetCamera: resetCamera });

  return {
    config, activeBlankId: resolveBlankIdFromAssetId(assetId), slots, selectedSlot, setSelectedSlot, viewportMode,
    setViewportMode: (m: ViewportMode) => { setViewportMode(m); engineRef.current?.setViewportMode(m); },
    gridVisible,
    toggleGrid: () => setGridVisible((v) => { engineRef.current?.setGridVisible(!v); return !v; }),
    resetCamera, canUndo: history.past.length > 0, canRedo: history.future.length > 0, undo, redo,
    contextLost, llmOnline, lastStageSource, lastCritique, presetThumbnails, jobs, renders,
    drawerOpen, setDrawerOpen: (o: boolean) => { setDrawerOpen(o); if (o) setWatchBadgeCount(0); },
    watchBadgeCount, settingsOpen, setSettingsOpen, settings, watchDir, toasts, dismissToast,
    politeMsg, alertMsg, commitConfig, ...brandLabel, ...actions,
    handleApplySwatch: (swatchId: Exclude<SwatchId, 'custom'>) => {
      commitConfig(withSwatchOverride(config, selectedSlot, swatchId));
      pushToast('info', `Applied ${swatchId.replace('_', ' ')} to ${selectedSlot}`);
    },
    handleApplyCustomColor: (hex: string) => commitConfig(withCustomColorOverride(config, selectedSlot, hex)),
    handleUpdateSlotPbr: (patch: Partial<Pick<MaterialOverride, 'roughness' | 'metalness'>>) =>
      commitConfig(withSlotPbrPatch(config, selectedSlot, patch)),
    handleSelectLightingPreset: (presetId: LightingPresetId) => {
      commitConfig({ ...config, lighting: { ...LIGHTING_PRESETS[presetId].config } });
      pushToast('info', `Lighting: ${LIGHTING_PRESETS[presetId].label}`);
    },
    applyCritiquePatch: () => {
      if (!lastCritique?.suggestedPatch) return;
      commitConfig(clampAndNormalizeSceneConfig({
        ...config,
        camera: { ...config.camera, ...(lastCritique.suggestedPatch.camera ?? {}) },
        lighting: { ...config.lighting, ...(lastCritique.suggestedPatch.lighting ?? {}) },
      }), true);
      setLastCritique(null);
    },
    restoreOriginalMaterials: () => { commitConfig({ ...config, materialOverrides: [] }); pushToast('info', 'Restored original model materials'); },
    handleCopyEmbedCode: async () => {
      const snippet = buildEmbedSnippet(window.location.origin, resolveBlankIdFromAssetId(assetIdRef.current), configRef.current);
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(snippet);
        pushToast('success', 'Copied 1-line 3D widget embed code');
      } catch {
        pushToast('info', 'Embed URL ready (clipboard permission blocked)');
      }
    },
    cancelJob: (jobId: string) => apiClient.cancelJob(jobId),
    deleteRender: async (renderId: string) => { await apiClient.deleteRender(renderId); setRenders((p) => p.filter((r) => r.id !== renderId)); },
    saveSettings: async (next: ProviderSettings) => { const d = await apiClient.saveSettings(next); setSettings(d.settings); },
    testConnection: async () => { const r = await apiClient.testSettings(); setLlmOnline(r.online); return r; },
    importSceneJson: (raw: string) => {
      try {
        commitConfig(clampAndNormalizeSceneConfig(JSON.parse(raw), config), true);
        setSettingsOpen(false);
        pushToast('success', 'Applied imported SceneConfig JSON');
      } catch {
        pushToast('error', 'Invalid SceneConfig JSON');
      }
    },
  };
}
