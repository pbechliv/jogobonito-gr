import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { site } from "./site-checks.mjs";

// Run after building the same revision locally. Only request files on the supplied host.
const { origin, hostname } = new URL(
  process.argv[2] ?? "http://127.0.0.1:4000",
);
const local = ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => entry.parentPath.slice("dist".length) + "/" + entry.name);
const pages = files
  .filter((path) => path.endsWith(".html") && path !== "/404.html")
  .map((path) => (path === "/index.html" ? "/" : path.slice(0, -5)));

async function request(path) {
  const response = await fetch(origin + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  assert.ok(
    html.includes('rel="canonical" href="' + site + path + '"'),
    "Wrong canonical: " + path,
  );
  assert.doesNotMatch(html, /googletagmanager|ctfassets\.net|\/_next\//);
  assert.match(html, /name="robots" content="noindex/);
  if (!local)
    assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/);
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

const assets = files.filter((path) => !path.endsWith(".html"));
const queue = [...pages, ...assets];
async function crawl() {
  while (queue.length) {
    const path = queue.shift();
    if (pages.includes(path)) await request(path);
    else {
      const res = await fetch(origin + path, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(res.status, 200, path);
      assert.doesNotMatch(
        res.headers.get("content-type") ?? "",
        /text\/html/,
        path,
      );
    }
  }
}
await Promise.all(Array.from({ length: 4 }, crawl));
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
  assets: assets.length,
  missing: 4,
  redirects: local ? 0 : 8,
});
