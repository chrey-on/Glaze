export async function initPlatformPolyfills(): Promise<void> {
  if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
    await import('@oddbird/popover-polyfill');
  }
}

let supportsDisplayTransitionCache: boolean | undefined;

export function canTransitionDisplay(): boolean {
  if (supportsDisplayTransitionCache !== undefined) return supportsDisplayTransitionCache;
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransitionCache = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransitionCache;
}

export function supportsTopLayerExit(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.CSS?.supports?.('overlay', 'auto')) &&
    canTransitionDisplay()
  );
}

export async function closeTopLayerDialog(dialog: HTMLDialogElement): Promise<void> {
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 350)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) {
    dialog.close();
  }
}

export function attachDialogLightDismissFallback(
  dialog: HTMLDialogElement,
  onCloseRequest: () => void
): () => void {
  if ('closedBy' in HTMLDialogElement.prototype) {
    return () => {};
  }

  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  let pressedOutside = false;
  const onDown = (e: PointerEvent) => {
    pressedOutside = isOutside(e);
  };
  const onUp = (e: PointerEvent) => {
    if (pressedOutside && isOutside(e)) {
      onCloseRequest();
    }
    pressedOutside = false;
  };

  dialog.addEventListener('pointerdown', onDown);
  dialog.addEventListener('pointerup', onUp);
  return () => {
    dialog.removeEventListener('pointerdown', onDown);
    dialog.removeEventListener('pointerup', onUp);
  };
}

export function positionPopoverFallback(trigger: HTMLElement, popover: HTMLElement): void {
  if (typeof window === 'undefined' || CSS.supports('position-area', 'block-end')) return;
  const t = trigger.getBoundingClientRect();
  const p = popover.getBoundingClientRect();
  const above = t.top - p.height - 8 >= 8;
  popover.style.top = `${above ? t.top - p.height - 8 : Math.min(window.innerHeight - p.height - 8, t.bottom + 8)}px`;
  popover.style.left = `${Math.max(8, Math.min(t.right - p.width, window.innerWidth - p.width - 8))}px`;
}

export function installToolbarRovingTabindex(bar: HTMLElement): () => void {
  if (typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype) {
    return () => {};
  }

  const getItems = () => Array.from(bar.querySelectorAll<HTMLButtonElement>('button[type="button"]'));
  const items = getItems();
  items.forEach((b, i) => {
    b.tabIndex = i === 0 ? 0 : -1;
  });

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target || target.tagName !== 'BUTTON') return;
    getItems().forEach((b) => {
      b.tabIndex = b === target ? 0 : -1;
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const list = getItems();
    if (list.length === 0) return;
    const activeIdx = list.indexOf(document.activeElement as HTMLButtonElement);
    if (activeIdx === -1) return;

    const rtl = getComputedStyle(bar).direction === 'rtl';
    let delta = 0;
    if (e.key === 'ArrowRight') delta = rtl ? -1 : 1;
    else if (e.key === 'ArrowLeft') delta = rtl ? 1 : -1;
    else if (e.key === 'Home') delta = -activeIdx;
    else if (e.key === 'End') delta = list.length - 1 - activeIdx;
    else return;

    e.preventDefault();
    const nextIdx = (activeIdx + delta + list.length) % list.length;
    const nextBtn = list[nextIdx];
    if (nextBtn) {
      list.forEach((b) => {
        b.tabIndex = b === nextBtn ? 0 : -1;
      });
      nextBtn.focus();
    }
  };

  bar.addEventListener('focusin', onFocusIn);
  bar.addEventListener('keydown', onKeyDown);
  return () => {
    bar.removeEventListener('focusin', onFocusIn);
    bar.removeEventListener('keydown', onKeyDown);
  };
}

export async function yieldToMain(): Promise<void> {
  const w = window as unknown as { scheduler?: { yield?: () => Promise<void> } };
  if (w.scheduler && typeof w.scheduler.yield === 'function') {
    await w.scheduler.yield();
    return;
  }
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

export function isImeSafeEnterSubmit(event: {
  key: string;
  shiftKey: boolean;
  isComposing?: boolean;
  keyCode?: number;
}): boolean {
  if (event.key !== 'Enter' || event.shiftKey) return false;
  if (event.isComposing || event.keyCode === 229) return false;
  return true;
}
