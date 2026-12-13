import assert from "node:assert/strict";
import { statSync } from "node:fs";

export const site = "https://www.jogobonito.gr";

export function checkLink(href, route, routes) {
  const url = new URL(href, site + route);
  if (url.origin !== site && url.origin !== "https://jogobonito.gr") return;
  const path = url.pathname;
  assert.ok(
    routes.has(path) ||
      (path !== "/" &&
        statSync("dist" + path, { throwIfNoEntry: false })?.isFile()),
    `Broken internal link on ${route}: ${href}`,
  );
}
