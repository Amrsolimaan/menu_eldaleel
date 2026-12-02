#!/usr/bin/env node
/**
 * Token guard (plan §2.1, §2.16, §9.1), run by `npm run lint`:
 *   node --experimental-strip-types scripts/check-tokens.mjs
 *  1. raw colors / font literals only in src/styles/base.tokens.css and
 *     src/templates/<id>/tokens.css (CSS) and in sprites never;
 *  2. a template reads no other template's prefix; src/ui reads only role +
 *     base tokens;
 *  3. no barrel files (src/**\/index.ts[x]);
 *  4. every color-mix() in a token file equals the TS recipe in
 *     src/core/brand.ts, and every recipe entry exists in the CSS;
 *  5. restaurant tokens ∪ base tokens reproduce design.html L56–175 exactly
 *     (modulo the documented scope / move / lift / fallback-face changes);
 *  6. the design default palette passes the contrast guard unchanged;
 *  7. every @font-face url exists under public/.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND_RECIPES, derivePalette, registerBrandRecipe } from '../src/core/brand.ts';
import { BOUTIQUE_RECIPE } from '../src/templates/boutique/recipe.ts';

registerBrandRecipe('boutique', BOUTIQUE_RECIPE);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const read = (f) => readFileSync(f, 'utf8');
const errors = [];
const fail = (f, msg) => errors.push(`${path.isAbsolute(f) ? rel(f) : f}: ${msg}`);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const files = [...walk(path.join(ROOT, 'app')), ...walk(path.join(ROOT, 'src'))];
const TEMPLATES = ['restaurant', 'universal', 'retail', 'boutique'];
const PREFIX = { retail: '--rt-', boutique: '--lx-', universal: '--uv-' }; // restaurant keeps the design's unprefixed names
const ROLES = ['--brand-primary', '--brand-accent', '--brand-ink', '--c-paper', '--c-paper-deep', '--c-line', '--c-line-strong', '--c-muted',
  '--c-faint', '--c-on-primary', '--c-primary-soft', '--c-accent-soft', '--c-mint', '--c-mint-soft', '--font-display', '--sh-btn'];
const BASE = path.join(ROOT, 'src/styles/base.tokens.css');
const isTokenFile = (f) => f === BASE || /src[\\/]templates[\\/][a-z]+[\\/]tokens\.css$/.test(f);
const templateOf = (f) => /src[\\/]templates[\\/]([a-z]+)[\\/]/.exec(f)?.[1];

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const stripUrls = (s) => s.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g, 'url()');
const RAW = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch)\(/;
const NAMED_LIST = 'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen';
const NAMED = new RegExp(`(?<![\\w-])(?:${NAMED_LIST.split(' ').join('|')})(?![\\w-])`, 'i');

/** `{ name: value }` of the custom properties declared in a CSS text (comments removed). */
function declarations(css) {
  const out = new Map();
  for (const m of stripComments(css).matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;{}]*);/g)) out.set(m[1], m[2].replace(/\s+/g, ' ').trim());
  return out;
}
function valuesOf(css) {
  const out = [];
  for (const m of stripUrls(stripComments(css)).matchAll(/(^|[;{\s])([a-zA-Z-]+)\s*:\s*([^;{}]*)/g)) out.push([m[2], m[3]]);
  return out;
}

// 1 + 2: CSS files
const baseDecls = declarations(read(BASE));
const baseNames = new Set([...baseDecls.keys()]);
for (const f of files.filter((f) => f.endsWith('.css'))) {
  const css = read(f);
  const tpl = templateOf(f);
  if (!isTokenFile(f)) {
    for (const [prop, value] of valuesOf(css)) {
      if (RAW.test(value) || (!prop.startsWith('--') && NAMED.test(value.replace(/var\([^)]*\)/g, '')))) fail(f, `raw color in "${prop}: ${value.slice(0, 60)}" (tokens only, plan §2.16)`);
      if (/^font-family$/i.test(prop) && !/^(?:var\(|inherit|initial|unset)/.test(value.trim())) fail(f, `font-family literal "${value}" (token files only)`);
      if (/^font$/i.test(prop) && /["']/.test(value)) fail(f, `font shorthand with a family literal "${value}"`);
    }
    if (/@font-face/.test(css)) fail(f, '@font-face outside a token file');
  }
  const used = [...stripComments(css).matchAll(/var\((--[a-zA-Z0-9-]+)/g)].map((m) => m[1]);
  if (tpl) {
    for (const [other, pre] of Object.entries(PREFIX)) if (other !== tpl && used.some((u) => u.startsWith(pre))) fail(f, `reads ${pre}* tokens of template "${other}"`);
  }
  if (/src[\\/]ui[\\/]/.test(f)) {
    const local = new Set(declarations(css).keys());
    for (const u of used) if (!ROLES.includes(u) && !baseNames.has(u) && !local.has(u)) fail(f, `ui/ reads "${u}", which is neither a role nor a base token`);
  }
}
// TS/TSX in templates and ui: same prefix rules
for (const f of files.filter((f) => /\.(tsx?|svg)$/.test(f))) {
  const src = read(f), tpl = templateOf(f);
  if (tpl) for (const [other, pre] of Object.entries(PREFIX)) if (other !== tpl && src.includes(`var(${pre}`)) fail(f, `reads ${pre}* tokens of template "${other}"`);
  if (/src[\\/]ui[\\/]/.test(f)) for (const pre of Object.values(PREFIX)) if (src.includes(`var(${pre}`)) fail(f, `ui/ reads template tokens ${pre}*`);
  // sprites: src/ui/icons.ts and src/templates/<id>/sprite.ts export the SVG markup as a string (quotes escaped)
  if (/(?:sprite|icons)\.(?:svg|ts)$/.test(f) && (RAW.test(src) || /(?:fill|stroke)=\\?"(?!none|currentColor)[^"\\]+\\?"/.test(src))) fail(f, 'sprite paint must be currentColor or var(--…)');
}

// 3: barrels
for (const f of files) if (/src[\\/].*index\.tsx?$/.test(f)) fail(f, 'barrel files are forbidden (plan §9.1)');

// 4: recipes ↔ CSS
const MIX = /^color-mix\(in oklab, var\((--[a-z0-9-]+)\) (\d+(?:\.\d+)?)%, (?:var\((--[a-z0-9-]+)\)|(white|black|transparent))\)$/;
function checkRecipe(file, id, decls, { requireAll }) {
  const recipe = BRAND_RECIPES[id];
  if (!recipe) return fail(file, `no brand recipe for template "${id}" in src/core/brand.ts`);
  for (const [name, value] of decls) {
    if (!value.startsWith('color-mix(')) continue;
    const m = MIX.exec(value);
    if (!m) { fail(file, `${name}: color-mix form not understood by the recipe check: ${value}`); continue; }
    const d = recipe.derived[name];
    const want = [m[1], Number(m[2]), m[3] ?? m[4]];
    if (!d || !('mix' in d) || d.mix[0] !== want[0] || d.mix[1] !== want[1] || d.mix[2] !== want[2]) fail(file, `${name}: CSS ${JSON.stringify(want)} ≠ recipe ${JSON.stringify(d ?? null)} (src/core/brand.ts)`);
  }
  if (requireAll) {
    for (const [name, d] of Object.entries(recipe.derived)) {
      const v = decls.get(name);
      if (!v) fail(file, `recipe token ${name} is not declared in the CSS`);
      else if ('ref' in d && v !== `var(${d.ref})`) fail(file, `${name}: CSS "${v}" ≠ recipe ref ${d.ref}`);
    }
    for (const [name, lit] of Object.entries(recipe.constants)) {
      if ((decls.get(name) ?? '').toUpperCase() !== lit.toUpperCase()) fail(file, `${name}: CSS "${decls.get(name)}" ≠ recipe constant ${lit}`);
    }
    for (const [k, v] of Object.entries(recipe.inputs)) {
      if ((decls.get(v) ?? '').toUpperCase() !== recipe.defaults[k].toUpperCase()) fail(file, `${v}: CSS default "${decls.get(v)}" ≠ recipe default ${recipe.defaults[k]}`);
    }
  }
}
const tokenFiles = {};
for (const id of TEMPLATES) {
  const f = path.join(ROOT, 'src/templates', id, 'tokens.css');
  if (!existsSync(f)) continue;
  tokenFiles[id] = declarations(read(f));
  checkRecipe(f, id, tokenFiles[id], { requireAll: true });
}
// base role defaults are copies of the restaurant values
checkRecipe(BASE, 'restaurant', new Map([...baseDecls].filter(([k]) => ROLES.includes(k) || k === '--c-btn-shadow')), { requireAll: false });
const rest = tokenFiles.restaurant;
if (rest) {
  for (const r of [...ROLES, '--c-btn-shadow']) {
    const strip = (v) => v?.replace(/\s+/g, ' ');
    if (baseDecls.has(r) && strip(baseDecls.get(r)) !== strip(rest.get(r))) fail(BASE, `role default ${r} "${baseDecls.get(r)}" ≠ restaurant "${rest.get(r)}"`);
  }
}

// 5: restaurant tokens reproduce design.html
if (rest) {
  const design = read(path.join(ROOT, 'design.html')).split('\n');
  const start = design.findIndex((l) => l.trim() === ':root{');
  const end = design.findIndex((l, i) => i > start && l.trim() === '}');
  const want = declarations(design.slice(start + 1, end).join('\n'));
  const lifted = new Set([...rest.keys()].filter((k) => !want.has(k)));
  const expand = (v) => {
    let out = v;
    for (let i = 0; i < 4; i++) out = out.replace(/var\((--[a-z0-9-]+)\)/g, (s, n) => (lifted.has(n) ? rest.get(n) : s));
    return out.replace(/"[^"]+ Fallback", /g, '').replace(/\s+/g, ' ').trim();
  };
  for (const [name, value] of want) {
    const got = rest.has(name) ? expand(rest.get(name)) : baseDecls.get(name)?.replace(/\s+/g, ' ').trim();
    if (got === undefined) fail('src/templates/restaurant/tokens.css', `${name} from design.html is missing (restaurant and base)`);
    else if (got !== value.replace(/\s+/g, ' ').trim()) fail('src/templates/restaurant/tokens.css', `${name}: "${got}" ≠ design.html "${value}"`);
  }
  // W1 lifts + the W3 and W4 component-CSS lifts (each documented with its design line in tokens.css)
  const LIFTED = /^--(c-(cover-hi|tray-hi|paper-clear|btn-shadow|stage-glow|header-bg|rail-bg|sheet-close-bg|row-press|add-line|best-ink|limited-ink|ticket-fixed|meter-track|book-spine|mask|countdown-bg|feature-old|cover-panel|cover-rule|cover-btn|cover-social|cover-frame|cover-frame-in|seal-hi|seal-ring|chapter-rule|table-ink|cover-vignette|cover-spine-a|cover-spine-b|cover-chip|cover-chip-line|live-halo|cover-lang-bg|cover-lang-line|flap-crease|grab|tray-meter)|sh-(feature-name|feature-add|seal|cover-title|cover-open|chapter|grab)|g-page-shade-ltr)$/;
  // tablet / desktop layout tokens (not in design.html, whose book is a 480px column; plan §7.1.1 responsive rule)
  const LAYOUT = /^--(tab|desk)-[a-z0-9-]+$/;
  for (const name of lifted) if (!LIFTED.test(name) && !LAYOUT.test(name)) fail('src/templates/restaurant/tokens.css', `${name} is not in design.html and not a documented lifted token`);
}

// 6: design default palettes pass the guard unchanged
for (const id of Object.keys(tokenFiles)) {
  const p = derivePalette(id, {});
  if (p.adjusted.length || p.pairs.some((x) => !x.pass)) fail(`src/core/brand.ts`, `design default palette of "${id}" does not pass the contrast guard unchanged: ${p.adjusted.join(', ')}`);
}

// 7: @font-face files exist
for (const id of Object.keys(tokenFiles)) {
  const css = read(path.join(ROOT, 'src/templates', id, 'tokens.css'));
  for (const m of css.matchAll(/url\("(\/fonts\/[^"]+)"\)/g)) if (!existsSync(path.join(ROOT, 'public', m[1]))) fail(`src/templates/${id}/tokens.css`, `font file missing: public${m[1]}`);
}

if (errors.length) {
  console.error(`check-tokens: ${errors.length} problem(s)\n` + errors.map((e) => `  ✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`check-tokens: ok (${files.filter((f) => f.endsWith('.css')).length} CSS files, templates: ${Object.keys(tokenFiles).join(', ')})`);
