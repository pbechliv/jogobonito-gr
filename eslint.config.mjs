import astro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";
import next from "eslint-config-next";

const eslintConfig = [
  ...next,
  ...astro.configs.recommended,
  {
    files: ["**/*.astro"],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    ignores: [".next/**", "node_modules/**", "dist/**", ".astro/**"],
  },
];

export default eslintConfig;
