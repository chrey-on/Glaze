import {
  PRODUCT_BLANKS,
  type BlankId,
  type CritiqueResult,
  LabelConfig,
  LightingPresetId,
  MaterialOverride,
  PedestalStyle,
  SceneConfig,
  SwatchId,
  VibeChip,
} from '@glaze/shared';
import { BrandLabelCard } from './BrandLabelCard.js';
import { ExportActionBar } from './ExportActionBar.js';
import { LightingCard } from './LightingCard.js';
import { ProductBlankCard } from './ProductBlankCard.js';
import { PromptCard } from './PromptCard.js';
import { SwatchesCard } from './SwatchesCard.js';

interface InspectorSidebarProps {
  config: SceneConfig;
  activeBlankId: BlankId | null;
  onSelectBlank: (blankId: BlankId) => void;
  slots: string[];
  selectedSlot: string;
  onSelectSlot: (slot: string) => void;
  onRestoreOriginals: () => void;
  brandPalette: string[];
  onBrandPaletteChange: (colors: string[]) => void;
  labelImageDataUrl: string | null;
  labelFileName: string | null;
  onUploadLabelImage: (file: File) => void;
  onUpdateLabel: (patch: Partial<LabelConfig>) => void;
  onClearLabel: () => void;
  onSelectVibeChip: (chip: VibeChip) => void;
  onPromptChange: (prompt: string) => void;
  onAutoStage: (brandPalette: string[]) => void;
  stagingBusy: boolean;
  llmOnline: boolean | null;
  lastStageSource: 'llm' | 'fallback' | null;
  onRunCritique: () => void;
  critiqueBusy: boolean;
  lastCritique: CritiqueResult | null;
  onApplyCritiquePatch: () => void;
  onApplySwatch: (swatchId: Exclude<SwatchId, 'custom'>) => void;
  onApplyCustomColor: (hex: string) => void;
  onUpdateSlotPbr: (patch: Partial<Pick<MaterialOverride, 'roughness' | 'metalness'>>) => void;
  onPedestalStyleChange: (style: PedestalStyle) => void;
  onSelectLightingPreset: (preset: LightingPresetId) => void;
  presetThumbnails: Partial<Record<LightingPresetId, string>>;
  onGenerateVariations: () => void;
  variationsBusy: boolean;
  onExportPng: () => void;
  exportBusy: boolean;
  onExportConfigChange: (patch: Partial<SceneConfig['export']>) => void;
  onCopyEmbedCode: () => void;
}

export function InspectorSidebar(props: InspectorSidebarProps) {
  const { config, selectedSlot } = props;
  const activeOverride =
    config.materialOverrides.find((o) => o.slot.toLowerCase() === selectedSlot.toLowerCase()) ??
    config.materialOverrides[0];
  const activeBlankLabel =
    PRODUCT_BLANKS.find((b) => b.id === props.activeBlankId)?.shortLabel ?? 'Custom 3D';

  return (
    <aside className="studio-sidebar" aria-label="Scene staging controls">
      <div className="studio-sidebar-scroll">
        <ProductBlankCard
          activeBlankId={props.activeBlankId}
          onSelectBlank={props.onSelectBlank}
        />

        <BrandLabelCard
          activeBlankLabel={activeBlankLabel}
          labelConfig={config.label}
          labelImageDataUrl={props.labelImageDataUrl}
          labelFileName={props.labelFileName}
          brandPalette={props.brandPalette}
          onUploadLabelImage={props.onUploadLabelImage}
          onUpdateLabel={props.onUpdateLabel}
          onClearLabel={props.onClearLabel}
        />

        <PromptCard
          prompt={config.prompt}
          onPromptChange={props.onPromptChange}
          onAutoStage={props.onAutoStage}
          stagingBusy={props.stagingBusy}
          llmOnline={props.llmOnline}
          lastStageSource={props.lastStageSource}
          onRunCritique={props.onRunCritique}
          critiqueBusy={props.critiqueBusy}
          lastCritique={props.lastCritique}
          onApplyCritiquePatch={props.onApplyCritiquePatch}
          brandPalette={props.brandPalette}
          onBrandPaletteChange={props.onBrandPaletteChange}
          onSelectVibeChip={props.onSelectVibeChip}
        />

        <SwatchesCard
          slots={props.slots}
          selectedSlot={selectedSlot}
          onSelectSlot={props.onSelectSlot}
          onRestoreOriginals={props.onRestoreOriginals}
          activeOverride={activeOverride}
          pedestalStyle={config.pedestal.style}
          onApplySwatch={props.onApplySwatch}
          onApplyCustomColor={props.onApplyCustomColor}
          onUpdateSlotPbr={props.onUpdateSlotPbr}
          onPedestalStyleChange={props.onPedestalStyleChange}
        />

        <LightingCard
          activePreset={config.lighting.preset}
          presetThumbnails={props.presetThumbnails}
          onSelectPreset={props.onSelectLightingPreset}
        />
      </div>

      <ExportActionBar
        exportConfig={config.export}
        onExportConfigChange={props.onExportConfigChange}
        onGenerateVariations={props.onGenerateVariations}
        variationsBusy={props.variationsBusy}
        onExportPng={props.onExportPng}
        exportBusy={props.exportBusy}
        onCopyEmbedCode={props.onCopyEmbedCode}
      />
    </aside>
  );
}
