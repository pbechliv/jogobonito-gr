import { test } from "node:test";
import assert from "node:assert/strict";
import { sortTagsMainFirst } from "../src/lib/sort-tags.ts";

test("main tag order survives label changes and new tags use Greek order", () => {
  const tags = [
    { slug: "beta", name: "Βήτα", isMain: true },
    { slug: "mpasket", name: "Αλλαγή", isMain: true },
    { slug: "afieromata", name: "Ωμέγα", isMain: true },
    { slug: "alpha", name: "Αλφα", isMain: true },
    { slug: "secondary", name: "Άλλο", isMain: false },
  ];
  assert.deepEqual(
    sortTagsMainFirst(tags).map((t) => t.slug),
    ["afieromata", "mpasket", "alpha", "beta", "secondary"],
  );
});
