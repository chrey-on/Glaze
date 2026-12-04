import { useEffect, useId, useRef } from 'react';
import { ChevronDown, Code2, Download } from 'lucide-react';
import { EXPORT_PRESETS, getExportPresetShortLabel, type SceneConfig } from '@glaze/shared';
import { positionPopoverFallback } from '../utils/platformEnhancements.js';

interface ExportActionBarProps {
  exportConfig: SceneConfig['export'];
  onExportConfigChange: (patch: Partial<SceneConfig['export']>) => void;
  onGenerateVariations: () => void;
  variationsBusy: boolean;
  onExportPng: () => void;
  exportBusy: boolean;
  onCopyEmbedCode?: () => void;
}

export function ExportActionBar({
  exportConfig,
  onExportConfigChange,
  onGenerateVariations,
  variationsBusy,
  onExportPng,
  exportBusy,
  onCopyEmbedCode,
}: ExportActionBarProps) {
  const popoverId = useId();
  const exportBtnRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pop = popoverRef.current;
    const trigger = exportBtnRef.current;
    if (!pop || !trigger) return;

    const onToggle = (e: Event) => {
      if ((e as ToggleEvent).newState === 'open') {
        positionPopoverFallback(trigger, pop);
      }
    };
    pop.addEventListener('toggle', onToggle);
    return () => pop.removeEventListener('toggle', onToggle);
  }, []);

  return (
    <div className="border-t border-[var(--studio-border)] bg-[var(--studio-panel)] p-3">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          aria-disabled={variationsBusy}
          onClick={() => {
            if (!variationsBusy) onGenerateVariations();
          }}
          className="secondary-cta flex-1 px-2.5 text-xs"
        >
          {variationsBusy ? 'Generating...' : 'Generate 4 Variations'}
        </button>

        <div className="flex flex-1 items-stretch">
          <button
            type="button"
            aria-disabled={exportBusy}
            onClick={() => {
              if (!exportBusy) onExportPng();
            }}
            className="gold-cta flex flex-1 items-center justify-center gap-1.5 rounded-r-none px-2.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {exportBusy
                ? 'Exporting...'
                : `Export PNG (${getExportPresetShortLabel(exportConfig.width, exportConfig.height)})`}
            </span>
          </button>

          <button
            ref={exportBtnRef}
            type="button"
            aria-label="Export options"
            {...({ popoverTarget: popoverId } as Record<string, string>)}
            className="gold-cta flex items-center justify-center rounded-l-none border-l border-black/25 px-1.5"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={popoverRef}
        id={popoverId}
        {...({ popover: 'auto' } as Record<string, string>)}
        className="studio-popover w-64 space-y-2.5 text-xs"
      >
        <p className="m-0 font-semibold text-[var(--studio-ink)]">PNG Export Settings</p>

        <div className="space-y-1">
          <span className="block text-[var(--studio-ink-muted)]">Background Mode</span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={!exportConfig.transparentBg}
              onClick={() => onExportConfigChange({ transparentBg: false })}
              className={`rounded border py-1.5 text-center ${
                !exportConfig.transparentBg
                  ? 'border-[var(--studio-gold)] text-[var(--studio-gold-bright)]'
                  : 'border-[var(--studio-border)] text-[var(--studio-ink-muted)]'
              }`}
            >
              Studio Backdrop
            </button>
            <button
              type="button"
              aria-pressed={exportConfig.transparentBg}
              onClick={() => onExportConfigChange({ transparentBg: true, shadowCatcher: true })}
              className={`rounded border py-1.5 text-center ${
                exportConfig.transparentBg
                  ? 'border-[var(--studio-gold)] text-[var(--studio-gold-bright)]'
                  : 'border-[var(--studio-border)] text-[var(--studio-ink-muted)]'
              }`}
            >
              Transparent
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <span className="block text-[var(--studio-ink-muted)]">Resolution &amp; Aspect</span>
          <div className="grid grid-cols-2 gap-1.5">
            {EXPORT_PRESETS.map((preset) => {
              const selected =
                exportConfig.width === preset.width && exportConfig.height === preset.height;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onExportConfigChange({ width: preset.width, height: preset.height })
                  }
                  className={`rounded border px-1.5 py-1.5 text-center ${
                    selected
                      ? 'border-[var(--studio-gold)] text-[var(--studio-gold-bright)]'
                      : 'border-[var(--studio-border)] text-[var(--studio-ink-muted)]'
                  }`}
                >
                  {preset.shortLabel} · {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {onCopyEmbedCode && (
          <div className="border-t border-[var(--studio-border)] pt-2">
            <button
              type="button"
              onClick={onCopyEmbedCode}
              className="secondary-cta flex w-full items-center justify-center gap-1.5 py-1.5 text-xs"
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy 1-Line 3D Embed</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
