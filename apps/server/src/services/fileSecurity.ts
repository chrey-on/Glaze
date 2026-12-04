import crypto from 'node:crypto';
import path from 'node:path';
import { inspectZipBuffer } from './zipInspector.js';

export const ALLOWED_ASSET_EXTENSIONS = new Set(['.glb', '.obj', '.zip']);
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_RENDER_PNG_BYTES = 35 * 1024 * 1024; // 35 MB

export function sanitizeDisplayName(name: string): string {
  const base = path.basename(name).replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_').trim();
  if (!base) return 'model.glb';
  return base.slice(0, 120);
}

export function encodeContentDisposition(filename: string): string {
  const safeAscii = sanitizeDisplayName(filename).replace(/[^\x20-\x7e]/g, '_');
  const encoded = encodeURIComponent(filename);
  return `inline; filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}

export function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function safeResolveInside(baseDir: string, candidate: string): string {
  if (candidate.includes('\0')) {
    throw new Error('Invalid path: null byte');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, candidate);
  const rel = path.relative(resolvedBase, resolvedTarget);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Path traversal rejected');
  }
  return resolvedTarget;
}

export function validateAssetBuffer(ext: string, buf: Buffer): { valid: boolean; reason?: string } {
  if (!ALLOWED_ASSET_EXTENSIONS.has(ext.toLowerCase())) {
    return { valid: false, reason: `Unsupported extension: ${ext}` };
  }
  if (buf.length === 0) {
    return { valid: false, reason: 'Empty file' };
  }
  if (buf.length > MAX_UPLOAD_BYTES) {
    return { valid: false, reason: 'File exceeds 100 MB limit' };
  }

  const lower = ext.toLowerCase();
  if (lower === '.glb') {
    if (
      buf.length < 20 ||
      buf.readUInt32LE(0) !== 0x46546c67 ||
      buf.readUInt32LE(4) !== 2 ||
      buf.readUInt32LE(8) !== buf.length ||
      buf.readUInt32LE(16) !== 0x4e4f534a
    ) {
      return { valid: false, reason: 'Invalid GLB 2.0 binary header or chunk layout' };
    }
    return { valid: true };
  }

  if (lower === '.zip') {
    if (
      buf.length < 4 ||
      buf[0] !== 0x50 ||
      buf[1] !== 0x4b ||
      !((buf[2] === 0x03 && buf[3] === 0x04) || (buf[2] === 0x05 && buf[3] === 0x06))
    ) {
      return { valid: false, reason: 'Invalid ZIP archive header' };
    }
    const zipCheck = inspectZipBuffer(buf);
    return zipCheck.valid ? { valid: true } : { valid: false, reason: zipCheck.reason };
  }

  const sample = buf.subarray(0, Math.min(buf.length, 4096));
  if (sample.includes(0)) {
    return { valid: false, reason: 'Binary NUL bytes found in OBJ text file' };
  }
  return { valid: true };
}

export function validatePngBuffer(buf: Buffer): boolean {
  if (buf.length < 24 || buf.length > MAX_RENDER_PNG_BYTES) return false;
  return (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}
