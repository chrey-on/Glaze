import { describe, expect, it } from 'vitest';
import { extractPaletteFromRgba } from '../utils/brandDna.js';

describe('Brand-DNA Palette Extraction', () => {
  it('returns empty array for empty or invalid buffers', () => {
    expect(extractPaletteFromRgba(new Uint8ClampedArray(0), 0, 0)).toEqual([]);
    expect(extractPaletteFromRgba(new Uint8ClampedArray(4), 2, 2)).toEqual([]);
  });

  it('skips transparent pixels and prioritizes distinct chromatic brand colors', () => {
    // 4x2 image: 2 transparent pixels, 3 white pixels, 2 gold pixels, 1 sage pixel
    const pixels: Array<[number, number, number, number]> = [
      [0, 0, 0, 0],
      [255, 0, 0, 10],
      [250, 250, 250, 255],
      [252, 252, 252, 255],
      [248, 248, 248, 255],
      [212, 180, 123, 255],
      [212, 180, 123, 255],
      [90, 150, 100, 255],
    ];
    const rgba = new Uint8ClampedArray(pixels.flat());
    const palette = extractPaletteFromRgba(rgba, 4, 2, 3);

    expect(palette.length).toBe(3);
    expect(palette[0]).toBe('#D4B47B');
    expect(palette).toContain('#5A9664');
  });
});
