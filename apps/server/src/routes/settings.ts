import type { FastifyInstance } from 'fastify';
import {
  ProviderSettingsSchema,
  type ProviderSettings,
  type ProviderSettingsPublic,
} from '@glaze/shared';
import { assertSafeLlmBaseUrl } from '../services/ssrfGuard.js';
import type { RouteContext } from './health.js';

function maskSettings(s: ProviderSettings): ProviderSettingsPublic {
  const hasApiKey = Boolean(s.apiKey && s.apiKey !== 'no-key-required');
  const apiKeyMasked = !s.apiKey
    ? ''
    : s.apiKey === 'no-key-required'
      ? 'no-key-required'
      : `••••${s.apiKey.slice(-4)}`;
  return {
    baseUrl: s.baseUrl,
    apiKey: apiKeyMasked,
    model: s.model,
    visionModel: s.visionModel,
    hasApiKey,
    apiKeyMasked,
  };
}

export function registerSettingsRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/api/settings', async () => {
    const current = ctx.store.settings.getProvider(ctx.config.defaultProvider);
    return { settings: maskSettings(current), watchDir: ctx.config.watchDir };
  });

  app.put('/api/settings', async (request) => {
    const parsed = ProviderSettingsSchema.parse(request.body);
    assertSafeLlmBaseUrl(parsed.baseUrl, ctx.config.allowPrivateLlmHosts);

    const existing = ctx.store.settings.getProvider(ctx.config.defaultProvider);
    const incomingKey = parsed.apiKey;
    const resolvedKey =
      incomingKey.startsWith('••••') ? existing.apiKey : incomingKey || 'no-key-required';

    const next: ProviderSettings = {
      baseUrl: parsed.baseUrl,
      apiKey: resolvedKey,
      model: parsed.model,
      visionModel: parsed.visionModel,
    };
    ctx.store.settings.saveProvider(next);
    return { settings: maskSettings(next) };
  });

  app.post('/api/settings/test', async () => {
    const current = ctx.store.settings.getProvider(ctx.config.defaultProvider);
    return ctx.aiDirector.probeProvider(current, true);
  });
}
