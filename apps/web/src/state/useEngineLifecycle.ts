import { useEffect } from 'react';
import type { SceneConfig } from '@glaze/shared';
import { StudioEngine } from '../engine/StudioEngine.js';
import type { RenderQueue } from '../engine/renderQueue.js';

export function useEngineLifecycle(params: {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  gizmoRef: React.RefObject<HTMLCanvasElement | null>;
  engineRef: React.RefObject<StudioEngine | null>;
  renderQueueRef: React.RefObject<RenderQueue>;
  configRef: React.RefObject<SceneConfig>;
  setSelectedSlot: (slot: string) => void;
  setContextLost: (lost: boolean) => void;
  refreshPresetThumbnails: (cfg: SceneConfig) => void;
  pushToast: (kind: 'info' | 'success' | 'error', msg: string) => void;
}): void {
  const {
    canvasRef,
    gizmoRef,
    engineRef,
    renderQueueRef,
    configRef,
    setSelectedSlot,
    setContextLost,
    refreshPresetThumbnails,
    pushToast,
  } = params;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new StudioEngine(canvas, gizmoRef.current, {
      onSlotSelected: (slot) => {
        setSelectedSlot(slot);
        pushToast('info', `Selected slot: ${slot}`);
      },
      onContextStatus: (lost) => {
        setContextLost(lost);
        if (lost) pushToast('error', 'WebGL GPU context paused. Recovering...');
      },
    });
    engineRef.current = engine;
    engine.applySceneConfig(configRef.current, true, true);
    refreshPresetThumbnails(configRef.current);

    return () => {
      renderQueueRef.current.cancelAll();
      engine.dispose();
      engineRef.current = null;
    };
  }, [
    canvasRef,
    configRef,
    engineRef,
    gizmoRef,
    pushToast,
    refreshPresetThumbnails,
    renderQueueRef,
    setContextLost,
    setSelectedSlot,
  ]);
}
