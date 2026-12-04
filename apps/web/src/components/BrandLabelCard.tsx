import { useId, useRef, useState } from 'react';
import { ImagePlus, Tag, Trash2 } from 'lucide-react';
import { DEFAULT_LABEL_CONFIG, type LabelConfig, type LabelFinish } from '@glaze/shared';

interface BrandLabelCardProps {
  activeBlankLabel?: string;
  labelConfig: LabelConfig | undefined;
  labelImageDataUrl: string | null;
  labelFileName: string | null;
  brandPalette: string[];
  onUploadLabelImage: (file: File) => void;
  onUpdateLabel: (patch: Partial<LabelConfig>) => void;
  onClearLabel: () => void;
}

const FINISH_OPTIONS: ReadonlyArray<{ id: LabelFinish; label: string }> = [
  { id: 'matte', label: 'Matte' },
  { id: 'gloss', label: 'Gloss' },
  { id: 'foil', label: 'Foil' },
];

export function BrandLabelCard({
  activeBlankLabel,
  labelConfig,
  labelImageDataUrl,
  labelFileName,
  brandPalette,
  onUploadLabelImage,
  onUpdateLabel,
  onClearLabel,
}: BrandLabelCardProps) {
  const cfg = labelConfig ?? DEFAULT_LABEL_CONFIG;
  const textId = useId();
  const scaleId = useId();
  const offsetId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const hasActiveLabel = Boolean(labelImageDataUrl || cfg.text.trim());

  return (
    <section className="studio-card space-y-2.5" aria-labelledby="brand-label-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="brand-label-heading" className="m-0 flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-ink)]">
          <Tag className="h-4 w-4 text-[var(--studio-gold)]" aria-hidden="true" />
          <span>2D Logo &amp; Label Wrap</span>
        </h2>
        {hasActiveLabel && (
          <button
            type="button"
            onClick={onClearLabel}
            className="inline-flex items-center gap-1 text-[0.6875rem] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onUploadLabelImage(file);
        }}
        className={`flex items-center justify-between gap-2 rounded-lg border border-dashed p-2 transition-colors ${
          dragOver
            ? 'border-[var(--studio-gold)] bg-[color-mix(in_oklab,#d4b47b,transparent_88%)]'
            : 'border-[var(--studio-border-strong)] bg-[var(--studio-void)]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {labelImageDataUrl ? (
            <img
              src={labelImageDataUrl}
              alt={labelFileName ?? 'Uploaded brand logo'}
              className="h-8 w-8 shrink-0 rounded border border-[var(--studio-border)] bg-white/5 object-contain p-0.5"
            />
          ) : (
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[var(--studio-border)] bg-[var(--studio-card)] text-[var(--studio-gold)]">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <p className="m-0 truncate text-xs font-medium text-[var(--studio-ink)]">
              {labelFileName ?? 'Drop 2D logo (PNG / SVG)'}
            </p>
            <p className="m-0 text-[0.6875rem] text-[var(--studio-ink-muted)]">
              Wraps live onto {activeBlankLabel ?? '3D model'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="secondary-cta shrink-0 px-2.5 py-1 text-xs"
        >
          {labelImageDataUrl ? 'Replace' : 'Upload'}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.svg,.jpg,.jpeg,.webp,image/png,image/svg+xml,image/jpeg,image/webp"
          className="visually-hidden"
          aria-label="Upload 2D logo or label image"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadLabelImage(file);
            e.target.value = '';
          }}
        />
      </div>

      <div>
        <label htmlFor={textId} className="visually-hidden">
          Quick brand text
        </label>
        <input
          id={textId}
          type="text"
          maxLength={48}
          value={cfg.text}
          onChange={(e) => onUpdateLabel({ text: e.target.value })}
          placeholder="Optional brand text (e.g. GLAZE)"
          className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] px-2.5 py-1.5 text-xs text-[var(--studio-ink)]"
        />
      </div>

      <div className="grid grid-cols-3 gap-1" role="group" aria-label="Label finish">
        {FINISH_OPTIONS.map((opt) => {
          const active = cfg.finish === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onUpdateLabel({ finish: opt.id })}
              className={`rounded border py-1 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--studio-gold)] bg-[color-mix(in_oklab,#d4b47b,transparent_86%)] text-[var(--studio-gold-bright)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-void)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-[0.6875rem] text-[var(--studio-ink-muted)]">
        <div>
          <label htmlFor={scaleId} className="flex justify-between">
            <span>Scale</span>
            <span>{cfg.scale.toFixed(2)}×</span>
          </label>
          <input
            id={scaleId}
            type="range"
            min={0.25}
            max={1.5}
            step={0.05}
            value={cfg.scale}
            onChange={(e) => onUpdateLabel({ scale: Number(e.target.value) })}
            className="w-full"
          />
        </div>
        <div>
          <label htmlFor={offsetId} className="flex justify-between">
            <span>Vertical</span>
            <span>{cfg.offsetY >= 0 ? `+${cfg.offsetY.toFixed(2)}` : cfg.offsetY.toFixed(2)}</span>
          </label>
          <input
            id={offsetId}
            type="range"
            min={-0.35}
            max={0.35}
            step={0.02}
            value={cfg.offsetY}
            onChange={(e) => onUpdateLabel({ offsetY: Number(e.target.value) })}
            className="w-full"
          />
        </div>
      </div>

      {brandPalette.length > 0 && (
        <div className="flex items-center justify-between gap-2 border-t border-[var(--studio-border)] pt-2">
          <span className="text-[0.6875rem] text-[var(--studio-ink-muted)]">Brand-DNA Accent:</span>
          <div className="flex items-center gap-1.5">
            {brandPalette.map((hex) => {
              const selected = cfg.accentHex.toUpperCase() === hex.toUpperCase();
              return (
                <button
                  key={hex}
                  type="button"
                  title={`Use ${hex} as label accent`}
                  aria-label={`Use ${hex} as label accent`}
                  aria-pressed={selected}
                  onClick={() => onUpdateLabel({ accentHex: hex })}
                  style={{ backgroundColor: hex }}
                  className={`h-4 w-4 rounded-full border ${
                    selected ? 'border-2 border-white ring-1 ring-[var(--studio-gold)]' : 'border-white/40'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
