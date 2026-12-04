import { SecretVault } from '../services/secretVault.js';
import { AssetRepo } from './assetRepo.js';
import { DbConnection } from './connection.js';
import { JobRepo } from './jobRepo.js';
import { RenderRepo } from './renderRepo.js';
import { SceneRepo } from './sceneRepo.js';
import { SettingsRepo } from './settingsRepo.js';

export class GlazeStore {
  public readonly conn: DbConnection;
  public readonly vault: SecretVault;
  public readonly scenes: SceneRepo;
  public readonly assets: AssetRepo;
  public readonly jobs: JobRepo;
  public readonly renders: RenderRepo;
  public readonly settings: SettingsRepo;

  constructor(dbPath: string, secretKeyPath: string, secretKeyEnv = '') {
    this.conn = new DbConnection(dbPath);
    this.vault = new SecretVault(dbPath === ':memory:' ? ':memory:' : secretKeyPath, secretKeyEnv);
    this.scenes = new SceneRepo(this.conn.db);
    this.assets = new AssetRepo(this.conn.db);
    this.jobs = new JobRepo(this.conn.db);
    this.renders = new RenderRepo(this.conn.db);
    this.settings = new SettingsRepo(this.conn.db, this.vault);
  }

  public close(): void {
    this.conn.close();
  }
}
