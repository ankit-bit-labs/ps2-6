// Builds one scoped stylesheet per migrated module so the six original
// design systems can coexist inside the unified shell without selector clashes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');
const workspaceRoot = path.resolve(frontendRoot, '..');
const requireFromAuthority = createRequire(path.join(workspaceRoot, 'authority', 'package.json'));
const postcss = requireFromAuthority('postcss');

const modules = [
  {
    name: 'analytics',
    scope: 'module-analytics',
    files: ['theme.css', 'layout.css', 'components.css', 'charts.css'].map((f) =>
      path.join(frontendRoot, 'src/modules/analytics/styles', f)
    ),
  },
  {
    name: 'authority',
    scope: 'module-authority',
    files: ['variables.css', 'layout.css', 'components.css'].map((f) =>
      path.join(frontendRoot, 'src/modules/authority/styles', f)
    ),
  },
  {
    name: 'consumer',
    scope: 'module-consumer',
    files: ['variables.css', 'animations.css', 'layout.css', 'components.css', 'pages.css'].map((f) =>
      path.join(frontendRoot, 'src/modules/consumer/styles', f)
    ),
  },
  {
    name: 'fieldWorker',
    scope: 'module-field-worker',
    files: [path.join(workspaceRoot, 'field-worker/src/index.css')],
  },
  {
    name: 'grievanceAgent',
    scope: 'module-grievance',
    files: [
      path.join(frontendRoot, 'src/modules/grievanceAgent/styles/layout.css'),
      path.join(frontendRoot, 'src/modules/grievanceAgent/styles/components.css'),
      path.join(frontendRoot, 'src/modules/grievanceAgent/styles/pages.css'),
      path.join(workspaceRoot, 'grievance-agent/src/index.css'),
    ],
  },
  {
    name: 'login',
    scope: 'module-login',
    files: [
      path.join(workspaceRoot, 'login/src/index.css'),
      path.join(frontendRoot, 'src/modules/login/styles/konark.css'),
    ],
  },
];

function splitSelectors(selector) {
  const out = [];
  let current = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < selector.length; i += 1) {
    const ch = selector[i];
    if (quote) {
      current += ch;
      if (ch === quote && selector[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === '(' || ch === '[') {
      depth += 1;
      current += ch;
    } else if (ch === ')' || ch === ']') {
      depth -= 1;
      current += ch;
    } else if (ch === ',' && depth === 0) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

function scopeSelector(rawSelector, scope) {
  const root = `.${scope}`;
  return splitSelectors(rawSelector)
    .map((sel) => {
      const s = sel.trim();
      if (!s) return '';
      if (s === '*') return `${root} *`;
      if (s === '*::before') return `${root} *::before`;
      if (s === '*::after') return `${root} *::after`;
      if (/^(:root|html|body|#root)$/.test(s)) return root;
      if (/^(html|body|#root)\s+/.test(s)) {
        return s.replace(/^(html|body|#root)\s+/, `${root} `);
      }
      if (s.startsWith(`.${scope}`)) return s;
      return `${root} ${s}`;
    })
    .filter(Boolean)
    .join(', ');
}

async function scopeModule({ name, scope, files }) {
  const combined = files
    .map((file) => {
      const css = fs.readFileSync(file, 'utf8').replace(/@import\s+[^;]+;/g, '');
      return `/* ${path.relative(workspaceRoot, file)} */\n${css}`;
    })
    .join('\n\n');

  const root = postcss.parse(combined);
  const keyframeNames = [];
  root.walkAtRules(/keyframes$/i, (atRule) => {
    const original = atRule.params.trim();
    keyframeNames.push(original);
    const scopedName = `${scope}-${original}`;
    atRule.params = scopedName;
    atRule._scopedName = scopedName;
    atRule._originalName = original;
  });

  root.walkRules((rule) => {
    const parent = rule.parent;
    if (parent && parent.type === 'atrule' && /keyframes$/i.test(parent.name)) return;
    rule.selector = scopeSelector(rule.selector, scope);
  });

  if (keyframeNames.length) {
    const uniqueNames = [...new Set(keyframeNames)].sort((a, b) => b.length - a.length);
    root.walkDecls(/^animation(-name)?$/i, (decl) => {
      let value = decl.value;
      uniqueNames.forEach((original) => {
        const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(^|[\\s,])${escaped}(?=($|[\\s,]))`, 'g');
        value = value.replace(regex, `$1${scope}-${original}`);
      });
      decl.value = value;
    });
  }

  const outFile = path.join(frontendRoot, 'src/modules', name, 'module.css');
  fs.writeFileSync(outFile, root.toString(), 'utf8');
  console.log(`scoped ${name} -> ${path.relative(frontendRoot, outFile)} (${Math.round(fs.statSync(outFile).size / 1024)} KB)`);
}

for (const mod of modules) {
  // eslint-disable-next-line no-await-in-loop
  await scopeModule(mod);
}
