import { test } from "node:test";
import assert from "node:assert/strict";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { stringify } from "yaml";
import { orderHomeArticles } from "../src/lib/featured.ts";
import { readingTime } from "../src/lib/reading-time.ts";
import {
  articleHref,
  embedFor,
  validateMarkdown,
} from "../src/lib/markdown.mjs";
import { checkLink } from "./site-checks.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "jogo-content-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const posts = join(root, "src/content/posts");
  const tags = join(root, "src/content/tags");
  const images = join(root, "src/assets/images/posts");
  for (const dir of [posts, tags, images]) mkdirSync(dir, { recursive: true });
  copyFileSync(".pages.yml", join(root, ".pages.yml"));
  copyFileSync("public/nectarios.jpeg", join(images, "cover.jpeg"));
  writeFileSync(
    join(tags, "sport.json"),
    JSON.stringify({ name: "Σπορ", slug: "sport", isMain: true }),
  );
  const article = (file, fields = {}) => {
    const data = {
      title: "Άρθρο",
      slug: "post",
      lead: "Κείμενο",
      publishedDate: "2024-02-29",
      tags: ["sport"],
      mainImage: "../../assets/images/posts/cover.jpeg",
      ...fields,
    };
    writeFileSync(
      join(posts, file),
      "---\n" + stringify(data) + "---\nΚείμενο\n",
    );
  };
  article("post.md");
  const home = (data) =>
    writeFileSync(join(root, "src/content/home.json"), JSON.stringify(data));
  home({ featuredPost: null });
  const run = () =>
    spawnSync(process.execPath, [resolve("scripts/validate-content.mjs")], {
      cwd: root,
      encoding: "utf8",
    });
  return { article, home, run };
}

test("valid publication date, tag and local cover", (t) => {
  const result = fixture(t).run();
  assert.equal(result.status, 0, result.stderr);
});
for (const [label, file, fields, message] of [
  ["duplicate slug", "duplicate.md", {}, /duplicate slug/],
  [
    "invalid date",
    "post.md",
    { publishedDate: "2025-02-29" },
    /Invalid publication date/,
  ],
  ["unknown tag", "post.md", { tags: ["missing"] }, /Unknown tag/],
  [
    "missing cover",
    "post.md",
    { mainImage: "../../assets/images/posts/missing.jpeg" },
    /Invalid cover/,
  ],
]) {
  test("reject " + label, (t) => {
    const { article, run } = fixture(t);
    article(file, fields);
    const result = run();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
  });
}
test("homepage featuredPost accepts null, empty, or an existing post slug", (t) => {
  const { home, run } = fixture(t);
  for (const featuredPost of [null, "", "post"]) {
    home({ featuredPost });
    const result = run();
    assert.equal(result.status, 0, result.stderr);
  }
});
test("reject unknown or non-string homepage featuredPost", (t) => {
  const { home, run } = fixture(t);
  for (const featuredPost of ["missing", 123]) {
    home({ featuredPost });
    const result = run();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Unknown featured post/);
  }
});
test("orderHomeArticles promotes the featured post without duplicating it", () => {
  const items = [{ slug: "newest" }, { slug: "middle" }, { slug: "oldest" }];
  assert.deepEqual(
    orderHomeArticles(items, (a) => a.slug, null).map((a) => a.slug),
    ["newest", "middle", "oldest"],
  );
  assert.deepEqual(
    orderHomeArticles(items, (a) => a.slug, "").map((a) => a.slug),
    ["newest", "middle", "oldest"],
  );
  assert.deepEqual(
    orderHomeArticles(items, (a) => a.slug, "oldest").map((a) => a.slug),
    ["oldest", "newest", "middle"],
  );
  assert.throws(
    () => orderHomeArticles(items, (a) => a.slug, "missing"),
    /Unknown featured post/,
  );
});
test("internal links resolve to generated routes regardless of query strings", () => {
  const routes = new Set(["/", "/tag/sport/1"]);
  checkLink("/tag/sport/1?ref=post", "/", routes);
  assert.throws(
    () => checkLink("/post/missing", "/", routes),
    /Broken internal link/,
  );
  assert.throws(
    () => checkLink("https://jogobonito.gr/post/missing", "/", routes),
    /Broken internal link/,
  );
});

test("Greek reading time counts the lead and skips embedded media", () => {
  const file = { data: { astro: { frontmatter: {} } } };
  validateMarkdown()(
    {
      type: "root",
      children: [
        { type: "text", value: "λέξη ".repeat(299) },
        {
          type: "link",
          url: "https://youtu.be/sx97LGqGap8",
          children: [{ type: "text", value: "YouTube" }],
        },
      ],
    },
    file,
  );
  assert.equal(file.data.astro.frontmatter.words, 299);
  assert.equal(readingTime(0, ""), "1 λεπτό ανάγνωσης");
  assert.equal(
    readingTime(file.data.astro.frontmatter.words, "Εισαγωγή"),
    "2 λεπτά ανάγνωσης",
  );
});

test("links to old blog hosts stay on the selected deployment", () => {
  assert.equal(
    articleHref("https://jogobonito-gr.vercel.app/tag/arsenal/1"),
    "/tag/arsenal/1",
  );
  assert.equal(
    articleHref("https://www.jogobonito.gr/post/example?x=1#notes"),
    "/post/example?x=1#notes",
  );
  assert.equal(
    articleHref("https://other.example/post/test"),
    "https://other.example/post/test",
  );
});
test("migration embeds retain player links and reject unrelated hosts", () => {
  for (const src of [
    "https://geo.dailymotion.com/player.html?video=x96kjcs",
    "https://www.dailymotion.com/embed/video/x96kjcs",
  ]) {
    assert.deepEqual(embedFor(src), {
      title: "Dailymotion",
      src,
      link: "https://www.dailymotion.com/video/x96kjcs",
    });
  }
  const link = "https://www.facebook.com/example/videos/123/";
  const src =
    "https://www.facebook.com/plugins/video.php?href=" +
    encodeURIComponent(link);
  assert.equal(embedFor(src).link, link);
  assert.throws(
    () =>
      embedFor(
        "https://www.facebook.com/plugins/video.php?href=https://other.example",
      ),
    /Invalid Facebook/,
  );
  assert.equal(
    embedFor("https://geo.dailymotion.com.example/player.html?video=x96kjcs"),
    undefined,
  );
  assert.equal(
    embedFor("https://geo.dailymotion.com/player.html?video=foo/bar"),
    undefined,
  );
});

test("X and Twitter status URLs resolve to tweet embeds and reject other paths", () => {
  for (const href of [
    "https://x.com/OptaJoe/status/1244957809105666048",
    "https://www.x.com/OptaJoe/status/1244957809105666048?s=20",
    "https://mobile.twitter.com/OptaJoe/statuses/1244957809105666048/photo/1",
    "https://twitter.com/i/web/status/1244957809105666048",
  ]) {
    assert.deepEqual(embedFor(href), {
      title: "X",
      tweetId: "1244957809105666048",
      link: href,
    });
  }
  for (const invalid of [
    "https://x.com/OptaJoe",
    "https://twitter.com/hashtag/OptaPLSeasons",
    "https://x.com/OptaJoe/status/not-a-number",
    "https://x.com.example/OptaJoe/status/1244957809105666048",
  ]) {
    assert.equal(embedFor(invalid), undefined);
  }
});
