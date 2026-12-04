import { useState } from 'react';
import { Palette, SlidersHorizontal } from 'lucide-react';
import {
  MATERIAL_SWATCHES,
  type MaterialOverride,
  type PedestalStyle,
  type SwatchId,
} from '@glaze/shared';

interface SwatchesCardProps {
  slots: string[];
  selectedSlot: string;
  onSelectSlot: (slot: string) => void;
  onRestoreOriginals: () => void;
  activeOverride: MaterialOverride | undefined;
  pedestalStyle: PedestalStyle;
  onApplySwatch: (swatchId: Exclude<SwatchId, 'custom'>) => void;
  onApplyCustomColor: (hex: string) => void;
  onUpdateSlotPbr: (patch: Partial<Pick<MaterialOverride, 'roughness' | 'metalness'>>) => void;
  onPedestalStyleChange: (style: PedestalStyle) => void;
}

export function SwatchesCard({
  slots,
  selectedSlot,
  onSelectSlot,
  onRestoreOriginals,
  activeOverride,
  pedestalStyle,
  onApplySwatch,
  onApplyCustomColor,
  onUpdateSlotPbr,
  onPedestalStyleChange,
}: SwatchesCardProps) {
  const [fineTuneOpen, setFineTuneOpen] = useState(false);

  return (
    <section className="studio-card" aria-labelledby="swatches-heading">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 id="swatches-heading" className="m-0 flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-ink)]">
          <Palette className="h-4 w-4 text-[var(--studio-gold)]" aria-hidden="true" />
          <span>Material & Brand Swatches</span>
        </h2>
        <button
          type="button"
          onClick={onRestoreOriginals}
          className="text-[0.6875rem] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]"
        >
          Restore Original
        </button>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Target mesh slot">
        {['all', ...slots].map((slot) => {
          const active = selectedSlot.toLowerCase() === slot.toLowerCase();
          return (
            <button
              key={slot}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectSlot(slot)}
              className={`rounded-full border px-2.5 py-0.5 text-[0.7rem] font-medium transition-colors ${
                active
                  ? 'border-[var(--studio-gold)] bg-[color-mix(in_oklab,#d4b47b,transparent_84%)] text-[var(--studio-gold-bright)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-void)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              {slot === 'all' ? 'All Slots' : slot}
            </button>
          );
        })}
      </div>

      <div className="swatch-grid">
        {MATERIAL_SWATCHES.map((sw) => {
          const isSelected = activeOverride?.presetId === sw.id;
          return (
            <button
              key={sw.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onApplySwatch(sw.id)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-colors ${
                isSelected
                  ? 'border-[var(--studio-gold)] bg-[color-mix(in_oklab,#d4b47b,transparent_88%)]'
                  : 'border-transparent hover:border-[var(--studio-border)]'
              }`}
            >
              <span
                className="material-swatch-sphere"
                style={{ background: sw.previewGradient }}
                aria-hidden="true"
              />
              <span className="text-[0.7rem] leading-tight text-[var(--studio-ink)]">{sw.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--studio-border)] pt-2.5">
        <label htmlFor="custom-swatch-color" className="flex items-center gap-2 text-xs text-[var(--studio-ink-muted)]">
          <input
            id="custom-swatch-color"
            type="color"
            value={activeOverride?.baseColorHex ?? '#17181C'}
            onChange={(e) => onApplyCustomColor(e.target.value.toUpperCase())}
            className="h-6 w-7 cursor-pointer rounded border border-[var(--studio-border)] bg-transparent p-0"
          />
          <span>Custom Hex</span>
        </label>

        <button
          type="button"
          aria-expanded={fineTuneOpen}
          onClick={() => setFineTuneOpen((v) => !v)}
          className="flex items-center gap-1 text-xs text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Fine-Tune</span>
        </button>
      </div>

      {fineTuneOpen && (
        <div className="mt-2.5 space-y-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] p-2.5 text-xs">
          <div>
            <span className="mb-1 block text-[var(--studio-ink-muted)]">Pedestal Style</span>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['concrete_block', 'Concrete'],
                  ['cylinder', 'Cylinder'],
                  ['none', 'None'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={pedestalStyle === id}
                  onClick={() => onPedestalStyleChange(id)}
                  className={`rounded border py-1 text-[0.7rem] ${
                    pedestalStyle === id
                      ? 'border-[var(--studio-gold)] text-[var(--studio-gold-bright)]'
                      : 'border-[var(--studio-border)] text-[var(--studio-ink-muted)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="pbr-roughness" className="flex justify-between text-[var(--studio-ink-muted)]">
              <span>Roughness</span>
              <span>{(activeOverride?.roughness ?? 0.5).toFixed(2)}</span>
            </label>
            <input
              id="pbr-roughness"
              type="range"
              min={0.04}
              max={1}
              step={0.02}
              value={activeOverride?.roughness ?? 0.5}
              onChange={(e) => onUpdateSlotPbr({ roughness: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="pbr-metalness" className="flex justify-between text-[var(--studio-ink-muted)]">
              <span>Metalness</span>
              <span>{(activeOverride?.metalness ?? 0.14).toFixed(2)}</span>
            </label>
            <input
              id="pbr-metalness"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={activeOverride?.metalness ?? 0.14}
              onChange={(e) => onUpdateSlotPbr({ metalness: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>
      )}
    </section>
  );
}
