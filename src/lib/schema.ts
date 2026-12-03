import type { Graph, Thing, WebPage, CollectionPage, ProfilePage, Article, Person, BreadcrumbList, ItemList, ImageObject } from "schema-dts";
import type { Author, Category, SiteContent, Story } from "./ContentContext";
import { SITE_URL } from "./seo";
import { isPublicCategory } from "./categories";
import { isGuideStory } from "./guides";

export const SITE_DESCRIPTION = "MotorHearts is a premium automotive publication covering cars, motorcycles, electric bikes, classic cars, performance tuning and trailers.";
export const schemaUrl = (path: string) => `${SITE_URL}${path}`;
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const LOGO_ID = `${SITE_URL}/#logo`;
const ref = (id: string) => ({ "@id": id });
const graph = (...nodes: Thing[]): Graph => ({ "@context": "https://schema.org", "@graph": nodes });
const articlePath = (story: Story) => `/article/${story.slug}`;
const personId = (author: Author) => `${schemaUrl(`/author/${author.slug}`)}#person`;

export function serializeJsonLd(data: Graph) {
  const escapes: Record<string, string> = { "<": "\\u003c", ">": "\\u003e", "&": "\\u0026", "\u2028": "\\u2028", "\u2029": "\\u2029" };
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, character => escapes[character]);
}

export function identitySchema(): Graph {
  return graph(
    {
      "@type": "Organization", "@id": ORGANIZATION_ID,
      name: "MotorHearts", url: schemaUrl("/"), description: SITE_DESCRIPTION,
      logo: ref(LOGO_ID),
      publishingPrinciples: schemaUrl("/editorial-policy"),
    },
    {
      "@type": "ImageObject", "@id": LOGO_ID,
      url: schemaUrl("/motorhearts-logo.png"), contentUrl: schemaUrl("/motorhearts-logo.png"),
    },
    {
      "@type": "WebSite", "@id": WEBSITE_ID,
      name: "MotorHearts", url: schemaUrl("/"), description: SITE_DESCRIPTION,
      publisher: ref(ORGANIZATION_ID), inLanguage: "en",
      // The search dialog has no URL-based target. Do not invent SearchAction.
    },
  );
}

type Crumb = { name: string; path: string };
function breadcrumbs(path: string, trail: Crumb[]): BreadcrumbList {
  return {
    "@type": "BreadcrumbList", "@id": `${schemaUrl(path)}#breadcrumb`,
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((crumb, index) => ({
      "@type": "ListItem", position: index + 1, name: crumb.name, item: schemaUrl(crumb.path),
    })),
  };
}

function webpage(path: string, name: string, description: string, type: "WebPage" | "AboutPage" | "CollectionPage" | "ProfilePage" = "WebPage"): WebPage {
  return {
    "@type": type, "@id": `${schemaUrl(path)}#webpage`,
    url: schemaUrl(path), name, description, inLanguage: "en",
    isPartOf: ref(WEBSITE_ID), publisher: ref(ORGANIZATION_ID),
    ...(path !== "/" ? { breadcrumb: ref(`${schemaUrl(path)}#breadcrumb`) } : {}),
  };
}

export function simplePageSchema(path: string, name: string, description: string, type: "WebPage" | "AboutPage" = "WebPage"): Graph {
  const page = webpage(path, name, description, type);
  if (path === "/" || type === "AboutPage") page.about = ref(ORGANIZATION_ID);
  return graph(page, ...(path !== "/" ? [breadcrumbs(path, [{ name, path }])] : []));
}

function publicStories(stories: Story[]) {
  return [...new Map(stories.filter(story => story.wordpressId !== undefined).map(story => [articlePath(story), story])).values()]
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function articleListSchema(path: string, name: string, stories: Story[]): ItemList {
  const items = publicStories(stories);
  return {
    "@type": "ItemList", "@id": `${schemaUrl(path)}#articles`, name,
    numberOfItems: items.length, itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: items.map((story, index) => ({
      "@type": "ListItem", position: index + 1,
      url: schemaUrl(articlePath(story)), name: story.title,
      item: { "@type": "WebPage", "@id": `${schemaUrl(articlePath(story))}#webpage`, url: schemaUrl(articlePath(story)), name: story.title },
    })),
  };
}

export function collectionSchema(path: string, name: string, description: string, stories: Story[]): Graph {
  const page: CollectionPage = {
    ...webpage(path, name, description), "@type": "CollectionPage",
    mainEntity: ref(`${schemaUrl(path)}#articles`),
  };
  return graph(page, breadcrumbs(path, [{ name, path }]), articleListSchema(path, name, stories));
}

export function categorySchema(category: Category, content: SiteContent): Graph {
  const stories = content.articles
    .filter(story => !isGuideStory(story, content.categories))
    .filter(story => (story.categoryIds ?? [story.categoryId]).includes(category.id));
  return collectionSchema(`/category/${category.slug}`, category.name, category.blurb, stories);
}

function personSchema(author: Author): Person | undefined {
  // Frontend fallback display names and bios are not verified author records.
  if (!author.publicName?.trim()) return;
  return {
    "@type": "Person", "@id": personId(author), name: author.publicName,
    url: schemaUrl(`/author/${author.slug}`),
    mainEntityOfPage: ref(`${schemaUrl(`/author/${author.slug}`)}#webpage`),
    ...(author.publicBio ? { description: author.publicBio } : {}),
    ...(author.publicImage ? { image: author.publicImage } : {}),
  };
}

export function articleSchema(story: Story, content: SiteContent): Graph {
  const path = articlePath(story);
  const url = schemaUrl(path);
  const category = content.categories.find(category => category.id === story.categoryId);
  const sections = content.categories.filter(category => Number(category.id) > 0 && (story.categoryIds ?? [story.categoryId]).includes(category.id));
  const author = content.authors.find(author => author.id === story.authorId);
  const person = author ? personSchema(author) : undefined;
  const parent = isGuideStory(story, content.categories)
    ? { name: "Guides", path: "/guides" }
    : category && isPublicCategory(category)
      ? { name: category.name, path: `/category/${category.slug}` }
      : { name: "All articles", path: "/articles" };
  const image: ImageObject | undefined = story.featuredImage ? {
    "@type": "ImageObject", "@id": `${url}#primaryimage`,
    url: story.featuredImage, contentUrl: story.featuredImage,
    ...(story.featuredImageWidth && story.featuredImageWidth > 0 ? { width: { "@type": "QuantitativeValue" as const, value: story.featuredImageWidth, unitText: "px" } } : {}),
    ...(story.featuredImageHeight && story.featuredImageHeight > 0 ? { height: { "@type": "QuantitativeValue" as const, value: story.featuredImageHeight, unitText: "px" } } : {}),
  } : undefined;
  const article: Article = {
    "@type": "Article", "@id": `${url}#article`,
    headline: story.title, description: story.dek, url, inLanguage: "en",
    mainEntityOfPage: ref(`${url}#webpage`), isPartOf: ref(WEBSITE_ID),
    publisher: ref(ORGANIZATION_ID),
    ...(story.publishedAt ? { datePublished: story.publishedAt } : {}),
    ...(story.modifiedAt ? { dateModified: story.modifiedAt } : {}),
    ...(sections.length ? { articleSection: sections.map(category => category.name) } : {}),
    ...(person ? { author: ref(personId(author!)) } : {}),
    ...(image ? { image: ref(`${url}#primaryimage`) } : {}),
  };
  const page: WebPage = {
    ...webpage(path, story.title, story.dek),
    mainEntity: ref(`${url}#article`),
    ...(image ? { primaryImageOfPage: ref(`${url}#primaryimage`) } : {}),
  };
  return graph(page, article, breadcrumbs(path, [parent, { name: story.title, path }]), ...(person ? [person] : []), ...(image ? [image] : []));
}

export function authorsSchema(content: SiteContent): Graph {
  const path = "/authors";
  const name = "Our authors";
  const people = content.authors.map(personSchema).filter((person): person is Person => Boolean(person));
  const list: ItemList = {
    "@type": "ItemList", "@id": `${schemaUrl(path)}#authors`, name,
    numberOfItems: content.authors.length,
    itemListElement: content.authors.map((author, index) => ({
      "@type": "ListItem", position: index + 1,
      url: schemaUrl(`/author/${author.slug}`),
      ...(author.publicName ? { name: author.publicName, item: ref(personId(author)) } : {}),
    })),
  };
  const page: CollectionPage = {
    ...webpage(path, name, "Meet the editors and contributors behind our stories."),
    "@type": "CollectionPage", mainEntity: ref(`${schemaUrl(path)}#authors`),
  };
  return graph(page, breadcrumbs(path, [{ name, path }]), list, ...people);
}

export function authorSchema(author: Author, content: SiteContent): Graph {
  const path = `/author/${author.slug}`;
  const person = personSchema(author);
  const name = author.publicName || "Contributor archive";
  const description = author.publicBio || "Published stories associated with this MotorHearts contributor profile.";
  const stories = publicStories(content.articles.filter(story => story.authorId === author.id));
  const list = articleListSchema(path, `${name}: published articles`, stories);
  const trail = breadcrumbs(path, [{ name: "Our authors", path: "/authors" }, { name, path }]);
  // A directory is not a single-person profile, and a hidden user record is not
  // evidence that the fallback editorial byline represents a real Person.
  if (!person) return graph({ ...webpage(path, name, description), "@type": "CollectionPage", mainEntity: ref(`${schemaUrl(path)}#articles`) }, trail, list);
  const page: ProfilePage = {
    ...webpage(path, name, description), "@type": "ProfilePage",
    mainEntity: ref(personId(author)),
    hasPart: stories.map(story => ({
      "@type": "Article", "@id": `${schemaUrl(articlePath(story))}#article`,
      headline: story.title, url: schemaUrl(articlePath(story)),
      author: ref(personId(author)),
      ...(story.publishedAt ? { datePublished: story.publishedAt } : {}),
      ...(story.modifiedAt ? { dateModified: story.modifiedAt } : {}),
    })),
  };
  return graph(page, trail, list, person);
}
