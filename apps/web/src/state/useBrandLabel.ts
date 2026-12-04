import { useCallback, useRef, useState } from 'react';
import {
  DEFAULT_LABEL_CONFIG,
  clampAndNormalizeSceneConfig,
  type LabelConfig,
  type SceneConfig,
} from '@glaze/shared';
import type { StudioEngine } from '../engine/StudioEngine.js';
import { extractBrandPaletteFromDataUrl } from '../utils/brandDna.js';

const MAX_LABEL_BYTES = 4 * 1024 * 1024;
const ALLOWED_EXT_RE = /\.(png|svg|jpe?g|webp)$/i;
const ALLOWED_MIME = new Set(['image/png', 'image/svg+xml', 'image/jpeg', 'image/webp']);

export function useBrandLabel(params: {
  engineRef: React.RefObject<StudioEngine | null>;
  configRef: React.RefObject<SceneConfig>;
  commitConfig: (next: SceneConfig, updateCamera?: boolean) => void;
  pushToast: (kind: 'info' | 'success' | 'error', msg: string) => void;
}) {
  const { engineRef, configRef, commitConfig, pushToast } = params;

  const [brandPalette, setBrandPaletteState] = useState<string[]>([]);
  const brandPaletteRef = useRef<string[]>([]);
  const [labelImageDataUrl, setLabelImageDataUrl] = useState<string | null>(null);
  const [labelFileName, setLabelFileName] = useState<string | null>(null);
  const uploadSeqRef = useRef(0);

  const setBrandPalette = useCallback((colors: string[]) => {
    const next = colors.slice(0, 6);
    brandPaletteRef.current = next;
    setBrandPaletteState(next);
  }, []);

  const handleUpdateLabel = useCallback(
    (patch: Partial<LabelConfig>) => {
      const base = configRef.current;
      const merged: LabelConfig = {
        ...(base.label ?? DEFAULT_LABEL_CONFIG),
        ...patch,
      };
      commitConfig(clampAndNormalizeSceneConfig({ ...base, label: merged }, base));
    },
    [commitConfig, configRef]
  );

  const handleUploadLabelImage = useCallback(
    (file: File) => {
      if (!ALLOWED_MIME.has(file.type) && !ALLOWED_EXT_RE.test(file.name)) {
        pushToast('error', 'Use PNG, SVG, JPG, or WebP for 2D labels');
        return;
      }
      if (file.size > MAX_LABEL_BYTES) {
        pushToast('error', 'Label image must be 4 MB or smaller');
        return;
      }

      const seq = ++uploadSeqRef.current;
      const reader = new FileReader();
      reader.onload = async () => {
        if (seq !== uploadSeqRef.current) return;
        const dataUrl = typeof reader.result === 'string' ? reader.result : null;
        if (!dataUrl) {
          pushToast('error', 'Could not read label image');
          return;
        }

        setLabelImageDataUrl(dataUrl);
        setLabelFileName(file.name);
        engineRef.current?.setLabelArtwork(dataUrl);

        const extracted = await extractBrandPaletteFromDataUrl(dataUrl, 4);
        if (seq !== uploadSeqRef.current) return;

        if (extracted.length > 0) {
          setBrandPalette(extracted);
        }

        const base = configRef.current;
        const currentLabel = base.label ?? DEFAULT_LABEL_CONFIG;
        const nextLabel: LabelConfig = {
          ...currentLabel,
          accentHex: extracted[0] ?? currentLabel.accentHex,
        };
        commitConfig(clampAndNormalizeSceneConfig({ ...base, label: nextLabel }, base));

        pushToast(
          'success',
          extracted.length > 0
            ? `Applied label & extracted ${extracted.length} brand colors`
            : `Applied label ${file.name}`
        );
      };
      reader.onerror = () => {
        if (seq === uploadSeqRef.current) pushToast('error', 'Failed to read label image');
      };
      reader.readAsDataURL(file);
    },
    [commitConfig, configRef, engineRef, pushToast, setBrandPalette]
  );

  const handleClearLabel = useCallback(() => {
    uploadSeqRef.current += 1;
    setLabelImageDataUrl(null);
    setLabelFileName(null);
    engineRef.current?.setLabelArtwork(null);

    const base = configRef.current;
    const nextLabel: LabelConfig = { ...(base.label ?? DEFAULT_LABEL_CONFIG), text: '' };
    commitConfig(clampAndNormalizeSceneConfig({ ...base, label: nextLabel }, base));
    pushToast('info', 'Cleared 2D label wrap');
  }, [commitConfig, configRef, engineRef, pushToast]);

  return {
    brandPalette,
    brandPaletteRef,
    setBrandPalette,
    labelImageDataUrl,
    labelFileName,
    handleUploadLabelImage,
    handleUpdateLabel,
    handleClearLabel,
  };
}
