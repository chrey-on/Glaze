import type { DatabaseSync } from 'node:sqlite';

export function runMigrations(db: DatabaseSync): number {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const row = db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get() as
    | { v: number | null }
    | undefined;
  let current = row?.v ?? 0;

  if (current < 1) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS scenes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        config_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assets (
        id TEXT PRIMARY KEY,
        original_name TEXT NOT NULL,
        stored_name TEXT NOT NULL,
        format TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        slots_json TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        batch_id TEXT,
        type TEXT NOT NULL,
        status TEXT NOT NULL,
        progress INTEGER NOT NULL DEFAULT 0,
        asset_id TEXT NOT NULL,
        variation_index INTEGER,
        label TEXT,
        config_json TEXT,
        render_id TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_jobs_batch ON jobs(batch_id);
      CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);

      CREATE TABLE IF NOT EXISTS renders (
        id TEXT PRIMARY KEY,
        job_id TEXT,
        asset_id TEXT NOT NULL,
        filename TEXT NOT NULL,
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        transparent INTEGER NOT NULL DEFAULT 0,
        config_json TEXT NOT NULL,
        critique_json TEXT,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
    db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
      1,
      new Date().toISOString()
    );
    current = 1;
  }

  if (current < 2) {
    const cols = db.prepare('PRAGMA table_info(assets)').all() as Array<{ name: string }>;
    const hasSha = cols.some((c) => c.name === 'sha256');
    if (!hasSha) {
      db.exec('ALTER TABLE assets ADD COLUMN sha256 TEXT;');
    }
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_assets_sha256 ON assets(sha256);
      CREATE INDEX IF NOT EXISTS idx_renders_created ON renders(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_jobs_updated ON jobs(updated_at DESC);
    `);
    db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
      2,
      new Date().toISOString()
    );
    current = 2;
  }

  return current;
}
