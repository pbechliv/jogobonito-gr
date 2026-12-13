import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import react from "@astrojs/react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { articleLinks, validateMarkdown } from "./pilot/markdown.mjs";

export default defineConfig({
  site: "https://jogobonito.gr",
  srcDir: "./pilot",
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [react()],
  markdown: {
    processor: unified({
      remarkPlugins: [validateMarkdown],
      rehypePlugins: [articleLinks],
    }),
  },
  vite: {
    plugins: [tailwind()],
    css: { postcss: { plugins: [] } },
    resolve: {
      alias: {
        "@jogo": fileURLToPath(new URL("./src", import.meta.url)),
        // Reuse the production navigation without importing the Next router.
        "next/link": fileURLToPath(
          new URL("./pilot/Link.tsx", import.meta.url),
        ),
      },
    },
  },
});
