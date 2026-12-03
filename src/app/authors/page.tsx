import { AuthorsIndex } from "@/views/Archives";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("Our authors", "Meet the editors and contributors behind our stories.", "/authors");

export default function AuthorsPage() {
  return <AuthorsIndex />;
}
