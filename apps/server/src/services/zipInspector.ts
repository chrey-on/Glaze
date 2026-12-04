export interface ZipInspectResult {
  valid: boolean;
  entryCount: number;
  totalUncompressedBytes: number;
  reason?: string;
}

const MAX_ZIP_ENTRIES = 250;
const MAX_ZIP_UNCOMPRESSED = 250 * 1024 * 1024; // 250 MB
const MAX_COMPRESSION_RATIO = 100;

function isUnsafeEntryName(name: string): boolean {
  if (!name || name.includes('\0')) return true;
  if (name.startsWith('/') || name.startsWith('\\')) return true;
  if (/^[a-zA-Z]:/.test(name)) return true;
  const segments = name.split(/[\\/]+/);
  return segments.some((s) => s === '..');
}

export function inspectZipBuffer(buf: Buffer): ZipInspectResult {
  if (buf.length < 22) {
    return { valid: false, entryCount: 0, totalUncompressedBytes: 0, reason: 'Truncated ZIP file' };
  }

  // Locate End of Central Directory (0x06054b50) scanning backwards (max 64KB comment)
  const minOffset = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    return { valid: false, entryCount: 0, totalUncompressedBytes: 0, reason: 'Missing ZIP central directory' };
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdSize = buf.readUInt32LE(eocdOffset + 12);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  if (totalEntries > MAX_ZIP_ENTRIES) {
    return {
      valid: false,
      entryCount: totalEntries,
      totalUncompressedBytes: 0,
      reason: `ZIP exceeds max ${MAX_ZIP_ENTRIES} entries`,
    };
  }

  if (cdOffset + cdSize > eocdOffset) {
    return { valid: false, entryCount: 0, totalUncompressedBytes: 0, reason: 'Corrupt ZIP directory offset' };
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  let hasModelEntry = false;

  for (let i = 0; i < totalEntries; i += 1) {
    if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== 0x02014b50) {
      return { valid: false, entryCount: i, totalUncompressedBytes: totalUncompressed, reason: 'Invalid ZIP entry header' };
    }

    const compressedSize = buf.readUInt32LE(cursor + 20);
    const uncompressedSize = buf.readUInt32LE(cursor + 24);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);

    const nameEnd = cursor + 46 + nameLen;
    if (nameEnd > buf.length) {
      return { valid: false, entryCount: i, totalUncompressedBytes: totalUncompressed, reason: 'Truncated ZIP entry name' };
    }

    const name = buf.subarray(cursor + 46, nameEnd).toString('utf8');
    if (isUnsafeEntryName(name)) {
      return { valid: false, entryCount: i, totalUncompressedBytes: totalUncompressed, reason: `Unsafe ZIP path: ${name}` };
    }

    if (uncompressedSize > 1024 * 1024 && compressedSize > 0) {
      if (uncompressedSize / compressedSize > MAX_COMPRESSION_RATIO) {
        return { valid: false, entryCount: i, totalUncompressedBytes: totalUncompressed, reason: 'Suspicious ZIP compression ratio' };
      }
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED) {
      return {
        valid: false,
        entryCount: i + 1,
        totalUncompressedBytes: totalUncompressed,
        reason: 'ZIP uncompressed size exceeds 250 MB limit',
      };
    }

    const lower = name.toLowerCase();
    if (lower.endsWith('.obj') || lower.endsWith('.glb') || lower.endsWith('.gltf')) {
      hasModelEntry = true;
    }

    cursor = nameEnd + extraLen + commentLen;
  }

  if (!hasModelEntry) {
    return {
      valid: false,
      entryCount: totalEntries,
      totalUncompressedBytes: totalUncompressed,
      reason: 'ZIP archive must contain an .obj, .glb, or .gltf model',
    };
  }

  return { valid: true, entryCount: totalEntries, totalUncompressedBytes: totalUncompressed };
}
