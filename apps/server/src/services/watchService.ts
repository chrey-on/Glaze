import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import chokidar, { type FSWatcher } from 'chokidar';
import type { GlazeStore } from '../db/index.js';
import type { WsHub } from '../ws/hub.js';
import {
  ALLOWED_ASSET_EXTENSIONS,
  sanitizeDisplayName,
  sha256Hex,
  validateAssetBuffer,
} from './fileSecurity.js';
import type { StorageService } from './storageService.js';

export class WatchService {
  private watcher: FSWatcher | null = null;
  private readonly processing = new Set<string>();

  constructor(
    private readonly watchDir: string,
    private readonly uploadsDir: string,
    private readonly store: GlazeStore,
    private readonly storage: StorageService,
    private readonly hub: WsHub
  ) {}

  public start(): void {
    if (this.watcher) return;
    this.watcher = chokidar.watch(this.watchDir, {
      ignoreInitial: true,
      depth: 1,
      awaitWriteFinish: {
        stabilityThreshold: 800,
        pollInterval: 150,
      },
    });

    this.watcher.on('add', (filePath) => {
      void this.handleNewFile(filePath);
    });
  }

  public async handleNewFile(filePath: string): Promise<boolean> {
    const ext = path.extname(filePath).toLowerCase();
    if (!ALLOWED_ASSET_EXTENSIONS.has(ext)) return false;
    if (this.processing.has(filePath)) return false;
    this.processing.add(filePath);

    try {
      const buf = await fs.readFile(filePath);
      const check = validateAssetBuffer(ext, buf);
      if (!check.valid) return false;

      const hash = sha256Hex(buf);
      const existing = this.store.assets.findBySha256(hash);
      const originalName = sanitizeDisplayName(path.basename(filePath));
      const format = ext.slice(1) as 'glb' | 'obj' | 'zip';

      let asset = existing;
      if (!asset) {
        const id = crypto.randomUUID();
        const storedName = `${id}${ext}`;
        asset = await this.storage.writeAtomicWithRollback(
          this.uploadsDir,
          storedName,
          buf,
          () =>
            this.store.assets.insert({
              id,
              originalName,
              storedName,
              format,
              sizeBytes: buf.length,
              slots: ['all'],
              source: 'watch',
              sha256: hash,
            })
        );
      }

      const active = this.store.scenes.getActive();
      const job = this.store.jobs.insert({
        id: crypto.randomUUID(),
        batchId: null,
        type: 'watch_render',
        status: 'queued',
        progress: 0,
        assetId: asset.id,
        variationIndex: null,
        label: `Watch: ${originalName}`,
        config: {
          ...active.config,
          title: `${originalName.replace(/\.[^.]+$/, '')} — Watch`,
        },
      });

      this.hub.broadcast({ type: 'watch:new_asset', asset, job });
      return true;
    } catch {
      return false;
    } finally {
      this.processing.delete(filePath);
    }
  }

  public async close(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }
}
