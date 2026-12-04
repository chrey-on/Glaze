import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from '../app.js';
import { loadServerConfig } from '../config.js';
import { SecretVault } from '../services/secretVault.js';
import { assertSafeLlmBaseUrl } from '../services/ssrfGuard.js';

describe('Security hardening (SSRF, Vault, Auth, RateLimit, Headers)', () => {
  let tmpDir = '';

  afterEach(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
      tmpDir = '';
    }
  });

  it('enforces SSRF allowlist & blocks metadata/private/non-HTTP URLs', () => {
    expect(assertSafeLlmBaseUrl('http://127.0.0.1:31415/v1').hostname).toBe('127.0.0.1');
    expect(assertSafeLlmBaseUrl('http://localhost:8080/v1').hostname).toBe('localhost');
    expect(assertSafeLlmBaseUrl('https://api.example.com/v1').protocol).toBe('https:');

    expect(() => assertSafeLlmBaseUrl('http://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => assertSafeLlmBaseUrl('http://10.0.0.5:8080/v1')).toThrow();
    expect(() => assertSafeLlmBaseUrl('http://192.168.1.50/v1')).toThrow();
    expect(() => assertSafeLlmBaseUrl('file:///etc/passwd')).toThrow();
    expect(() => assertSafeLlmBaseUrl('http://api.example.com/v1')).toThrow();
    expect(assertSafeLlmBaseUrl('http://192.168.1.50/v1', true).hostname).toBe('192.168.1.50');
  });

  it('encrypts API keys with AES-256-GCM and decrypts legacy plaintext seamlessly', () => {
    const vault = new SecretVault(':memory:', 'test-master-secret');
    const cipher = vault.encrypt('sk-super-secret-token');
    expect(cipher.startsWith('enc:v1:')).toBe(true);
    expect(cipher).not.toContain('sk-super-secret-token');
    expect(vault.decrypt(cipher)).toBe('sk-super-secret-token');
    expect(vault.decrypt('legacy-plaintext-key')).toBe('legacy-plaintext-key');
  });

  it('enforces Bearer auth when authToken set, rate limits 429, and attaches security headers', async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'glaze-sec-'));
    const config = loadServerConfig({
      dataDir: tmpDir,
      uploadsDir: path.join(tmpDir, 'uploads'),
      rendersDir: path.join(tmpDir, 'renders'),
      watchDir: path.join(tmpDir, 'watch'),
      dbPath: ':memory:',
      webDistDir: path.join(tmpDir, 'no-dist'),
      authToken: 'secret-lan-token',
      rateLimitEnabled: true,
    });

    const { app, store } = await createServer({
      config,
      enableWatcher: false,
      enableLogger: false,
      rateLimitOverrides: { stage: { windowMs: 60_000, max: 2 } },
    });

    try {
      // Health remains public + includes security headers
      const health = await app.inject({ method: 'GET', url: '/api/health' });
      expect(health.statusCode).toBe(200);
      expect(health.headers['x-content-type-options']).toBe('nosniff');
      expect(health.headers['x-frame-options']).toBe('DENY');
      expect(health.headers['content-security-policy']).toContain("script-src 'self'");

      // Embed route relaxes framing while API routes stay locked
      const embedPage = await app.inject({ method: 'GET', url: '/?embed=1&blank=tumbler' });
      expect(embedPage.headers['x-frame-options']).toBeUndefined();
      expect(embedPage.headers['content-security-policy']).toContain('frame-ancestors *');

      // Protected route without token -> 401
      const unauth = await app.inject({ method: 'GET', url: '/api/settings' });
      expect(unauth.statusCode).toBe(401);
      expect(unauth.json().error.code).toBe('UNAUTHORIZED');

      // Store encrypted secret in SQLite and verify raw SQLite row is ciphertext
      const putRes = await app.inject({
        method: 'PUT',
        url: '/api/settings',
        headers: { authorization: 'Bearer secret-lan-token' },
        payload: {
          baseUrl: 'http://127.0.0.1:31415/v1',
          apiKey: 'sk-live-9876',
          model: 'auto',
          visionModel: '',
        },
      });
      expect(putRes.statusCode).toBe(200);
      const rawRow = store.conn.db
        .prepare("SELECT value_json FROM settings WHERE key = 'provider'")
        .get() as { value_json: string };
      expect(rawRow.value_json).toContain('enc:v1:');
      expect(rawRow.value_json).not.toContain('sk-live-9876');

      // Rate limiting on /api/stage (max 2)
      const s1 = await app.inject({
        method: 'POST',
        url: '/api/stage',
        headers: { authorization: 'Bearer secret-lan-token' },
        payload: { prompt: 'one' },
      });
      const s2 = await app.inject({
        method: 'POST',
        url: '/api/stage',
        headers: { authorization: 'Bearer secret-lan-token' },
        payload: { prompt: 'two' },
      });
      const s3 = await app.inject({
        method: 'POST',
        url: '/api/stage',
        headers: { authorization: 'Bearer secret-lan-token' },
        payload: { prompt: 'three' },
      });
      expect(s1.statusCode).toBe(200);
      expect(s2.statusCode).toBe(200);
      expect(s3.statusCode).toBe(429);
      expect(s3.headers['retry-after']).toBeDefined();
      expect(s3.json().error.code).toBe('RATE_LIMITED');
    } finally {
      await app.close();
    }
  });
});
