import assert from "node:assert/strict";
import { parseDocument } from "htmlparser2";
import { isTag, isText } from "domhandler";

const origin = process.env.TEST_ORIGIN || "http://localhost:8080";
const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.motorhearts.com").replace(/\/+$/, "");
const backend = (process.env.NEXT_PUBLIC_WORDPRESS_URL || "https://motorhearts.testingweblink.com").replace(/\/+$/, "");
const orgId = `${site}/#organization`;
const websiteId = `${site}/#website`;

function elements(node, predicate) {
  const found = isTag(node) && predicate(node) ? [node] : [];
  return found.concat((node.children || []).flatMap(child => elements(child, predicate)));
}
async function check(path, pageType) {
  const response = await fetch(`${origin}${path}`, { headers: { "User-Agent": "Googlebot" } });
  assert.equal(response.status, 200, path);
  const document = parseDocument(await response.text());
  const scripts = elements(document, node => node.name === "script" && node.attribs.type === "application/ld+json");
  assert.equal(scripts.length, 2, `${path}: exactly one identity and one page schema, no legacy duplicate`);
  const nodes = scripts.flatMap(script => {
    const data = JSON.parse(script.children.map(node => isText(node) ? node.data : "").join(""));
    assert.equal(data["@context"], "https://schema.org");
    return data["@graph"];
  });
  const definitions = nodes.filter(node => node["@id"]);
  assert.equal(new Set(definitions.map(node => node["@id"])).size, definitions.length, `${path}: duplicate top-level entities`);
  assert.equal(nodes.filter(node => node["@type"] === "Organization").length, 1);
  assert.equal(nodes.filter(node => node["@type"] === "WebSite").length, 1);
  const byType = type => nodes.find(node => node["@type"] === type);
  assert.equal(byType("Organization")["@id"], orgId);
  assert.equal(byType("WebSite")["@id"], websiteId);
  const page = nodes.find(node => node["@id"] === `${site}${path}#webpage`);
  assert(page, `${path}: canonical page ID`);
  if (pageType) assert.equal(page["@type"], pageType);
  assert.equal(page.url, `${site}${path}`);
  assert.equal(page.isPartOf["@id"], websiteId);
  assert.equal(page.publisher["@id"], orgId);
  const canonical = elements(document, node => node.name === "link" && node.attribs.rel === "canonical")[0];
  assert.equal(new URL(canonical?.attribs.href).href, new URL(page.url).href);
  if (path !== "/") {
    const crumbs = byType("BreadcrumbList");
    assert(crumbs);
    assert(crumbs.itemListElement.length >= 2);
    crumbs.itemListElement.forEach((crumb, index) => {
      assert.equal(crumb.position, index + 1);
      assert(crumb.name);
      assert(crumb.item.startsWith(`${site}/`));
    });
    assert.equal(crumbs.itemListElement.at(-1).item, page.url);
    // Breadcrumbs must never point to the existing unsupported /category/cars.
    for (const crumb of crumbs.itemListElement) {
      const crumbResponse = await fetch(`${origin}${new URL(crumb.item).pathname}`, { headers: { "User-Agent": "Googlebot" } });
      assert.equal(crumbResponse.status, 200, crumb.item);
    }
  }
  if (byType("ItemList")) {
    const list = byType("ItemList");
    assert.equal(list.numberOfItems, list.itemListElement.length);
    assert.equal(new Set(list.itemListElement.map(item => item.url)).size, list.numberOfItems);
  }
  assert(!JSON.stringify(nodes).includes("SearchAction"), "No invented search URL");
  console.log(`PASS ${path}: server HTML, schema graph, unique IDs, canonical, breadcrumbs`);
  return { nodes, byType };
}

await check("/", "WebPage");
for (const [path, type] of [
  ["/articles", "CollectionPage"], ["/guides", "CollectionPage"], ["/authors", "CollectionPage"],
  ["/about", "AboutPage"], ["/editorial-policy", "WebPage"], ["/privacy-policy", "WebPage"],
]) await check(path, type);
for (const slug of ["motorcycles", "electric-bikes", "classic-cars", "performance-tuning"]) await check(`/category/${slug}`, "CollectionPage");

const posts = [];
for (let page = 1; ; page++) {
  const response = await fetch(`${backend}/wp-json/wp/v2/posts?status=publish&context=view&_embed=1&per_page=100&page=${page}`);
  assert.equal(response.status, 200);
  const records = await response.json();
  posts.push(...records.filter(post => post.status === "publish" && !post.content.protected));
  const pages = Number(response.headers.get("X-WP-TotalPages"));
  if (pages ? page >= pages : records.length < 100) break;
}
const authors = new Map();
const imageUrls = new Set([`${site}/motorhearts-logo.png`]);
for (const post of posts) {
  const { nodes, byType } = await check(`/article/${post.slug}`, "WebPage");
  const article = byType("Article");
  assert(article);
  assert.equal(article.url, `${site}/article/${post.slug}`);
  assert.equal(article.datePublished, post.date_gmt ? `${post.date_gmt.replace(/Z$/, "")}Z` : post.date);
  assert.equal(article.dateModified, post.modified_gmt ? `${post.modified_gmt.replace(/Z$/, "")}Z` : post.modified);
  assert.equal(article.publisher["@id"], orgId);
  assert.equal(article.mainEntityOfPage["@id"], `${article.url}#webpage`);
  assert(article.headline && article.description && article.inLanguage);
  const media = post._embedded?.["wp:featuredmedia"]?.[0]?.source_url;
  if (media) {
    assert.equal(nodes.find(node => node["@id"] === article.image?.["@id"])?.url, media);
    imageUrls.add(media);
  } else assert(!article.image, "Never publish a frontend fallback image as an actual featured image");
  const actualAuthor = post._embedded?.author?.find(author => author.id === post.author && author.name);
  if (actualAuthor) {
    assert.equal(byType("Person")?.name, actualAuthor.name);
    assert(article.author);
  } else {
    assert(!article.author, "Unavailable author must not become a fake Person or a publisher-as-author");
    assert(!byType("Person"));
  }
  authors.set(actualAuthor?.slug || `contributor-${post.author}`, actualAuthor);
}
for (const [slug, author] of authors) {
  const { byType } = await check(`/author/${slug}`, author ? "ProfilePage" : "CollectionPage");
  if (author) assert(byType("Person"));
  else assert(!byType("ProfilePage"));
}
for (const url of imageUrls) {
  const response = await fetch(url);
  assert.equal(response.status, 200, `Schema image must be accessible: ${url}`);
  assert(response.headers.get("content-type")?.startsWith("image/"));
}
console.log(`PASS ${posts.length} dynamic articles, ${authors.size} contributor profiles and ${imageUrls.size} actual image URLs`);
