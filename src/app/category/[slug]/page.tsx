import { notFound, redirect } from "next/navigation";
import { CategoryArchive } from "@/views/Archives";
import { getSiteContent } from "@/lib/server-content";
import { pageMetadata } from "@/lib/seo";
import { isPublicCategory } from "@/lib/categories";
import { GUIDES_CATEGORY_SLUG } from "@/lib/guides";

type Props = { params: Promise<{ slug: string }> };

async function getCategory(params: Props["params"]) {
  const { slug } = await params;
  if (slug === GUIDES_CATEGORY_SLUG) redirect("/guides");
  const content = await getSiteContent();
  const category = content.categories.find(category => category.slug === slug);
  if (!category || !isPublicCategory(category)) notFound();
  return category;
}

export async function generateMetadata({ params }: Props) {
  const category = await getCategory(params);
  return pageMetadata(category.name, category.blurb, `/category/${category.slug}`, category.image);
}

export default async function CategoryPage({ params }: Props) {
  await getCategory(params);
  return <CategoryArchive />;
}
