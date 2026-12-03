import { ArticlesArchive } from "@/views/Archives";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("All articles", "Every story from the MotorHearts journal, in one place.", "/articles");

export default function ArticlesPage() {
  return <ArticlesArchive />;
}
