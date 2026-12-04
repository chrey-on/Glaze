import type {
  CritiqueRequest,
  CritiqueResult,
  JobRecord,
  ProviderSettings,
  ProviderSettingsPublic,
  RenderRecord,
  SceneConfig,
  StageRequest,
  StageResponse,
  VariationBatchRequest,
} from '@glaze/shared';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId?: string,
    public readonly retryAfterSec?: number
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

const AUTH_STORAGE_KEY = 'glaze_auth_token';

export function getStoredAuthToken(): string {
  try {
    return sessionStorage.getItem(AUTH_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token: string): void {
  try {
    if (token.trim()) sessionStorage.setItem(AUTH_STORAGE_KEY, token.trim());
    else sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredAuthToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(url, { ...init, headers });
  if (!resp.ok) {
    const retryAfter = resp.headers.get('Retry-After');
    const retryAfterSec = retryAfter ? Number(retryAfter) : undefined;
    let code = `HTTP_${resp.status}`;
    let message = resp.statusText || 'Request failed';
    let requestId = resp.headers.get('x-request-id') ?? undefined;

    try {
      const body = (await resp.json()) as {
        error?: { code?: string; message?: string; requestId?: string };
      };
      if (body.error) {
        code = body.error.code ?? code;
        message = body.error.message ?? message;
        requestId = body.error.requestId ?? requestId;
      }
    } catch {
      // non-JSON error body
    }

    throw new ApiClientError(resp.status, code, message, requestId, retryAfterSec);
  }

  return (await resp.json()) as T;
}

export const apiClient = {
  getHealth: () =>
    requestJson<{ ok: boolean; llm?: { online?: boolean }; watchDir?: string }>('/api/health'),

  getActiveScene: () => requestJson<{ assetId: string; config: SceneConfig }>('/api/scene/active'),

  saveActiveScene: (assetId: string, config: SceneConfig) =>
    requestJson<{ ok: boolean }>('/api/scene/active', {
      method: 'PUT',
      body: JSON.stringify({ assetId, config }),
    }),

  uploadAsset: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return requestJson<{ asset: { id: string } }>('/api/assets', { method: 'POST', body: form });
  },

  fetchAssetBuffer: async (url: string) => {
    const token = getStoredAuthToken();
    const resp = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!resp.ok) throw new ApiClientError(resp.status, 'ASSET_FETCH_FAILED', 'Failed to fetch asset');
    return resp.arrayBuffer();
  },

  stageScene: (payload: StageRequest, signal?: AbortSignal) =>
    requestJson<StageResponse>('/api/stage', {
      method: 'POST',
      signal,
      body: JSON.stringify(payload),
    }),

  listJobs: () => requestJson<{ jobs: JobRecord[] }>('/api/jobs'),

  createVariationBatch: (payload: VariationBatchRequest) =>
    requestJson<{ batchId: string; jobs: JobRecord[] }>('/api/jobs/variations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelJob: (jobId: string) =>
    requestJson<{ job: JobRecord }>(`/api/jobs/${jobId}/cancel`, { method: 'POST' }),

  patchJob: (jobId: string, patch: { status?: string; progress?: number; error?: string | null }) =>
    requestJson<{ job: JobRecord }>(`/api/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  listRenders: () => requestJson<{ renders: RenderRecord[] }>('/api/renders'),

  uploadRenderBlob: (
    blob: Blob,
    metadata: {
      jobId: string | null;
      assetId: string;
      width: number;
      height: number;
      transparent: boolean;
      source: 'export' | 'variation' | 'watch';
      config: SceneConfig;
    }
  ) => {
    const form = new FormData();
    form.append('metadata', JSON.stringify(metadata));
    form.append('file', blob, `render-${metadata.width}x${metadata.height}.png`);
    return requestJson<{ render: RenderRecord }>('/api/renders', {
      method: 'POST',
      body: form,
    });
  },

  deleteRender: (renderId: string) =>
    requestJson<{ ok: boolean }>(`/api/renders/${renderId}`, { method: 'DELETE' }),

  runCritique: (payload: CritiqueRequest) =>
    requestJson<CritiqueResult>('/api/critique', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSettings: () =>
    requestJson<{ settings: ProviderSettingsPublic; watchDir: string }>('/api/settings'),

  saveSettings: (next: ProviderSettings) =>
    requestJson<{ settings: ProviderSettingsPublic }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(next),
    }),

  testSettings: () =>
    requestJson<{ online: boolean; models: string[]; error?: string }>('/api/settings/test', {
      method: 'POST',
    }),
};
