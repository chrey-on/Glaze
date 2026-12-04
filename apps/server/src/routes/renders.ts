import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { clampAndNormalizeSceneConfig } from '@glaze/shared';
import { BadRequestError, NotFoundError } from '../middleware/errors.js';
import {
  encodeContentDisposition,
  safeResolveInside,
  validatePngBuffer,
} from '../services/fileSecurity.js';
import type { RouteContext } from './health.js';

const PageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(60),
  offset: z.coerce.number().int().min(0).default(0),
});

const RenderMetaSchema = z.object({
  jobId: z.string().nullable().default(null),
  assetId: z.string().min(1).max(80).default('starter-tumbler'),
  width: z.number().int().min(128).max(3840),
  height: z.number().int().min(128).max(2160),
  transparent: z.boolean().default(false),
  source: z.enum(['export', 'variation', 'watch']).default('export'),
  config: z.unknown(),
});

async function extractRenderInput(request: FastifyRequest): Promise<{
  meta: z.infer<typeof RenderMetaSchema>;
  pngBuffer: Buffer;
}> {
  if (request.isMultipart()) {
    let pngBuffer: Buffer | null = null;
    let rawMeta = '';

    for await (const part of request.parts()) {
      if (part.type === 'file') {
        pngBuffer = await part.toBuffer();
      } else if (part.fieldname === 'metadata') {
        rawMeta = String(part.value ?? '');
      }
    }

    if (!pngBuffer) throw new BadRequestError('Missing PNG file part', 'MISSING_FILE');
    if (!rawMeta) throw new BadRequestError('Missing metadata JSON field', 'MISSING_METADATA');
    let parsedMeta: unknown;
    try {
      parsedMeta = JSON.parse(rawMeta);
    } catch {
      throw new BadRequestError('Invalid metadata JSON', 'INVALID_JSON');
    }
    return { meta: RenderMetaSchema.parse(parsedMeta), pngBuffer };
  }

  const JsonSchema = RenderMetaSchema.extend({ pngDataUrl: z.string().min(32) });
  const parsed = JsonSchema.parse(request.body);
  const match = parsed.pngDataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!match?.[1]) {
    throw new BadRequestError('Expected base64 PNG data URL', 'INVALID_PNG');
  }
  return { meta: parsed, pngBuffer: Buffer.from(match[1], 'base64') };
}

export function registerRenderRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/api/renders', async (request) => {
    const q = PageQuerySchema.parse(request.query);
    const result = ctx.store.renders.list(q.limit, q.offset);
    return { ...result, limit: q.limit, offset: q.offset };
  });

  app.post('/api/renders', async (request, reply) => {
    const { meta, pngBuffer } = await extractRenderInput(request);
    if (!validatePngBuffer(pngBuffer)) {
      throw new BadRequestError('Invalid PNG signature or size', 'INVALID_PNG');
    }

    const id = crypto.randomUUID();
    const filename = `glaze-${id.slice(0, 8)}-${meta.width}x${meta.height}.png`;
    const normalizedConfig = clampAndNormalizeSceneConfig(meta.config);

    const render = await ctx.storage.writeAtomicWithRollback(
      ctx.config.rendersDir,
      filename,
      pngBuffer,
      () =>
        ctx.store.conn.runInTransaction(() => {
          const created = ctx.store.renders.insert({
            id,
            jobId: meta.jobId,
            assetId: meta.assetId,
            filename,
            width: meta.width,
            height: meta.height,
            transparent: meta.transparent,
            config: normalizedConfig,
            critique: null,
            source: meta.source,
          });

          if (meta.jobId) {
            const updatedJob = ctx.store.jobs.update(meta.jobId, {
              status: 'done',
              progress: 100,
              renderId: created.id,
            });
            if (updatedJob) {
              ctx.hub.broadcast({ type: 'job:updated', job: updatedJob });
            }
          }
          return created;
        })
    );

    ctx.hub.broadcast({ type: 'render:created', render });
    void ctx.storage.pruneExcessRenders(ctx.config.maxRenders);
    return reply.code(201).send({ render });
  });

  app.get('/api/renders/:id/file', async (request, reply) => {
    const { id } = request.params as { id: string };
    const render = ctx.store.renders.getById(id);
    if (!render) throw new NotFoundError('Render not found');

    const filePath = safeResolveInside(ctx.config.rendersDir, render.filename);
    if (!fs.existsSync(filePath)) throw new NotFoundError('Render file missing');

    const etag = `"${render.id}"`;
    if (request.headers['if-none-match'] === etag) {
      return reply.code(304).send();
    }

    reply.header('Content-Type', 'image/png');
    reply.header('ETag', etag);
    reply.header('Cache-Control', 'private, max-age=31536000, immutable');
    reply.header('Content-Disposition', encodeContentDisposition(render.filename));
    return reply.send(fs.createReadStream(filePath));
  });

  app.delete('/api/renders/:id', async (request) => {
    const { id } = request.params as { id: string };
    const render = ctx.store.renders.getById(id);
    if (!render) throw new NotFoundError('Render not found');
    ctx.store.renders.delete(id);
    const filePath = safeResolveInside(ctx.config.rendersDir, render.filename);
    await fsp.unlink(filePath).catch(() => undefined);
    return { ok: true };
  });
}
