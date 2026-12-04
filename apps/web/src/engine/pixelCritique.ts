import type { CritiqueMetrics } from '@glaze/shared';
import { yieldToMain } from '../utils/platformEnhancements.js';

export async function analyzeRenderedPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bgRgb: [number, number, number],
  transparent: boolean
): Promise<CritiqueMetrics> {
  const totalPixels = width * height;
  if (totalPixels === 0 || rgba.length < totalPixels * 4) {
    return {
      clippedEdges: [],
      fillRatio: 0,
      medianLuminance: 0.5,
      highlightClipRatio: 0,
    };
  }

  const marginX = Math.max(2, Math.floor(width * 0.025));
  const marginY = Math.max(2, Math.floor(height * 0.025));
  const hist = new Uint32Array(32);

  let fgCount = 0;
  let clippedHighCount = 0;
  let touchTop = false;
  let touchBottom = false;
  let touchLeft = false;
  let touchRight = false;

  let deadline = typeof performance !== 'undefined' ? performance.now() + 50 : Infinity;

  // Step by 2 pixels horizontally & vertically for fast deterministic sampling
  const step = width >= 1024 ? 2 : 1;
  let sampledFg = 0;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx] ?? 0;
      const g = rgba[idx + 1] ?? 0;
      const b = rgba[idx + 2] ?? 0;
      const a = rgba[idx + 3] ?? 255;

      const isSubject = transparent
        ? a > 30
        : Math.abs(r - bgRgb[0]) + Math.abs(g - bgRgb[1]) + Math.abs(b - bgRgb[2]) > 28;

      if (isSubject) {
        fgCount += step * step;
        sampledFg += 1;

        if (y < marginY) touchTop = true;
        if (y >= height - marginY) touchBottom = true;
        if (x < marginX) touchLeft = true;
        if (x >= width - marginX) touchRight = true;

        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const bin = Math.min(31, Math.max(0, Math.floor(lum * 32)));
        hist[bin] = (hist[bin] ?? 0) + 1;
        if (lum > 0.94) clippedHighCount += 1;
      }
    }

    if (typeof performance !== 'undefined' && performance.now() >= deadline) {
      await yieldToMain();
      deadline = performance.now() + 50;
    }
  }

  const clippedEdges: CritiqueMetrics['clippedEdges'] = [];
  if (touchTop) clippedEdges.push('top');
  if (touchBottom) clippedEdges.push('bottom');
  if (touchLeft) clippedEdges.push('left');
  if (touchRight) clippedEdges.push('right');

  let medianLuminance = 0.5;
  if (sampledFg > 0) {
    const half = sampledFg * 0.5;
    let acc = 0;
    for (let i = 0; i < 32; i += 1) {
      acc += hist[i] ?? 0;
      if (acc >= half) {
        medianLuminance = (i + 0.5) / 32;
        break;
      }
    }
  }

  return {
    clippedEdges,
    fillRatio: Math.min(1, Math.max(0, fgCount / totalPixels)),
    medianLuminance: Number(medianLuminance.toFixed(3)),
    highlightClipRatio: sampledFg > 0 ? Number((clippedHighCount / sampledFg).toFixed(3)) : 0,
  };
}
