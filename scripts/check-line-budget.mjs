import fs from 'node:fs';
import path from 'node:path';

const MAX_LINES = 220;
const ROOTS = ['packages/shared/src', 'apps/server/src', 'apps/web/src'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.css']);

function walk(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules' || entry.name === 'dist') {
        continue;
      }
      walk(full, results);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (EXTENSIONS.has(ext) && !entry.name.includes('.test.')) {
        results.push(full);
      }
    }
  }
  return results;
}

const files = ROOTS.flatMap((r) => walk(path.resolve(r)));
const stats = files.map((f) => {
  const count = fs.readFileSync(f, 'utf8').split(/\r?\n/).length;
  return { file: path.relative(process.cwd(), f), lines: count };
});

stats.sort((a, b) => b.lines - a.lines);
const violations = stats.filter((s) => s.lines > MAX_LINES);
const maxEntry = stats[0];

console.log(
  `[lint:budget] Checked ${stats.length} source files (max allowed: ${MAX_LINES} lines; largest: ${maxEntry?.file ?? 'none'} = ${maxEntry?.lines ?? 0} lines)`
);

if (violations.length > 0) {
  console.error('\nLine budget violations:');
  for (const v of violations) {
    console.error(`  - ${v.file}: ${v.lines} lines (exceeds ${MAX_LINES})`);
  }
  process.exit(1);
}
