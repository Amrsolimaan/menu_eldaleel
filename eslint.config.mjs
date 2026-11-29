import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import menu from "./scripts/eslint-plugin-menu.mjs";

const TEMPLATES = ["restaurant", "universal", "retail", "boutique"];

// next/font is not used: fonts are self-hosted per template (plan §2.13).
const noNextFont = [
  { name: "next/font/google", message: "Fonts are self-hosted per template (plan §2.13)." },
  { name: "next/font/local", message: "Fonts are self-hosted per template (plan §2.13)." },
];
/** Import direction templates → ui → core (plan §9.1). */
const layer = (groups, message) => ({
  "no-restricted-imports": ["error", { paths: noNextFont, patterns: groups.length ? [{ group: groups, message }] : [] }],
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: layer([], "") },
  { files: ["src/core/**"], rules: layer(["@/src/ui/*", "@/src/templates/*", "@/app/*", "../ui/*", "../templates/*"], "core/ imports neither ui/ nor templates/ (plan §9.1).") },
  { files: ["src/ui/**"], rules: layer(["@/src/templates/*", "@/app/*", "../templates/*"], "ui/ never imports a template (plan §9.1).") },
  ...TEMPLATES.map((id) => {
    const others = TEMPLATES.filter((t) => t !== id);
    return {
      files: [`src/templates/${id}/**`],
      rules: layer([...others.map((t) => `@/src/templates/${t}/*`), ...others.map((t) => `../${t}/*`), "@/app/*"], "A template never imports another template (plan §9.1)."),
    };
  }),
  {
    files: ["app/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"],
    ignores: ["src/core/brand.ts", "app/dev/**"],
    plugins: { menu },
    rules: { "menu/no-raw-color": "error", "menu/no-font-family": "error" },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", ".wrangler/**", "worker/env.d.ts"]),
]);

export default eslintConfig;
