import PopularGuides from "@/views/PopularGuides";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("Guides", "Practical knowledge and considered advice for better days on the road.", "/guides");

export default function GuidesPage() {
  return <PopularGuides />;
}
