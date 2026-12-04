import { spawn } from 'node:child_process';
import fs from 'node:fs';

const EDGE_PATHS = [
  `${process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)'}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles ?? 'C:\\Program Files'}\\Microsoft\\Edge\\Application\\msedge.exe`,
];

const edgeBin = EDGE_PATHS.find((p) => fs.existsSync(p));
const targetUrl = process.env.GLAZE_URL ?? 'http://127.0.0.1:4173/?worker=1';

if (!edgeBin) {
  console.error('[glaze-worker] Microsoft Edge executable not found.');
  process.exit(1);
}

console.log(`[glaze-worker] starting headless Edge worker against ${targetUrl}`);
const child = spawn(
  edgeBin,
  ['--headless=new', '--disable-gpu-sandbox', '--use-angle=d3d11', targetUrl],
  { stdio: 'inherit' }
);

const stop = () => {
  if (!child.killed) child.kill('SIGTERM');
  process.exit(0);
};

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
