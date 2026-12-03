import type { SiteContent } from "./ContentContext";
import { generateLlms, generateLlmsFull } from "./llms";

export async function llmsResponse(full: boolean, getContent: () => Promise<SiteContent>) {
  try {
    const content = await getContent();
    return new Response(full ? generateLlmsFull(content) : generateLlms(content), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        // The shared data cache controls freshness; don't add another stale CDN
        // layer that would delay removals or webhook-driven revalidation.
        "Cache-Control": "public, max-age=0, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    // Do not leak backend addresses/errors or cache an empty successful result.
    return new Response("MotorHearts content directory is temporarily unavailable. Please retry later.\n", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "60" },
    });
  }
}
