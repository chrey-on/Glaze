import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, apiClient, setStoredAuthToken } from '../api/apiClient.js';
import { DEFAULT_SCENE_CONFIG } from '@glaze/shared';

describe('apiClient', () => {
  afterEach(() => {
    setStoredAuthToken('');
    vi.restoreAllMocks();
  });

  it('attaches Bearer token when stored and parses 429 Retry-After error envelopes', async () => {
    setStoredAuthToken('lan-secret-token');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'RATE_LIMITED', message: 'Slow down', requestId: 'req-42' },
        }),
        {
          status: 429,
          headers: { 'Retry-After': '15', 'x-request-id': 'req-42' },
        }
      )
    );

    await expect(
      apiClient.stageScene({
        prompt: 'test',
        brandPalette: [],
        slots: ['Body'],
      })
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 429,
      code: 'RATE_LIMITED',
      retryAfterSec: 15,
      requestId: 'req-42',
    } satisfies Partial<ApiClientError>);

    const callInit = fetchSpy.mock.calls[0]?.[1];
    const headers = callInit?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer lan-secret-token');
  });

  it('uploads 4K PNG blobs via binary FormData', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ render: { id: 'r1' } }), { status: 201 })
    );

    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
    await apiClient.uploadRenderBlob(blob, {
      jobId: null,
      assetId: 'starter-tumbler',
      width: 3840,
      height: 2160,
      transparent: false,
      source: 'export',
      config: DEFAULT_SCENE_CONFIG,
    });

    const body = fetchSpy.mock.calls[0]?.[1]?.body;
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get('file')).toBeTruthy();
    expect(String(form.get('metadata'))).toContain('3840');
  });
});
