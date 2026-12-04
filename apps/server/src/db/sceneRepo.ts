import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_SCENE_CONFIG, SceneConfigSchema, type SceneConfig } from '@glaze/shared';

export class SceneRepo {
  constructor(private readonly db: DatabaseSync) {}

  public getActive(defaultConfig: SceneConfig = DEFAULT_SCENE_CONFIG): {
    assetId: string;
    config: SceneConfig;
    updatedAt: string;
  } {
    const row = this.db
      .prepare('SELECT asset_id, config_json, updated_at FROM scenes WHERE id = ?')
      .get('active') as { asset_id: string; config_json: string; updated_at: string } | undefined;

    if (!row) {
      const now = new Date().toISOString();
      this.saveActive('starter-tumbler', defaultConfig);
      return { assetId: 'starter-tumbler', config: defaultConfig, updatedAt: now };
    }

    try {
      const parsed = SceneConfigSchema.parse(JSON.parse(row.config_json));
      return { assetId: row.asset_id, config: parsed, updatedAt: row.updated_at };
    } catch {
      return { assetId: row.asset_id, config: defaultConfig, updatedAt: row.updated_at };
    }
  }

  public saveActive(assetId: string, config: SceneConfig): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO scenes (id, name, asset_id, config_json, updated_at)
         VALUES ('active', ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           asset_id = excluded.asset_id,
           config_json = excluded.config_json,
           updated_at = excluded.updated_at`
      )
      .run(config.title, assetId, JSON.stringify(config), now);
  }
}
