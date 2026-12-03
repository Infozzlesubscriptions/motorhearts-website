# MotorHearts AI content directories

## Public endpoints

- `https://www.motorhearts.com/llms.txt`: concise Markdown directory.
- `https://www.motorhearts.com/llms-full.txt`: the same inventory with full, structured article text.

Both use App Router server route handlers, return `text/plain; charset=utf-8`, and require no authentication or browser JavaScript. Website design, canonical routing and SEO metadata are unchanged.

## Data sources and accuracy

The existing integration in `src/lib/wordpress.ts` is reused:

- `GET /wp-json/wp/v2/posts?per_page=100&page=N&context=view&status=publish&_embed=1`
- `GET /wp-json/wp/v2/categories?per_page=100&page=N&context=view&hide_empty=false`
- Authors come from the public `_embedded.author` records on published posts. No authenticated user listing or private user API is used.

Pagination follows `X-WP-TotalPages`, or the page size when that header is unavailable. A failed page rejects the whole snapshot; it never becomes a successful partial/empty directory. Only published, non-password-protected posts are included. Draft, scheduled, private, pending and trashed posts are excluded, even if an upstream response unexpectedly contains them.

Publication and modification timestamps use WordPress GMT values with an explicit `Z`, falling back to the original local timestamp if GMT data is unavailable. Last-modified times are not guessed from publication dates.

All article URLs use the existing `/article/{slug}` route and `NEXT_PUBLIC_SITE_URL` (default `https://www.motorhearts.com`), not WordPress's dated permalinks. Articles are grouped by primary category, with guide-category posts listed separately; each canonical article appears once. Known CMS article links inside body content are rewritten to frontend URLs. Scripts, forms, unsafe links, backend/admin/API URLs and illustrative fallback stories are omitted.

Category archive links must both exist in WordPress and pass the frontend's existing `isPublicCategory` rule. Other actual WordPress categories are included as topic names without invented archive URLs. Headings, paragraphs, lists, emphasis, quotations and public reference links are retained in the full document.

### Verified current inventory

At implementation time, the public API returned three published posts, six categories and no guides. The seven main pages, four requested category archives, `/author/contributor-1`, and all three supplied article URLs returned HTTP 200 on the live frontend.

WordPress currently blocks `/users?context=view` (HTTP 401) and returns an unavailable-user result inside embedded author data. The existing frontend contributor URL is retained, but the directories explicitly say public author details are unavailable instead of treating frontend fallback names/bios as verified CMS information. Names and descriptions will appear automatically if public embedded profiles become available. **No WordPress access settings were changed.**

`cars` and `trailers-transport` are actual WordPress categories, but their frontend archives currently return HTTP 404. They are topic labels, not links. New categories become linked automatically only when they are also supported by the frontend's archive rules.

## Automatic refresh and failure behaviour

Both documents share the website's existing Next.js Data Cache snapshot in `src/lib/server-content.ts`:

- Revalidation interval: **60 seconds**, comfortably within the hourly requirement.
- Refresh is request-driven, not a background cron: the next visit after expiry triggers a refresh; stale-while-revalidate may serve the previous valid snapshot during that refresh.
- Both files and normal SSR pages reuse the same snapshot rather than independently downloading WordPress collections.
- Individual REST requests use `cache: "no-store"` inside the cached loader to avoid another stale fetch cache.
- Route responses require revalidation instead of adding a second CDN/browser freshness interval.
- A failed refresh retains the last valid cached snapshot. If there has never been a successful snapshot, the route returns generic HTTP 503 with `Cache-Control: no-store` and `Retry-After: 60`.
- A successful, genuinely empty WordPress publication clears previous articles. An outage is not treated as an empty publication.
- During a WordPress outage, the last good directory may remain stale until a successful refresh. This is intentional.

Publishing, editing or unpublishing is picked up by subsequent successful snapshots; no manual file editing or redeployment is needed.

## Optional webhook

An authenticated endpoint is available at:

```text
POST https://www.motorhearts.com/api/revalidate-content
Authorization: Bearer <secret>
```

1. Generate a long random secret and set **server-only** `WORDPRESS_REVALIDATE_SECRET` in Vercel. Do not use a `NEXT_PUBLIC_` prefix. Redeploy after adding/changing environment variables.
2. Configure a trusted WordPress webhook integration to send this POST after a post is published, updated, unpublished, trashed or deleted. Send after database changes have committed. For custom integrations, suitable events include `wp_after_insert_post` (including transitions away from publish) and `deleted_post`.
3. Keep the same secret in the WordPress integration's server-side secret storage. Never put it in a public URL, article content, client JavaScript or this repository.
4. No payload is required; the endpoint does not accept caller-controlled URLs or cache tags.

Successful requests return `{"revalidationRequested":true}` and mark the shared content tag stale using Next.js `revalidateTag(tag, "max")`. The next content request refreshes it in the background while preserving last-good data on errors. This is **not** an immediate hard purge: a stale response during refresh is expected. Without a configured secret the endpoint returns 503; incorrect/missing credentials return 401.

No webhook plugin or WordPress configuration has been installed or changed. The 60-second automatic revalidation works without the optional webhook.

## Tests

```sh
pnpm test:llms
pnpm test:llms:cache
pnpm build
pnpm start
# In a second terminal:
pnpm test:llms:live
pnpm test:ssr
```

- Unit fixtures cover 205 posts, 201 categories, pagination without total headers, visibility filtering, GMT modification dates, available/hidden authors, guides, deduplication, Markdown sanitization, publication/update/removal snapshots, failed pagination and uncached 503 responses.
- Cache integration tests launch an isolated Next.js dev process with a fake WordPress transport. They exercise actual cache reuse, authorized/unauthorized webhooks, publish/update/unpublish invalidation, retaining last-good content during an API outage, and a legitimate empty publication. No live CMS data is modified.
- Live read-only checks compare both documents against **all** public WordPress posts, verify timestamps, response headers, canonical URLs, full-content headings, duplicates and frontend link status.
- Set `TEST_ORIGIN=https://www.motorhearts.com` to run the read-only live checks after deployment. The checks will not pass against the current deployment until these changes have been deployed.
- The test dev process may generate/update Next.js-managed `AGENTS.md` and `next-env.d.ts`; a subsequent production build regenerates the production type references.

These files describe public content for AI consumers; they do not guarantee AI indexing, citations or rankings.
