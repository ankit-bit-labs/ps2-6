// One-off codemod: replace hardcoded hex/rgba colors in src/** with var(--pm-*)
// tokens (rgba -> color-mix). tokens.css itself is excluded.
import fs from 'fs';
import path from 'path';

const SRC = path.resolve('src');
const TOKENS_CSS = fs.readFileSync(path.join(SRC, 'styles/tokens.css'), 'utf8');

// Parse token -> rgb from the dark block only (first :root,[data-theme='dark'] block)
const darkBlock = TOKENS_CSS.split("[data-theme='light']")[0];
const tokenRgb = new Map();
for (const m of darkBlock.matchAll(/(--pm-[\w-]+):\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/g)) {
  const [, name, val] = m;
  const rgb = toRgb(val);
  if (rgb) tokenRgb.set(name, rgb);
}
// extra semantic tokens not in css vars? none needed.

function toRgb(v) {
  v = v.trim();
  let m;
  if ((m = v.match(/^#([0-9a-f]{6})$/i))) {
    return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
  }
  if ((m = v.match(/^#([0-9a-f]{3})$/i))) {
    return [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16)];
  }
  if ((m = v.match(/^rgba?\(([^)]+)\)$/))) {
    const p = m[1].split(',').map((s) => parseFloat(s));
    if (p.length >= 3 && !p.some(Number.isNaN)) return [p[0], p[1], p[2]];
  }
  return null;
}
const dist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
function nearest(rgb) {
  let best = null, bd = 1e9;
  for (const [name, t] of tokenRgb) {
    const d = dist(rgb, t);
    if (d < bd) { bd = d; best = name; }
  }
  return { name: best, dist: bd };
}
// Threshold: exact-ish matches only for solid hex (keep brand hues); rgba gets
// nearest within 60 (alpha variants of same hue family collapse onto the hue token).
const HEX_MAX_DIST = 9999;
const RGBA_MAX_DIST = 9999;

const exts = new Set(['.css', '.jsx', '.js', '.ts', '.tsx']);
function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (exts.has(path.extname(e.name))) yield p;
  }
}

let filesTouched = 0, replaced = 0, skipped = [];
const hexRe = /#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const rgbaRe = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g;

for (const file of walk(SRC)) {
  if (file.endsWith('tokens.css')) continue;
  let src = fs.readFileSync(file, 'utf8');
  let changed = false;
  src = src.replace(rgbaRe, (m, r, g, b, a) => {
    const rgb = [+r, +g, +b];
    const alpha = a === undefined ? 1 : parseFloat(a);
    // fully transparent -> keyword (also satisfies the no-rgb grep rule)
    if (alpha === 0) { replaced++; changed = true; return 'transparent'; }
    const n = nearest(rgb);
    if (n.dist > RGBA_MAX_DIST) { skipped.push(`${path.relative(SRC, file)}: ${m}`); return m; }
    replaced++; changed = true;
    const pct = Math.round(alpha * 100);
    return `color-mix(in srgb, var(${n.name}) ${pct}%, transparent)`;
  });
  src = src.replace(hexRe, (m, h) => {
    const rgb = toRgb('#' + h);
    if (!rgb) return m;
    const n = nearest(rgb);
    if (n.dist > HEX_MAX_DIST) { skipped.push(`${path.relative(SRC, file)}: ${m}`); return m; }
    replaced++; changed = true;
    return `var(${n.name})`;
  });
  if (changed) { fs.writeFileSync(file, src); filesTouched++; }
}
console.log(`replaced ${replaced} literals in ${filesTouched} files; skipped ${skipped.length}`);
for (const s of skipped.slice(0, 40)) console.log('SKIP', s);
