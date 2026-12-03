import { ArticlesArchive } from "@/views/Archives";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { collectionSchema } from "@/lib/schema";
import { getSiteContent } from "@/lib/server-content";
import { isGuideStory } from "@/lib/guides";

export const metadata = pageMetadata("All articles", "Every story from the MotorHearts journal, in one place.", "/articles");

export default async function ArticlesPage() {
  const content = await getSiteContent();
  const stories = content.articles.filter(story => !isGuideStory(story, content.categories));
  return <><JsonLd data={collectionSchema("/articles", "All articles", "Every story from the MotorHearts journal, in one place.", stories)} /><ArticlesArchive /></>;
}
