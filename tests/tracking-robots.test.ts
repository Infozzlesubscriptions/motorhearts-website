import assert from "node:assert/strict";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import robots from "../src/app/robots";
import { GA_INITIALIZATION, GA_MEASUREMENT_ID, GA_SCRIPT_URL } from "../src/lib/analytics";
import { SITE_URL } from "../src/lib/seo";

test("GA4 uses the measurement-ID endpoint and configures the supplied property exactly once", () => {
  assert.equal(GA_MEASUREMENT_ID, "G-F2ZTZ2RTVH");
  assert.equal(GA_SCRIPT_URL, "https://www.googletagmanager.com/gtag/js?id=G-F2ZTZ2RTVH");
  assert(!GA_SCRIPT_URL.includes("/gtm.js"));
  const queued = [{ event: "existing-event" }];
  const context = createContext({ dataLayer: queued });
  context.window = context;
  runInContext(GA_INITIALIZATION, context);
  assert.equal(context.dataLayer, queued, "Existing dataLayer must be preserved");
  assert.equal(context.dataLayer.length, 3);
  assert.equal(context.dataLayer[1][0], "js");
  assert.equal(context.dataLayer[2][0], "config");
  assert.equal(context.dataLayer[2][1], GA_MEASUREMENT_ID);
});

function matches(pattern: string, pathname: string) {
  const anchored = pattern.endsWith("$");
  const source = (anchored ? pattern.slice(0, -1) : pattern).split("*").map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(pathname);
}

test("all named crawlers retain private-route exclusions while public pages and assets stay crawlable", () => {
  const file = robots();
  assert.equal(file.sitemap, `${SITE_URL}/sitemap.xml`);
  const groups = Array.isArray(file.rules) ? file.rules : [file.rules];
  assert.deepEqual(groups.map(group => group.userAgent), ["*", "OAI-SearchBot", "GPTBot", "Googlebot", "Google-Extended", "Bingbot", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "CCBot"]);
  for (const group of groups) {
    const allows = typeof group.allow === "string" ? [group.allow] : group.allow ?? [];
    const disallows = typeof group.disallow === "string" ? [group.disallow] : group.disallow ?? [];
    function permitted(path: string) {
      const length = (pattern: string) => pattern.replace(/[*$]/g, "").length;
      const allowed = Math.max(-1, ...allows.filter(pattern => matches(pattern, path)).map(length));
      const denied = Math.max(-1, ...disallows.filter(pattern => matches(pattern, path)).map(length));
      return allowed >= denied;
    }
    for (const path of ["/", "/articles", "/guides", "/authors", "/about", "/editorial-policy", "/privacy-policy", "/llms.txt", "/llms-full.txt", "/sitemap.xml", "/_next/static/file.js", "/images/car.jpg", "/fonts/inter.woff2", "/wp-admin/admin-ajax.php"]) {
      assert(permitted(path), `${group.userAgent} should allow ${path}`);
    }
    for (const path of ["/api/revalidate-content", "/admin/private", "/login/", "/preview/draft", "/search?q=car", "/wp-admin/", "/wp-login.php", "/wp-json/wp/v2/users", "/editor", "/editor/", "/editor?tab=articles", "/brand-concepts", "/brand-concepts?test=1"]) {
      assert(!permitted(path), `${group.userAgent} should block ${path}`);
    }
  }
});
