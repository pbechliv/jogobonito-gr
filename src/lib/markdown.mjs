import { visit } from "unist-util-visit";

export function validateMarkdown() {
  return (tree, file) => {
    let words = 0;
    visit(tree, (node, _index, parent) => {
      if (
        node.type === "text" &&
        !(
          parent?.type === "link" &&
          parent.url.startsWith("https://") &&
          embedFor(parent.url)
        )
      )
        words += node.value.split(/\s+/).filter(Boolean).length;
      if (node.type === "html")
        throw Error("Raw HTML is unsupported. Use a provider link.");
      if (
        node.type === "image" &&
        !/^\.\.\/\.\.\/assets\/images\/posts\/[\w.-]+\.(?:png|webp|jpe?g|gif)$/i.test(
          node.url,
        )
      )
        throw Error("Invalid article image path: " + node.url);
      if (
        ["link", "definition"].includes(node.type) &&
        !/^(?:https?:\/\/|mailto:|\/|#)/i.test(node.url)
      )
        throw Error("Unsupported link protocol");
    });
    file.data.astro.frontmatter.words = words;
  };
}

// Resolve legacy internal URLs on the current deployment, including previews.
export function articleHref(href) {
  if (!/^https?:/.test(href)) return href;
  const url = new URL(href);
  return [
    "jogobonito.gr",
    "www.jogobonito.gr",
    "jogobonito-gr.vercel.app",
  ].includes(url.hostname)
    ? url.pathname + url.search + url.hash
    : href;
}

export function embedFor(href) {
  const url = new URL(href);
  if (url.username || url.password || url.protocol !== "https:") return;
  const video =
    url.host === "youtu.be"
      ? url.pathname.slice(1)
      : url.host === "www.youtube.com" && url.pathname === "/watch"
        ? url.searchParams.get("v")
        : null;
  if (video && /^[a-zA-Z0-9_-]{11}$/.test(video)) {
    return {
      title: "YouTube",
      src: "https://www.youtube.com/embed/" + video,
      link: href,
    };
  }
  const daily =
    url.host === "geo.dailymotion.com" && url.pathname === "/player.html"
      ? url.searchParams.get("video")
      : url.host === "www.dailymotion.com"
        ? url.pathname.match(/^\/embed\/video\/([a-zA-Z0-9]+)$/)?.[1]
        : null;
  if (daily && /^[a-zA-Z0-9]+$/.test(daily))
    return {
      title: "Dailymotion",
      src: url.href,
      link: "https://www.dailymotion.com/video/" + daily,
    };
  if (url.host === "www.facebook.com" && url.pathname.includes("/posts/")) {
    return {
      title: "Facebook",
      src:
        "https://www.facebook.com/plugins/post.php?href=" +
        encodeURIComponent(href) +
        "&width=500",
      link: href,
    };
  }
  if (
    url.origin === "https://www.youtube.com" &&
    /^\/embed\/[\w-]{11}$/.test(url.pathname)
  ) {
    return {
      title: "YouTube",
      src: url.href,
      link: "https://www.youtube.com/watch?v=" + url.pathname.slice(7),
    };
  }
  if (
    [
      "x.com",
      "www.x.com",
      "mobile.x.com",
      "twitter.com",
      "www.twitter.com",
      "mobile.twitter.com",
    ].includes(url.host)
  ) {
    const tweet = url.pathname.match(
      /^\/(?:i(?:\/web)?|[a-zA-Z0-9_]{1,15})\/status(?:es)?\/(\d{1,20})(?:\/(?:photo|video)\/\d+)?\/?$/,
    )?.[1];
    if (tweet) {
      return {
        title: "X",
        tweetId: tweet,
        link: href,
      };
    }
  }
  if (
    url.origin === "https://www.facebook.com" &&
    ["/plugins/post.php", "/plugins/video.php"].includes(url.pathname)
  ) {
    const link = url.searchParams.get("href");
    if (!link || new URL(link).origin !== "https://www.facebook.com")
      throw Error("Invalid Facebook post");
    return {
      title: url.pathname.endsWith("/video.php")
        ? "Facebook Video"
        : "Facebook",
      src: url.href,
      link,
    };
  }
}

// Use standalone provider links for visual editing. Never accept iframe HTML.
export function articleLinks() {
  return (tree) =>
    visit(tree, "element", (node, index, parent) => {
      // Keep native table layout while containing wide columns on phones.
      if (node.tagName === "table") {
        parent.children[index] = {
          type: "element",
          tagName: "div",
          properties: { className: ["table-scroll"] },
          children: [node],
        };
        return;
      }
      // Match the source article's paragraph spacing in non-empty cells.
      if (
        (node.tagName === "td" || node.tagName === "th") &&
        node.children.length
      ) {
        node.children = [
          {
            type: "element",
            tagName: "p",
            properties: {},
            children: node.children,
          },
        ];
      }
      if (node.tagName === "a")
        Object.assign(node.properties, {
          href: articleHref(node.properties.href),
          target: "_blank",
          rel: ["noopener", "noreferrer"],
        });
      if (
        node.tagName !== "p" ||
        parent.type !== "root" ||
        node.children.length !== 1
      )
        return;
      const a = node.children[0];
      if (a.tagName !== "a" || !a.properties.href?.startsWith("https://"))
        return;
      const embed = embedFor(a.properties.href);
      if (!embed) return;
      a.properties.href = embed.link;
      node.tagName = "figure";
      if (embed.tweetId) {
        node.properties = {
          className: ["x-embed"],
          dataXEmbed: embed.tweetId,
        };
        return;
      }
      node.children.unshift({
        type: "element",
        tagName: "iframe",
        properties: {
          src: embed.src,
          title: embed.title,
          loading: "lazy",
          allowFullScreen: true,
          className:
            embed.title === "Facebook" ? "max-w-full" : "w-full aspect-video",
          width: embed.title === "Facebook" ? 500 : undefined,
          height: embed.title === "Facebook" ? 355 : undefined,
        },
        children: [],
      });
    });
}
