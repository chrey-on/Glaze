import type { CameraRig } from './schema.js';

export type Vec3Tuple = [number, number, number];

export interface CameraTransformResult {
  position: Vec3Tuple;
  target: Vec3Tuple;
}

export function computeSphericalCameraPosition(
  rig: CameraRig,
  boundingRadius: number,
  centerY: number
): CameraTransformResult {
  const safeRadius = Number.isFinite(boundingRadius) && boundingRadius > 0.05 ? boundingRadius : 0.75;
  const safeCenterY = Number.isFinite(centerY) ? centerY : 0.5;
  const halfFovRad = ((rig.fov * Math.PI) / 180) * 0.5;
  const sinHalf = Math.max(Math.sin(halfFovRad), 0.1);
  const distance = (safeRadius / sinHalf) * rig.distanceFactor;

  const azRad = (rig.azimuthDeg * Math.PI) / 180;
  const elRad = (rig.elevationDeg * Math.PI) / 180;

  const cosEl = Math.cos(elRad);
  const targetY = safeCenterY + rig.targetYOffset;

  const x = distance * cosEl * Math.sin(azRad);
  const y = targetY + distance * Math.sin(elRad);
  const z = distance * cosEl * Math.cos(azRad);

  return {
    position: [x, y, z],
    target: [0, targetY, 0],
  };
}

export interface NormalizationResult {
  scale: number;
  offset: Vec3Tuple;
  normalizedRadius: number;
  normalizedCenterY: number;
  size: Vec3Tuple;
}

export function computeNormalizationTransform(
  min: Vec3Tuple,
  max: Vec3Tuple,
  targetSpan = 1.9,
  pedestalTopY = 0
): NormalizationResult {
  const rawDx = Math.max(0, (Number.isFinite(max[0]) ? max[0] : 0) - (Number.isFinite(min[0]) ? min[0] : 0));
  const rawDy = Math.max(0, (Number.isFinite(max[1]) ? max[1] : 0) - (Number.isFinite(min[1]) ? min[1] : 0));
  const rawDz = Math.max(0, (Number.isFinite(max[2]) ? max[2] : 0) - (Number.isFinite(min[2]) ? min[2] : 0));

  const maxDim = Math.max(rawDx, rawDy, rawDz);
  const scale = maxDim > 1e-5 ? targetSpan / maxDim : 1;

  const centerX = ((min[0] ?? 0) + (max[0] ?? 0)) * 0.5;
  const centerZ = ((min[2] ?? 0) + (max[2] ?? 0)) * 0.5;
  const minY = Number.isFinite(min[1]) ? min[1] : 0;

  const sx = rawDx * scale;
  const sy = rawDy * scale;
  const sz = rawDz * scale;

  const normalizedRadius = Math.max(Math.hypot(sx, sy, sz) * 0.5, 0.25);
  const normalizedCenterY = pedestalTopY + sy * 0.5;

  return {
    scale,
    offset: [-centerX * scale, pedestalTopY - minY * scale, -centerZ * scale],
    normalizedRadius,
    normalizedCenterY,
    size: [sx, sy, sz],
  };
}
