import { useId, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { VIBE_CHIPS, type CritiqueResult, type VibeChip } from '@glaze/shared';
import { isImeSafeEnterSubmit } from '../utils/platformEnhancements.js';

interface PromptCardProps {
  prompt: string;
  onPromptChange: (prompt: string) => void;
  onAutoStage: (brandPalette: string[]) => void;
  stagingBusy: boolean;
  llmOnline: boolean | null;
  lastStageSource: 'llm' | 'fallback' | null;
  onRunCritique: () => void;
  critiqueBusy: boolean;
  lastCritique: CritiqueResult | null;
  onApplyCritiquePatch: () => void;
  brandPalette?: string[];
  onBrandPaletteChange?: (colors: string[]) => void;
  onSelectVibeChip?: (chip: VibeChip) => void;
}

export function PromptCard({
  prompt,
  onPromptChange,
  onAutoStage,
  stagingBusy,
  llmOnline,
  lastStageSource,
  onRunCritique,
  critiqueBusy,
  lastCritique,
  onApplyCritiquePatch,
  brandPalette,
  onBrandPaletteChange,
  onSelectVibeChip,
}: PromptCardProps) {
  const promptId = useId();
  const [internalColors, setInternalColors] = useState<string[]>([]);
  const brandColors = brandPalette ?? internalColors;
  const setBrandColors = (updater: (prev: string[]) => string[]) => {
    const next = updater(brandColors);
    if (onBrandPaletteChange) onBrandPaletteChange(next);
    else setInternalColors(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stagingBusy) onAutoStage(brandColors);
  };

  return (
    <section className="studio-card" aria-labelledby="ai-prompt-heading">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="ai-prompt-heading" className="m-0 flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-ink)]">
          <Sparkles className="h-4 w-4 text-[var(--studio-gold)]" aria-hidden="true" />
          <span>AI Scene Prompt</span>
        </h2>
        <span
          className="rounded-full border border-[var(--studio-border)] px-2 py-0.5 text-[0.6875rem] text-[var(--studio-ink-muted)]"
          title={lastStageSource === 'fallback' ? 'Using deterministic offline studio heuristic' : 'AI Scene Director status'}
        >
          {llmOnline ? 'LLM Live' : 'Offline Heuristic'}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <label htmlFor={promptId} className="visually-hidden">
          Describe staging, pedestal, lighting, and finish
        </label>
        <textarea
          id={promptId}
          required
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if (isImeSafeEnterSubmit(e.nativeEvent)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Minimalist concrete pedestal, warm gold rim light, matte black finish"
          className="prompt-textarea"
        />

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Studio vibe presets">
          {VIBE_CHIPS.map((chip) => {
            const active = prompt.trim() === chip.promptHint;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (onSelectVibeChip) onSelectVibeChip(chip);
                  else onPromptChange(chip.promptHint);
                }}
                className={`rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium transition-colors ${
                  active
                    ? 'border-[var(--studio-gold)] bg-[color-mix(in_oklab,#d4b47b,transparent_84%)] text-[var(--studio-gold-bright)]'
                    : 'border-[var(--studio-border)] bg-[var(--studio-void)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <label htmlFor="brand-color-add" className="text-[0.6875rem] text-[var(--studio-ink-muted)]">
              Brand Palette:
            </label>
            <input
              id="brand-color-add"
              type="color"
              aria-label="Add brand palette color"
              defaultValue="#D4B47B"
              onChange={(e) => {
                const hex = e.target.value.toUpperCase();
                setBrandColors((prev) => (prev.includes(hex) ? prev : [...prev.slice(-2), hex]));
              }}
              className="h-5 w-6 cursor-pointer rounded border border-[var(--studio-border)] bg-transparent p-0"
            />
            {brandColors.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Remove brand color ${hex}`}
                title={`Click to remove ${hex}`}
                onClick={() => setBrandColors((prev) => prev.filter((c) => c !== hex))}
                style={{ backgroundColor: hex }}
                className="h-4 w-4 rounded-full border border-white/40"
              />
            ))}
          </div>

          <button
            type="button"
            aria-disabled={critiqueBusy}
            onClick={() => {
              if (!critiqueBusy) onRunCritique();
            }}
            className="rounded px-2 py-1 text-[0.75rem] font-medium text-[var(--studio-gold-bright)] hover:bg-white/5"
          >
            {critiqueBusy ? 'Inspecting...' : 'Self-Critique'}
          </button>
        </div>

        <button type="submit" aria-disabled={stagingBusy} className="gold-cta w-full text-sm">
          {stagingBusy ? 'Staging Scene...' : 'Auto-Stage'}
        </button>
      </form>

      {lastCritique && (
        <div className="mt-2.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] p-2.5 text-xs">
          <p className="m-0 text-[var(--studio-ink)]">{lastCritique.summary}</p>
          {lastCritique.suggestedPatch && (
            <button
              type="button"
              onClick={onApplyCritiquePatch}
              className="mt-1.5 font-medium text-[var(--studio-gold-bright)] underline-offset-2 hover:underline"
            >
              Apply Suggested Framing/Exposure Fix
            </button>
          )}
        </div>
      )}
    </section>
  );
}
