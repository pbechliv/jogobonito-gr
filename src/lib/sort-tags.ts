import type { CollectionEntry } from "astro:content";

export type Tag = CollectionEntry<"tags">["data"];

const mainOrder = ["afieromata", "podosfairo", "mpasket", "alla-spor"];
const rank = new Map(mainOrder.map((slug, index) => [slug, index]));
const alphabetical = (a: Tag, b: Tag) =>
  a.name.localeCompare(b.name, "el") || a.slug.localeCompare(b.slug);

export function sortAndPartitionTags(tags: Tag[]): {
  mainTags: Tag[];
  secondaryTags: Tag[];
} {
  const mainTags = tags
    .filter((tag) => tag.isMain)
    .sort(
      (a, b) =>
        (rank.get(a.slug) ?? mainOrder.length) -
          (rank.get(b.slug) ?? mainOrder.length) || alphabetical(a, b),
    );
  const secondaryTags = tags.filter((tag) => !tag.isMain).sort(alphabetical);

  return { mainTags, secondaryTags };
}

export function sortTagsMainFirst(tags: Tag[]): Tag[] {
  const { mainTags, secondaryTags } = sortAndPartitionTags(tags);
  return [...mainTags, ...secondaryTags];
}
