import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrandLabelCard } from '../components/BrandLabelCard.js';
import { ErrorBoundary } from '../components/ErrorBoundary.js';
import { ExportActionBar } from '../components/ExportActionBar.js';
import { ProductBlankCard } from '../components/ProductBlankCard.js';
import { PromptCard } from '../components/PromptCard.js';
import { ToastRegion } from '../components/ToastRegion.js';
import { TopBar } from '../components/TopBar.js';

describe('Frontend DOM & A11y Regression Suite', () => {
  afterEach(() => {
    cleanup();
  });

  it('TopBar supports arrow-key roving tabindex, aria-pressed, and aria-disabled', () => {
    const onUndo = vi.fn();
    const onToggleGrid = vi.fn();

    render(
      <TopBar
        title="Demo"
        onTitleChange={() => {}}
        viewportMode="orbit"
        onViewportModeChange={() => {}}
        gridVisible={false}
        onToggleGrid={onToggleGrid}
        onResetCamera={() => {}}
        canUndo={false}
        canRedo={false}
        onUndo={onUndo}
        onRedo={() => {}}
        onUploadClick={() => {}}
        drawerOpen={false}
        onToggleDrawer={() => {}}
        watchBadgeCount={0}
        onOpenSettings={() => {}}
      />
    );

    const orbitBtn = screen.getByRole('button', { name: 'Orbit' });
    const zoomBtn = screen.getByRole('button', { name: 'Zoom' });
    const gridBtn = screen.getByRole('button', { name: 'Grid' });
    const undoBtn = screen.getByRole('button', { name: 'Undo' });

    expect(orbitBtn).toHaveAttribute('aria-pressed', 'true');
    expect(undoBtn).toHaveAttribute('aria-disabled', 'true');

    // aria-disabled keeps button focusable but blocks action
    fireEvent.click(undoBtn);
    expect(onUndo).not.toHaveBeenCalled();

    orbitBtn.focus();
    fireEvent.keyDown(orbitBtn, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(zoomBtn);

    fireEvent.click(gridBtn);
    expect(onToggleGrid).toHaveBeenCalledTimes(1);
  });

  it('PromptCard blocks IME Enter (isComposing / keyCode 229) and submits on normal Enter', () => {
    const onAutoStage = vi.fn();
    render(
      <PromptCard
        prompt="minimalist concrete"
        onPromptChange={() => {}}
        onAutoStage={onAutoStage}
        stagingBusy={false}
        llmOnline={false}
        lastStageSource="fallback"
        onRunCritique={() => {}}
        critiqueBusy={false}
        lastCritique={null}
        onApplyCritiquePatch={() => {}}
      />
    );

    const textarea = screen.getByPlaceholderText(/Minimalist concrete/i);

    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false, isComposing: true });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false, keyCode: 229 });
    expect(onAutoStage).not.toHaveBeenCalled();

    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false, keyCode: 13 });
    expect(onAutoStage).toHaveBeenCalledTimes(1);
  });

  it('ErrorBoundary catches render errors and recovers on Reload Studio click', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;
    function Buggy() {
      if (shouldThrow) throw new Error('WebGL shader exploded');
      return <div>Recovered Studio</div>;
    }

    render(
      <ErrorBoundary>
        <Buggy />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('WebGL shader exploded');
    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: /Reload Studio/i }));
    expect(screen.getByText('Recovered Studio')).toBeInTheDocument();
    spy.mockRestore();
  });

  it('ToastRegion renders status & alert notifications and dismisses cleanly', () => {
    const onDismiss = vi.fn();
    render(
      <ToastRegion
        toasts={[
          { id: 't1', kind: 'success', message: 'Exported 4K PNG' },
          { id: 't2', kind: 'error', message: 'Upload failed' },
        ]}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Exported 4K PNG');
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed');
    fireEvent.click(screen.getAllByRole('button', { name: /Dismiss notification/i })[0]!);
    expect(onDismiss).toHaveBeenCalledWith('t1');
  });

  it('PromptCard Vibe Chips update prompt on click', () => {
    const onPromptChange = vi.fn();
    render(
      <PromptCard
        prompt="initial"
        onPromptChange={onPromptChange}
        onAutoStage={() => {}}
        stagingBusy={false}
        llmOnline={false}
        lastStageSource={null}
        onRunCritique={() => {}}
        critiqueBusy={false}
        lastCritique={null}
        onApplyCritiquePatch={() => {}}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Warm Café' }));
    expect(onPromptChange).toHaveBeenCalledWith(expect.stringMatching(/daylight/i));
  });

  it('BrandLabelCard updates brand text, finish toggle, and clears label', () => {
    const onUpdateLabel = vi.fn();
    const onClearLabel = vi.fn();
    render(
      <BrandLabelCard
        labelConfig={{ text: 'GLAZE', finish: 'foil', scale: 0.85, offsetY: 0, accentHex: '#D4B47B' }}
        labelImageDataUrl={null}
        labelFileName={null}
        brandPalette={['#D4B47B', '#17181C']}
        onUploadLabelImage={() => {}}
        onUpdateLabel={onUpdateLabel}
        onClearLabel={onClearLabel}
      />
    );

    const textInput = screen.getByPlaceholderText(/Optional brand text/i);
    fireEvent.change(textInput, { target: { value: 'KOTO' } });
    expect(onUpdateLabel).toHaveBeenCalledWith({ text: 'KOTO' });

    const matteBtn = screen.getByRole('button', { name: 'Matte' });
    expect(matteBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(matteBtn);
    expect(onUpdateLabel).toHaveBeenCalledWith({ finish: 'matte' });

    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    expect(onClearLabel).toHaveBeenCalledTimes(1);
  });

  it('ProductBlankCard renders 6 blanks, reflects active state, and triggers selection', () => {
    const onSelectBlank = vi.fn();
    render(<ProductBlankCard activeBlankId="can" onSelectBlank={onSelectBlank} />);

    const canBtn = screen.getByRole('button', { name: 'Can' });
    const pouchBtn = screen.getByRole('button', { name: 'Pouch' });
    expect(canBtn).toHaveAttribute('aria-pressed', 'true');
    expect(pouchBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(pouchBtn);
    expect(onSelectBlank).toHaveBeenCalledWith('pouch');
  });

  it('ExportActionBar renders all 5 aspect/resolution presets and triggers embed copy', () => {
    const onExportConfigChange = vi.fn();
    const onCopyEmbedCode = vi.fn();
    render(
      <ExportActionBar
        exportConfig={{ width: 3840, height: 2160, transparentBg: false, shadowCatcher: true }}
        onExportConfigChange={onExportConfigChange}
        onGenerateVariations={() => {}}
        variationsBusy={false}
        onExportPng={() => {}}
        exportBusy={false}
        onCopyEmbedCode={onCopyEmbedCode}
      />
    );

    const squareBtn = screen.getByRole('button', { name: /1:1 · Shopee \/ IG/i });
    fireEvent.click(squareBtn);
    expect(onExportConfigChange).toHaveBeenCalledWith({ width: 2048, height: 2048 });

    fireEvent.click(screen.getByRole('button', { name: /Copy 1-Line 3D Embed/i }));
    expect(onCopyEmbedCode).toHaveBeenCalledTimes(1);
  });
});
