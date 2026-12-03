/* eslint-disable @typescript-eslint/no-explicit-any -- Assertions inspect heterogeneous JSON-LD after JSON serialization. */
import assert from "node:assert/strict";
import { test, mock } from "node:test";
import type { Graph } from "schema-dts";
import type { SiteContent, Story, Author } from "../src/lib/ContentContext";
import { identitySchema, simplePageSchema, articleSchema, categorySchema, collectionSchema, authorsSchema, authorSchema, serializeJsonLd, ORGANIZATION_ID, WEBSITE_ID, schemaUrl } from "../src/lib/schema";
import { loadWordPress } from "../src/lib/wordpress";

const author: Author = { id: "7", slug: "real-author", name: "Jane Rider", role: "Contributor", bio: "Visible profile bio.", image: "https://example.com/avatar.jpg", publicName: "Jane Rider", publicBio: "Motorcycle journalist.", publicImage: "https://example.com/jane.jpg" };
const story: Story = {
  wordpressId: 1, slug: "real-story", title: "Real story", dek: "Actual excerpt.", categoryId: "1", categoryIds: ["1"],
  authorId: "7", date: "2026-11-30", publishedAt: "2026-11-30T06:30:00Z", modifiedAt: "2026-12-01T10:00:00Z",
  image: "https://example.com/frontend-fallback.jpg", featuredImage: "https://example.com/real-featured.jpg", featuredImageWidth: 1200, featuredImageHeight: 900,
  readTime: 3, pullQuote: "", body: [], bodyHtml: "<p>Public content.</p>", specs: [], featured: false, hero: false, spotlight: false,
};
const content: SiteContent = {
  articles: [story], authors: [author], signups: [],
  categories: [
    { id: "1", slug: "motorcycles", name: "Motorcycles", blurb: "Two wheels.", image: "" },
    { id: "2", slug: "guides", name: "Guides", blurb: "Practical advice.", image: "" },
    { id: "3", slug: "cars", name: "Cars", blurb: "Car stories.", image: "" },
  ],
};
// JSON round-tripping provides the exact representation consumed by crawlers.
function nodes(data: Graph): Record<string, any>[] {
  return JSON.parse(serializeJsonLd(data))["@graph"];
}
const find = (data: Graph, type: string) => nodes(data).find(node => node["@type"] === type);

test("global entities have stable connected IDs, real logo and no invented search/social properties", () => {
  const graph = identitySchema();
  assert.equal(find(graph, "Organization")?.["@id"], ORGANIZATION_ID);
  assert.equal(find(graph, "WebSite")?.["@id"], WEBSITE_ID);
  assert.deepEqual(find(graph, "WebSite")?.publisher, { "@id": ORGANIZATION_ID });
  assert.equal(find(graph, "ImageObject")?.url, schemaUrl("/motorhearts-logo.png"));
  const serialized = serializeJsonLd(graph);
  assert(!serialized.includes("SearchAction"));
  assert(!serialized.includes("sameAs"));
  assert(!serialized.includes("contactPoint"));
});

test("homepage, about and policy schemas are typed, canonical and connected without duplicate organization definitions", () => {
  for (const [path, type] of [["/", "WebPage"], ["/about", "AboutPage"], ["/privacy-policy", "WebPage"], ["/editorial-policy", "WebPage"]] as const) {
    const data = simplePageSchema(path, "Actual page title", "Actual description", type);
    const page = find(data, type);
    assert.equal(page?.url, schemaUrl(path));
    assert.equal(page?.isPartOf["@id"], WEBSITE_ID);
    assert.equal(page?.publisher["@id"], ORGANIZATION_ID);
    assert(!find(data, "Organization"));
    assert.equal(Boolean(find(data, "BreadcrumbList")), path !== "/");
  }
});

test("article schema uses verified WordPress fields, real image and actual Person, not frontend fallbacks", () => {
  const data = articleSchema(story, content);
  const article = find(data, "Article");
  assert.equal(article?.["@id"], schemaUrl("/article/real-story#article"));
  assert.equal(article?.url, schemaUrl("/article/real-story"));
  assert.equal(article?.headline, story.title);
  assert.equal(article?.description, story.dek);
  assert.equal(article?.datePublished, story.publishedAt);
  assert.equal(article?.dateModified, story.modifiedAt);
  assert.deepEqual(article?.articleSection, ["Motorcycles"]);
  assert.equal(article?.inLanguage, "en");
  assert.equal(article?.publisher["@id"], ORGANIZATION_ID);
  assert.equal(article?.mainEntityOfPage["@id"], schemaUrl("/article/real-story#webpage"));
  assert.equal(find(data, "ImageObject")?.url, story.featuredImage);
  assert.equal(find(data, "ImageObject")?.width.value, 1200);
  assert.equal(find(data, "Person")?.name, "Jane Rider");
  assert(!serializeJsonLd(data).includes("frontend-fallback"));
});

test("missing real author/image/dates never creates fabricated people, placeholders or dates", () => {
  const hidden = { ...author, publicName: undefined, publicBio: undefined, publicImage: undefined };
  const incomplete = { ...story, featuredImage: undefined, publishedAt: undefined, modifiedAt: undefined };
  const data = articleSchema(incomplete, { ...content, authors: [hidden] });
  const article = find(data, "Article");
  for (const field of ["author", "image", "datePublished", "dateModified"]) assert(!(field in article!));
  assert(!find(data, "Person"));
  assert(!find(data, "ImageObject"));
});

test("article breadcrumbs use guides, valid category archives or the articles index, never unsupported archive URLs", () => {
  const trail = (story: Story) => find(articleSchema(story, content), "BreadcrumbList")!.itemListElement.map((item: any) => item.item);
  assert.deepEqual(trail(story), [schemaUrl("/"), schemaUrl("/category/motorcycles"), schemaUrl("/article/real-story")]);
  assert.equal(trail({ ...story, categoryId: "3", categoryIds: ["3"] })[1], schemaUrl("/articles"));
  assert.equal(trail({ ...story, categoryId: "2", categoryIds: ["2"] })[1], schemaUrl("/guides"));
});

test("category item lists match visible articles, exclude guides/fallbacks, sort by date and deduplicate", () => {
  const records = [
    story, story,
    { ...story, slug: "newer-story", date: "2026-12-03", wordpressId: 2 },
    { ...story, slug: "guide", categoryId: "2", categoryIds: ["1", "2"], wordpressId: 3 },
    { ...story, slug: "sample", wordpressId: undefined },
  ];
  const data = categorySchema(content.categories[0], { ...content, articles: records });
  assert(find(data, "CollectionPage"));
  const list = find(data, "ItemList");
  assert.equal(list?.numberOfItems, 2);
  assert.equal(list?.itemListElement[0].position, 1);
  assert.equal(list?.itemListElement[0].url, schemaUrl("/article/newer-story"));
  const empty = collectionSchema("/guides", "Guides", "Practical advice.", []);
  assert.equal(find(empty, "ItemList")?.numberOfItems, 0);
  assert.deepEqual(find(empty, "ItemList")?.itemListElement, []);
});

test("authors listing is a collection; verified individuals get ProfilePage, Person and real article associations", () => {
  const listing = authorsSchema(content);
  assert(find(listing, "CollectionPage"));
  assert(!find(listing, "ProfilePage"));
  assert.equal(find(listing, "Person")?.description, author.publicBio);
  const data = authorSchema(author, content);
  const page = find(data, "ProfilePage");
  assert.equal(page?.mainEntity["@id"], schemaUrl("/author/real-author#person"));
  assert.equal(page?.hasPart[0].url, schemaUrl("/article/real-story"));
  const person = find(data, "Person");
  assert.equal(person?.image, author.publicImage);
  assert(!("jobTitle" in person!));
  assert(!("knowsAbout" in person!));
  assert(!("dateModified" in page!)); // Article modification isn't a profile edit.
});

test("hidden WordPress author records remain contributor archives, not fabricated rich-result profiles", () => {
  const hidden = { ...author, publicName: undefined, publicBio: undefined, publicImage: undefined };
  const data = authorSchema(hidden, { ...content, authors: [hidden] });
  assert(find(data, "CollectionPage"));
  assert(!find(data, "ProfilePage"));
  assert(!find(data, "Person"));
  assert(!find(authorsSchema({ ...content, authors: [hidden] }), "Person"));
});

test("JSON-LD safely escapes closing script tags, markup, ampersands and JS line separators", () => {
  const unsafe = '</script><img src=x onerror=alert(1)> & \u2028\u2029';
  const value = simplePageSchema("/about", unsafe, unsafe, "AboutPage");
  const serialized = serializeJsonLd(value);
  assert(!serialized.includes("<"));
  assert(!serialized.includes(">"));
  assert(!serialized.includes("&"));
  assert(!serialized.includes("\u2028"));
  assert(!serialized.includes("\u2029"));
  assert.equal(JSON.parse(serialized)["@graph"][0].name, unsafe);
});

test("article markup changes with WordPress edits and captures real media provenance without altering display fallbacks", async () => {
  let modified = "2026-12-01T10:00:00";
  let title = "Initial title";
  let featured = true;
  const fetch = mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/categories")) return Response.json([{ id: 1, slug: "motorcycles", name: "Motorcycles", description: "" }]);
    return Response.json([{
      id: 1, slug: story.slug, status: "publish", date: "2026-11-30T10:00:00", date_gmt: "2026-11-30T10:00:00", modified, modified_gmt: modified,
      title: { rendered: title }, excerpt: { rendered: "Actual excerpt." }, content: { rendered: "<p>Body</p>", protected: false }, author: 7, categories: [1],
      _embedded: { author: [{ id: 7, slug: author.slug, name: author.publicName, description: author.publicBio }], "wp:featuredmedia": featured ? [{ source_url: story.featuredImage, media_details: { width: 1200, height: 900 } }] : [] },
    }]);
  });
  try {
    const first = await loadWordPress(new AbortController().signal);
    assert.equal(find(articleSchema(first.articles[0], first), "Article")?.headline, "Initial title");
    modified = "2026-12-03T11:30:00";
    title = "Updated title";
    const updated = await loadWordPress(new AbortController().signal);
    const article = find(articleSchema(updated.articles[0], updated), "Article");
    assert.equal(article?.headline, title);
    assert.equal(article?.dateModified, `${modified}Z`);
    featured = false;
    const noMedia = await loadWordPress(new AbortController().signal);
    assert(noMedia.articles[0].image); // Existing UI fallback is intact.
    assert(!find(articleSchema(noMedia.articles[0], noMedia), "ImageObject"));
  } finally { fetch.mock.restore(); }
});
