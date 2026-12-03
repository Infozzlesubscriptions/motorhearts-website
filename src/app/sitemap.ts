import type { MetadataRoute } from "next";
import { getSiteContent } from "@/lib/server-content";
import { SITE_URL } from "@/lib/seo";
import { isPublicCategory } from "@/lib/categories";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await getSiteContent();
  const paths = [
    "/", "/articles", "/guides", "/authors", "/about", "/editorial-policy", "/privacy-policy",
    ...content.categories.filter(isPublicCategory).map(category => `/category/${category.slug}`),
    ...content.authors.map(author => `/author/${author.slug}`),
    ...content.articles.map(article => `/article/${article.slug}`),
  ];
  return paths.map(path => ({ url: `${SITE_URL}${path}` }));
}
