import astro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      ".astro/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  { files: ["**/*.ts", "**/*.tsx"], extends: tseslint.configs.recommended },
  ...astro.configs.recommended,
  {
    files: ["**/*.astro"],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
);
