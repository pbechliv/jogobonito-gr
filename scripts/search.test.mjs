import { test } from "node:test";
import assert from "node:assert/strict";
import { indexEntries, search } from "../src/lib/search.ts";

const index = indexEntries(
  ["Σωκράτες", "Σόκρατες", "NBA 1992"].map((title) => ({
    title,
    slug: title,
    keywords: "Βραζιλία",
  })),
);
const find = (query) => search(index, query).map((entry) => entry.title);
test("exact matches lead and empty search keeps archive order", () => {
  assert.deepEqual(find("ΣΟΚΡΑΤΕΣ"), ["Σόκρατες", "Σωκράτες"]);
  assert.deepEqual(find(""), ["Σωκράτες", "Σόκρατες", "NBA 1992"]);
});
test("handles transpositions, missing letters and multiword queries", () => {
  assert.equal(find("σοκρταες βραζιλια")[0], "Σόκρατες");
  assert.equal(find("σοκρατς")[0], "Σόκρατες");
  assert.equal(find("σοκκρατες")[0], "Σόκρατες");
  assert.deepEqual(find("σοκρατες nba"), []);
});
test("short terms and dates require literal matches", () => {
  assert.deepEqual(find("NBB"), []);
  assert.deepEqual(find("1993"), []);
  assert.deepEqual(find("1992"), ["NBA 1992"]);
});
