import { useState, type DragEvent, type RefObject } from 'react';
import { AlertTriangle, UploadCloud } from 'lucide-react';

interface ViewportStageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  gizmoRef: RefObject<HTMLCanvasElement | null>;
  selectedSlot: string;
  onClearSlot: () => void;
  contextLost: boolean;
  busyMessage: string | null;
  progressValue: number | null;
  onFileDropped: (file: File) => void;
}

export function ViewportStage({
  canvasRef,
  gizmoRef,
  selectedSlot,
  onClearSlot,
  contextLost,
  busyMessage,
  progressValue,
  onFileDropped,
}: ViewportStageProps) {
  const [dragActive, setDragActive] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setDragActive(false);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileDropped(file);
    }
  };

  return (
    <main
      id="main-stage"
      className="studio-stage"
      aria-label="3D Studio Viewport"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <canvas
        id="studio-canvas"
        ref={canvasRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Bottom-left synchronized XYZ orientation gizmo */}
      <canvas
        ref={gizmoRef}
        width={76}
        height={76}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-3 h-[76px] w-[76px]"
      />

      {/* Selected material slot HUD pill */}
      {selectedSlot !== 'all' && (
        <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full border border-[var(--studio-border-strong)] bg-[rgb(14_16_20_/_0.82)] px-3 py-1 text-xs text-[var(--studio-ink)] backdrop-blur-sm">
          <span>
            Target Slot: <strong className="text-[var(--studio-gold-bright)]">{selectedSlot}</strong>
          </span>
          <button
            type="button"
            onClick={onClearSlot}
            className="rounded px-1 text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]"
          >
            Reset to All
          </button>
        </div>
      )}

      {/* WebGL context recovery notice */}
      {contextLost && (
        <div
          role="alert"
          className="absolute top-3 right-3 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-950/90 px-3 py-2 text-xs text-amber-100"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>WebGL context paused by GPU driver. Recovering viewport...</span>
        </div>
      )}

      {/* Native <progress> for active staging / 4K export */}
      {busyMessage && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-[var(--studio-border-strong)] bg-[rgb(21_24_31_/_0.92)] px-4 py-2 text-xs text-[var(--studio-ink)] shadow-lg backdrop-blur-sm">
          <span>{busyMessage}</span>
          <progress
            value={progressValue ?? undefined}
            max={100}
            aria-label={busyMessage}
            className="h-1.5 w-28 overflow-hidden rounded-full"
          />
        </div>
      )}

      {/* Drag-and-drop overlay */}
      {dragActive && (
        <div className="pointer-events-none absolute inset-4 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--studio-gold)] bg-[rgb(14_16_20_/_0.84)] text-center">
          <UploadCloud className="h-10 w-10 text-[var(--studio-gold)]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[var(--studio-ink)]">
            Drop .glb, .obj, or .zip bundle to stage in glaze
          </p>
        </div>
      )}
    </main>
  );
}
