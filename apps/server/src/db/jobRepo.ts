import type { DatabaseSync } from 'node:sqlite';
import type { JobRecord, JobStatus, SceneConfig } from '@glaze/shared';
import { ConflictError } from '../middleware/errors.js';

const LEGAL_TRANSITIONS: Record<JobStatus, Set<JobStatus>> = {
  queued: new Set(['queued', 'staging', 'rendering', 'done', 'failed', 'cancelled']),
  staging: new Set(['staging', 'rendering', 'done', 'failed', 'cancelled']),
  rendering: new Set(['rendering', 'done', 'failed', 'cancelled']),
  done: new Set(['done']),
  failed: new Set(['failed']),
  cancelled: new Set(['cancelled']),
};

type RawJobRow = {
  id: string;
  batch_id: string | null;
  type: 'variation' | 'watch_render' | 'export_4k';
  status: JobStatus;
  progress: number;
  asset_id: string;
  variation_index: number | null;
  label: string | null;
  config_json: string | null;
  render_id: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

function mapRow(row: RawJobRow): JobRecord {
  return {
    id: row.id,
    batchId: row.batch_id,
    type: row.type,
    status: row.status,
    progress: row.progress,
    assetId: row.asset_id,
    variationIndex: row.variation_index,
    label: row.label ?? undefined,
    config: row.config_json ? (JSON.parse(row.config_json) as SceneConfig) : null,
    renderId: row.render_id,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class JobRepo {
  constructor(private readonly db: DatabaseSync) {}

  public insert(job: {
    id: string;
    batchId: string | null;
    type: 'variation' | 'watch_render' | 'export_4k';
    status: JobStatus;
    progress: number;
    assetId: string;
    variationIndex: number | null;
    label?: string;
    config: SceneConfig | null;
  }): JobRecord {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO jobs (id, batch_id, type, status, progress, asset_id, variation_index, label, config_json, render_id, error, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`
      )
      .run(
        job.id,
        job.batchId,
        job.type,
        job.status,
        job.progress,
        job.assetId,
        job.variationIndex,
        job.label ?? null,
        job.config ? JSON.stringify(job.config) : null,
        now,
        now
      );

    return {
      id: job.id,
      batchId: job.batchId,
      type: job.type,
      status: job.status,
      progress: job.progress,
      assetId: job.assetId,
      variationIndex: job.variationIndex,
      label: job.label,
      config: job.config,
      renderId: null,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  public update(
    id: string,
    patch: {
      status?: JobStatus;
      progress?: number;
      config?: SceneConfig | null;
      renderId?: string | null;
      error?: string | null;
    }
  ): JobRecord | null {
    const existing = this.getById(id);
    if (!existing) return null;

    const nextStatus = patch.status ?? existing.status;
    if (!LEGAL_TRANSITIONS[existing.status].has(nextStatus)) {
      throw new ConflictError(
        `Illegal job status transition: ${existing.status} -> ${nextStatus}`,
        'INVALID_JOB_TRANSITION'
      );
    }

    const now = new Date().toISOString();
    const progress = patch.progress ?? existing.progress;
    const config = patch.config !== undefined ? patch.config : existing.config;
    const renderId = patch.renderId !== undefined ? patch.renderId : existing.renderId;
    const error = patch.error !== undefined ? patch.error : existing.error;

    this.db
      .prepare(
        `UPDATE jobs SET status = ?, progress = ?, config_json = ?, render_id = ?, error = ?, updated_at = ? WHERE id = ?`
      )
      .run(nextStatus, progress, config ? JSON.stringify(config) : null, renderId, error, now, id);

    return {
      ...existing,
      status: nextStatus,
      progress,
      config,
      renderId,
      error,
      updatedAt: now,
    };
  }

  public getById(id: string): JobRecord | null {
    const row = this.db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as RawJobRow | undefined;
    return row ? mapRow(row) : null;
  }

  public list(limit = 40, offset = 0): { jobs: JobRecord[]; total: number } {
    const countRow = this.db.prepare('SELECT COUNT(*) AS c FROM jobs').get() as { c: number };
    const rows = this.db
      .prepare('SELECT * FROM jobs ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(limit, offset) as RawJobRow[];
    return { jobs: rows.map(mapRow), total: countRow.c };
  }

  public listQueuedWatch(): JobRecord[] {
    const rows = this.db
      .prepare("SELECT * FROM jobs WHERE type = 'watch_render' AND status = 'queued' ORDER BY created_at ASC")
      .all() as RawJobRow[];
    return rows.map(mapRow);
  }
}
