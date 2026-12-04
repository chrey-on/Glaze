import type { DatabaseSync } from 'node:sqlite';
import type { CritiqueResult, RenderRecord, SceneConfig } from '@glaze/shared';

type RawRenderRow = {
  id: string;
  job_id: string | null;
  asset_id: string;
  filename: string;
  width: number;
  height: number;
  transparent: number;
  config_json: string;
  critique_json: string | null;
  source: 'export' | 'variation' | 'watch';
  created_at: string;
};

function mapRow(row: RawRenderRow): RenderRecord {
  return {
    id: row.id,
    jobId: row.job_id,
    assetId: row.asset_id,
    filename: row.filename,
    url: `/api/renders/${row.id}/file`,
    width: row.width,
    height: row.height,
    transparent: row.transparent === 1,
    config: JSON.parse(row.config_json) as SceneConfig,
    critique: row.critique_json ? (JSON.parse(row.critique_json) as CritiqueResult) : null,
    source: row.source,
    createdAt: row.created_at,
  };
}

export class RenderRepo {
  constructor(private readonly db: DatabaseSync) {}

  public insert(render: {
    id: string;
    jobId: string | null;
    assetId: string;
    filename: string;
    width: number;
    height: number;
    transparent: boolean;
    config: SceneConfig;
    critique: CritiqueResult | null;
    source: 'export' | 'variation' | 'watch';
  }): RenderRecord {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO renders (id, job_id, asset_id, filename, width, height, transparent, config_json, critique_json, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        render.id,
        render.jobId,
        render.assetId,
        render.filename,
        render.width,
        render.height,
        render.transparent ? 1 : 0,
        JSON.stringify(render.config),
        render.critique ? JSON.stringify(render.critique) : null,
        render.source,
        now
      );

    return {
      id: render.id,
      jobId: render.jobId,
      assetId: render.assetId,
      filename: render.filename,
      url: `/api/renders/${render.id}/file`,
      width: render.width,
      height: render.height,
      transparent: render.transparent,
      config: render.config,
      critique: render.critique,
      source: render.source,
      createdAt: now,
    };
  }

  public getById(id: string): RenderRecord | null {
    const row = this.db.prepare('SELECT * FROM renders WHERE id = ?').get(id) as
      | RawRenderRow
      | undefined;
    return row ? mapRow(row) : null;
  }

  public list(limit = 60, offset = 0): { renders: RenderRecord[]; total: number } {
    const countRow = this.db.prepare('SELECT COUNT(*) AS c FROM renders').get() as { c: number };
    const rows = this.db
      .prepare('SELECT * FROM renders ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(limit, offset) as RawRenderRow[];
    return { renders: rows.map(mapRow), total: countRow.c };
  }

  public listExcess(maxKeep: number): Array<{ id: string; filename: string }> {
    return this.db
      .prepare('SELECT id, filename FROM renders ORDER BY created_at DESC LIMIT -1 OFFSET ?')
      .all(Math.max(0, maxKeep)) as Array<{ id: string; filename: string }>;
  }

  public listAllFilenames(): string[] {
    const rows = this.db.prepare('SELECT filename FROM renders').all() as Array<{ filename: string }>;
    return rows.map((r) => r.filename);
  }

  public delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM renders WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }
}
