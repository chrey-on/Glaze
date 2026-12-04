import type { FastifyInstance } from 'fastify';
import type { RouteContext } from './health.js';

export function registerMaintenanceRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.post('/api/maintenance/prune', async () => {
    const prunedRenders = await ctx.storage.pruneExcessRenders(ctx.config.maxRenders);
    const removedOrphans = await ctx.storage.cleanOrphanFiles();
    ctx.store.conn.checkpointWal();
    const storage = await ctx.storage.getStats();

    return {
      ok: true,
      prunedRenders,
      removedOrphans,
      storage,
    };
  });
}
