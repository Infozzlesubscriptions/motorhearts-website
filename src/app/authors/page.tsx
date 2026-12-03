import { AuthorsIndex } from "@/views/Archives";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { authorsSchema } from "@/lib/schema";
import { getSiteContent } from "@/lib/server-content";

export const metadata = pageMetadata("Our authors", "Meet the editors and contributors behind our stories.", "/authors");

export default async function AuthorsPage() {
  const content = await getSiteContent();
  return <><JsonLd data={authorsSchema(content)} /><AuthorsIndex /></>;
}
