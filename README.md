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

WordPress content continues to load in the browser through React Query. Copy `.env.example` to `.env.local` to override the backend. On Vercel, use the Next.js framework preset and set `NEXT_PUBLIC_WORDPRESS_URL` (replacing the old `VITE_WORDPRESS_URL` variable), then redeploy. The existing WordPress URL remains the default.
