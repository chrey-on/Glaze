import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { GlazeStore } from '../db/index.js';
import { safeResolveInside } from './fileSecurity.js';

export class StorageService {
  constructor(
    private readonly uploadsDir: string,
    private readonly rendersDir: string,
    private readonly dbPath: string,
    private readonly store: GlazeStore
  ) {}

  public async writeAtomicWithRollback<T>(
    dir: string,
    filename: string,
    buf: Buffer,
    commitDb: () => T
  ): Promise<T> {
    const targetPath = safeResolveInside(dir, filename);
    const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
    await fsp.writeFile(tmpPath, buf);
    await fsp.rename(tmpPath, targetPath);

    try {
      return commitDb();
    } catch (err) {
      await fsp.unlink(targetPath).catch(() => undefined);
      throw err;
    }
  }

  public async pruneExcessRenders(maxRenders: number): Promise<number> {
    const excess = this.store.renders.listExcess(maxRenders);
    let deleted = 0;
    for (const item of excess) {
      this.store.renders.delete(item.id);
      const filePath = safeResolveInside(this.rendersDir, item.filename);
      await fsp.unlink(filePath).catch(() => undefined);
      deleted += 1;
    }
    return deleted;
  }

  public async cleanOrphanFiles(): Promise<number> {
    const knownAssets = new Set(this.store.assets.listAllStoredNames());
    const knownRenders = new Set(this.store.renders.listAllFilenames());
    let removed = 0;

    for (const [dir, known] of [
      [this.uploadsDir, knownAssets],
      [this.rendersDir, knownRenders],
    ] as const) {
      if (!fs.existsSync(dir)) continue;
      for (const entry of await fsp.readdir(dir)) {
        if (!known.has(entry)) {
          await fsp.unlink(path.join(dir, entry)).catch(() => undefined);
          removed += 1;
        }
      }
    }
    return removed;
  }

  public async getStats(): Promise<{
    uploadsBytes: number;
    rendersBytes: number;
    dbBytes: number;
  }> {
    const dirBytes = async (dir: string) => {
      if (!fs.existsSync(dir)) return 0;
      let total = 0;
      for (const name of await fsp.readdir(dir)) {
        const st = await fsp.stat(path.join(dir, name)).catch(() => null);
        if (st?.isFile()) total += st.size;
      }
      return total;
    };

    let dbBytes = 0;
    if (this.dbPath !== ':memory:' && fs.existsSync(this.dbPath)) {
      dbBytes = fs.statSync(this.dbPath).size;
    }

    return {
      uploadsBytes: await dirBytes(this.uploadsDir),
      rendersBytes: await dirBytes(this.rendersDir),
      dbBytes,
    };
  }
}
