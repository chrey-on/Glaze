import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured in state for fallback recovery UI
  }

  private handleReset = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  public override render(): ReactNode {
    if (this.state.error) {
      return (
        <div
          role="alert"
          className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--studio-void)] p-6 text-center text-[var(--studio-ink)]"
        >
          <AlertTriangle className="h-10 w-10 text-amber-400" aria-hidden="true" />
          <h2 className="m-0 text-base font-semibold">Studio Renderer Interrupted</h2>
          <p className="m-0 max-w-md text-xs text-[var(--studio-ink-muted)]">
            {this.state.error.message || 'An unexpected rendering error occurred.'}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="gold-cta inline-flex items-center gap-1.5 px-4 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload Studio</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
