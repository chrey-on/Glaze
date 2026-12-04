import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, FolderOpen, X, XCircle } from 'lucide-react';
import type { ProviderSettings, ProviderSettingsPublic, SceneConfig } from '@glaze/shared';
import { getStoredAuthToken, setStoredAuthToken } from '../api/apiClient.js';
import { attachDialogLightDismissFallback, closeTopLayerDialog } from '../utils/platformEnhancements.js';
import { SceneJsonSection } from './SceneJsonSection.js';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  settings: ProviderSettingsPublic;
  watchDir: string;
  activeConfig: SceneConfig;
  onSaveSettings: (next: ProviderSettings) => Promise<void>;
  onTestConnection: () => Promise<{ online: boolean; models: string[]; error?: string }>;
  onImportSceneJson: (raw: string) => void;
}

export function SettingsDialog({
  open,
  onClose,
  settings,
  watchDir,
  activeConfig,
  onSaveSettings,
  onTestConnection,
  onImportSceneJson,
}: SettingsDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl);
  const [apiKey, setApiKey] = useState(settings.apiKeyMasked);
  const [model, setModel] = useState(settings.model);
  const [visionModel, setVisionModel] = useState(settings.visionModel);
  const [lanToken, setLanToken] = useState(() => getStoredAuthToken());
  const [probeState, setProbeState] = useState<{ online: boolean; models: string[]; error?: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBaseUrl(settings.baseUrl);
    setApiKey(settings.apiKeyMasked);
    setModel(settings.model);
    setVisionModel(settings.visionModel);
  }, [settings]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) void closeTopLayerDialog(dialog);
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (e: Event) => { e.preventDefault(); void closeTopLayerDialog(dialog).then(onClose); };
    const onDialogClose = () => { dialog.returnValue = ''; onClose(); };
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', onDialogClose);
    const detach = attachDialogLightDismissFallback(dialog, () => void closeTopLayerDialog(dialog).then(onClose));
    return () => { dialog.removeEventListener('cancel', onCancel); dialog.removeEventListener('close', onDialogClose); detach(); };
  }, [onClose]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      setStoredAuthToken(lanToken);
      await onSaveSettings({ baseUrl, apiKey, model, visionModel });
      if (dialogRef.current) await closeTopLayerDialog(dialogRef.current);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setProbeState(null);
    setStoredAuthToken(lanToken);
    await onSaveSettings({ baseUrl, apiKey, model, visionModel });
    setProbeState(await onTestConnection());
  };

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} {...({ closedby: 'any' } as Record<string, string>)} className="studio-dialog">
      <div className="flex items-center justify-between border-b border-[var(--studio-border)] px-5 py-3.5">
        <h1 id={titleId} className="m-0 text-base font-semibold text-[var(--studio-ink)]">Studio Settings & AI Provider</h1>
        <button type="button" aria-label="Close settings" onClick={() => { if (dialogRef.current) void closeTopLayerDialog(dialogRef.current); }} className="studio-toolbar-btn">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="overflow-y-auto px-5 py-4 space-y-4">
        <form id="settings-form" onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div>
            <label htmlFor="llm-base-url" className="block text-xs font-medium text-[var(--studio-ink-muted)] mb-1">OpenAI-Compatible Endpoint (FreeLLMAPI / OmniRoute)</label>
            <input id="llm-base-url" type="url" required autoFocus value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] px-3 py-2 text-sm text-[var(--studio-ink)]" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="llm-api-key" className="block text-xs font-medium text-[var(--studio-ink-muted)] mb-1">API Key (AES-256-GCM Encrypted)</label>
              <input id="llm-api-key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] px-3 py-2 text-sm text-[var(--studio-ink)]" />
            </div>
            <div>
              <label htmlFor="llm-model" className="block text-xs font-medium text-[var(--studio-ink-muted)] mb-1">Scene Director Model ID</label>
              <input id="llm-model" type="text" required value={model} onChange={(e) => setModel(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] px-3 py-2 text-sm text-[var(--studio-ink)]" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="llm-vision-model" className="block text-xs font-medium text-[var(--studio-ink-muted)] mb-1">Optional Vision Critique Model</label>
              <input id="llm-vision-model" type="text" placeholder="Blank = deterministic" value={visionModel} onChange={(e) => setVisionModel(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] px-3 py-2 text-sm text-[var(--studio-ink)]" />
            </div>
            <div>
              <label htmlFor="lan-auth-token" className="block text-xs font-medium text-[var(--studio-ink-muted)] mb-1">Optional LAN Server Token</label>
              <input id="lan-auth-token" type="password" placeholder="Only for non-loopback" value={lanToken} onChange={(e) => setLanToken(e.target.value)} className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] px-3 py-2 text-sm text-[var(--studio-ink)]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button type="button" onClick={() => void handleTest()} className="secondary-cta px-3 text-xs">Test Connection</button>
            <button type="submit" aria-disabled={saving} className="gold-cta px-4 text-xs">{saving ? 'Saving...' : 'Save Settings'}</button>
          </div>
          {probeState && (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-void)] px-3 py-2 text-xs">
              {probeState.online ? (
                <><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" /><span>Connected ({probeState.models.length} models)</span></>
              ) : (
                <><XCircle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" /><span>Offline ({probeState.error}) — fallback active</span></>
              )}
            </div>
          )}
        </form>
        <div className="border-t border-[var(--studio-border)] pt-3">
          <div className="flex items-center gap-2 text-xs text-[var(--studio-ink-muted)] mb-1">
            <FolderOpen className="h-3.5 w-3.5 text-[var(--studio-gold)]" aria-hidden="true" />
            <span>Watched Drop Folder</span>
          </div>
          <code className="block rounded bg-[var(--studio-void)] px-2.5 py-1.5 text-xs text-[var(--studio-ink)] border border-[var(--studio-border)]">{watchDir}</code>
        </div>
        <SceneJsonSection activeConfig={activeConfig} onImportSceneJson={onImportSceneJson} />
      </div>
    </dialog>
  );
}
