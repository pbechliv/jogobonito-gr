import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);
const tags = defineCollection({
  loader: glob({
    base: "./src/content/tags",
    pattern: "*.json",
    generateId: ({ entry }) => entry.slice(0, -5),
  }),
  schema: z.object({
    slug,
    name: z.string().trim().min(1),
    isMain: z.boolean(),
  }),
});
const posts = defineCollection({
  loader: glob({
    base: "./src/content/posts",
    pattern: "*.md",
    generateId: ({ entry }) => entry.slice(0, -3),
  }),
  schema: ({ image }) =>
    z.object({
      slug,
      title: z.string().trim().min(1),
      coverTitle: z.string().trim().min(1).optional(),
      lead: z.string().trim().min(1),
      publishedDate: z.preprocess(
        (value) =>
          value instanceof Date ? value.toISOString().slice(0, 10) : value,
        z.iso.date(),
      ),
      mainImage: image(),
      mainImageAlt: z.string().optional(),
      tags: z.array(slug),
    }),
});
const home = defineCollection({
  loader: glob({
    base: "./src/content",
    pattern: "home.json",
    generateId: () => "home",
  }),
  schema: z.object({
    featuredPost: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      slug.optional(),
    ),
  }),
});
export const collections = { tags, posts, home };
