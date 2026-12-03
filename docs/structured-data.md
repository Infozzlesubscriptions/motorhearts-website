# MotorHearts structured data

## Architecture

The existing App Router route components and WordPress snapshot are reused. Schema helpers live in `src/lib/schema.ts`; the server-only `src/components/JsonLd.tsx` safely serializes JSON-LD into native script elements. No client effect, browser JavaScript execution, extra CMS request, WordPress plugin or backend setting is required.

Each public page contains:

1. One global identity graph from the root layout (`motorhearts-identity-schema`).
2. One page-specific graph (`motorhearts-page-schema`).

The old article-only inline implementation has been replaced, not duplicated. Each graph uses `https://schema.org`; `schema-dts` checks the vocabulary at build time. JSON serialization escapes `<`, `>`, `&`, and Unicode line separators so CMS content cannot close the script element.

### Stable IDs

- Organization: `https://www.motorhearts.com/#organization`
- WebSite: `https://www.motorhearts.com/#website`
- Logo: `https://www.motorhearts.com/#logo`
- WebPage: canonical URL + `#webpage`
- Article: canonical article URL + `#article`
- Breadcrumbs: canonical page URL + `#breadcrumb`
- Article list: canonical collection URL + `#articles`
- Person: canonical contributor URL + `#person`

`NEXT_PUBLIC_SITE_URL` remains the existing source of the canonical frontend origin. The homepage canonical may serialize without a final `/` in Next metadata; these are equivalent normalized URLs. Existing metadata, URLs, visible content, CSS and search functionality are preserved.

## Coverage

| Page | Schema |
| --- | --- |
| Every HTML page using the root layout | Organization, WebSite, publisher logo ImageObject |
| `/` | WebPage, linked to Organization and WebSite |
| `/article/[slug]` | WebPage, Article, BreadcrumbList, actual featured ImageObject when available, verified Person when available |
| `/category/[slug]` | CollectionPage, BreadcrumbList, ItemList containing exactly the displayed non-guide articles |
| `/articles` | CollectionPage, BreadcrumbList, ItemList |
| `/guides` | CollectionPage, BreadcrumbList, ItemList of guide-category posts |
| `/authors` | CollectionPage, BreadcrumbList, contributor ItemList, verified Person entities |
| `/author/[slug]` with a verified public name | ProfilePage, Person, BreadcrumbList, article ItemList and authored Article associations |
| `/author/[slug]` without public author data | CollectionPage, BreadcrumbList, article ItemList; no fabricated Person/ProfilePage |
| `/about` | AboutPage, BreadcrumbList, Organization reference |
| `/editorial-policy`, `/privacy-policy` | WebPage, BreadcrumbList |

Empty archives have valid empty lists, not fabricated content. Lists use the same category, guide and author filters as the visible UI, sorted newest first and deduplicated by article URL.

Breadcrumbs link only to working frontend paths. Guide posts use `/guides`; posts in supported public categories use the corresponding category route; other articles use `/articles`. For example, the existing `/category/cars` is not served by the frontend and is never invented as a breadcrumb.

The author listing is deliberately not a ProfilePage: Google reserves ProfilePage for a page primarily about one person or organization. Verified individual profiles get this richer type; directories do not.

## WordPress fields used

The existing paginated public posts/categories REST integration and public embedded author records supply all dynamic data:

- Article `@id`, `url`, `mainEntityOfPage`: the existing `/article/{slug}` route.
- `headline`: plain text of `title.rendered`.
- `description`: the existing normalized deck, excerpt or content-derived excerpt.
- `image`: only `_embedded["wp:featuredmedia"][0].source_url`; dimensions come from its `media_details.width` and `.height`, expressed as pixel QuantitativeValue objects. UI stock/category fallback images are **not** represented as real article media.
- `datePublished`: `date_gmt` with `Z`, or actual local `date` if GMT is missing.
- `dateModified`: `modified_gmt` with `Z`, or actual local `modified`.
- `articleSection`: actual category names associated with the post.
- `author`: the public embedded author's actual name, description and frontend profile URL. Explicit `motorhearts.image` provides a profile image when present; generic Gravatar/default avatars are not assumed to be a person's photograph.
- `publisher`: the shared MotorHearts Organization ID.
- `inLanguage`: `en`, matching the existing document language.

The normalizer stores media provenance separately from the unchanged UI image fallback. The shared content cache version was bumped so older snapshots without these provenance fields are not reused. Its existing 60-second request-driven revalidation and optional authenticated invalidation webhook apply to schema as well. A stale response may appear while revalidation is running; subsequent successful requests receive the updated schema. Unpublished posts cease to produce Article schema when the snapshot refreshes.

## Missing data and deliberate omissions

- The current three posts return unavailable-user errors in embedded author records, and the public user API is restricted. Existing editorial display names/bios are frontend fallbacks, not proof of a real person. Article `author` and Person/ProfilePage rich-result markup are therefore omitted for these records. They will be generated automatically when public verified author data becomes available. **No credentials were used and no CMS visibility settings were changed.**
- All three current articles do have real featured images and publication/modification timestamps. The image URLs point to actual WordPress-hosted media; article/page canonical URLs always point to MotorHearts.
- If an article has no real featured image, schema omits it rather than using a stock image or logo.
- There are no verified organization social profiles, contact details, postal address, founding dates, author credentials or experience claims configured. These properties are omitted.
- The search modal works, but there is no addressable, query-parameter-driven search results route. No SearchAction or fictitious search URL is generated. The existing modal has not been changed.
- Profile creation/edit timestamps are not inferred from article timestamps.
- The noindex editor, logo concepts and missing-page UI do not receive fabricated Article/ProfilePage markup.

## Validation and tests

```sh
pnpm test:schema
pnpm test:llms:cache
pnpm build
pnpm start
# In a second terminal:
pnpm test:schema:live
pnpm test:ssr
pnpm test:llms:live
```

- Ten unit tests cover stable IDs, entity connections, all page types, canonical paths, exact article fields, missing-data omissions, safe serialization, category/guide filtering, list ordering/deduplication, profile eligibility and actual schema changes after mocked WordPress edits.
- The isolated Next.js cache/webhook integration test also checks raw article JSON-LD following publication and modification, and removal of Article markup after unpublishing. It uses a fresh fake backend cache key per run and never changes the real CMS.
- HTTP-only live-data checks inspect actual server-rendered script elements rather than text inside Next Flight payloads. They test 15 current public pages: seven main pages, four category pages, three articles and the existing contributor profile. They check duplicate definitions/scripts, canonical URLs, relationships, breadcrumbs, current WordPress timestamps and author availability. All four current schema image URLs (three featured images plus the logo) return HTTP 200 with image content types.
- Existing SSR and dynamic llms directory regression checks pass.
- The actual rendered first-article graphs were submitted as a **code snippet** to Schema.org Validator: **0 errors and 0 warnings**.
- Google Rich Results Test code submission was attempted, but the service returned **“Something went wrong — Log in and try again.”** No Google validation result is claimed, and no login/CAPTCHA workaround was attempted. After deployment, run URL-based tests in Rich Results Test and use Search Console URL Inspection to verify Google's live crawl and image access.

`TEST_ORIGIN=https://www.motorhearts.com pnpm test:schema:live` can check the deployed implementation after these changes are published (set environment variables using the syntax for your shell).

Markup can improve machine understanding and eligibility; it does not guarantee rich results, rankings, indexing or AI citations.
