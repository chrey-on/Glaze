import { describe, expect, it } from 'vitest';
import { computeNormalizationTransform, computeSphericalCameraPosition } from '../math.js';

describe('spherical camera & normalization math', () => {
  it('computes deterministic camera position at zero azimuth', () => {
    const res = computeSphericalCameraPosition(
      {
        azimuthDeg: 0,
        elevationDeg: 0,
        distanceFactor: 2,
        fov: 60,
        targetYOffset: 0,
      },
      0.5,
      1.0
    );

    // sin(30deg) = 0.5 => distance = (0.5 / 0.5) * 2 = 2
    expect(res.target).toEqual([0, 1.0, 0]);
    expect(res.position[0]).toBeCloseTo(0, 5);
    expect(res.position[1]).toBeCloseTo(1.0, 5);
    expect(res.position[2]).toBeCloseTo(2.0, 5);
  });

  it('normalizes off-center huge meshes onto pedestalTopY', () => {
    const norm = computeNormalizationTransform([100, 50, -200], [300, 450, 0], 2.0, 0.5);
    expect(norm.scale).toBeCloseTo(2.0 / 400, 6);
    expect(norm.size[1]).toBeCloseTo(2.0, 6);
    // min.y * scale + offset[1] === pedestalTopY
    expect(50 * norm.scale + norm.offset[1]).toBeCloseTo(0.5, 6);
    // centerX * scale + offset[0] === 0
    expect(200 * norm.scale + norm.offset[0]).toBeCloseTo(0, 6);
  });

  it('handles degenerate zero-size bounding boxes without NaN', () => {
    const norm = computeNormalizationTransform([0, 0, 0], [0, 0, 0]);
    expect(Number.isFinite(norm.scale)).toBe(true);
    expect(norm.normalizedRadius).toBeGreaterThanOrEqual(0.25);
  });
});
