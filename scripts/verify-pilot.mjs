import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { parse } from "parse5";
import { parse as yaml } from "yaml";
import { embedFor, validateMarkdown } from "../pilot/markdown.mjs";

const read = (file) => readFileSync(file, "utf8");
const config = yaml(read(".pages.yml"));
const collection = (name) => config.content.find((c) => c.name === name);
const posts = collection("posts");
const tags = collection("tags");
const files = (dir, ext) => readdirSync(dir).filter((f) => f.endsWith(ext));
const articles = files(posts.path, ".md");
const categories = files(tags.path, ".json");
assert.ok(articles.length && categories.length);
const pages = [
  "/",
  "/404",
  ...articles.map((f) => "/post/" + f.slice(0, -3)),
  ...categories.map((f) => "/tag/" + f.slice(0, -5) + "/1"),
];
const snapshot =
  process.argv[2] &&
  JSON.parse(read(process.argv[2] + "/published/snapshot.json"));
function* walk(node) {
  yield node;
  for (const child of node.childNodes ?? node.content ?? []) yield* walk(child);
}
const attr = (node, key) => node.attrs?.find((a) => a.name === key)?.value;
const compact = (text) => text.replace(/\s/g, "");
let embeds = 0,
  images = 0,
  tables = 0;
for (const route of pages) {
  const file = route === "/" ? "dist/index.html" : "dist" + route + ".html";
  const html = read(file);
  assert.doesNotMatch(
    html,
    /NaN|ctfassets\.net|contentful\.com|\/_next\/|googletagmanager/,
  );
  const nodes = [...walk(parse(html))];
  const meta = (key) =>
    attr(
      nodes.find((n) => attr(n, "property") === key || attr(n, "name") === key),
      "content",
    );
  assert.match(meta("robots"), /noindex/);
  if (route !== "/404")
    assert.equal(meta("og:url"), "https://jogobonito.gr" + route);
  for (const n of nodes) {
    const href = attr(n, "href");
    if (n.tagName === "a" && href?.startsWith("/"))
      assert.ok(
        pages.includes(href) || existsSync("dist" + href + ".html"),
        href,
      );
    const src = attr(n, "src");
    if (src?.startsWith("/")) assert.ok(existsSync("dist" + src), src);
  }
  if (!route.startsWith("/post/")) continue;
  const slug = route.slice(6);
  const data = yaml(
    read(posts.path + "/" + slug + ".md").split(/^---\s*$/m)[1],
  );
  assert.equal(data.slug, slug);
  assert.ok(data.mainImage.startsWith(config.media.output + "/"));
  assert.ok(existsSync("dist" + new URL(meta("og:image")).pathname));
  assert.match(html, /\d+ λεπτά? ανάγνωσης|1 λεπτό ανάγνωσης/);
  const body = nodes.find((n) =>
    attr(n, "class")?.split(" ").includes("prose"),
  );
  const content = [...walk(body)];
  const frames = content.filter((n) => n.tagName === "iframe");
  for (const n of frames) assert.ok(embedFor(attr(n, "src")));
  const photos = content.filter((n) => n.tagName === "img");
  const grids = content.filter((n) => n.tagName === "table");
  embeds += frames.length;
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
    const links = content.filter(
      (n) => n.tagName === "a" && n.parentNode?.tagName !== "figure",
    );
    assert.deepEqual(
      links.map((n) => attr(n, "href")),
      originals
        .filter((n) => n.nodeType === "hyperlink")
        .map((n) => n.data.uri),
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
      .map((n) => n.value)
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
  pages: pages.length,
  embeds,
  images,
  tables,
  comparedWithSnapshot: !!snapshot,
});
