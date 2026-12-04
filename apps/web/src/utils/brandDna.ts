interface ColorBucket {
  rSum: number;
  gSum: number;
  bSum: number;
  count: number;
  score: number;
}

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

export function extractPaletteFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  maxColors = 4
): string[] {
  const totalPixels = width * height;
  if (totalPixels <= 0 || rgba.length < totalPixels * 4 || maxColors <= 0) {
    return [];
  }

  const buckets = new Map<number, ColorBucket>();

  for (let i = 0; i < totalPixels * 4; i += 4) {
    const a = rgba[i + 3] ?? 0;
    if (a < 128) continue;

    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;

    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const maxCh = Math.max(r, g, b);
    const minCh = Math.min(r, g, b);
    const saturation = (maxCh - minCh) / 255;
    const weight = 0.35 + saturation * 2.2;

    const existing = buckets.get(key);
    if (existing) {
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
      existing.count += 1;
      existing.score += weight;
    } else {
      buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1, score: weight });
    }
  }

  const ranked = Array.from(buckets.values())
    .sort((a, b) => b.score - a.score)
    .map((b) => [b.rSum / b.count, b.gSum / b.count, b.bSum / b.count] as const);

  const selected: Array<readonly [number, number, number]> = [];
  for (const rgb of ranked) {
    const tooClose = selected.some(
      (s) => Math.hypot(rgb[0] - s[0], rgb[1] - s[1], rgb[2] - s[2]) < 42
    );
    if (!tooClose) {
      selected.push(rgb);
      if (selected.length >= maxColors) break;
    }
  }

  return selected.map(([r, g, b]) => `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`);
}

export function extractBrandPaletteFromDataUrl(dataUrl: string, maxColors = 4): Promise<string[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 96;
        const w = Math.max(1, Math.min(maxDim, img.naturalWidth || maxDim));
        const h = Math.max(1, Math.min(maxDim, img.naturalHeight || maxDim));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve([]);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        resolve(extractPaletteFromRgba(data.data, w, h, maxColors));
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => resolve([]);
    img.src = dataUrl;
  });
}
