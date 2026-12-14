export type Entry = { slug: string; title: string; keywords: string };

const tokenize = (text: string) =>
  text
    .toLocaleLowerCase("el")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ς", "σ")
    .match(/[\p{L}\p{N}]+/gu) ?? [];

export const indexEntries = <T extends Entry>(entries: T[]) =>
  entries.map((entry) => ({
    entry,
    tokens: new Set(tokenize(entry.title + " " + entry.keywords)),
  }));

// Optimal string alignment distance counts swapped neighbors as one typo.
function distance(a: string, b: string) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  rows[0] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

function penalty(term: string, tokens: Set<string>) {
  if (tokens.has(term)) return 0;
  for (const token of tokens) if (token.includes(term)) return 1;
  if (term.length < 4 || /\d/.test(term)) return Infinity;
  const limit = term.length >= 8 ? 2 : 1;
  let best = Infinity;
  for (const token of tokens) {
    if (Math.abs(term.length - token.length) > limit || /\d/.test(token))
      continue;
    const edits = distance(term, token);
    if (edits <= limit) best = Math.min(best, edits);
    if (best === 1) break;
  }
  return best * 2;
}

export function search<T extends Entry>(
  index: ReturnType<typeof indexEntries<T>>,
  query: string,
) {
  const terms = tokenize(query);
  if (query.trim() && !terms.length) return [];
  return index
    .flatMap(({ entry, tokens }) => {
      let score = 0;
      for (const term of terms) {
        const cost = penalty(term, tokens);
        if (!Number.isFinite(cost)) return [];
        // All literal matches precede any result that needs correction.
        score += cost > 1 ? cost * (terms.length + 1) : cost;
      }
      return [{ entry, score }];
    })
    .sort((a, b) => a.score - b.score)
    .map((result) => result.entry);
}
