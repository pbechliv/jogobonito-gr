import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { parse, parseFragment } from "parse5";
import { parse as yaml } from "yaml";
import { orderHomeArticles } from "../src/lib/featured.ts";
import { PAGE_SIZE } from "../src/lib/page-size.ts";
import { checkLink, site } from "./site-checks.mjs";
import {
  articleHref,
  embedFor,
  validateMarkdown,
} from "../src/lib/markdown.mjs";

const read = (file) => readFileSync(file, "utf8");
const config = yaml(read(".pages.yml"));
const collection = (name) => config.content.find((c) => c.name === name);
const posts = collection("posts");
const tags = collection("tags");
const home = collection("home");
const files = (dir, ext) => readdirSync(dir).filter((f) => f.endsWith(ext));
const articles = files(posts.path, ".md")
  .map((file) =>
    yaml(read(posts.path + "/" + file).split(/^---[ \t]*\r?$/m)[1]),
  )
  .sort(
    (a, b) =>
      b.publishedDate.localeCompare(a.publishedDate) ||
      a.slug.localeCompare(b.slug),
  );
const categories = files(tags.path, ".json").map((file) =>
  JSON.parse(read(tags.path + "/" + file)),
);
const homeData = JSON.parse(read(home.path));
const homeArticles = orderHomeArticles(
  articles,
  (a) => a.slug,
  homeData.featuredPost,
);
assert.ok(articles.length && categories.length);
const pages = new Set(["/404", ...articles.map((a) => "/post/" + a.slug)]);
const listings = new Map();
for (const slug of [null, ...categories.map((t) => t.slug)]) {
  const subset = slug
    ? articles.filter((a) => a.tags.includes(slug))
    : homeArticles;
  for (
    let offset = 0;
    offset < Math.max(1, subset.length);
    offset += PAGE_SIZE
  ) {
    const number = offset / PAGE_SIZE + 1;
    const route = slug
      ? "/tag/" + slug + "/" + number
      : number === 1
        ? "/"
        : "/page/" + number;
    pages.add(route);
    listings.set(
      route,
      subset.slice(offset, offset + PAGE_SIZE).map((a) => a.slug),
    );
  }
}
const production = process.env.VERCEL_ENV === "production";
const manifest = JSON.parse(read("dist/manifest.webmanifest"));
assert.equal(manifest.lang, "el");
for (const icon of manifest.icons)
  assert.ok(existsSync("dist" + icon.src), icon.src);
const snapshot =
  process.argv[2] &&
  JSON.parse(read(process.argv[2] + "/published/snapshot.json"));
if (snapshot) {
  const sources = snapshot.entries.filter(
    (e) => e.sys.contentType.sys.id === "post",
  );
  assert.deepEqual(
    articles.map((a) => a.slug).sort(),
    sources.map((e) => e.fields.slug["el-GR"]).sort(),
  );
  const sourceTags = snapshot.entries
    .filter((e) => e.sys.contentType.sys.id === "tag")
    .map(({ fields }) => ({
      slug: fields.slug["el-GR"],
      name: fields.name["el-GR"],
      isMain: fields.isMain?.["el-GR"] ?? false,
    }));
  const bySlug = (a, b) => a.slug.localeCompare(b.slug);
  assert.deepEqual([...categories].sort(bySlug), sourceTags.sort(bySlug));
}

function* walk(node) {
  yield node;
  for (const child of node.childNodes ?? node.content ?? []) yield* walk(child);
}
const attr = (node, key) => node?.attrs?.find((a) => a.name === key)?.value;
const compact = (text) => text.replace(/\s/g, "");
let embeds = 0,
  images = 0,
  tables = 0;
for (const route of pages) {
  const file = route === "/" ? "dist/index.html" : "dist" + route + ".html";
  const html = read(file);
  assert.doesNotMatch(html, /NaN|ctfassets\.net|contentful\.com|\/_next\//);
  const nodes = [...walk(parse(html))];
  const meta = (key) =>
    attr(
      nodes.find((n) => attr(n, "property") === key || attr(n, "name") === key),
      "content",
    );
  if (!production || route === "/404") assert.match(meta("robots"), /noindex/);
  else assert.equal(meta("robots"), undefined);
  assert.equal(
    html.includes("googletagmanager.com/gtag/js"),
    production,
    route,
  );
  if (route !== "/404") {
    assert.equal(meta("og:url"), site + route);
    assert.equal(
      attr(
        nodes.find((n) => attr(n, "rel") === "canonical"),
        "href",
      ),
      site + route,
    );
  }
  const image = new URL(meta("og:image"));
  assert.equal(image.origin, site);
  assert.equal(meta("twitter:image"), image.href);
  assert.ok(existsSync("dist" + image.pathname), image.href);
  assert.equal(meta("twitter:title"), meta("og:title"));
  assert.equal(meta("twitter:description"), meta("description"));
  const cards = nodes
    .filter(
      (n) =>
        n.tagName === "a" &&
        n.childNodes?.some((child) => child.tagName === "article"),
    )
    .map((n) => attr(n, "href").slice(6));
  if (listings.has(route))
    assert.deepEqual(cards, listings.get(route), route + " article order");
  for (const n of nodes) {
    const href = attr(n, "href");
    if (href && ["a", "link"].includes(n.tagName))
      checkLink(href, route, pages);
    const src = attr(n, "src");
    if (src?.startsWith("/")) assert.ok(existsSync("dist" + src), src);
    for (const variant of attr(n, "srcset")?.split(",") ?? []) {
      const url = variant.trim().split(/\s+/)[0];
      if (url.startsWith("/")) assert.ok(existsSync("dist" + url), url);
    }
  }
  if (!route.startsWith("/post/")) continue;
  const slug = route.slice(6);
  const data = yaml(
    read(posts.path + "/" + slug + ".md").split(/^---\s*$/m)[1],
  );
  assert.equal(data.slug, slug);
  assert.ok(data.mainImage.startsWith(config.media.output + "/"));
  const main =
    data.tags.find((slug) =>
      categories.some((tag) => tag.slug === slug && tag.isMain),
    ) ?? data.tags[0];
  const expected = articles
    .filter((a) => a.slug !== slug && a.tags.includes(main))
    .slice(0, 3);
  assert.deepEqual(
    cards,
    expected.map((a) => a.slug),
    slug + " related articles",
  );
  assert.match(html, /\d+ λεπτά? ανάγνωσης|1 λεπτό ανάγνωσης/);
  const body = nodes.find((n) =>
    attr(n, "class")?.split(" ").includes("prose"),
  );
  const content = [...walk(body)];
  const frames = content.filter((n) => n.tagName === "iframe");
  for (const n of frames) assert.ok(embedFor(attr(n, "src")));
  const xEmbeds = content.filter(
    (n) => n.tagName === "figure" && attr(n, "data-x-embed"),
  );
  for (const n of xEmbeds) {
    const link = n.childNodes?.find((c) => c.tagName === "a");
    assert.equal(
      embedFor(attr(link, "href"))?.tweetId,
      attr(n, "data-x-embed"),
    );
  }
  const photos = content.filter((n) => n.tagName === "img");
  const grids = content.filter((n) => n.tagName === "table");
  embeds += frames.length + xEmbeds.length;
  images += photos.length;
  tables += grids.length;
  if (snapshot) {
    const source = snapshot.entries.find(
      (e) => e.fields.slug["el-GR"] === slug && e.fields.content,
    ).fields;
    const originals = [...walk(source.content["el-GR"])];
    const count = (type) => originals.filter((n) => n.nodeType === type).length;
    assert.equal(photos.length, count("embedded-asset-block"));
    assert.equal(grids.length, count("table"));
    assert.equal(
      frames.length,
      originals.filter((n) => n.value?.includes("<iframe")).length,
    );
    const field = (item, key) => item.fields[key]["el-GR"];
    assert.deepEqual(
      data.tags,
      source.tag["el-GR"].map((t) =>
        field(
          snapshot.entries.find((e) => e.sys.id === t.sys.id),
          "slug",
        ),
      ),
    );
    assert.equal(
      data.mainImage,
      config.media.output + "/" + source.mainImage["el-GR"].sys.id + ".webp",
    );
    const basename = (path) => path.split("/").pop().split(".")[0];
    assert.deepEqual(
      photos.map((n) => basename(attr(n, "src"))),
      originals
        .filter((n) => n.nodeType === "embedded-asset-block")
        .map((n) => n.data.target.sys.id),
    );
    function quoteNodes(n) {
      if (!n.value?.startsWith('<blockquote class="twitter-tweet">')) return [];
      const quote = parseFragment(n.value).childNodes.find(
        (c) => c.tagName === "blockquote",
      );
      return [...walk(quote)];
    }
    const links = content.filter(
      (n) => n.tagName === "a" && n.parentNode?.tagName !== "figure",
    );
    assert.deepEqual(
      links.map((n) => attr(n, "href")),
      originals.flatMap((n) =>
        n.nodeType === "hyperlink"
          ? [articleHref(n.data.uri)]
          : quoteNodes(n)
              .filter((c) => c.tagName === "a")
              .map((c) => attr(c, "href")),
      ),
      slug + " links",
    );
    const sourceFrames = originals.flatMap((n) =>
      [...(n.value ?? "").matchAll(/<iframe[^>]+src="([^"]+)"/g)].map(
        (m) => new URL(m[1].replaceAll("&amp;", "&")).href,
      ),
    );
    assert.deepEqual(
      frames.map((n) => attr(n, "src")),
      sourceFrames,
    );
    assert.deepEqual(
      content
        .filter(
          (n) =>
            n.tagName === "tr" &&
            [...walk(n)].some((c) => c.nodeName === "#text" && c.value.trim()),
        )
        .map(
          (n) =>
            n.childNodes.filter((c) => ["td", "th"].includes(c.tagName)).length,
        ),
      originals
        .filter((n) => n.nodeType === "table-row")
        .map((n) => n.content.length),
    );
    assert.equal(data.title, source.title["el-GR"]);
    assert.equal(data.lead, source.lead["el-GR"]);
    assert.equal(data.publishedDate, source.publishedDate["el-GR"]);
    const text = originals
      .filter((n) => n.nodeType === "text" && !n.value.includes("<iframe"))
      .map(
        (n) =>
          quoteNodes(n)
            .filter((c) => c.nodeName === "#text")
            .map((c) => c.value)
            .join("") || n.value,
      )
      .join("");
    const rendered = content
      .filter(
        (n) =>
          n.nodeName === "#text" &&
          n.parentNode?.parentNode?.tagName !== "figure",
      )
      .map((n) => n.value)
      .join("");
    assert.equal(compact(rendered), compact(text), slug + " body changed");
  }
}
assert.equal(
  embedFor("https://youtu.be/sx97LGqGap8").src,
  "https://www.youtube.com/embed/sx97LGqGap8",
);
assert.equal(
  embedFor("https://www.youtube.com.example.org/embed/abcdefghijk"),
  undefined,
);
assert.throws(
  () =>
    validateMarkdown()(
      { type: "html", value: "<script></script>" },
      { data: { astro: { frontmatter: {} } } },
    ),
  /Raw HTML/,
);
assert.throws(
  () =>
    validateMarkdown()(
      { type: "link", url: "javascript:alert(1)" },
      { data: { astro: { frontmatter: {} } } },
    ),
  /protocol/,
);
console.log({
  pages: pages.size,
  embeds,
  images,
  tables,
  comparedWithSnapshot: !!snapshot,
});
