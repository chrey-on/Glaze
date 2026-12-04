import { useState } from 'react';
import { Check, Download, Trash2, X, XCircle } from 'lucide-react';
import type { JobRecord, RenderRecord, SceneConfig } from '@glaze/shared';

interface VariationsDrawerProps {
  open: boolean;
  onClose: () => void;
  jobs: JobRecord[];
  renders: RenderRecord[];
  onApplyConfig: (config: SceneConfig) => void;
  onCancelJob: (jobId: string) => void;
  onDeleteRender: (renderId: string) => void;
}

export function VariationsDrawer({
  open,
  onClose,
  jobs,
  renders,
  onApplyConfig,
  onCancelJob,
  onDeleteRender,
}: VariationsDrawerProps) {
  const [tab, setTab] = useState<'variations' | 'gallery'>('variations');

  if (!open) return null;

  const allVariations = jobs.filter((j) => j.type === 'variation');
  const latestBatchId = allVariations[0]?.batchId;
  const variationJobs = latestBatchId
    ? allVariations.filter((j) => j.batchId === latestBatchId).slice(0, 4)
    : allVariations.slice(0, 4);
  const rendersById = new Map(renders.map((r) => [r.id, r]));

  return (
    <section
      aria-label="Variations and render gallery"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--studio-border-strong)] bg-[rgb(18_21_28_/_0.96)] shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-[var(--studio-border)] px-4 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={tab === 'variations'}
            onClick={() => setTab('variations')}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              tab === 'variations'
                ? 'bg-[color-mix(in_oklab,#d4b47b,transparent_82%)] text-[var(--studio-gold-bright)]'
                : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
            }`}
          >
            4 Variations ({variationJobs.length})
          </button>
          <button
            type="button"
            aria-pressed={tab === 'gallery'}
            onClick={() => setTab('gallery')}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              tab === 'gallery'
                ? 'bg-[color-mix(in_oklab,#d4b47b,transparent_82%)] text-[var(--studio-gold-bright)]'
                : 'text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]'
            }`}
          >
            Exports & Watch Gallery ({renders.length})
          </button>
        </div>

        <button
          type="button"
          aria-label="Close drawer"
          onClick={onClose}
          className="studio-toolbar-btn"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-60 overflow-y-auto p-4">
        {tab === 'variations' ? (
          variationJobs.length === 0 ? (
            <p className="m-0 text-xs text-[var(--studio-ink-muted)]">
              Click &ldquo;Generate 4 Variations&rdquo; to stage and render a 4-shot matrix sequentially.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {variationJobs.map((job) => {
                const render = job.renderId ? rendersById.get(job.renderId) : undefined;
                return (
                  <div
                    key={job.id}
                    className="flex flex-col overflow-hidden rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card)]"
                  >
                    <div className="relative aspect-video bg-[var(--studio-void)]">
                      {render ? (
                        <img
                          src={render.url}
                          alt={job.label ?? 'Variation preview'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-1.5 p-2 text-center text-[0.7rem] text-[var(--studio-ink-muted)]">
                          <span>{job.status === 'cancelled' ? 'Cancelled' : `${job.status}...`}</span>
                          {job.status === 'rendering' && (
                            <progress value={job.progress} max={100} className="h-1 w-20" />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1 px-2.5 py-2 text-xs">
                      <span className="truncate font-medium text-[var(--studio-ink)]">
                        {job.label ?? `Variation ${(job.variationIndex ?? 0) + 1}`}
                      </span>
                      <div className="flex items-center gap-1">
                        {job.config && (
                          <button
                            type="button"
                            title="Apply to viewport"
                            aria-label={`Apply ${job.label ?? 'variation'}`}
                            onClick={() => onApplyConfig(job.config!)}
                            className="rounded p-1 text-[var(--studio-gold-bright)] hover:bg-white/10"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        {(job.status === 'queued' || job.status === 'rendering') && (
                          <button
                            type="button"
                            title="Cancel job"
                            aria-label="Cancel job"
                            onClick={() => onCancelJob(job.id)}
                            className="rounded p-1 text-rose-400 hover:bg-white/10"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : renders.length === 0 ? (
          <p className="m-0 text-xs text-[var(--studio-ink-muted)]">
            No exported PNGs or watched renders yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {renders.map((r) => (
              <div
                key={r.id}
                className="flex flex-col overflow-hidden rounded-lg border border-[var(--studio-border)] bg-[var(--studio-card)]"
              >
                <div className="aspect-video bg-[var(--studio-void)]">
                  <img src={r.url} alt={r.filename} className="h-full w-full object-cover" />
                </div>
                <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[0.7rem]">
                  <span className="truncate text-[var(--studio-ink-muted)]">
                    {r.width}×{r.height} • {r.source}
                  </span>
                  <div className="flex items-center gap-1">
                    <a
                      href={r.url}
                      download={r.filename}
                      aria-label={`Download ${r.filename}`}
                      className="rounded p-1 text-[var(--studio-gold-bright)] hover:bg-white/10"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      aria-label={`Delete ${r.filename}`}
                      onClick={() => onDeleteRender(r.id)}
                      className="rounded p-1 text-[var(--studio-ink-muted)] hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
