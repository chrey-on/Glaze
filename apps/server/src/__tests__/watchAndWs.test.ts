import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from '../app.js';
import { loadServerConfig } from '../config.js';

describe('WatchService SHA-256 deduplication & WebSocket /ws/jobs', () => {
  let tmpDir = '';

  afterEach(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
      tmpDir = '';
    }
  });

  it('deduplicates identical watched GLBs via SHA-256 and replays queued jobs on WebSocket connect', async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'glaze-watch-'));
    const config = loadServerConfig({
      dataDir: tmpDir,
      uploadsDir: path.join(tmpDir, 'uploads'),
      rendersDir: path.join(tmpDir, 'renders'),
      watchDir: path.join(tmpDir, 'watch'),
      dbPath: ':memory:',
      webDistDir: path.join(tmpDir, 'no-dist'),
    });

    const { app, watchService, store } = await createServer({
      config,
      enableWatcher: false,
      enableLogger: false,
    });

    try {
      const glb1 = path.join(config.watchDir, 'first.glb');
      const glb2 = path.join(config.watchDir, 'duplicate.glb');
      const badFile = path.join(config.watchDir, 'bad.glb');

      const jsonChunk = Buffer.from('{"asset":{"version":"2.0"}} ', 'utf8');
      const validBuf = Buffer.alloc(20 + jsonChunk.length);
      validBuf.writeUInt32LE(0x46546c67, 0);
      validBuf.writeUInt32LE(2, 4);
      validBuf.writeUInt32LE(validBuf.length, 8);
      validBuf.writeUInt32LE(jsonChunk.length, 12);
      validBuf.writeUInt32LE(0x4e4f534a, 16);
      jsonChunk.copy(validBuf, 20);
      await fs.writeFile(glb1, validBuf);
      await fs.writeFile(glb2, validBuf);
      await fs.writeFile(badFile, Buffer.from('corrupt'));

      expect(await watchService.handleNewFile(badFile)).toBe(false);
      expect(await watchService.handleNewFile(glb1)).toBe(true);
      expect(await watchService.handleNewFile(glb2)).toBe(true);

      // Should only store 1 deduplicated asset, with 2 queued watch jobs
      const listed = store.assets.list(10, 0);
      expect(listed.total).toBe(1);
      expect(store.jobs.listQueuedWatch()).toHaveLength(2);

      // Connect real WebSocket via Fastify listen on ephemeral port
      await app.listen({ port: 0, host: '127.0.0.1' });
      const addr = app.server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;

      const received: string[] = [];
      await new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/jobs`);
        const timer = setTimeout(() => {
          ws.close();
          reject(new Error('WS timeout'));
        }, 5000);

        ws.onmessage = (ev) => {
          received.push(String(ev.data));
          if (received.length >= 2) {
            clearTimeout(timer);
            ws.close();
            resolve();
          }
        };
        ws.onerror = (e) => {
          clearTimeout(timer);
          reject(e);
        };
      });

      expect(received.length).toBe(2);
      expect(JSON.parse(received[0]!).type).toBe('watch:new_asset');
    } finally {
      await app.close();
    }
  });
});
