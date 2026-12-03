import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const agents = ["*", "OAI-SearchBot", "GPTBot", "Googlebot", "Google-Extended", "Bingbot", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "CCBot"];
  const allow = ["/", "/_next/static/", "/images/", "/fonts/", "/wp-admin/admin-ajax.php"];
  const disallow = [
    "/api/", "/admin/", "/login/", "/preview/", "/search?*",
    "/wp-admin/", "/wp-login.php", "/wp-json/wp/v2/users",
    // A broad /editor prefix would also block the public editorial-policy page.
    "/editor$", "/editor/", "/editor?",
    "/brand-concepts$", "/brand-concepts/", "/brand-concepts?",
  ];
  return {
    // Specific user-agent groups do not inherit wildcard exclusions.
    rules: agents.map(userAgent => ({ userAgent, allow, disallow })),
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
