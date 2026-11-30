#!/usr/bin/env node
/**
 * Size budgets (plan §9.5, §7.5), run automatically after `next build`
 * (npm `postbuild`). Measures the static export in out/ (gzip -9 sizes, the
 * transfer size the CDN serves compressed) and fails the build when a
 * budget in scripts/budgets.json is exceeded, or when a dev-only page leaked
 * into the export (plan §9.6).
 *   node scripts/check-budgets.mjs [--json]
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'out');
const budgets = JSON.parse(readFileSync(path.join(ROOT, 'scripts/budgets.json'), 'utf8')).limits;
const gz = (f) => gzipSync(readFileSync(f), { level: 9 }).length;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
function walk(d, o = []) {
  if (!existsSync(d)) return o;
  for (const n of readdirSync(d)) {
    const p = path.join(d, n);
    if (statSync(p).isDirectory()) walk(p, o);
    else o.push(p);
  }
  return o;
}
const errors = [];
const rows = [];
const check = (label, value, limit) => {
  rows.push({ label, value, limit });
  if (limit !== undefined && value > limit) errors.push(`${label}: ${kb(value)} > budget ${kb(limit)}`);
};

if (!existsSync(OUT)) {
  console.error('check-budgets: out/ not found (run `next build` first)');
  process.exit(1);
}
if (existsSync(path.join(OUT, 'dev'))) errors.push('out/dev exists: a dev-only page leaked into the production export (plan §9.6)');

// First-load JS: every script the shell HTML references.
const html = readFileSync(path.join(OUT, 'index.html'), 'utf8');
// `noModule` scripts (Next's legacy polyfills) are skipped by every browser
// with ES-module support, so they are reported but not counted.
const tags = [...html.matchAll(/<script([^>]*)\ssrc="([^"]+\.js)"([^>]*)>/g)].map((m) => ({ src: path.join(OUT, m[2]), legacy: /nomodule/i.test(m[1] + m[3]) }));
const initialSet = new Set(tags.map((t) => t.src));
const firstLoad = tags.filter((t) => !t.legacy).reduce((n, t) => n + gz(t.src), 0);
check('first-load JS (module scripts in index.html)', firstLoad, budgets.firstLoadJsGzip);
rows.push({ label: 'legacy polyfills (noModule, old browsers only)', value: tags.filter((t) => t.legacy).reduce((n, t) => n + gz(t.src), 0) });
check('index.html', gz(path.join(OUT, 'index.html')), budgets.htmlGzip);

// Lazy JS chunks (template entries and other on-demand code).
const js = walk(path.join(OUT, '_next/static')).filter((f) => f.endsWith('.js'));
// Next's own manifests (`_buildManifest.js`, …) are not app code.
const lazy = js.filter((f) => !initialSet.has(f) && !path.basename(f).startsWith('_'));
for (const f of lazy) check(`lazy chunk ${path.basename(f)}`, gz(f), budgets.templateJsGzip);
// A diner loads the module scripts plus ONE template's lazy chunks: its own chunk
// and every chunk the bundler shares between templates. Turbopack lists them in the
// loader of each dynamic import: Promise.all(["static/chunks/a.css","static/chunks/b.js",...].map(...)).
const loaders = new Map();
for (const f of js) {
  for (const m of readFileSync(f, 'utf8').matchAll(/Promise\.all\(\[((?:"[^"]+",?)+)\]\.map\(/g)) {
    const files = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => path.join(OUT, '_next', x[1]));
    const own = files.filter((x) => x.endsWith('.js') && existsSync(x) && !initialSet.has(x));
    if (own.length) loaders.set(own.join('|'), files);
  }
}
const dinerOf = (files) => firstLoad + files.filter((x) => x.endsWith('.js') && !initialSet.has(x)).reduce((n, x) => n + gz(x), 0);
const labelOf = (files) => {
  const cssFile = files.find((x) => x.endsWith('.css') && existsSync(x));
  const tpl = cssFile ? /data-template=["']?([a-z]+)/.exec(readFileSync(cssFile, 'utf8'))?.[1] : undefined;
  return tpl ?? files.filter((x) => x.endsWith('.js')).map((x) => path.basename(x)).join('+');
};
// Only loaders that carry a template's CSS are templates (the rest are small data chunks such as l2 dictionaries).
const templateLoaders = [...loaders.values()].filter((files) => files.some((x) => x.endsWith('.css') && /data-template=/.test(readFileSync(x, 'utf8'))));
if (templateLoaders.length) for (const files of templateLoaders) check(`diner total JS, ${labelOf(files)} (first load + its own and shared chunks)`, dinerOf(files), budgets.dinerTotalJsGzip);
else check('diner total JS (first load + largest lazy chunk)', firstLoad + Math.max(0, ...lazy.map(gz)), budgets.dinerTotalJsGzip);

// CSS: global (linked by index.html) vs. each template's chunk.
const css = walk(path.join(OUT, '_next/static')).filter((f) => f.endsWith('.css'));
const linked = new Set([...html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((m) => path.join(OUT, m[1])));
for (const f of css) {
  const text = readFileSync(f, 'utf8');
  const tpl = /data-template=["']?([a-z]+)/.exec(text)?.[1];
  if (tpl) check(`template CSS ${tpl} (${path.basename(f)})`, gz(f), budgets.templateCssGzip);
  else check(`${linked.has(f) ? 'global' : 'lazy'} CSS ${path.basename(f)}`, gz(f), budgets.globalCssGzip);
}

// Fonts: critical (preloaded Arabic) faces per template, and all faces.
for (const dir of walk(path.join(OUT, 'fonts')).map((f) => path.dirname(f)).filter((d, i, a) => a.indexOf(d) === i)) {
  const id = path.basename(dir);
  const woff = readdirSync(dir).filter((n) => n.endsWith('.woff2')).map((n) => path.join(dir, n));
  const size = (fs) => fs.reduce((n, f) => n + statSync(f).size, 0);
  check(`fonts ${id}: Arabic subsets (first paint, preloaded)`, size(woff.filter((f) => f.includes('-arabic.'))), budgets.fontsFirstPaint?.[id]);
  check(`fonts ${id}: all subsets`, size(woff), budgets.fontsAll?.[id]);
}

// core/ (plan §9.5 "core ≤ 25 KB gzip"): bundled chunks mix core with the
// framework, so core is measured on its own: every src/core module
// transpiled (TypeScript), minified (Next's bundled terser, as production
// code ships) and gzipped together — all of core, as once templates import
// all of it. The lazy l2 dictionaries (core/dict/<l2>.ts other than ar/en)
// load only for their language and are left out.
{
  const ts = (await import('typescript')).default;
  const { minify } = (await import('next/dist/compiled/terser/bundle.min.js')).default;
  const coreDir = path.join(ROOT, 'src/core');
  const LAZY_DICT = /[\\/]dict[\\/](?!ar\.ts$|en\.ts$)[a-z]+\.ts$/;
  const sources = walk(coreDir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts') && !LAZY_DICT.test(f)).sort();
  const js = [];
  for (const f of sources) {
    const out = ts.transpileModule(readFileSync(f, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    js.push((await minify(out, { module: true, compress: true, mangle: true })).code ?? '');
  }
  check(`core (src/core, ${sources.length} modules, minified, gzip)`, gzipSync(Buffer.from(js.join('\n')), { level: 9 }).length, budgets.coreGzip);
}

if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 2));
else for (const r of rows) console.log(`${r.limit !== undefined && r.value > r.limit ? '✗' : '·'} ${r.label.padEnd(58)} ${kb(r.value).padStart(9)}${r.limit !== undefined ? `  / ${kb(r.limit)}` : ''}`);
if (errors.length) {
  console.error(`\ncheck-budgets: ${errors.length} problem(s)\n` + errors.map((e) => `  ✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log('\ncheck-budgets: ok');
