import * as THREE from 'three';

const invQ = new THREE.Quaternion();
const lastQuat = new THREE.Quaternion(0, 0, 0, NaN);
let lastCanvas: HTMLCanvasElement | null = null;

const axes: Array<{ base: THREE.Vector3; vec: THREE.Vector3; color: string; label: string }> = [
  { base: new THREE.Vector3(1, 0, 0), vec: new THREE.Vector3(), color: '#EF5350', label: 'X' },
  { base: new THREE.Vector3(0, 1, 0), vec: new THREE.Vector3(), color: '#66BB6A', label: 'Y' },
  { base: new THREE.Vector3(0, 0, 1), vec: new THREE.Vector3(), color: '#42A5F5', label: 'Z' },
];

export function drawAxisGizmo(
  canvas: HTMLCanvasElement | null,
  cameraQuaternion: THREE.Quaternion
): void {
  if (!canvas) return;
  if (
    lastCanvas === canvas &&
    Number.isFinite(lastQuat.w) &&
    lastQuat.angleTo(cameraQuaternion) < 1e-4
  ) {
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  lastCanvas = canvas;
  lastQuat.copy(cameraQuaternion);

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const len = 22;

  invQ.copy(cameraQuaternion).invert();
  for (const axis of axes) {
    axis.vec.copy(axis.base).applyQuaternion(invQ);
  }
  axes.sort((a, b) => a.vec.z - b.vec.z);

  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const axis of axes) {
    const ex = cx + axis.vec.x * len;
    const ey = cy - axis.vec.y * len;

    ctx.strokeStyle = axis.color;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.fillStyle = axis.color;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillText(axis.label, cx + axis.vec.x * (len + 9), cy - axis.vec.y * (len + 9));
  }
}
