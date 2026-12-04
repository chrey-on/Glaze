import type { DatabaseSync } from 'node:sqlite';
import type { ProviderSettings } from '@glaze/shared';
import type { SecretVault } from '../services/secretVault.js';

export class SettingsRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly vault: SecretVault
  ) {}

  public getProvider(defaults: ProviderSettings): ProviderSettings {
    const row = this.db.prepare('SELECT value_json FROM settings WHERE key = ?').get('provider') as
      | { value_json: string }
      | undefined;
    if (!row) return defaults;

    try {
      const parsed = JSON.parse(row.value_json) as Partial<ProviderSettings>;
      const rawKey = parsed.apiKey ?? defaults.apiKey;
      return {
        baseUrl: parsed.baseUrl ?? defaults.baseUrl,
        apiKey: this.vault.decrypt(rawKey),
        model: parsed.model ?? defaults.model,
        visionModel: parsed.visionModel ?? defaults.visionModel,
      };
    } catch {
      return defaults;
    }
  }

  public saveProvider(settings: ProviderSettings): void {
    const now = new Date().toISOString();
    const stored: ProviderSettings = {
      ...settings,
      apiKey: this.vault.encrypt(settings.apiKey),
    };
    this.db
      .prepare(
        `INSERT INTO settings (key, value_json, updated_at)
         VALUES ('provider', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(stored), now);
  }
}
