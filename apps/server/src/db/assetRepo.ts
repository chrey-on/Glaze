import type { DatabaseSync } from 'node:sqlite';
import type { AssetRecord } from '@glaze/shared';

export interface AssetRow {
  id: string;
  originalName: string;
  storedName: string;
  format: 'glb' | 'obj' | 'zip' | 'starter';
  sizeBytes: number;
  slots: string[];
  source: 'upload' | 'watch' | 'starter';
  sha256: string | null;
  createdAt: string;
}

type RawAssetRow = {
  id: string;
  original_name: string;
  stored_name: string;
  format: 'glb' | 'obj' | 'zip' | 'starter';
  size_bytes: number;
  slots_json: string;
  source: 'upload' | 'watch' | 'starter';
  sha256: string | null;
  created_at: string;
};

function toRecord(row: RawAssetRow): AssetRecord {
  return {
    id: row.id,
    originalName: row.original_name,
    format: row.format,
    sizeBytes: row.size_bytes,
    slots: JSON.parse(row.slots_json) as string[],
    source: row.source,
    fileUrl: row.format === 'starter' ? null : `/api/assets/${row.id}/file`,
    sha256: row.sha256,
    createdAt: row.created_at,
  };
}

export class AssetRepo {
  constructor(private readonly db: DatabaseSync) {}

  public insert(asset: {
    id: string;
    originalName: string;
    storedName: string;
    format: 'glb' | 'obj' | 'zip' | 'starter';
    sizeBytes: number;
    slots: string[];
    source: 'upload' | 'watch' | 'starter';
    sha256?: string | null;
  }): AssetRecord {
    const now = new Date().toISOString();
    const sha256 = asset.sha256 ?? null;
    this.db
      .prepare(
        `INSERT INTO assets (id, original_name, stored_name, format, size_bytes, slots_json, source, sha256, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        asset.id,
        asset.originalName,
        asset.storedName,
        asset.format,
        asset.sizeBytes,
        JSON.stringify(asset.slots),
        asset.source,
        sha256,
        now
      );

    return {
      id: asset.id,
      originalName: asset.originalName,
      format: asset.format,
      sizeBytes: asset.sizeBytes,
      slots: asset.slots,
      source: asset.source,
      fileUrl: asset.format === 'starter' ? null : `/api/assets/${asset.id}/file`,
      sha256,
      createdAt: now,
    };
  }

  public getRow(id: string): AssetRow | null {
    const row = this.db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as RawAssetRow | undefined;
    if (!row) return null;
    return {
      id: row.id,
      originalName: row.original_name,
      storedName: row.stored_name,
      format: row.format,
      sizeBytes: row.size_bytes,
      slots: JSON.parse(row.slots_json) as string[],
      source: row.source,
      sha256: row.sha256,
      createdAt: row.created_at,
    };
  }

  public findBySha256(sha256: string): AssetRecord | null {
    const row = this.db
      .prepare('SELECT * FROM assets WHERE sha256 = ? ORDER BY created_at DESC LIMIT 1')
      .get(sha256) as RawAssetRow | undefined;
    return row ? toRecord(row) : null;
  }

  public list(limit = 50, offset = 0): { assets: AssetRecord[]; total: number } {
    const countRow = this.db.prepare('SELECT COUNT(*) AS c FROM assets').get() as { c: number };
    const rows = this.db
      .prepare('SELECT * FROM assets ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(limit, offset) as RawAssetRow[];
    return { assets: rows.map(toRecord), total: countRow.c };
  }

  public listAllStoredNames(): string[] {
    const rows = this.db.prepare('SELECT stored_name FROM assets').all() as Array<{ stored_name: string }>;
    return rows.map((r) => r.stored_name);
  }

  public delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM assets WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }
}
