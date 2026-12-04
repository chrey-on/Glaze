import type { FastifyInstance } from 'fastify';
import { RateLimitError } from './errors.js';

export interface RateLimitTier {
  windowMs: number;
  max: number;
}

export interface RateLimitOptions {
  enabled: boolean;
  tiers?: Partial<Record<'stage' | 'variations' | 'uploads' | 'default', RateLimitTier>>;
}

const DEFAULT_TIERS: Record<'stage' | 'variations' | 'uploads' | 'default', RateLimitTier> = {
  stage: { windowMs: 60_000, max: 30 },
  variations: { windowMs: 60_000, max: 12 },
  uploads: { windowMs: 60_000, max: 30 },
  default: { windowMs: 60_000, max: 300 },
};

function classifyTier(method: string, urlPath: string): keyof typeof DEFAULT_TIERS {
  if (method === 'POST' && urlPath === '/api/stage') return 'stage';
  if (method === 'POST' && urlPath === '/api/jobs/variations') return 'variations';
  if (method === 'POST' && (urlPath === '/api/assets' || urlPath === '/api/renders')) return 'uploads';
  return 'default';
}

export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): void {
  if (!options.enabled) return;

  const tiers = {
    stage: options.tiers?.stage ?? DEFAULT_TIERS.stage,
    variations: options.tiers?.variations ?? DEFAULT_TIERS.variations,
    uploads: options.tiers?.uploads ?? DEFAULT_TIERS.uploads,
    default: options.tiers?.default ?? DEFAULT_TIERS.default,
  };

  const buckets = new Map<string, number[]>();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, stamps] of buckets.entries()) {
      const fresh = stamps.filter((t) => now - t < 120_000);
      if (fresh.length === 0) buckets.delete(key);
      else buckets.set(key, fresh);
    }
  }, 60_000);
  cleanup.unref();

  app.addHook('onClose', async () => {
    clearInterval(cleanup);
    buckets.clear();
  });

  app.addHook('onRequest', async (request, reply) => {
    const urlPath = request.url.split('?')[0] ?? request.url;
    if (!urlPath.startsWith('/api/') || urlPath === '/api/health') return;

    const tierKey = classifyTier(request.method, urlPath);
    const tier = tiers[tierKey];
    const key = `${request.ip}:${tierKey}`;
    const now = Date.now();

    const existing = (buckets.get(key) ?? []).filter((t) => now - t < tier.windowMs);
    if (existing.length >= tier.max) {
      const oldest = existing[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((tier.windowMs - (now - oldest)) / 1000));
      throw new RateLimitError(retryAfterSec);
    }

    existing.push(now);
    buckets.set(key, existing);
    reply.header('X-RateLimit-Remaining', String(Math.max(0, tier.max - existing.length)));
  });
}
