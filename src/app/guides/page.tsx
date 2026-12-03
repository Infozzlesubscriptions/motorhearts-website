import PopularGuides from "@/views/PopularGuides";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { collectionSchema } from "@/lib/schema";
import { getSiteContent } from "@/lib/server-content";
import { isGuideStory } from "@/lib/guides";

export const metadata = pageMetadata("Guides", "Practical knowledge and considered advice for better days on the road.", "/guides");

export default async function GuidesPage() {
  const content = await getSiteContent();
  const stories = content.articles.filter(story => isGuideStory(story, content.categories));
  return <><JsonLd data={collectionSchema("/guides", "Guides", "Practical knowledge and considered advice for better days on the road.", stories)} /><PopularGuides /></>;
}
