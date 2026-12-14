import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { site } from "./site-checks.mjs";

// Run after building the same revision locally. Only request files on the supplied host.
const { origin, hostname } = new URL(
  process.argv[2] ?? "http://127.0.0.1:4000",
);
const production = origin === site;
const local = ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => entry.parentPath.slice("dist".length) + "/" + entry.name);
const pages = files
  .filter((path) => path.endsWith(".html") && path !== "/404.html")
  .map((path) => (path === "/index.html" ? "/" : path.slice(0, -5)));

// Vite fingerprints can differ between a local build and the deployment.
// Discover images, srcsets, styles, fonts and script chunks from the host.
const assets = new Set(
  files.filter(
    (path) => !path.endsWith(".html") && !path.startsWith("/_astro/"),
  ),
);
const queue = [...assets];
function discover(text, path) {
  for (const [asset] of text.matchAll(
    /\/_astro\/[\w.-]+|\.\/[\w-]+\.[\w-]+\.js\b/g,
  )) {
    const target = new URL(asset, origin + path).pathname;
    if (target.startsWith("/_astro/") && !assets.has(target)) {
      assets.add(target);
      queue.push(target);
    }
  }
}

async function request(path) {
  const response = await fetch(origin + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  discover(html, path);
  assert.ok(
    html.includes('rel="canonical" href="' + site + path + '"'),
    "Wrong canonical: " + path,
  );
  assert.doesNotMatch(html, /ctfassets\.net|contentful\.com|\/_next\//);
  const robots = response.headers.get("x-robots-tag") ?? "";
  if (production) {
    assert.match(html, /googletagmanager.com\/gtag\/js/);
    assert.doesNotMatch(html, /name="robots" content="noindex/);
    assert.doesNotMatch(robots, /noindex/i);
  } else {
    assert.doesNotMatch(html, /googletagmanager/);
    assert.match(html, /name="robots" content="noindex/);
    if (!local) assert.match(robots, /noindex/i);
  }
}

async function redirect(path, destination) {
  for (let i = 0; i < 3; i++) {
    const response = await fetch(origin + path, {
      redirect: "manual",
      method: "HEAD",
      signal: AbortSignal.timeout(15000),
    });
    assert.ok(
      [301, 308].includes(response.status),
      path + " should redirect permanently",
    );
    const location = new URL(response.headers.get("location"), origin + path);
    assert.equal(location.origin, origin);
    if (location.pathname === destination) return;
    path = location.pathname;
  }
  assert.fail("Redirect loop or wrong target: " + path);
}

async function checkAsset(path) {
  const bundle = /\.(css|js)$/.test(path);
  const res = await fetch(origin + path, {
    method: bundle ? "GET" : "HEAD",
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(res.status, 200, path);
  assert.doesNotMatch(
    res.headers.get("content-type") ?? "",
    /text\/html/,
    path,
  );
  if (bundle) discover(await res.text(), path);
}

async function crawl(paths, check) {
  async function worker() {
    while (paths.length) await check(paths.shift());
  }
  await Promise.all(Array.from({ length: 4 }, worker));
}
await crawl([...pages], request);
assert.ok(
  queue.some((path) => path.endsWith(".css")),
  "No stylesheets found",
);
await crawl(queue, checkAsset);
const tag = pages.find(
  (path) => path.startsWith("/tag/") && path.endsWith("/1"),
);
const post = pages.find((path) => path.startsWith("/post/"));
for (const path of [
  "/post/does-not-exist",
  "/tag/does-not-exist/1",
  "/page/999999",
  tag.replace(/\/1$/, "/999999"),
]) {
  const res = await fetch(origin + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(res.status, 404, path);
  assert.match(await res.text(), /Η σελίδα δεν βρέθηκε/);
}
// The Vercel redirects aren't part of Astro's local file server.
if (!local) {
  for (const path of ["/index.html", "/page/0", "/page/1", "/page/1/"])
    await redirect(path, "/");
  for (const path of [post, tag]) {
    await redirect(path + "/", path);
    await redirect(path + ".html", path);
  }
}
console.log({
  origin,
  pages: pages.length,
  assets: assets.size,
  missing: 4,
  redirects: local ? 0 : 8,
});
