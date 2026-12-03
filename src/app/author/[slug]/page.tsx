import { notFound } from "next/navigation";
import { AuthorArchive } from "@/views/Archives";
import { getSiteContent } from "@/lib/server-content";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

async function getAuthor(params: Props["params"]) {
  const { slug } = await params;
  const content = await getSiteContent();
  const author = content.authors.find(author => author.slug === slug);
  if (!author) notFound();
  return author;
}

export async function generateMetadata({ params }: Props) {
  const author = await getAuthor(params);
  return pageMetadata(author.name, `${author.role} · ${author.bio}`, `/author/${author.slug}`, author.image || undefined);
}

export default async function AuthorPage({ params }: Props) {
  await getAuthor(params);
  return <AuthorArchive />;
}
