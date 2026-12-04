import { Package } from 'lucide-react';
import { PRODUCT_BLANKS, type BlankId } from '@glaze/shared';

interface ProductBlankCardProps {
  activeBlankId: BlankId | null;
  onSelectBlank: (blankId: BlankId) => void;
}

export function ProductBlankCard({ activeBlankId, onSelectBlank }: ProductBlankCardProps) {
  return (
    <section className="studio-card space-y-2" aria-labelledby="product-blank-heading">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="product-blank-heading"
          className="m-0 flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-ink)]"
        >
          <Package className="h-4 w-4 text-[var(--studio-gold)]" aria-hidden="true" />
          <span>Product Blank</span>
        </h2>
        {activeBlankId === null && (
          <span className="rounded-full border border-[var(--studio-border)] px-2 py-0.5 text-[0.6875rem] text-[var(--studio-ink-muted)]">
            Custom 3D
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Built-in 3D product blanks">
        {PRODUCT_BLANKS.map((blank) => {
          const active = activeBlankId === blank.id;
          return (
            <button
              key={blank.id}
              type="button"
              title={`${blank.label} (${blank.category})`}
              aria-pressed={active}
              onClick={() => onSelectBlank(blank.id)}
              className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--studio-gold)] bg-[color-mix(in_oklab,#d4b47b,transparent_85%)] text-[var(--studio-gold-bright)]'
                  : 'border-[var(--studio-border)] bg-[var(--studio-void)] text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
              }`}
            >
              {blank.shortLabel}
            </button>
          );
        })}
      </div>
    </section>
  );
}
