import assert from "node:assert/strict";
import { parseDocument } from "htmlparser2";
import { isTag, isText } from "domhandler";

// HTTP-only checks: no browser or JavaScript execution, and no Flight payload
// text counted as rendered content. Start `pnpm start` before running this.
const origin = process.env.TEST_ORIGIN || "http://localhost:8080";
const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.motorhearts.com").replace(/\/+$/, "");

function elements(node, predicate) {
  const found = isTag(node) && predicate(node) ? [node] : [];
  for (const child of node.children || []) found.push(...elements(child, predicate));
  return found;
}

function text(node) {
  if (isText(node)) return node.data;
  if (isTag(node) && ["script", "style"].includes(node.name)) return "";
  return (node.children || []).map(text).join(" ").replace(/\s+/g, " ").trim();
}

async function page(path, expectedStatus = 200) {
  const response = await fetch(`${origin}${path}`, { headers: { "User-Agent": "Googlebot" } });
  assert.equal(response.status, expectedStatus, `${path}: HTTP status`);
  const document = parseDocument(await response.text());
  if (expectedStatus === 200) {
    assert(!text(document).includes("Loading stories from WordPress"), `${path}: no client loading shell`);
  }
  console.log(`PASS ${response.status} ${path}`);
  return document;
}

const home = await page("/");
assert(elements(home, node => node.name === "main").some(node => text(node).length > 500));
const articlePath = elements(home, node => node.name === "a" && node.attribs.href?.startsWith("/article/"))[0]?.attribs.href;
assert(articlePath, "Homepage has server-rendered article links");
const article = await page(articlePath);
const body = elements(article, node => node.name === "article")[0];
assert(body && text(body).length > 1500, "Full article body is rendered in HTML");
assert(elements(body, node => node.name === "h2").length, "Article body headings are rendered");
const title = text(elements(article, node => node.name === "h1")[0]);
assert.equal(text(elements(article, node => node.name === "title")[0]), `${title} — MotorHearts`);
assert(elements(article, node => node.name === "meta" && node.attribs.name === "description")[0]?.attribs.content);
assert.equal(elements(article, node => node.name === "link" && node.attribs.rel === "canonical")[0]?.attribs.href, `${site}${articlePath}`);
const jsonLd = elements(article, node => node.name === "script" && node.attribs.type === "application/ld+json");
assert(jsonLd.length, "Article JSON-LD is present without JavaScript");
const nodes = jsonLd.flatMap(script => {
  const data = JSON.parse(script.children.map(child => isText(child) ? child.data : "").join(""));
  return data["@graph"] ?? [data];
});
const schema = nodes.find(node => node["@type"] === "Article");
assert(schema);
assert.equal(schema.headline, title);
assert.equal(schema["@type"], "Article");
assert(elements(article, node => node.name === "meta" && node.attribs.property === "og:type")[0]?.attribs.content === "article");
for (const path of ["/articles", "/guides", "/authors", "/about", "/editorial-policy", "/privacy-policy"]) {
  const document = await page(path);
  assert(elements(document, node => node.name === "h1").length);
}
const authorPath = elements(article, node => node.name === "a" && node.attribs.href?.startsWith("/author/"))[0]?.attribs.href;
assert(authorPath);
await page(authorPath);
const categoryPath = elements(home, node => node.name === "a" && node.attribs.href?.startsWith("/category/"))[0]?.attribs.href;
assert(categoryPath);
await page(categoryPath);
for (const path of ["/article/nonexistent-ssr-test", "/category/nonexistent-ssr-test", "/author/nonexistent-ssr-test", "/nonexistent-ssr-test"]) {
  const missing = await page(path, 404);
  assert(elements(missing, node => node.name === "meta" && node.attribs.name === "robots").some(node => node.attribs.content.includes("noindex")));
}
const sitemap = await fetch(`${origin}/sitemap.xml`);
assert.equal(sitemap.status, 200);
assert((await sitemap.text()).includes(`${site}${articlePath}`));
const robots = await fetch(`${origin}/robots.txt`);
assert.equal(robots.status, 200);
assert((await robots.text()).includes(`Sitemap: ${site}/sitemap.xml`));
console.log("PASS sitemap, robots, canonical, metadata, structured data, and full HTML content");
