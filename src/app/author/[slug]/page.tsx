import { notFound } from "next/navigation";
import { AuthorArchive } from "@/views/Archives";
import { getSiteContent } from "@/lib/server-content";
import { pageMetadata } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { authorSchema } from "@/lib/schema";

type Props = { params: Promise<{ slug: string }> };

async function getAuthor(params: Props["params"]) {
  const { slug } = await params;
  const content = await getSiteContent();
  const author = content.authors.find(author => author.slug === slug);
  if (!author) notFound();
  return { author, content };
}

export async function generateMetadata({ params }: Props) {
  const { author } = await getAuthor(params);
  return pageMetadata(author.name, `${author.role} · ${author.bio}`, `/author/${author.slug}`, author.image || undefined);
}

export default async function AuthorPage({ params }: Props) {
  const { author, content } = await getAuthor(params);
  return <><JsonLd data={authorSchema(author, content)} /><AuthorArchive /></>;
}
