import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import react from "@astrojs/react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { articleLinks, validateMarkdown } from "./src/lib/markdown.mjs";

export default defineConfig({
  site: "https://www.jogobonito.gr",
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  integrations: [react()],
  markdown: {
    processor: unified({
      smartypants: false,
      remarkPlugins: [validateMarkdown],
      rehypePlugins: [articleLinks],
    }),
  },
  vite: {
    plugins: [tailwind()],
    resolve: {
      alias: {
        "@jogo": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
  },
});
