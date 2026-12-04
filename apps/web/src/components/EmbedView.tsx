import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { StudioEngine } from '../engine/StudioEngine.js';
import { parseEmbedParams } from '../utils/embedCodec.js';

export function EmbedView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<StudioEngine | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const { blankId, config } = useMemo(
    () => parseEmbedParams(window.location.search),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new StudioEngine(canvas, null, {
      onContextStatus: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;
    engine.loadBlank(blankId);
    engine.applySceneConfig(config, true, true);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [blankId, config]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[var(--studio-void)] select-none">
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D product embed"
        className="block h-full w-full cursor-grab active:cursor-grabbing"
      />

      {contextLost && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-black/70 text-xs text-white"
        >
          WebGL context paused — restoring...
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between">
        <span className="rounded-full border border-white/15 bg-black/55 px-3 py-1 text-xs text-white/85 backdrop-blur-sm">
          Drag to orbit · Glaze 3D
        </span>
        <button
          type="button"
          onClick={() => engineRef.current?.resetCamera(config)}
          aria-label="Reset camera"
          className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-xs text-white/85 backdrop-blur-sm hover:bg-black/75"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </main>
  );
}
