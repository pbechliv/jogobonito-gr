import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { parse } from "yaml";
import sharp from "sharp";

const config = parse(readFileSync(".pages.yml", "utf8"));
const media = config.media;
const maxBytes = Number(media.maxsize.replace(/MB$/, "")) * 1024 * 1024;
const types = {
  jpg: "jpeg",
  jpeg: "jpeg",
  webp: "webp",
  gif: "gif",
  png: "png",
};
const images = new Map();
for (const name of readdirSync(media.input)) {
  const path = media.input + "/" + name;
  const file = lstatSync(path);
  const ext = name.split(".").pop().toLowerCase();
  if (!file.isFile() || !media.extensions.includes(ext) || file.size > maxBytes)
    throw Error("Unsupported or oversized image: " + path);
  if (images.has(name.toLowerCase()))
    throw Error("Duplicate image name: " + path);
  images.set(name.toLowerCase(), name);
  const metadata = await sharp(path).metadata();
  if (metadata.format !== types[ext])
    throw Error("Image extension mismatch: " + path);
}
const tagSlugs = new Set();
const postSlugs = new Set();
for (const type of ["tags", "posts"]) {
  const collection = config.content.find((c) => c.name === type);
  const pattern = new RegExp(
    collection.fields.find((f) => f.name === "slug").pattern,
  );
  const slugs = new Set();
  for (const name of readdirSync(collection.path)) {
    const path = collection.path + "/" + name;
    if (!lstatSync(path).isFile())
      throw Error("Unexpected content path: " + path);
    const raw = readFileSync(path, "utf8");
    const isPost = collection.name === "posts";
    const [, front, body] = raw.split(/^---[ \t]*\r?$/m);
    const data = isPost ? parse(front) : JSON.parse(raw);
    if (
      !pattern.test(data.slug) ||
      name !== data.slug + (isPost ? ".md" : ".json") ||
      slugs.has(data.slug)
    )
      throw Error("Invalid or duplicate slug: " + path);
    slugs.add(data.slug);
    if (!isPost) {
      tagSlugs.add(data.slug);
      continue;
    }
    postSlugs.add(data.slug);
    if (
      data.coverTitle !== undefined &&
      (typeof data.coverTitle !== "string" || !data.coverTitle.trim())
    )
      throw Error("Invalid cover title: " + path);
    const date = data.publishedDate;
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      throw Error("Invalid publication date: " + path);
    if (
      !Array.isArray(data.tags) ||
      data.tags.some((slug) => !tagSlugs.has(slug))
    )
      throw Error("Unknown tag: " + path);
    if (/&(?:amp;)*#(?:x20|32);/i.test(raw)) {
      throw Error(
        "Encoded space in article. Replace it with a normal space: " + path,
      );
    }
    if (
      !body?.trim() ||
      !data.tags?.length ||
      new Set(data.tags).size !== data.tags.length
    )
      throw Error("Missing body or invalid tags: " + path);
    const cover = data.mainImage?.split("/").pop();
    if (
      !cover ||
      data.mainImage !== media.output + "/" + cover ||
      images.get(cover.toLowerCase()) !== cover
    )
      throw Error("Invalid cover: " + path);
  }
}
const home = config.content.find((c) => c.name === "home");
const homeData = JSON.parse(readFileSync(home.path, "utf8"));
if (!homeData || typeof homeData !== "object" || Array.isArray(homeData))
  throw Error("Invalid home config: " + home.path);
if (
  homeData.featuredPost !== undefined &&
  homeData.featuredPost !== null &&
  homeData.featuredPost !== "" &&
  (typeof homeData.featuredPost !== "string" ||
    !postSlugs.has(homeData.featuredPost))
)
  throw Error("Unknown featured post: " + home.path);
