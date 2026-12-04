import type { FastifyInstance } from 'fastify';
import type { ServerConfig } from '../config.js';
import type { GlazeStore } from '../db/index.js';
import type { AiDirector } from '../services/ai/aiDirector.js';
import type { StorageService } from '../services/storageService.js';
import type { WsHub } from '../ws/hub.js';

export interface RouteContext {
  config: ServerConfig;
  store: GlazeStore;
  storage: StorageService;
  aiDirector: AiDirector;
  hub: WsHub;
}

export function registerHealthRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/api/health', async () => {
    const settings = ctx.store.settings.getProvider(ctx.config.defaultProvider);
    const [llm, storageStats] = await Promise.all([
      ctx.aiDirector.probeProvider(settings),
      ctx.storage.getStats(),
    ]);

    return {
      ok: true,
      sqlite: 'wal',
      schemaVersion: ctx.store.conn.schemaVersion,
      watchDir: ctx.config.watchDir,
      wsConnections: ctx.hub.connectionCount(),
      uptimeSec: Math.round(process.uptime()),
      memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      storage: storageStats,
      authRequired: Boolean(ctx.config.authToken),
      llm,
    };
  });
}
