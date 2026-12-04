import { Sun } from 'lucide-react';
import { LIGHTING_PRESETS, type LightingPresetId } from '@glaze/shared';

interface LightingCardProps {
  activePreset: LightingPresetId;
  presetThumbnails: Partial<Record<LightingPresetId, string>>;
  onSelectPreset: (preset: LightingPresetId) => void;
}

export function LightingCard({
  activePreset,
  presetThumbnails,
  onSelectPreset,
}: LightingCardProps) {
  return (
    <section className="studio-card" aria-labelledby="lighting-heading">
      <h2 id="lighting-heading" className="m-0 mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-ink)]">
        <Sun className="h-4 w-4 text-[var(--studio-gold)]" aria-hidden="true" />
        <span>Lighting Presets</span>
      </h2>

      <div className="grid grid-cols-3 gap-2">
        {(['studio_softbox', 'warm_rim', 'daylight'] as const).map((presetId) => {
          const meta = LIGHTING_PRESETS[presetId];
          const isSelected = activePreset === presetId;
          const thumb = presetThumbnails[presetId];

          return (
            <button
              key={presetId}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectPreset(presetId)}
              className={`flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                isSelected
                  ? 'border-[var(--studio-gold)] ring-1 ring-[var(--studio-gold)]'
                  : 'border-[var(--studio-border)] hover:border-[var(--studio-border-strong)]'
              }`}
            >
              <div
                className="aspect-[4/3] w-full bg-[var(--studio-void)]"
                style={
                  thumb
                    ? undefined
                    : {
                        background:
                          presetId === 'daylight'
                            ? 'linear-gradient(180deg, #98afc8 0%, #5b718a 100%)'
                            : presetId === 'warm_rim'
                              ? 'radial-gradient(circle at 60% 40%, #3a2d1b 0%, #111216 80%)'
                              : 'radial-gradient(circle at 50% 35%, #2b303c 0%, #15171d 80%)',
                      }
                }
              >
                {thumb && <img src={thumb} alt="" className="h-full w-full object-cover" />}
              </div>
              <span className="truncate px-1.5 py-1.5 text-center text-[0.7rem] font-medium text-[var(--studio-ink)]">
                {meta.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
