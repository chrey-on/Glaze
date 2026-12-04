import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { VariationBatchRequestSchema } from '@glaze/shared';
import { NotFoundError } from '../middleware/errors.js';
import type { RouteContext } from './health.js';

const PageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(40),
  offset: z.coerce.number().int().min(0).default(0),
});

const PatchJobSchema = z.object({
  status: z.enum(['queued', 'staging', 'rendering', 'done', 'failed', 'cancelled']).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  renderId: z.string().nullable().optional(),
  error: z.string().nullable().optional(),
});

export function registerJobRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/api/jobs', async (request) => {
    const q = PageQuerySchema.parse(request.query);
    const result = ctx.store.jobs.list(q.limit, q.offset);
    return { ...result, limit: q.limit, offset: q.offset };
  });

  app.post('/api/jobs/variations', async (request, reply) => {
    const parsed = VariationBatchRequestSchema.parse(request.body);
    const batchId = crypto.randomUUID();
    const baseConfig = parsed.baseConfig ?? ctx.store.scenes.getActive().config;
    const settings = ctx.store.settings.getProvider(ctx.config.defaultProvider);

    const staged = await ctx.aiDirector.generateVariationConfigs(
      parsed.prompt,
      parsed.brandPalette,
      parsed.slots,
      baseConfig,
      settings
    );

    const jobs = ctx.store.conn.runInTransaction(() =>
      staged.map((item) =>
        ctx.store.jobs.insert({
          id: crypto.randomUUID(),
          batchId,
          type: 'variation',
          status: 'rendering',
          progress: 25,
          assetId: parsed.assetId,
          variationIndex: item.index,
          label: item.label,
          config: item.config,
        })
      )
    );

    for (const job of jobs) {
      ctx.hub.broadcast({ type: 'job:updated', job });
    }

    return reply.code(201).send({ batchId, jobs });
  });

  app.patch('/api/jobs/:id', async (request) => {
    const { id } = request.params as { id: string };
    const parsed = PatchJobSchema.parse(request.body);
    const updated = ctx.store.jobs.update(id, parsed);
    if (!updated) throw new NotFoundError('Job not found');
    ctx.hub.broadcast({ type: 'job:updated', job: updated });
    return { job: updated };
  });

  app.post('/api/jobs/:id/cancel', async (request) => {
    const { id } = request.params as { id: string };
    const updated = ctx.store.jobs.update(id, { status: 'cancelled', progress: 0 });
    if (!updated) throw new NotFoundError('Job not found');
    ctx.hub.broadcast({ type: 'job:updated', job: updated });
    return { job: updated };
  });
}
