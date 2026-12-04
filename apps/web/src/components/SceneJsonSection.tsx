import { useState } from 'react';
import type { SceneConfig } from '@glaze/shared';

interface SceneJsonSectionProps {
  activeConfig: SceneConfig;
  onImportSceneJson: (raw: string) => void;
}

export function SceneJsonSection({ activeConfig, onImportSceneJson }: SceneJsonSectionProps) {
  const [jsonInput, setJsonInput] = useState('');

  const handleCopyJson = async () => {
    const text = JSON.stringify(activeConfig, null, 2);
    setJsonInput(text);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard optional
    }
  };

  return (
    <div className="border-t border-[var(--studio-border)] pt-3 space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor="scene-json-box" className="text-xs font-medium text-[var(--studio-ink-muted)]">
          SceneConfig JSON (Import / Export)
        </label>
        <button type="button" onClick={() => void handleCopyJson()} className="secondary-cta px-2.5 text-xs">
          Load & Copy Active JSON
        </button>
      </div>
      <textarea
        id="scene-json-box"
        rows={4}
        value={jsonInput}
        onChange={(e) => setJsonInput(e.target.value)}
        placeholder="Paste SceneConfig JSON here to apply..."
        className="prompt-textarea font-mono text-xs"
      />
      {jsonInput.trim().length > 0 && (
        <button type="button" onClick={() => onImportSceneJson(jsonInput)} className="secondary-cta px-3 text-xs">
          Apply Scene JSON
        </button>
      )}
    </div>
  );
}
