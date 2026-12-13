// Read-only snapshot. Keep both unpublished revisions and originals outside Git.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, relative } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const dest = resolve(process.argv[2] ?? ".");
if (!relative(".", dest).startsWith("../"))
  throw Error("Choose a private directory outside the repository");
const space = process.env.CONTENTFUL_SPACE_ID;
if (!space || !process.env.CONTENTFUL_ACCESS_TOKEN)
  throw Error("Missing Contentful credentials");
process.umask(0o077);
await mkdir(dest);
await mkdir(dest + "/files");

async function request(url, token) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, {
      headers: token ? { Authorization: "Bearer " + token } : {},
    });
    if (res.ok) return res;
    if (res.status !== 429 && res.status < 500)
      throw Error(url.hostname + " HTTP " + res.status);
    await sleep(1000 * (attempt + 1));
  }
  throw Error("Retry limit reached");
}
const digest = (data) => createHash("sha256").update(data).digest("hex");
for (const mode of ["published", "preview"]) {
  const preview = mode === "preview";
  const token = preview
    ? process.env.CONTENTFUL_PREVIEW_ACCESS_TOKEN
    : process.env.CONTENTFUL_ACCESS_TOKEN;
  if (!token) {
    console.warn("No preview token. Only published data saved.");
    break;
  }
  const root = dest + "/" + mode;
  await mkdir(root);
  const snapshot = {};
  for (const kind of ["locales", "content_types", "entries", "assets"]) {
    const items = [];
    do {
      const url = new URL(
        "https://" +
          (preview ? "preview" : "cdn") +
          ".contentful.com/spaces/" +
          space +
          "/environments/master/" +
          kind,
      );
      url.searchParams.set("skip", String(items.length));
      url.searchParams.set("limit", "100");
      if (kind === "entries" || kind === "assets")
        url.searchParams.set("locale", "*");
      if (kind === "entries") url.searchParams.set("include", "0");
      const page = await (await request(url, token)).json();
      items.push(...page.items);
      if (items.length === page.total) break;
      if (!page.items.length || items.length > page.total)
        throw Error("Inconsistent pagination");
    } while (true);
    snapshot[kind] = items;
    console.log(mode, kind, items.length);
  }
  await writeFile(root + "/snapshot.json", JSON.stringify(snapshot));
  const missing = snapshot.assets.filter((a) => !a.fields.file);
  if (missing.length)
    console.warn(mode, missing.length, "asset records have no file");
  const files = snapshot.assets.flatMap((asset) =>
    Object.entries(asset.fields.file ?? {}).map(([locale, file]) => ({
      id: asset.sys.id,
      locale,
      file,
    })),
  );
  const queue = files.slice();
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const item = queue.shift();
        const url = new URL(item.file.url, "https://images.ctfassets.net");
        if (
          url.protocol !== "https:" ||
          !url.hostname.endsWith(".ctfassets.net")
        )
          throw Error("Unexpected asset host");
        const name = digest(url.href);
        const path = dest + "/files/" + name;
        let bytes = await readFile(path).catch(() => null);
        if (!bytes || bytes.length !== item.file.details.size) {
          bytes = Buffer.from(await (await request(url)).arrayBuffer());
          if (bytes.length !== item.file.details.size)
            throw Error("Size mismatch " + item.id);
          await writeFile(path, bytes);
        }
        item.sha256 = digest(bytes);
        item.path = "files/" + name;
        if (digest(await readFile(path)) !== item.sha256)
          throw Error("Checksum mismatch");
      }
    }),
  );
  await writeFile(root + "/manifest.json", JSON.stringify(files, null, 2));
  console.log(
    mode,
    "verified files",
    files.length,
    "bytes",
    files.reduce((n, x) => n + x.file.details.size, 0),
  );
}
