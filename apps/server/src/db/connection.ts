import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from './migrations.js';

export class DbConnection {
  public readonly db: DatabaseSync;
  public readonly schemaVersion: number;

  constructor(dbPath: string) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
    `);
    this.schemaVersion = runMigrations(this.db);
  }

  public runInTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  public checkpointWal(): void {
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  }

  public close(): void {
    this.db.close();
  }
}
