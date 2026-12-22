// Guard script enforced by `npm run test:grep`.
// Fails if:
//  1. Any frontend file outside src/supabase/client.js imports @supabase/supabase-js.
//  2. Any frontend file queries Supabase tables/RPC/storage directly (.from/.rpc/.storage).
//  3. Any frontend file or .env* template exposes secret/service_role keys.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const ALLOWED_SUPABASE_IMPORT = path.normalize(path.join(SRC, 'supabase', 'client.js'));

const CODE_EXTS = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx']);
const violations = [];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(SRC).filter((f) => CODE_EXTS.has(path.extname(f)));
for (const file of files) {
  const norm = path.normalize(file);
  const rel = path.relative(ROOT, norm);
  const text = fs.readFileSync(norm, 'utf8');

  if (norm !== ALLOWED_SUPABASE_IMPORT && /@supabase\/supabase-js/.test(text)) {
    violations.push(`${rel}: imports @supabase/supabase-js outside src/supabase/client.js`);
  }
  // Direct PostgREST/Storage/RPC calls on a supabase client
  if (/\b(?:supabase|sb|getSupabase\(\))\s*\.\s*(?:from|rpc|storage|schema)\b/.test(text)) {
    violations.push(`${rel}: direct Supabase table/rpc/storage access is forbidden`);
  }
  // Secret / service_role key references (ignore explanatory comments)
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    if (/VITE_SUPABASE_(?:SECRET|SERVICE_ROLE)/i.test(line) || /\bsb_secret_[A-Za-z0-9_-]{8,}/.test(line)) {
      violations.push(`${rel}:${idx + 1}: secret/service_role key reference in frontend code`);
    }
  });
}

// Check frontend .env* files (never print values!)
for (const name of fs.readdirSync(ROOT)) {
  if (!name.startsWith('.env')) continue;
  const full = path.join(ROOT, name);
  if (!fs.statSync(full).isFile()) continue;
  const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    if (/^VITE_SUPABASE_(?:SECRET|SERVICE_ROLE)/i.test(trimmed) || /sb_secret_[A-Za-z0-9_-]{8,}/.test(trimmed)) {
      violations.push(`${name}:${idx + 1}: secret/service_role key in frontend env file`);
    }
  });
}

if (violations.length > 0) {
  console.error('Direct Supabase / secret guard FAILED:');
  for (const v of violations) console.error('  -', v);
  process.exit(1);
}

console.log(`check-no-direct-supabase: OK (${files.length} source files scanned)`);
