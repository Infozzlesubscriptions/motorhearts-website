import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { CONTENT_CACHE_TAG } from "@/lib/server-content";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.WORDPRESS_REVALIDATE_SECRET;
  if (!secret) return Response.json({ error: "Webhook is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const authorization = request.headers.get("authorization") ?? "";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(hash(authorization), hash(`Bearer ${secret}`))) {
    return Response.json({ error: "Unauthorized." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  // Stale-while-revalidate retains the last valid snapshot if WordPress fails.
  // Never take a URL or cache tag from the request body.
  revalidateTag(CONTENT_CACHE_TAG, "max");
  return Response.json({ revalidationRequested: true }, { headers: { "Cache-Control": "no-store" } });
}
