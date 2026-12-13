import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { stringify } from "yaml";
import { toMarkdown } from "mdast-util-to-markdown";
import { gfmTableToMarkdown } from "mdast-util-gfm-table";
import sharp from "sharp";

const root = process.argv[2];
const load = async (file) =>
  JSON.parse(await readFile(root + "/published/" + file + ".json", "utf8"));
const { entries, assets } = await load("snapshot");
const files = await load("manifest");
const localized = ({ fields }) =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v["el-GR"]]));
const tags = new Map(
  entries
    .filter((e) => e.sys.contentType.sys.id === "tag")
    .map((e) => [e.sys.id, localized(e)]),
);
const selected = [
  "arsenal-oi-invincibles-toy-bengker-paramenoyn-monadikoi",
  "stiven-tzerarnt-i-monadiki-parastasi-ston-teliko-thriler-toy-kypelloy",
  "i-skoteini-pleyra-toy-nba-oi-megalyteres-katadikes-paikton",
];
const output = new Map();
const images = new Map();
const media = "src/assets/images/posts";
const pathFor = (id) => "../../assets/images/posts/" + id + ".webp";
function image(id) {
  const asset = localized(assets.find((a) => a.sys.id === id));
  images.set(id, asset);
  return { type: "image", url: pathFor(id), alt: asset.description ?? "" };
}
function embed(value) {
  const match = value
    .trim()
    .match(/^<iframe\b[^>]*?\bsrc="([^"]+)"[^>]*>\s*<\/iframe>$/i);
  if (!match) throw Error("Unsupported HTML embed");
  const url = new URL(match[1].replaceAll("&amp;", "&"));
  let label;
  if (
    url.origin === "https://www.youtube.com" &&
    /^\/embed\/[\w-]{11}$/.test(url.pathname)
  )
    label = "YouTube";
  else if (
    url.origin === "https://www.facebook.com" &&
    url.pathname === "/plugins/post.php"
  )
    label = "Facebook";
  else throw Error("Unsupported embed " + url.origin);
  return {
    type: "link",
    url: url.href,
    children: [{ type: "text", value: label }],
  };
}
// Markdown encodes spaces at block and emphasis boundaries as numeric
// entities. The visual editor escapes those entities again on every save.
function inlineChildren(node) {
  const result = [];
  function text(value) {
    if (!value) return;
    const previous = result.at(-1);
    if (previous?.type === "text") previous.value += value;
    else result.push({ type: "text", value });
  }
  for (const item of node.content) {
    const child = convert(item);
    if (child.type === "text") text(child.value);
    else if (child.type === "strong") {
      const value = child.children[0].value;
      if (/^\s/.test(value)) text(" ");
      if (value.trim()) {
        child.children[0].value = value.trim();
        result.push(child);
      }
      if (/\s$/.test(value)) text(" ");
    } else result.push(child);
  }
  if (result[0]?.type === "text") result[0].value = result[0].value.trimStart();
  if (result.at(-1)?.type === "text")
    result.at(-1).value = result.at(-1).value.trimEnd();
  return result.filter((child) => child.type !== "text" || child.value);
}

function convert(node) {
  const children = () => node.content.map(convert);
  switch (node.nodeType) {
    case "document":
      return { type: "root", children: children() };
    case "paragraph":
      return { type: "paragraph", children: inlineChildren(node) };
    case "heading-3":
      return { type: "heading", depth: 3, children: inlineChildren(node) };
    case "hr":
      return { type: "thematicBreak" };
    case "unordered-list":
      return {
        type: "list",
        ordered: false,
        spread: false,
        children: children(),
      };
    case "list-item":
      return { type: "listItem", spread: false, children: children() };
    case "hyperlink":
      return { type: "link", url: node.data.uri, children: children() };
    case "embedded-asset-block":
      return { type: "paragraph", children: [image(node.data.target.sys.id)] };
    case "table": {
      const rows = children();
      if (node.content[0].content[0].nodeType === "table-cell")
        rows.unshift({
          type: "tableRow",
          children: rows[0].children.map(() => ({
            type: "tableCell",
            children: [],
          })),
        });
      return { type: "table", children: rows };
    }
    case "table-row":
      return { type: "tableRow", children: children() };
    case "table-header-cell":
    case "table-cell":
      return {
        type: "tableCell",
        children: children().flatMap((p, i) =>
          i ? [{ type: "text", value: " " }, ...p.children] : p.children,
        ),
      };
    case "text": {
      let result = { type: "text", value: node.value.replace(/[\r\n]+/g, " ") };
      for (const mark of node.marks) {
        if (mark.type === "bold")
          result = { type: "strong", children: [result] };
        else if (mark.type === "code") {
          if (node.value.includes("<")) return embed(node.value);
        } else throw Error("Unexpected mark " + mark.type);
      }
      return result;
    }
    default:
      throw Error("Unknown node " + node.nodeType);
  }
}
const mapping = { posts: {}, tags: {}, images: {} };
const hash = (data) => createHash("sha256").update(data).digest("hex");
for (const slug of selected) {
  const entry = entries.find(
    (e) =>
      e.sys.contentType.sys.id === "post" && e.fields.slug["el-GR"] === slug,
  );
  const post = localized(entry);
  const cover = image(post.mainImage.sys.id);
  const slugs = post.tag.map(({ sys }) => {
    const tag = tags.get(sys.id);
    if (!/^[a-z0-9-]+$/.test(tag.slug)) throw Error("Invalid tag");
    output.set(
      "src/content/tags/" + tag.slug + ".json",
      JSON.stringify(
        { name: tag.name, slug: tag.slug, isMain: tag.isMain ?? false },
        null,
        2,
      ) + "\n",
    );
    const path = "src/content/tags/" + tag.slug + ".json";
    mapping.tags[sys.id] = {
      slug: tag.slug,
      path,
      sha256: hash(output.get(path)),
    };
    return tag.slug;
  });
  const front = {
    title: post.title,
    slug,
    lead: post.lead,
    publishedDate: post.publishedDate,
    mainImage: cover.url,
    mainImageAlt: cover.alt || post.title,
    tags: slugs,
  };
  const body = toMarkdown(convert(post.content), {
    extensions: [
      gfmTableToMarkdown({ tableCellPadding: true, tablePipeAlign: false }),
    ],
  });
  output.set(
    "src/content/posts/" + slug + ".md",
    "---\n" +
      stringify(front, { lineWidth: 0 }) +
      "---\n\n" +
      body.trimEnd() +
      "\n",
  );
  const path = "src/content/posts/" + slug + ".md";
  mapping.posts[entry.sys.id] = { slug, path, sha256: hash(output.get(path)) };
}
for (const [id] of images) {
  const file = files.find((f) => f.id === id && f.locale === "el-GR");
  const bytes = await readFile(root + "/" + file.path);
  if (createHash("sha256").update(bytes).digest("hex") !== file.sha256)
    throw Error("Bad checksum " + id);
  const dest = media + "/" + id + ".webp";
  output.set(
    dest,
    await sharp(bytes).rotate().webp({ quality: 88 }).toBuffer(),
  );
  mapping.images[id] = {
    path: dest,
    sha256: hash(output.get(dest)),
    originalSha256: file.sha256,
  };
}
for (const [path, value] of output) {
  const existing = await readFile(path).catch((e) => {
    if (e.code !== "ENOENT") throw e;
  });
  if (existing && !existing.equals(Buffer.from(value)))
    throw Error("Refusing to overwrite changes in " + path);
}
for (const [path, value] of output) {
  await mkdir(path.slice(0, path.lastIndexOf("/")), { recursive: true });
  await writeFile(path, value);
}
await writeFile(root + "/pilot-map.json", JSON.stringify(mapping, null, 2));
console.log(
  selected.length,
  "posts,",
  images.size,
  "images,",
  output.size - images.size - selected.length,
  "tags",
);
