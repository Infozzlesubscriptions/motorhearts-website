import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Article from "@/views/Article";
import { getSiteContent } from "@/lib/server-content";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";
import { articleSchema } from "@/lib/schema";

type Props = { params: Promise<{ slug: string }> };

async function getArticle(params: Props["params"]) {
  const { slug } = await params;
  const content = await getSiteContent();
  const article = content.articles.find(story => story.slug === slug);
  if (!article) notFound();
  return { article, author: content.authors.find(author => author.id === article.authorId), content };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { article, author } = await getArticle(params);
  const path = `/article/${article.slug}`;
  const metadata = pageMetadata(article.title, article.dek, path, article.image);
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: article.date,
      authors: author ? [`${SITE_URL}/author/${author.slug}`] : [],
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { article, content } = await getArticle(params);
  return <>
    <JsonLd data={articleSchema(article, content)} />
    <Article />
  </>;
}
