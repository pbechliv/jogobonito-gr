import { getCollection, getEntry, type CollectionEntry } from "astro:content";
import { orderHomeArticles } from "@jogo/lib/featured";
import { sortTagsMainFirst } from "@jogo/lib/sort-tags";
import { PAGE_SIZE } from "@jogo/lib/page-size";
export type Article = CollectionEntry<"posts">;
const posts = await getCollection("posts");
const categories = await getCollection("tags");
const home = await getEntry("home", "home");
for (const entry of [...posts, ...categories]) {
  if (entry.id !== entry.data.slug)
    throw Error("Slug and filename differ: " + entry.filePath);
}
export const tags = categories.map((t) => t.data);
export const articles = posts.sort(
  (a, b) =>
    b.data.publishedDate.localeCompare(a.data.publishedDate) ||
    a.id.localeCompare(b.id),
);
const homeArticles = orderHomeArticles(
  articles,
  (post) => post.id,
  home?.data.featuredPost,
);
export const tagCounts = new Map<string, number>();
for (const post of articles) {
  for (const slug of post.data.tags) {
    tagCounts.set(slug, (tagCounts.get(slug) ?? 0) + 1);
  }
}
export function postTags(post: Article) {
  return post.data.tags.map((slug) => {
    const tag = tags.find((t) => t.slug === slug);
    if (!tag) throw Error(post.id + ": unknown tag " + slug);
    return tag;
  });
}
export const displayTags = (post: Article) => sortTagsMainFirst(postTags(post));
export const date = (post: Article) =>
  post.data.publishedDate.split("-").reverse().join("/");
export function related(post: Article) {
  const items = postTags(post);
  const tag = items.find((t) => t.isMain) ?? items[0];
  return tag
    ? articles
        .filter((p) => p.id !== post.id && p.data.tags.includes(tag.slug))
        .slice(0, 3)
    : [];
}
export function archive(slug?: string) {
  const all = slug
    ? articles.filter((a) => a.data.tags.includes(slug))
    : homeArticles;
  return Array.from(
    { length: Math.max(1, Math.ceil(all.length / PAGE_SIZE)) },
    (_, i) => ({
      page: i + 1,
      total: all.length,
      posts: all.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE),
    }),
  );
}
