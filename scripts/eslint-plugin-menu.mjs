/**
 * Local ESLint rules (plan §2.16): no raw color literals and no font-family
 * literals in JSX `style` / `className` / SVG paint attributes or in
 * `el.style.setProperty(…)`. Values must come from tokens (var(--…)) or from
 * src/core/brand.ts output.
 */
const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch|color-mix)\(/;
const NAMED = /^(?:white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|brown|cyan|magenta|silver|gold|navy|teal|maroon|olive|lime|aqua|fuchsia|beige|ivory|coral|crimson|salmon|tomato|khaki|indigo|violet|orchid|plum|tan|wheat|snow|linen)$/i;
const PAINT_ATTRS = new Set(['style', 'className', 'fill', 'stroke', 'color', 'stopColor', 'floodColor', 'lightingColor']);

function strings(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (node.type === 'Literal' && typeof node.value === 'string') out.push([node, node.value]);
  else if (node.type === 'TemplateElement') out.push([node, node.value.cooked ?? node.value.raw]);
  for (const key of Object.keys(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range') continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((c) => strings(c, out));
    else if (v && typeof v.type === 'string') strings(v, out);
  }
  return out;
}

function fontKeys(node, report) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'Property') {
    const k = node.key?.name ?? node.key?.value;
    if (k === 'fontFamily') report(node, 'fontFamily literal: use a token (var(--font-…)).');
  }
  for (const key of Object.keys(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range') continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((c) => fontKeys(c, report));
    else if (v && typeof v.type === 'string') fontKeys(v, report);
  }
}

const noRawColor = {
  meta: { type: 'problem', docs: { description: 'Raw color literals are allowed only in token files and src/core/brand.ts' }, schema: [] },
  create(context) {
    const check = (root, named) => {
      for (const [node, value] of strings(root)) {
        if (COLOR.test(value) || (named && NAMED.test(value.trim()))) {
          context.report({ node, message: `Raw color "${value.slice(0, 40)}": use a token (var(--…)) — plan §2.16.` });
        }
      }
    };
    return {
      JSXAttribute(node) {
        const name = node.name?.name;
        if (!PAINT_ATTRS.has(name) || !node.value) return;
        check(node.value, name !== 'className');
      },
      CallExpression(node) {
        const callee = node.callee;
        if (callee?.type === 'MemberExpression' && callee.property?.name === 'setProperty' && node.arguments[1]) check(node.arguments[1], true);
      },
    };
  },
};

const noFontFamily = {
  meta: { type: 'problem', docs: { description: 'Font families come from token files only' }, schema: [] },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name?.name !== 'style' || !node.value) return;
        fontKeys(node.value, (n, message) => context.report({ node: n, message }));
      },
    };
  },
};

const plugin = { meta: { name: 'menu' }, rules: { 'no-raw-color': noRawColor, 'no-font-family': noFontFamily } };
export default plugin;
