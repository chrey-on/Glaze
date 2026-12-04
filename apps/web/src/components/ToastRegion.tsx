import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '../state/useToast.js';

interface ToastRegionProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed top-16 right-4 lg:right-[24.5rem] z-40 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'error'
            ? AlertCircle
            : toast.kind === 'success'
              ? CheckCircle2
              : Info;
        const iconColor =
          toast.kind === 'error'
            ? 'text-rose-400'
            : toast.kind === 'success'
              ? 'text-emerald-400'
              : 'text-[var(--studio-gold-bright)]';

        return (
          <div
            key={toast.id}
            role={toast.kind === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-[var(--studio-border-strong)] bg-[rgb(21_24_31_/_0.95)] px-3 py-2 text-xs text-[var(--studio-ink)] shadow-xl backdrop-blur-sm"
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="rounded p-0.5 text-[var(--studio-ink-muted)] hover:text-[var(--studio-ink)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
