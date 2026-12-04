import crypto from 'node:crypto';
import fs from 'node:fs';

const PREFIX = 'enc:v1:';

export class SecretVault {
  private readonly key: Buffer;

  constructor(keyPath: string, envSecret = '') {
    if (envSecret.trim()) {
      this.key = crypto.createHash('sha256').update(envSecret.trim()).digest();
      return;
    }

    if (keyPath === ':memory:') {
      this.key = crypto.randomBytes(32);
      return;
    }

    if (fs.existsSync(keyPath)) {
      const hex = fs.readFileSync(keyPath, 'utf8').trim();
      if (/^[0-9a-fA-F]{64}$/.test(hex)) {
        this.key = Buffer.from(hex, 'hex');
        return;
      }
    }

    this.key = crypto.randomBytes(32);
    try {
      fs.writeFileSync(keyPath, this.key.toString('hex'), { mode: 0o600 });
    } catch {
      // Non-fatal if read-only dir; key stays in memory for session
    }
  }

  public encrypt(plaintext: string): string {
    if (!plaintext) return '';
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  public decrypt(stored: string): string {
    if (!stored) return '';
    // Backwards-compatible pass-through for legacy v1 plaintext settings
    if (!stored.startsWith(PREFIX)) {
      return stored;
    }

    const parts = stored.slice(PREFIX.length).split(':');
    if (parts.length !== 3) {
      throw new Error('Malformed encrypted secret envelope');
    }

    const [ivHex, tagHex, dataHex] = parts as [string, string, string];
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.key,
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  }
}
