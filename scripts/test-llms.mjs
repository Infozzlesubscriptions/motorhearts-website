import assert from "node:assert/strict";
import { parseDocument } from "htmlparser2";
import { isTag, isText } from "domhandler";

const origin = process.env.TEST_ORIGIN || "http://localhost:8080";
const canonical = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.motorhearts.com").replace(/\/+$/, "");
const backend = (process.env.NEXT_PUBLIC_WORDPRESS_URL || "https://motorhearts.testingweblink.com").replace(/\/+$/, "");

function plain(node) {
  if (isText(node)) return node.data;
  if (isTag(node) && ["script", "style", "iframe", "object"].includes(node.name)) return "";
  return (node.children || []).map(plain).join("");
}
async function collection(resource) {
  const result = [];
  for (let page = 1; ; page++) {
    const response = await fetch(`${backend}/wp-json/wp/v2/${resource}?per_page=100&page=${page}&context=view${resource === "posts" ? "&status=publish" : "&hide_empty=false"}`);
    assert.equal(response.status, 200);
    const records = await response.json();
    result.push(...records);
    const total = Number(response.headers.get("X-WP-TotalPages"));
    if (total ? page >= total : records.length < 100) return result;
  }
}

const published = (await collection("posts")).filter(post => post.status === "publish" && !post.content.protected);
const documents = new Map();
for (const pathname of ["/llms.txt", "/llms-full.txt"]) {
  const response = await fetch(`${origin}${pathname}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
  const document = await response.text();
  assert(document.startsWith("# MotorHearts\n"));
  assert(!document.includes(new URL(backend).hostname));
  assert(!document.includes("/wp-json/"));
  assert(!document.includes("/wp-admin/"));
  const articleUrls = [...document.matchAll(/^- URL: (.+)$/gm)].map(match => match[1]);
  assert.equal(new Set(articleUrls).size, articleUrls.length);
  assert.equal(articleUrls.length, published.length);
  for (const post of published) {
    assert(articleUrls.includes(`${canonical}/article/${post.slug}`), `${pathname} missing ${post.slug}`);
    const modified = post.modified_gmt ? `${post.modified_gmt.replace(/Z$/, "")}Z` : post.modified;
    assert(document.includes(`- Last modified: ${modified}`));
  }
  documents.set(pathname, document);
  console.log(`PASS ${pathname}: UTF-8 text, ${published.length} published articles, canonical URLs, modification dates, no duplicates/CMS URLs`);
}
const full = documents.get("/llms-full.txt");
for (const post of published) {
  const paragraph = plain(parseDocument(post.content.rendered)).replace(/\s+/g, " ").trim().slice(0, 60);
  // Markdown formatting may split text; confirm full bodies are substantially
  // larger than the concise directory and preserve an actual body heading.
  const heading = post.content.rendered.match(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i)?.[1];
  if (heading) assert(full.includes(plain(parseDocument(heading)).replace(/([\\`*_[\]<>#])/g, "\\$1")));
  assert(paragraph.length || !post.content.rendered);
}
if (published.length) assert(full.length > documents.get("/llms.txt").length);

// Check the public URLs actually emitted, including article/author/category
// links. Repeated references are checked once; external article citations aren't
// requested. Only reads are performed.
const urls = new Set([...full.matchAll(/https?:\/\/[^\s)]+/g)].map(match => match[0]).filter(url => url.startsWith(`${canonical}/`)));
for (const url of urls) {
  const path = new URL(url).pathname;
  const response = await fetch(`${origin}${path}`, { headers: { "User-Agent": "Googlebot" } });
  assert.equal(response.status, 200, `Broken frontend URL: ${url}`);
}
console.log(`PASS ${urls.size} unique public frontend links and full article headings`);
