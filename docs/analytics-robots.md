# Google Analytics and crawler access

## GA4

- Property: `G-F2ZTZ2RTVH` (a public measurement ID).
- Loader: `https://www.googletagmanager.com/gtag/js?id=G-F2ZTZ2RTVH`.
- `src/components/GoogleAnalytics.tsx` mounts once in the root layout using Next.js `afterInteractive` scripts. Initialization preserves the existing data layer and calls both `gtag('js', new Date())` and `gtag('config', 'G-F2ZTZ2RTVH')`.
- The supplied `gtm.js?id=G-...` loader was corrected: `gtm.js` expects a `GTM-...` container ID, not a GA4 measurement ID.
- Development (`pnpm dev`) does not initialize analytics. Production builds do, including local production servers and Vercel previews; avoid using real browsing sessions on these when checking traffic counts.
- For Next.js client-side navigation tracking, keep GA4 Enhanced Measurement → Page views → browser history change measurement enabled in the web stream. No additional manual page-view event is sent, avoiding duplication with Enhanced Measurement. This property setting has not been changed remotely.
- No custom events, form-field values, newsletter emails, or user IDs are sent by this integration.
- No consent manager or consent banner has been added. Review applicable cookie/consent requirements and gate analytics appropriately before deployment if prior consent is required. The privacy page now identifies Google Analytics; this is not a legal compliance certification.
- Verify collection in GA4 Realtime/DebugView after deployment. Browser ad blockers, consent settings and property configuration can affect collection. Local tests verify script wiring without sending test events to the real property.

## robots.txt

`src/app/robots.ts` remains the single generated source. It allows public pages, static assets and AI/search crawlers named in the supplied policy, including training crawlers GPTBot and CCBot.

Every specific crawler group receives the same private-route exclusions. Named groups do not inherit the `User-agent: *` group's restrictions.

The existing editor and brand-concept exclusions are retained, but `/editor` is now constrained to the actual editor URL/subpaths/query strings. A plain `Disallow: /editor` would also incorrectly block `/editorial-policy`.

The sitemap remains `${NEXT_PUBLIC_SITE_URL}/sitemap.xml`, defaulting to `https://www.motorhearts.com/sitemap.xml`. The public `/llms.txt` and `/llms-full.txt` endpoints remain allowed.

Robots rules are crawler guidance, not access control. These frontend-host rules do not change robots policies or security on the separate WordPress backend host.

## Checks

```sh
pnpm test:tracking-robots
pnpm build
pnpm start
```

Inspect `/robots.txt` after deployment. For Google Analytics, check that the correct script/config are present, then verify real visits in GA4. Unit tests cover initialization, preservation of the data layer, every crawler group, public page/asset access, private exclusions and the admin-ajax exception.
