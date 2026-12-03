# MotorHearts

Next.js App Router, React, TypeScript, and Tailwind CSS. Migrated in place from Vite without redesigning the site.

## Development

```sh
pnpm install
pnpm dev
```

Open http://localhost:8080.

## Production and checks

```sh
pnpm typecheck
pnpm lint
pnpm build
pnpm start
```

Routes live in `src/app/`. The original page components live in `src/views/`; shared components, CSS, fonts, public assets, and URL paths are preserved. `src/lib/navigation.tsx` adapts existing link props to Next.js Link and navigation hooks.

WordPress content is loaded on the server before rendering and seeds React Query for browser interactions and background refreshes. The server caches successful content snapshots for 60 seconds; requests render real listings and full article bodies into HTML without requiring JavaScript. No sample content is substituted when the initial server fetch fails.

Article, category, and author routes validate slugs on the server. Metadata, canonical URLs, social tags, article JSON-LD, `/sitemap.xml`, and `/robots.txt` are generated on the server.

With the production server running, run `pnpm test:ssr` in another terminal. It checks raw HTML (without executing JavaScript) for real listings, full article text, metadata, structured data, sitemap entries, and 404 responses. Set `TEST_ORIGIN` to test a deployed URL instead.

Copy `.env.example` to `.env.local` to override the backend and canonical site URL. On Vercel, use the Next.js framework preset and set `NEXT_PUBLIC_WORDPRESS_URL` (replacing the old `VITE_WORDPRESS_URL` variable) and `NEXT_PUBLIC_SITE_URL`, then redeploy. The production WordPress backend and `https://www.motorhearts.com` are the defaults.

## Dynamic AI content directories

`/llms.txt` and `/llms-full.txt` are generated from the same public WordPress snapshot as the site, revalidated every 60 seconds on demand. Full implementation, optional authenticated publish/update/unpublish webhook setup, accuracy notes and tests: [docs/llms.md](docs/llms.md).

## Structured data

Public page templates render connected server-side JSON-LD graphs, using actual WordPress article dates, media and verified public author data. Coverage, missing-data behaviour, validation results and tests: [docs/structured-data.md](docs/structured-data.md).

## Analytics and robots

GA4 (`G-F2ZTZ2RTVH`) and the generated crawler policy are configured in the root layout and `src/app/robots.ts`. Setup, consent considerations and validation: [docs/analytics-robots.md](docs/analytics-robots.md).
