import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { loadWordPress, WORDPRESS_URL } from "./wordpress";

export const CONTENT_CACHE_TAG = "motorhearts-wordpress-content";

// Cache the complete snapshot atomically. Failed refreshes don't cache sample
// stories or replace previously successful data with an empty publication.
const cachedContent = unstable_cache(
  () => loadWordPress(new AbortController().signal),
  ["motorhearts-wordpress-content-v3", WORDPRESS_URL],
  { revalidate: 60, tags: [CONTENT_CACHE_TAG] },
);

// Layout, route validation, and metadata share one snapshot per request.
export const getSiteContent = cache(cachedContent);
