import fs from 'node:fs';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import type { ServerConfig } from './config.js';
import { GlazeStore } from './db/index.js';
import { registerErrorHandler } from './middleware/errors.js';
import { registerRateLimit, type RateLimitOptions } from './middleware/rateLimit.js';
import { registerAuthGuard, registerSecurityHeaders } from './middleware/security.js';
import { registerAssetRoutes } from './routes/assets.js';
import { registerHealthRoutes, type RouteContext } from './routes/health.js';
import { registerJobRoutes } from './routes/jobs.js';
import { registerMaintenanceRoutes } from './routes/maintenance.js';
import { registerRenderRoutes } from './routes/renders.js';
import { registerSceneRoutes } from './routes/scenes.js';
import { registerSettingsRoutes } from './routes/settings.js';
import { registerStageRoutes } from './routes/stage.js';
import { AiDirector, type FetchLike } from './services/ai/aiDirector.js';
import { MAX_UPLOAD_BYTES } from './services/fileSecurity.js';
import { StorageService } from './services/storageService.js';
import { WatchService } from './services/watchService.js';
import { WsHub } from './ws/hub.js';

export interface CreateServerOptions {
  config: ServerConfig;
  fetchImpl?: FetchLike;
  enableWatcher?: boolean;
  enableLogger?: boolean;
  rateLimitOverrides?: RateLimitOptions['tiers'];
}

export async function createServer(options: CreateServerOptions): Promise<{
  app: FastifyInstance;
  store: GlazeStore;
  storage: StorageService;
  hub: WsHub;
  watchService: WatchService;
  aiDirector: AiDirector;
}> {
  const { config } = options;
  const app = Fastify({
    bodyLimit: 10 * 1024 * 1024,
    logger:
      options.enableLogger === false
        ? false
        : {
            level: config.logLevel,
            redact: {
              paths: ['req.headers.authorization', 'req.headers.cookie', '*.apiKey'],
              censor: '[REDACTED]',
            },
          },
  });

  const store = new GlazeStore(config.dbPath, config.secretKeyPath, config.secretKeyEnv);
  const storage = new StorageService(config.uploadsDir, config.rendersDir, config.dbPath, store);
  const aiDirector = new AiDirector(options.fetchImpl, config.allowPrivateLlmHosts);
  const hub = new WsHub(store);
  const watchService = new WatchService(config.watchDir, config.uploadsDir, store, storage, hub);

  registerErrorHandler(app);
  registerSecurityHeaders(app);
  registerAuthGuard(app, config.authToken);
  registerRateLimit(app, { enabled: config.rateLimitEnabled, tiers: options.rateLimitOverrides });

  await app.register(cors, {
    origin: [/^http:\/\/127\.0\.0\.1(:\d+)?$/, /^http:\/\/localhost(:\d+)?$/],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(multipart, {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 4 },
  });

  await app.register(websocket);

  app.get('/ws/jobs', { websocket: true }, (socket) => {
    hub.addClient(socket);
  });

  const ctx: RouteContext = { config, store, storage, aiDirector, hub };
  registerHealthRoutes(app, ctx);
  registerSceneRoutes(app, ctx);
  registerAssetRoutes(app, ctx);
  registerStageRoutes(app, ctx);
  registerJobRoutes(app, ctx);
  registerRenderRoutes(app, ctx);
  registerSettingsRoutes(app, ctx);
  registerMaintenanceRoutes(app, ctx);

  if (fs.existsSync(config.webDistDir)) {
    await app.register(fastifyStatic, {
      root: config.webDistDir,
      prefix: '/',
      wildcard: false,
    });

    app.setNotFoundHandler(async (request, reply) => {
      const pathOnly = request.url.split('?')[0] ?? request.url;
      if (
        pathOnly.startsWith('/api/') ||
        pathOnly.startsWith('/ws/') ||
        pathOnly.startsWith('/assets/')
      ) {
        return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Not found', requestId: request.id } });
      }
      return reply.sendFile('index.html');
    });
  }

  if (options.enableWatcher !== false) {
    watchService.start();
  }

  app.addHook('onClose', async () => {
    await watchService.close();
    hub.close();
    store.close();
  });

  return { app, store, storage, hub, watchService, aiDirector };
}
