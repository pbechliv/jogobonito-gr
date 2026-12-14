export function orderHomeArticles<T>(
  articles: readonly T[],
  getSlug: (item: T) => string,
  featuredSlug?: string | null,
): T[] {
  if (!featuredSlug) return [...articles];
  const index = articles.findIndex((item) => getSlug(item) === featuredSlug);
  if (index === -1) throw Error("Unknown featured post: " + featuredSlug);
  if (index === 0) return [...articles];
  return [
    articles[index],
    ...articles.slice(0, index),
    ...articles.slice(index + 1),
  ];
}
