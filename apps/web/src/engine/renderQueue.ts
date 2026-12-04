export type QueueListener = (state: { active: boolean; pending: number }) => void;

interface QueuedItem<T> {
  task: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
  signal?: AbortSignal;
}

/**
 * Strict concurrency = 1 render queue so Intel UHD Graphics never runs
 * overlapping 4K or variation WebGL passes.
 */
export class RenderQueue {
  private readonly items: Array<QueuedItem<unknown>> = [];
  private running = false;
  private readonly listeners = new Set<QueueListener>();

  public subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    listener({ active: this.running, pending: this.items.length });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const state = { active: this.running, pending: this.items.length };
    for (const listener of this.listeners) {
      listener(state);
    }
  }

  public enqueue<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) {
      return Promise.reject(new DOMException('Render task aborted', 'AbortError'));
    }

    return new Promise<T>((resolve, reject) => {
      const item: QueuedItem<T> = { task, resolve, reject, signal };
      this.items.push(item as QueuedItem<unknown>);
      this.emit();
      void this.drain();
    });
  }

  public cancelAll(): void {
    while (this.items.length > 0) {
      const item = this.items.shift();
      item?.reject(new DOMException('Render queue cleared', 'AbortError'));
    }
    this.emit();
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.emit();

    try {
      while (this.items.length > 0) {
        const next = this.items.shift()!;
        if (next.signal?.aborted) {
          next.reject(new DOMException('Render task aborted', 'AbortError'));
          continue;
        }
        try {
          const result = await next.task();
          next.resolve(result);
        } catch (err) {
          next.reject(err);
        }
      }
    } finally {
      this.running = false;
      this.emit();
    }
  }
}
