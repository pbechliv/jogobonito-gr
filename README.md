# Jogo Bonito

Greek sports blog built with Astro, Tailwind CSS and native TypeScript. Git holds the articles, tags and images. Pages CMS provides a browser editor. The site builds from local files without CMS credentials.

## Browser behavior

Astro renders the navigation, archive, article and sharing controls as static HTML. Native dialogs handle mobile navigation and search. Desktop topics and theme choices use the Popover API. The archive fetches `/search.json` on first use. Both searches share the Greek fuzzy matcher in `src/lib/search.ts`.

The browser suite limits initial first-party JavaScript to 15 KiB gzipped on the homepage and a sample article. It counts requested scripts and inline code, excluding third-party requests.

## Development

Use Node 26 (see `.node-version`) and the pnpm version pinned in `package.json`. Install Corepack separately if your Node distribution does not include it (`npm install --global corepack` and `corepack enable`).

```sh
corepack pnpm install --frozen-lockfile
pnpm dev
```

`pnpm format` runs Oxfmt, including on Astro components. Use `pnpm format:check` to check formatting without writing files. Published posts and tags in `src/content/` are excluded.

`pnpm lint` runs Oxlint on JavaScript, TypeScript and Astro script blocks. `pnpm check` runs Astro’s template and type checks with TypeScript 6. Keep TypeScript on 6 until `astro check` supports a newer major version.

Open [localhost:4000](http://localhost:4000). To test the static output, stop the dev server and run:

```sh
pnpm format:check
pnpm lint
pnpm check
pnpm test
pnpm build
pnpm preview
```

`pnpm build` validates the source, generates `dist/`, then checks links, media, metadata, pagination and related posts. Run `pnpm exec playwright install chromium` once and `pnpm test:browser` after building to exercise the generated HTML without loading external services.

With `pnpm preview` running, use `pnpm verify:host` in another terminal to check HTTP responses for the static pages, assets and missing routes. Pass the matching Vercel preview URL to check redirects and preview indexing restrictions, or https://www.jogobonito.gr to verify the production analytics and indexing settings. This command expects the preview to be built from the same revision as the local `dist/`.

## Editing

- Configure the editor in `.pages.yml`. Keep the post and tag slugs equal to the filenames without extensions.
- Articles live in `src/content/posts/*.md`. Store the publication date as `YYYY-MM-DD`. All files in the collection are published on a successful build, including future dates.
- Tags live in `src/content/tags/*.json`. Their order in each article determines which related stories appear.
- Upload JPG, PNG, GIF or WebP images up to 8 MB to `src/assets/images/posts/`. Reference the files relative to the article. Use standalone YouTube or Facebook post links for embedded content.
- All branches are public. Keep drafts, private media and migration backups outside the repository.

## Deployment

Vercel builds `main` for production and other branches for preview. Each save to the production branch triggers a rebuild. A saved change goes live only after a successful deployment. Preview builds disable analytics and indexing. Only a build with `VERCEL_ENV=production` includes Google Analytics.

The one-off migration scripts in `scripts/` read Contentful snapshots independently of the site. With a private archive available, `pnpm verify /path/to/archive` compares the built archive with the published snapshot. It assumes the imported articles still match that snapshot. Never commit the archive or credentials. Run `scripts/import-contentful.mjs` with the snapshot directory as its argument from a separate empty working directory. It only reads published entries and refuses to overwrite different files.
