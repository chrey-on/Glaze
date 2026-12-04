import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from '../app.js';
import { loadServerConfig } from '../config.js';

describe('Fastify REST routes', () => {
  let tmpDir = '';

  afterEach(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
      tmpDir = '';
    }
  });

  it('serves health, binary multipart PNG upload, ETag 304, job state 409, and maintenance prune', async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'glaze-routes-'));
    const config = loadServerConfig({
      dataDir: tmpDir,
      uploadsDir: path.join(tmpDir, 'uploads'),
      rendersDir: path.join(tmpDir, 'renders'),
      watchDir: path.join(tmpDir, 'watch'),
      dbPath: ':memory:',
      webDistDir: path.join(tmpDir, 'no-dist'),
      maxRenders: 10,
    });

    const offlineFetch = async () => {
      throw new Error('offline');
    };

    const { app } = await createServer({
      config,
      fetchImpl: offlineFetch as typeof fetch,
      enableWatcher: false,
      enableLogger: false,
    });

    try {
      const health = await app.inject({ method: 'GET', url: '/api/health' });
      expect(health.statusCode).toBe(200);
      expect(health.json().schemaVersion).toBe(2);
      expect(health.json().storage).toBeDefined();

      const stage = await app.inject({
        method: 'POST',
        url: '/api/stage',
        payload: { prompt: 'warm gold rim light', brandPalette: [], slots: ['Body', 'Accent Rim'] },
      });
      expect(stage.statusCode).toBe(200);

      // 4 Variations batch + cancel + illegal transition 409
      const batch = await app.inject({
        method: 'POST',
        url: '/api/jobs/variations',
        payload: { prompt: 'luxury tumbler', assetId: 'starter-tumbler' },
      });
      expect(batch.statusCode).toBe(201);
      const firstJobId = batch.json().jobs[0].id as string;

      const cancel = await app.inject({ method: 'POST', url: `/api/jobs/${firstJobId}/cancel` });
      expect(cancel.statusCode).toBe(200);

      const illegal = await app.inject({
        method: 'PATCH',
        url: `/api/jobs/${firstJobId}`,
        payload: { status: 'done', progress: 100 },
      });
      expect(illegal.statusCode).toBe(409);
      expect(illegal.json().error.code).toBe('INVALID_JOB_TRANSITION');

      // Binary multipart/form-data PNG render upload
      const fakePng = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        Buffer.alloc(32, 7),
      ]);
      const boundary = '----glazeTestBoundary';
      const metaJson = JSON.stringify({
        assetId: 'starter-tumbler',
        width: 3840,
        height: 2160,
        transparent: false,
        source: 'export',
        config: stage.json().config,
      });
      const multipartBody = Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="metadata"\r\n\r\n${metaJson}\r\n`),
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="render.png"\r\nContent-Type: image/png\r\n\r\n`),
        fakePng,
        Buffer.from(`\r\n--${boundary}--\r\n`),
      ]);

      const renderRes = await app.inject({
        method: 'POST',
        url: '/api/renders',
        headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
        payload: multipartBody,
      });
      expect(renderRes.statusCode).toBe(201);
      const renderId = renderRes.json().render.id as string;

      // File download + ETag 304
      const fileRes = await app.inject({ method: 'GET', url: `/api/renders/${renderId}/file` });
      expect(fileRes.statusCode).toBe(200);
      expect(fileRes.headers['content-type']).toBe('image/png');
      const etag = fileRes.headers.etag as string;
      expect(etag).toBeDefined();

      const notModified = await app.inject({
        method: 'GET',
        url: `/api/renders/${renderId}/file`,
        headers: { 'if-none-match': etag },
      });
      expect(notModified.statusCode).toBe(304);

      // Maintenance prune
      const prune = await app.inject({ method: 'POST', url: '/api/maintenance/prune' });
      expect(prune.statusCode).toBe(200);
      expect(prune.json().ok).toBe(true);
    } finally {
      await app.close();
    }
  });
});
