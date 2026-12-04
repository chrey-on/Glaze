import type { ProviderSettings } from '@glaze/shared';
import { assertSafeLlmBaseUrl } from '../ssrfGuard.js';

export type FetchLike = typeof fetch;

export interface ProviderProbeResult {
  online: boolean;
  models: string[];
  error?: string;
}

export function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export class LlmClient {
  private cachedProbe: { url: string; ts: number; result: ProviderProbeResult } | null = null;

  constructor(
    private readonly fetchFn: FetchLike = fetch,
    private readonly allowPrivateHosts = false
  ) {}

  public async probeProvider(settings: ProviderSettings, force = false): Promise<ProviderProbeResult> {
    let safeUrl: URL;
    try {
      safeUrl = assertSafeLlmBaseUrl(settings.baseUrl, this.allowPrivateHosts);
    } catch (err) {
      return { online: false, models: [], error: err instanceof Error ? err.message : 'Blocked URL' };
    }

    const baseUrl = safeUrl.toString().replace(/\/+$/, '');
    const now = Date.now();
    if (!force && this.cachedProbe && this.cachedProbe.url === baseUrl && now - this.cachedProbe.ts < 10_000) {
      return this.cachedProbe.result;
    }

    try {
      const resp = await this.fetchFn(`${baseUrl}/models`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${settings.apiKey || 'no-key-required'}` },
        signal: AbortSignal.timeout(3000),
      });

      if (!resp.ok) {
        const result: ProviderProbeResult = { online: false, models: [], error: `HTTP ${resp.status}` };
        this.cachedProbe = { url: baseUrl, ts: now, result };
        return result;
      }

      const data = (await resp.json()) as { data?: Array<{ id?: string }> };
      const models = Array.isArray(data.data)
        ? data.data.map((m) => m.id).filter((id): id is string => typeof id === 'string')
        : [];
      const result: ProviderProbeResult = { online: true, models };
      this.cachedProbe = { url: baseUrl, ts: now, result };
      return result;
    } catch (err) {
      const result: ProviderProbeResult = {
        online: false,
        models: [],
        error: err instanceof Error ? err.message : 'Unreachable',
      };
      this.cachedProbe = { url: baseUrl, ts: now, result };
      return result;
    }
  }

  public async resolveModelId(settings: ProviderSettings): Promise<string> {
    if (settings.model && settings.model !== 'auto') return settings.model;
    const probe = await this.probeProvider(settings);
    return probe.models[0] ?? 'gpt-4o-mini';
  }

  public async chatCompletion(
    settings: ProviderSettings,
    messages: Array<{ role: string; content: unknown }>,
    modelOverride?: string,
    temperature = 0.35
  ): Promise<string> {
    const safeUrl = assertSafeLlmBaseUrl(settings.baseUrl, this.allowPrivateHosts);
    const baseUrl = safeUrl.toString().replace(/\/+$/, '');
    const model = modelOverride || (await this.resolveModelId(settings));

    const resp = await this.fetchFn(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey || 'no-key-required'}`,
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!resp.ok) {
      throw new Error(`LLM HTTP ${resp.status}`);
    }

    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('Empty LLM completion');
    return content;
  }
}
