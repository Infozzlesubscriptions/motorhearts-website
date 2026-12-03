import InfoPage from "@/views/InfoPages";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("Editorial policy", "A clear point of view, with the limits of this showcase plainly stated.", "/editorial-policy");

export default function EditorialPolicyPage() {
  return <InfoPage kind="editorial" />;
}
