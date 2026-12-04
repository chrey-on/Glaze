import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ProviderSettings } from '@glaze/shared';

export interface ServerConfig {
  port: number;
  host: string;
  logLevel: string;
  rootDir: string;
  dataDir: string;
  uploadsDir: string;
  rendersDir: string;
  watchDir: string;
  dbPath: string;
  webDistDir: string;
  secretKeyPath: string;
  secretKeyEnv: string;
  authToken: string;
  allowPrivateLlmHosts: boolean;
  maxRenders: number;
  rateLimitEnabled: boolean;
  defaultProvider: ProviderSettings;
}

export function isLoopbackHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  return h === '127.0.0.1' || h === 'localhost' || h === '::1';
}

export function loadServerConfig(overrides?: Partial<ServerConfig>): ServerConfig {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = overrides?.rootDir ?? path.resolve(here, '..', '..', '..');
  const dataDir = overrides?.dataDir ?? path.resolve(rootDir, process.env.DATA_DIR ?? 'data');
  const uploadsDir = overrides?.uploadsDir ?? path.join(dataDir, 'uploads');
  const rendersDir = overrides?.rendersDir ?? path.join(dataDir, 'renders');
  const watchDir = overrides?.watchDir ?? path.resolve(rootDir, process.env.WATCH_DIR ?? path.join(dataDir, 'watch'));
  const dbPath = overrides?.dbPath ?? path.join(dataDir, 'glaze.db');
  const webDistDir = overrides?.webDistDir ?? path.resolve(rootDir, 'apps', 'web', 'dist');
  const host = overrides?.host ?? (process.env.HOST ?? '127.0.0.1');

  if (dbPath !== ':memory:') {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.mkdirSync(rendersDir, { recursive: true });
  fs.mkdirSync(watchDir, { recursive: true });

  const envAuth = overrides?.authToken ?? (process.env.GLAZE_AUTH_TOKEN ?? '');
  const authToken = envAuth || (isLoopbackHost(host) ? '' : crypto.randomBytes(24).toString('hex'));

  return {
    port: overrides?.port ?? Number(process.env.PORT ?? 4173),
    host,
    logLevel: overrides?.logLevel ?? (process.env.LOG_LEVEL ?? 'info'),
    rootDir,
    dataDir,
    uploadsDir,
    rendersDir,
    watchDir,
    dbPath,
    webDistDir,
    secretKeyPath: overrides?.secretKeyPath ?? path.join(dataDir, '.secret.key'),
    secretKeyEnv: overrides?.secretKeyEnv ?? (process.env.GLAZE_SECRET_KEY ?? ''),
    authToken,
    allowPrivateLlmHosts: overrides?.allowPrivateLlmHosts ?? (process.env.ALLOW_PRIVATE_LLM_HOSTS === 'true'),
    maxRenders: overrides?.maxRenders ?? Math.max(10, Number(process.env.MAX_RENDERS ?? 200)),
    rateLimitEnabled: overrides?.rateLimitEnabled ?? true,
    defaultProvider: overrides?.defaultProvider ?? {
      baseUrl: process.env.LLM_BASE_URL ?? 'http://127.0.0.1:31415/v1',
      apiKey: process.env.LLM_API_KEY ?? 'no-key-required',
      model: process.env.LLM_MODEL ?? 'auto',
      visionModel: process.env.LLM_VISION_MODEL ?? '',
    },
  };
}
