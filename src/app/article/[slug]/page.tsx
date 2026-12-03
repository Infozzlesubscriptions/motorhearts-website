import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Article from "@/views/Article";
import { getSiteContent } from "@/lib/server-content";
import { pageMetadata, SITE_URL } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

async function getArticle(params: Props["params"]) {
  const { slug } = await params;
  const content = await getSiteContent();
  const article = content.articles.find(story => story.slug === slug);
  if (!article) notFound();
  return { article, author: content.authors.find(author => author.id === article.authorId) };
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
  const { article, author } = await getArticle(params);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.dek,
    image: new URL(article.image, SITE_URL).href,
    datePublished: article.date,
    ...(author ? { author: { "@type": "Person", name: author.name, url: `${SITE_URL}/author/${author.slug}` } } : {}),
    publisher: {
      "@type": "Organization",
      name: "MotorHearts",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/motorhearts-logo.png` },
    },
    mainEntityOfPage: `${SITE_URL}/article/${article.slug}`,
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <Article />
  </>;
}
