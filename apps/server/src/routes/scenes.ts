import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { SceneConfigSchema } from '@glaze/shared';
import type { RouteContext } from './health.js';

const ActiveSceneBodySchema = z.object({
  assetId: z.string().min(1).max(80),
  config: SceneConfigSchema,
});

export function registerSceneRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/api/scene/active', async () => {
    return ctx.store.scenes.getActive();
  });

  app.put('/api/scene/active', async (request) => {
    const parsed = ActiveSceneBodySchema.parse(request.body);
    ctx.store.scenes.saveActive(parsed.assetId, parsed.config);
    return { ok: true };
  });
}
