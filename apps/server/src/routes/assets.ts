import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { BadRequestError, NotFoundError } from '../middleware/errors.js';
import {
  ALLOWED_ASSET_EXTENSIONS,
  encodeContentDisposition,
  safeResolveInside,
  sanitizeDisplayName,
  sha256Hex,
  validateAssetBuffer,
} from '../services/fileSecurity.js';
import type { RouteContext } from './health.js';

const PageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export function registerAssetRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/api/assets', async (request) => {
    const q = PageQuerySchema.parse(request.query);
    const result = ctx.store.assets.list(q.limit, q.offset);
    return { ...result, limit: q.limit, offset: q.offset };
  });

  app.post('/api/assets', async (request, reply) => {
    const file = await request.file();
    if (!file) {
      throw new BadRequestError('No multipart file provided', 'MISSING_FILE');
    }

    const ext = path.extname(file.filename).toLowerCase();
    if (!ALLOWED_ASSET_EXTENSIONS.has(ext)) {
      throw new BadRequestError('Only .glb, .obj, or .zip bundles are supported', 'UNSUPPORTED_FORMAT');
    }

    const buf = await file.toBuffer();
    const check = validateAssetBuffer(ext, buf);
    if (!check.valid) {
      throw new BadRequestError(check.reason ?? 'Invalid asset file', 'INVALID_ASSET');
    }

    const id = crypto.randomUUID();
    const storedName = `${id}${ext}`;
    const originalName = sanitizeDisplayName(file.filename);
    const hash = sha256Hex(buf);
    const format = ext.slice(1) as 'glb' | 'obj' | 'zip';

    const asset = await ctx.storage.writeAtomicWithRollback(
      ctx.config.uploadsDir,
      storedName,
      buf,
      () =>
        ctx.store.assets.insert({
          id,
          originalName,
          storedName,
          format,
          sizeBytes: buf.length,
          slots: ['all'],
          source: 'upload',
          sha256: hash,
        })
    );

    return reply.code(201).send({ asset });
  });

  app.get('/api/assets/:id/file', async (request, reply) => {
    const { id } = request.params as { id: string };
    const row = ctx.store.assets.getRow(id);
    if (!row || row.format === 'starter') {
      throw new NotFoundError('Asset not found');
    }

    const filePath = safeResolveInside(ctx.config.uploadsDir, row.storedName);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundError('Asset file missing on disk');
    }

    const etag = `"${row.sha256 ?? row.id}"`;
    if (request.headers['if-none-match'] === etag) {
      return reply.code(304).send();
    }

    const mime =
      row.format === 'glb'
        ? 'model/gltf-binary'
        : row.format === 'zip'
          ? 'application/zip'
          : 'text/plain; charset=utf-8';
    reply.header('Content-Type', mime);
    reply.header('ETag', etag);
    reply.header('Cache-Control', 'private, max-age=31536000, immutable');
    reply.header('Content-Disposition', encodeContentDisposition(row.originalName));
    return reply.send(fs.createReadStream(filePath));
  });

  app.delete('/api/assets/:id', async (request) => {
    const { id } = request.params as { id: string };
    const row = ctx.store.assets.getRow(id);
    if (!row) throw new NotFoundError('Asset not found');
    ctx.store.assets.delete(id);
    if (row.format !== 'starter') {
      const filePath = safeResolveInside(ctx.config.uploadsDir, row.storedName);
      await fsp.unlink(filePath).catch(() => undefined);
    }
    return { ok: true };
  });
}
