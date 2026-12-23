import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import fs from 'fs';
import path from 'path';

const A = process.argv[2] || 'tests/baseline';
const B = process.argv[3] || 'tests/after';
const files = fs.readdirSync(A).filter((f) => f.endsWith('.png'));
const diffs = [];
let same = 0, missing = 0;
for (const f of files) {
  const pa = path.join(A, f), pb = path.join(B, f);
  if (!fs.existsSync(pb)) { missing++; diffs.push({ file: f, status: 'missing-in-after' }); continue; }
  const ia = PNG.sync.read(fs.readFileSync(pa));
  const ib = PNG.sync.read(fs.readFileSync(pb));
  if (ia.width !== ib.width || ia.height !== ib.height) {
    diffs.push({ file: f, status: `size ${ia.width}x${ia.height} vs ${ib.width}x${ib.height}` });
    continue;
  }
  const out = new PNG({ width: ia.width, height: ia.height });
  const n = pixelmatch(ia.data, ib.data, out.data, ia.width, ia.height, { threshold: 0.1 });
  const pct = (n / (ia.width * ia.height) * 100).toFixed(2);
  if (n === 0) same++;
  else diffs.push({ file: f, status: `diff ${n}px (${pct}%)` });
}
console.log(`identical: ${same}/${files.length}, missing: ${missing}, different: ${diffs.length}`);
for (const d of diffs) console.log(d.status.padEnd(28), d.file);
fs.writeFileSync(path.join(B, 'diff_report.json'), JSON.stringify(diffs, null, 2));
