import type { FastifyInstance } from 'fastify';
import { CritiqueRequestSchema, StageRequestSchema } from '@glaze/shared';
import type { RouteContext } from './health.js';

export function registerStageRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.post('/api/stage', async (request) => {
    const parsed = StageRequestSchema.parse(request.body);
    const settings = ctx.store.settings.getProvider(ctx.config.defaultProvider);
    return ctx.aiDirector.stageScene(parsed, settings);
  });

  app.post('/api/critique', async (request) => {
    const parsed = CritiqueRequestSchema.parse(request.body);
    const settings = ctx.store.settings.getProvider(ctx.config.defaultProvider);
    return ctx.aiDirector.critiqueRender(parsed, settings);
  });
}
