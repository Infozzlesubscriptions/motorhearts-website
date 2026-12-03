import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { articles as samples, categories as categoryDefaults } from "@/data/articles";
import { FALLBACK_IMAGE, loadWordPress, WORDPRESS_URL } from "./wordpress";
import { GUIDES_CATEGORY_SLUG } from "./guides";

export type Category = { id: string; slug: string; name: string; blurb: string; image: string };
export type Author = { id: string; slug: string; name: string; role: string; bio: string; image: string; publicName?: string; publicBio?: string; publicImage?: string };
export type Story = { slug: string; title: string; dek: string; categoryId: string; categoryIds?: string[]; image: string; featuredImage?: string; featuredImageWidth?: number; featuredImageHeight?: number; authorId: string; date: string; publishedAt?: string; modifiedAt?: string; readTime: number; pullQuote: string; body: string[]; bodyHtml?: string; wordpressId?: number; pluginFields?: boolean; featuredOrder?: number; specs: { label: string; value: string }[]; featured: boolean; hero: boolean; spotlight: boolean };
export type Signup = { email: string; consent: boolean; createdAt: string };
export type SiteContent = { categories: Category[]; authors: Author[]; articles: Story[]; signups: Signup[] };

const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fallbackGuideIndexes = new Set([2, 4, 7]);
const fallbackCategories: Category[] = [
  ...categoryDefaults.map(category => ({ ...category, name: category.slug === "performance-tuning" ? "Performance & Tuning" : category.name, id: category.slug, image: samples.find(story => story.category === category.slug)?.image ?? FALLBACK_IMAGE })),
  { id: GUIDES_CATEGORY_SLUG, slug: GUIDES_CATEGORY_SLUG, name: "Guides", blurb: "Practical knowledge and considered advice for better days on the road.", image: samples[2]?.image ?? FALLBACK_IMAGE },
];
const fallback: SiteContent = {
  categories: fallbackCategories,
  authors: Array.from(new Map(samples.map(story => [story.author, { id: slugify(story.author), slug: slugify(story.author), name: story.author, role: story.authorRole, bio: "A sample MotorHearts contributor.", image: "" }])).values()),
  articles: samples.map((story, index) => {
    const guide = fallbackGuideIndexes.has(index);
    return { ...story, categoryId: guide ? GUIDES_CATEGORY_SLUG : story.category, categoryIds: [guide ? GUIDES_CATEGORY_SLUG : story.category], authorId: slugify(story.author), specs: story.specs ?? [], featured: !guide && index < 3, hero: index === 0, spotlight: index === 3 };
  }),
  signups: [],
};
const SIGNUPS_KEY = "motorhearts-local-signups-v1";
function loadSignups(): Signup[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(SIGNUPS_KEY) ?? localStorage.getItem("motorhearts-content-v1") ?? "[]");
    const values = Array.isArray(entries) ? entries : (entries as SiteContent)?.signups;
    return Array.isArray(values) ? values.filter((entry): entry is Signup => Boolean(entry && typeof entry.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email) && entry.consent === true && typeof entry.createdAt === "string" && Number.isFinite(Date.parse(entry.createdAt)))) : [];
  } catch { return []; }
}
type ContextValue = { content: SiteContent; save: (next: SiteContent) => void; loading: boolean; error: string; isFallback: boolean; refresh: () => void; refreshing: boolean; storageError: string };
const ContentContext = createContext<ContextValue | null>(null);
export function ContentProvider({ children, initialContent }: { children: ReactNode; initialContent: SiteContent }) {
  const [signups, setSignups] = useState<Signup[]>([]);
  useEffect(() => { setSignups(loadSignups()); }, []);
  const [storageError, setStorageError] = useState("");
  const query = useQuery({ queryKey: ["motorhearts-wordpress", WORDPRESS_URL], queryFn: ({ signal }) => loadWordPress(signal), initialData: initialContent, staleTime: 60000, refetchInterval: 300000, retry: 1, retryDelay: 1000 });
  const save = (next: SiteContent) => {
    // Editorial writes belong to WordPress. Only the existing local newsletter demo is stored here.
    if (!next.signups.every(entry => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email) && entry.consent === true && Number.isFinite(Date.parse(entry.createdAt)))) throw new Error("Invalid local newsletter entry.");
    try { localStorage.setItem(SIGNUPS_KEY, JSON.stringify(next.signups)); setSignups(next.signups); setStorageError(""); }
    catch { setStorageError("Browser storage is unavailable."); throw new Error("Browser storage save failed."); }
  };
  return <ContentContext.Provider value={{ content: { ...(query.data ?? fallback), signups }, save, loading: query.isPending, error: query.isError ? "WordPress is temporarily unavailable. Check that its REST API allows this website, then retry." : "", isFallback: !query.data && query.isError, refresh: () => { void query.refetch(); }, refreshing: query.isFetching, storageError }}>{children}</ContentContext.Provider>;
}
export function useContent() {
  const context = useContext(ContentContext);
  if (!context) throw new Error("useContent must be used inside ContentProvider");
  return context;
}
export const dateLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
