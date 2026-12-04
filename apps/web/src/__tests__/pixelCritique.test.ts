import { describe, expect, it } from 'vitest';
import { analyzeRenderedPixels } from '../engine/pixelCritique.js';

describe('analyzeRenderedPixels', () => {
  it('detects edge clipping and high highlight exposure', async () => {
    const w = 100;
    const h = 100;
    const rgba = new Uint8ClampedArray(w * h * 4);

    // Fill dark background (#101010)
    for (let i = 0; i < w * h; i += 1) {
      rgba[i * 4] = 16;
      rgba[i * 4 + 1] = 16;
      rgba[i * 4 + 2] = 16;
      rgba[i * 4 + 3] = 255;
    }

    // Draw bright subject touching top and left edges
    for (let y = 0; y < 50; y += 1) {
      for (let x = 0; x < 50; x += 1) {
        const idx = (y * w + x) * 4;
        rgba[idx] = 252;
        rgba[idx + 1] = 252;
        rgba[idx + 2] = 252;
        rgba[idx + 3] = 255;
      }
    }

    const metrics = await analyzeRenderedPixels(rgba, w, h, [16, 16, 16], false);
    expect(metrics.clippedEdges).toContain('top');
    expect(metrics.clippedEdges).toContain('left');
    expect(metrics.fillRatio).toBeGreaterThan(0.2);
    expect(metrics.highlightClipRatio).toBeGreaterThan(0.9);
  });

  it('handles transparent mode alpha channel cleanly', async () => {
    const w = 40;
    const h = 40;
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Center 10x10 opaque grey square
    for (let y = 15; y < 25; y += 1) {
      for (let x = 15; x < 25; x += 1) {
        const idx = (y * w + x) * 4;
        rgba[idx] = 128;
        rgba[idx + 1] = 128;
        rgba[idx + 2] = 128;
        rgba[idx + 3] = 255;
      }
    }

    const metrics = await analyzeRenderedPixels(rgba, w, h, [0, 0, 0], true);
    expect(metrics.clippedEdges).toEqual([]);
    expect(metrics.fillRatio).toBeCloseTo(100 / 1600, 2);
  });
});
