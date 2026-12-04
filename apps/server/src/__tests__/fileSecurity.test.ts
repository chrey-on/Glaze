import { describe, expect, it } from 'vitest';
import {
  encodeContentDisposition,
  safeResolveInside,
  sanitizeDisplayName,
  validateAssetBuffer,
  validatePngBuffer,
} from '../services/fileSecurity.js';

function buildMinimalZip(entries: Array<{ name: string; content: string; fakeUncompressedSize?: number }>): Buffer {
  const localChunks: Buffer[] = [];
  const cdChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.from(entry.content, 'utf8');

    const local = Buffer.alloc(30 + nameBuf.length + dataBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(entry.fakeUncompressedSize ?? dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    dataBuf.copy(local, 30 + nameBuf.length);
    localChunks.push(local);

    const cd = Buffer.alloc(46 + nameBuf.length);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt32LE(dataBuf.length, 20);
    cd.writeUInt32LE(entry.fakeUncompressedSize ?? dataBuf.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    nameBuf.copy(cd, 46);
    cdChunks.push(cd);

    offset += local.length;
  }

  const cdBuf = Buffer.concat(cdChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localChunks, cdBuf, eocd]);
}

describe('fileSecurity & zipInspector', () => {
  it('blocks path traversal and null bytes', () => {
    expect(() => safeResolveInside('D:\\Glaze\\data\\uploads', '../secret.txt')).toThrow();
    expect(() => safeResolveInside('D:\\Glaze\\data\\uploads', 'bad\0.glb')).toThrow();
    expect(safeResolveInside('D:\\Glaze\\data\\uploads', 'model.glb')).toContain('model.glb');
  });

  it('sanitizes unsafe display names and encodes RFC 5987 Content-Disposition', () => {
    expect(sanitizeDisplayName('../../etc/passwd<script>.glb')).toBe('passwd_script_.glb');
    expect(encodeContentDisposition('my "model"\r\n.glb')).toContain('filename*=UTF-8');
  });

  it('validates GLB, OBJ, and PNG magic bytes', () => {
    const jsonChunk = Buffer.from('{"asset":{"version":"2.0"}} ', 'utf8'); // 28 bytes (4-byte aligned)
    const glb = Buffer.alloc(20 + jsonChunk.length);
    glb.writeUInt32LE(0x46546c67, 0);
    glb.writeUInt32LE(2, 4);
    glb.writeUInt32LE(glb.length, 8);
    glb.writeUInt32LE(jsonChunk.length, 12);
    glb.writeUInt32LE(0x4e4f534a, 16);
    jsonChunk.copy(glb, 20);
    expect(validateAssetBuffer('.glb', glb).valid).toBe(true);
    expect(validateAssetBuffer('.glb', Buffer.from('not-a-glb')).valid).toBe(false);

    expect(validateAssetBuffer('.obj', Buffer.from('v 0 0 0\n')).valid).toBe(true);
    expect(validateAssetBuffer('.obj', Buffer.from([0x76, 0x00, 0x20])).valid).toBe(false);

    const png = Buffer.alloc(32);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
    expect(validatePngBuffer(png)).toBe(true);
    expect(validatePngBuffer(Buffer.from('not-png'))).toBe(false);
  });

  it('validates clean ZIPs and rejects ZIP traversal, bombs, and missing model entries', () => {
    const validZip = buildMinimalZip([{ name: 'model.obj', content: 'v 0 0 0\n' }]);
    expect(validateAssetBuffer('.zip', validZip).valid).toBe(true);

    const traversalZip = buildMinimalZip([{ name: '../evil.obj', content: 'v 0 0 0\n' }]);
    expect(validateAssetBuffer('.zip', traversalZip).valid).toBe(false);

    const bombZip = buildMinimalZip([
      { name: 'model.obj', content: 'v 0 0 0\n', fakeUncompressedSize: 200 * 1024 * 1024 },
    ]);
    expect(validateAssetBuffer('.zip', bombZip).valid).toBe(false);

    const noModelZip = buildMinimalZip([{ name: 'readme.txt', content: 'hi' }]);
    expect(validateAssetBuffer('.zip', noModelZip).valid).toBe(false);
  });
});
