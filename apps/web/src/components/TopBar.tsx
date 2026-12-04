import { useEffect, useRef } from 'react';
import {
  Box,
  Grid3x3,
  Images,
  Move3d,
  Redo2,
  RotateCcw,
  Settings,
  Undo2,
  Upload,
  ZoomIn,
} from 'lucide-react';
import type { ViewportMode } from '../engine/StudioEngine.js';
import { installToolbarRovingTabindex } from '../utils/platformEnhancements.js';

interface TopBarProps {
  title: string;
  onTitleChange: (nextTitle: string) => void;
  viewportMode: ViewportMode;
  onViewportModeChange: (mode: ViewportMode) => void;
  gridVisible: boolean;
  onToggleGrid: () => void;
  onResetCamera: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onUploadClick: () => void;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  watchBadgeCount: number;
  onOpenSettings: () => void;
}

export function TopBar({
  title,
  onTitleChange,
  viewportMode,
  onViewportModeChange,
  gridVisible,
  onToggleGrid,
  onResetCamera,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onUploadClick,
  drawerOpen,
  onToggleDrawer,
  watchBadgeCount,
  onOpenSettings,
}: TopBarProps) {
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = toolbarRef.current;
    if (!el) return;
    return installToolbarRovingTabindex(el);
  }, []);

  return (
    <header className="studio-topbar">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--studio-border-strong)] bg-[var(--studio-void)] text-[var(--studio-gold)]"
          aria-hidden="true"
        >
          <Box className="h-4 w-4" />
        </span>

        <h1 className="m-0 min-w-0 flex-1 text-base font-semibold tracking-tight">
          <label htmlFor="scene-title-input" className="visually-hidden">
            Scene Title
          </label>
          <input
            id="scene-title-input"
            type="text"
            value={title}
            maxLength={100}
            onChange={(e) => onTitleChange(e.target.value)}
            className="w-full max-w-md truncate rounded border border-transparent bg-transparent px-1.5 py-0.5 text-[0.95rem] font-semibold text-[var(--studio-ink)] hover:border-[var(--studio-border)] focus:border-[var(--studio-gold)] focus:bg-[var(--studio-void)]"
          />
        </h1>
      </div>

      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Viewport and studio controls"
        aria-controls="studio-canvas"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        className="studio-toolbar"
      >
        <div role="group" aria-label="Navigation mode" className="flex items-center gap-0.5">
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-pressed={viewportMode === 'orbit'}
            onClick={() => onViewportModeChange('orbit')}
          >
            <Move3d className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Orbit</span>
          </button>
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-pressed={viewportMode === 'zoom'}
            onClick={() => onViewportModeChange('zoom')}
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zoom</span>
          </button>
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-pressed={gridVisible}
            onClick={onToggleGrid}
          >
            <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Grid</span>
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" className="studio-separator" />

        <div role="group" aria-label="History and actions" className="flex items-center gap-0.5">
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-label="Reset camera"
            title="Reset camera"
            onClick={onResetCamera}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            aria-disabled={!canUndo}
            onClick={() => {
              if (canUndo) onUndo();
            }}
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            aria-disabled={!canRedo}
            onClick={() => {
              if (canRedo) onRedo();
            }}
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-label="Upload 3D model"
            title="Upload .glb, .obj, or .zip"
            onClick={onUploadClick}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Drop GLB</span>
          </button>
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-pressed={drawerOpen}
            aria-label="Variations and gallery"
            title="Toggle Variations & Gallery"
            onClick={onToggleDrawer}
          >
            <Images className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Gallery</span>
            {watchBadgeCount > 0 && (
              <span className="ml-0.5 rounded-full bg-[var(--studio-gold)] px-1.5 text-[0.6875rem] font-bold text-[var(--studio-gold-ink)]">
                {watchBadgeCount}
              </span>
            )}
          </button>
          <button
            type="button"
            className="studio-toolbar-btn"
            aria-label="Studio settings"
            title="AI Provider & Scene JSON Settings"
            onClick={onOpenSettings}
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
