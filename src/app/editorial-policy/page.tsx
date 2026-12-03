import InfoPage from "@/views/InfoPages";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { simplePageSchema } from "@/lib/schema";

export const metadata = pageMetadata("Editorial policy", "A clear point of view, with the limits of this showcase plainly stated.", "/editorial-policy");

export default function EditorialPolicyPage() {
  return <><JsonLd data={simplePageSchema("/editorial-policy", "Editorial policy", "A clear point of view, with the limits of this showcase plainly stated.")} /><InfoPage kind="editorial" /></>;
}
