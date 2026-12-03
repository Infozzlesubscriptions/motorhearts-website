import Index from "@/views/Index";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { simplePageSchema, SITE_DESCRIPTION } from "@/lib/schema";

export const metadata = pageMetadata("For the love of the drive", SITE_DESCRIPTION, "/");

export default function HomePage() {
  return <><JsonLd data={simplePageSchema("/", "MotorHearts — For the love of the drive", SITE_DESCRIPTION)} /><Index /></>;
}
