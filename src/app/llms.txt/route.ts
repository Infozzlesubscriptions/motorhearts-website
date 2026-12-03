import { getSiteContent } from "@/lib/server-content";
import { llmsResponse } from "@/lib/llms-response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  return llmsResponse(false, getSiteContent);
}
