import { articles, displayTags } from "@jogo/lib/blog";

export const GET = () =>
  Response.json(
    articles.map((post) => ({
      slug: post.id,
      title: post.data.title,
      keywords: [
        post.data.coverTitle,
        post.data.lead,
        ...displayTags(post).map((tag) => tag.name),
      ].join(" "),
    })),
  );
