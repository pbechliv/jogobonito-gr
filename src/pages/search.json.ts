import { articles, date, displayTags } from "@jogo/lib/blog";

export const GET = () =>
  Response.json(
    articles.map((post) => {
      const tags = displayTags(post);
      return {
        slug: post.id,
        title: post.data.title,
        category: tags[0]?.name ?? "",
        date: date(post),
        keywords: [
          post.data.coverTitle,
          post.data.lead,
          ...tags.map((tag) => tag.name),
        ].join(" "),
      };
    }),
  );
