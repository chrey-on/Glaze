import { Suspense, lazy, useRef } from 'react';
import { LIGHTING_PRESETS } from '@glaze/shared';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { InspectorSidebar } from './components/InspectorSidebar.js';
import { LiveAnnouncer } from './components/LiveAnnouncer.js';
import { ToastRegion } from './components/ToastRegion.js';
import { TopBar } from './components/TopBar.js';
import { ViewportStage } from './components/ViewportStage.js';
import { useStudioStore } from './state/useStudioStore.js';

const VariationsDrawer = lazy(() =>
  import('./components/VariationsDrawer.js').then((m) => ({ default: m.VariationsDrawer }))
);
const SettingsDialog = lazy(() =>
  import('./components/SettingsDialog.js').then((m) => ({ default: m.SettingsDialog }))
);

function StudioWorkspace() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gizmoRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const store = useStudioStore(canvasRef, gizmoRef);

  return (
    <div className="studio-shell">
      <TopBar
        title={store.config.title}
        onTitleChange={(title) => store.commitConfig({ ...store.config, title })}
        viewportMode={store.viewportMode}
        onViewportModeChange={store.setViewportMode}
        gridVisible={store.gridVisible}
        onToggleGrid={store.toggleGrid}
        onResetCamera={store.resetCamera}
        canUndo={store.canUndo}
        canRedo={store.canRedo}
        onUndo={store.undo}
        onRedo={store.redo}
        onUploadClick={() => fileInputRef.current?.click()}
        drawerOpen={store.drawerOpen}
        onToggleDrawer={() => store.setDrawerOpen(!store.drawerOpen)}
        watchBadgeCount={store.watchBadgeCount}
        onOpenSettings={() => store.setSettingsOpen(true)}
      />

      <ViewportStage
        canvasRef={canvasRef}
        gizmoRef={gizmoRef}
        selectedSlot={store.selectedSlot}
        onClearSlot={() => store.setSelectedSlot('all')}
        contextLost={store.contextLost}
        busyMessage={store.busyMessage}
        progressValue={store.progressValue}
        onFileDropped={(file) => void store.handleUploadFile(file)}
      />

      <InspectorSidebar
        config={store.config}
        activeBlankId={store.activeBlankId}
        onSelectBlank={store.handleSelectBlank}
        slots={store.slots}
        selectedSlot={store.selectedSlot}
        onSelectSlot={store.setSelectedSlot}
        onRestoreOriginals={store.restoreOriginalMaterials}
        brandPalette={store.brandPalette}
        onBrandPaletteChange={store.setBrandPalette}
        labelImageDataUrl={store.labelImageDataUrl}
        labelFileName={store.labelFileName}
        onUploadLabelImage={store.handleUploadLabelImage}
        onUpdateLabel={store.handleUpdateLabel}
        onClearLabel={store.handleClearLabel}
        onSelectVibeChip={(chip) =>
          store.commitConfig({
            ...store.config,
            prompt: chip.promptHint,
            lighting: { ...LIGHTING_PRESETS[chip.lightingPreset].config },
            pedestal: { ...store.config.pedestal, style: chip.pedestalStyle },
          })
        }
        onPromptChange={(prompt) => store.commitConfig({ ...store.config, prompt })}
        onAutoStage={(palette) => void store.handleAutoStage(palette)}
        stagingBusy={store.stagingBusy}
        llmOnline={store.llmOnline}
        lastStageSource={store.lastStageSource}
        onRunCritique={() => void store.handleRunCritique()}
        critiqueBusy={store.critiqueBusy}
        lastCritique={store.lastCritique}
        onApplyCritiquePatch={store.applyCritiquePatch}
        onApplySwatch={store.handleApplySwatch}
        onApplyCustomColor={store.handleApplyCustomColor}
        onUpdateSlotPbr={store.handleUpdateSlotPbr}
        onPedestalStyleChange={(style) =>
          store.commitConfig({ ...store.config, pedestal: { ...store.config.pedestal, style } })
        }
        onSelectLightingPreset={store.handleSelectLightingPreset}
        presetThumbnails={store.presetThumbnails}
        onGenerateVariations={() => void store.handleGenerateVariations()}
        variationsBusy={store.variationsBusy}
        onExportPng={() => void store.handleExportPng()}
        exportBusy={store.exportBusy}
        onExportConfigChange={(patch) =>
          store.commitConfig({
            ...store.config,
            export: { ...store.config.export, ...patch },
          })
        }
        onCopyEmbedCode={() => void store.handleCopyEmbedCode()}
      />

      <Suspense fallback={null}>
        {store.drawerOpen && (
          <VariationsDrawer
            open={store.drawerOpen}
            onClose={() => store.setDrawerOpen(false)}
            jobs={store.jobs}
            renders={store.renders}
            onApplyConfig={(cfg) => store.commitConfig(cfg, true)}
            onCancelJob={(id) => void store.cancelJob(id)}
            onDeleteRender={(id) => void store.deleteRender(id)}
          />
        )}

        {store.settingsOpen && (
          <SettingsDialog
            open={store.settingsOpen}
            onClose={() => store.setSettingsOpen(false)}
            settings={store.settings}
            watchDir={store.watchDir}
            activeConfig={store.config}
            onSaveSettings={store.saveSettings}
            onTestConnection={store.testConnection}
            onImportSceneJson={store.importSceneJson}
          />
        )}
      </Suspense>

      <ToastRegion toasts={store.toasts} onDismiss={store.dismissToast} />

      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.obj,.zip"
        className="visually-hidden"
        aria-label="Upload 3D model file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void store.handleUploadFile(file);
          e.target.value = '';
        }}
      />

      <LiveAnnouncer politeMessage={store.politeMsg} alertMessage={store.alertMsg} />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <StudioWorkspace />
    </ErrorBoundary>
  );
}
