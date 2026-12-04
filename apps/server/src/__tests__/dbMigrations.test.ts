import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { GlazeStore } from '../db/index.js';
import { runMigrations } from '../db/migrations.js';
import { ConflictError } from '../middleware/errors.js';

describe('Database migrations & job state machine', () => {
  it('upgrades an existing v1 SQLite database to v2 preserving rows', () => {
    const raw = new DatabaseSync(':memory:');
    raw.exec(`
      CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
      CREATE TABLE assets (
        id TEXT PRIMARY KEY, original_name TEXT NOT NULL, stored_name TEXT NOT NULL,
        format TEXT NOT NULL, size_bytes INTEGER NOT NULL, slots_json TEXT NOT NULL,
        source TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE scenes (id TEXT PRIMARY KEY, name TEXT NOT NULL, asset_id TEXT NOT NULL, config_json TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE jobs (id TEXT PRIMARY KEY, batch_id TEXT, type TEXT NOT NULL, status TEXT NOT NULL, progress INTEGER NOT NULL DEFAULT 0, asset_id TEXT NOT NULL, variation_index INTEGER, label TEXT, config_json TEXT, render_id TEXT, error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE renders (id TEXT PRIMARY KEY, job_id TEXT, asset_id TEXT NOT NULL, filename TEXT NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL, transparent INTEGER NOT NULL DEFAULT 0, config_json TEXT NOT NULL, critique_json TEXT, source TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL);
      INSERT INTO schema_migrations VALUES (1, '2026-01-01T00:00:00.000Z');
      INSERT INTO assets VALUES ('a1', 'old.glb', 'a1.glb', 'glb', 128, '["all"]', 'upload', '2026-01-01T00:00:00.000Z');
    `);

    const version = runMigrations(raw);
    expect(version).toBe(2);

    const cols = raw.prepare('PRAGMA table_info(assets)').all() as Array<{ name: string }>;
    expect(cols.some((c) => c.name === 'sha256')).toBe(true);
    const preserved = raw.prepare("SELECT original_name FROM assets WHERE id = 'a1'").get() as {
      original_name: string;
    };
    expect(preserved.original_name).toBe('old.glb');
    raw.close();
  });

  it('enforces legal job state transitions and rolls back failed transactions', () => {
    const store = new GlazeStore(':memory:', ':memory:');
    try {
      const job = store.jobs.insert({
        id: 'j1',
        batchId: null,
        type: 'variation',
        status: 'rendering',
        progress: 25,
        assetId: 'starter-tumbler',
        variationIndex: 0,
        config: null,
      });
      expect(job.status).toBe('rendering');

      const cancelled = store.jobs.update('j1', { status: 'cancelled', progress: 0 });
      expect(cancelled?.status).toBe('cancelled');

      expect(() => store.jobs.update('j1', { status: 'done', progress: 100 })).toThrow(ConflictError);

      expect(() =>
        store.conn.runInTransaction(() => {
          store.jobs.insert({
            id: 'j-rollback',
            batchId: null,
            type: 'variation',
            status: 'queued',
            progress: 0,
            assetId: 'starter-tumbler',
            variationIndex: 1,
            config: null,
          });
          throw new Error('force rollback');
        })
      ).toThrow('force rollback');

      expect(store.jobs.getById('j-rollback')).toBeNull();
    } finally {
      store.close();
    }
  });
});
