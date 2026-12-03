import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { fetchWordPressPosts, fetchWordPressCategories, getWordPressAuthors, loadWordPress, WORDPRESS_URL } from "../src/lib/wordpress";
import { articleMarkdown, generateLlms, generateLlmsFull } from "../src/lib/llms";
import { llmsResponse } from "../src/lib/llms-response";
import type { SiteContent } from "../src/lib/ContentContext";

const signal = () => new AbortController().signal;
const category = { id: 1, slug: "motorcycles", name: "Motorcycles", description: "Two wheels." };
const profile = { id: 7, slug: "jane-rider", name: "Jane Rider", description: "Motorcycle journalist." };
function post(id: number, overrides = {}) {
  return {
    id, slug: `story-${id}`, status: "publish", date: "2026-11-30T12:00:00", date_gmt: "2026-11-30T06:30:00",
    modified: "2026-12-01T12:00:00", modified_gmt: "2026-12-01T06:30:00",
    title: { rendered: `Story ${id} &amp; machines` }, excerpt: { rendered: "<p>Real public excerpt.</p>" },
    content: { rendered: "<h2>Engine care</h2><p>Keep the engine healthy.</p>", protected: false },
    author: 7, categories: [1], _embedded: { author: [profile] }, ...overrides,
  };
}
function fixture(posts: ReturnType<typeof post>[], options: { categories?: object[]; noHeaders?: boolean; failPage?: number } = {}) {
  let calls = 0;
  const restore = mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    calls++;
    const url = new URL(String(input));
    assert.equal(url.origin, new URL(WORDPRESS_URL).origin);
    assert.equal(init?.credentials, "omit");
    assert.equal(url.searchParams.get("context"), "view");
    assert.equal(url.searchParams.get("per_page"), "100");
    const page = Number(url.searchParams.get("page"));
    const isPosts = url.pathname.endsWith("/posts");
    if (isPosts) {
      assert.equal(url.searchParams.get("status"), "publish");
      assert.equal(url.searchParams.get("_embed"), "1");
    } else assert(url.pathname.endsWith("/categories"), "No private users/API endpoints are requested");
    if (page === options.failPage) return Response.json({ error: "Backend sensitive error" }, { status: 500 });
    const records = isPosts ? posts : options.categories ?? [category];
    return Response.json(records.slice((page - 1) * 100, page * 100), {
      headers: options.noHeaders ? {} : { "X-WP-TotalPages": String(Math.max(1, Math.ceil(records.length / 100))) },
    });
  });
  return { restore: () => restore.mock.restore(), calls: () => calls };
}

test("retrieves all 205 posts and 201 categories with pagination", async () => {
  const api = fixture(Array.from({ length: 205 }, (_, i) => post(i + 1)), {
    categories: Array.from({ length: 201 }, (_, i) => ({ ...category, id: i + 1, slug: `category-${i + 1}` })),
  });
  try {
    assert.equal((await fetchWordPressPosts(signal())).length, 205);
    assert.equal((await fetchWordPressCategories(signal())).length, 201);
    assert.equal(api.calls(), 6);
  } finally { api.restore(); }
});

test("pagination works without WordPress total-page headers", async () => {
  const api = fixture(Array.from({ length: 101 }, (_, i) => post(i)), { noHeaders: true });
  try { assert.equal((await fetchWordPressPosts(signal())).length, 101); }
  finally { api.restore(); }
});

test("drafts, private, scheduled, trashed and protected posts cannot enter output", async () => {
  const api = fixture([post(1), ...["draft", "private", "future", "trash", "pending"].map((status, i) => post(i + 2, { status })), post(99, { content: { rendered: "SECRET CONTENT", protected: true } })]);
  try {
    const content = await loadWordPress(signal());
    assert.deepEqual(content.articles.map(story => story.wordpressId), [1]);
    assert(!generateLlmsFull(content).includes("SECRET CONTENT"));
  } finally { api.restore(); }
});

test("uses actual timestamps, profiles and excerpts; does not invent hidden author details", async () => {
  const api = fixture([post(1), post(2, { author: 1, _embedded: { author: [{ code: "rest_user_invalid_id" }] } })]);
  try {
    const content = await loadWordPress(signal());
    const document = generateLlms(content);
    assert(document.includes("2026-11-30T06:30:00Z"));
    assert(document.includes("2026-12-01T06:30:00Z"));
    assert(document.includes("Jane Rider"));
    assert(document.includes("Motorcycle journalist."));
    assert(document.includes("/author/contributor-1"));
    assert(!document.includes("An independent voice from MotorHearts"));
    assert(!document.includes("MotorHearts Editorial"));
    assert(document.includes("Real public excerpt."));
    assert.equal(getWordPressAuthors(await fetchWordPressPosts(signal())).size, 1);
  } finally { api.restore(); }
});

test("publishing, editing and unpublishing are reflected by the next content snapshot", async () => {
  const api = fixture([post(1)]);
  let first: SiteContent;
  try { first = await loadWordPress(signal()); } finally { api.restore(); }
  const updatedApi = fixture([post(2), post(1, { modified_gmt: "2026-12-03T09:30:00", title: { rendered: "Updated story" }, content: { rendered: "<p>Updated article content.</p>", protected: false } })]);
  let updated: SiteContent;
  try { updated = await loadWordPress(signal()); } finally { updatedApi.restore(); }
  assert(!generateLlms(first).includes("/article/story-2"));
  const document = generateLlmsFull(updated);
  assert(document.includes("/article/story-2"));
  assert(document.includes("Updated story"));
  assert(document.includes("2026-12-03T09:30:00Z"));
  assert(document.includes("Updated article content."));
  const removedApi = fixture([post(2)]);
  try {
    const removed = generateLlms(await loadWordPress(signal()));
    assert(!removed.includes("/article/story-1"));
    assert(removed.includes("/article/story-2"));
  } finally { removedApi.restore(); }
});

test("deduplicates article records, groups guides, excludes fictional fallback stories", async () => {
  const api = fixture([post(1), post(1), post(2, { categories: [2] })], {
    categories: [category, { id: 2, slug: "guides", name: "Guides", description: "Practical guides." }, { id: 3, slug: "cars", name: "Cars", description: "" }],
  });
  try {
    const content = await loadWordPress(signal());
    content.articles.push({ ...content.articles[0], wordpressId: undefined, slug: "fictional-example" });
    const document = generateLlms(content);
    assert.equal((document.match(/- URL: https:\/\/www\.motorhearts\.com\/article\/story-1\n/g) ?? []).length, 1);
    assert(document.split("## Guides")[1].includes("/article/story-2"));
    assert(!document.includes("fictional-example"));
    assert(!document.includes("/category/cars"));
    assert(document.includes("Cars: WordPress topic"));
  } finally { api.restore(); }
});

test("full text preserves headings, lists, emphasis and safe references but omits unsafe markup and CMS URLs", async () => {
  const api = fixture([post(1)]);
  try {
    const content = await loadWordPress(signal());
    const markdown = articleMarkdown(`<h2>Engine &amp; care</h2><p>A <strong>useful</strong> tip.</p><ul><li>Oil</li><li>Tyres</li></ul>
      <a href="${WORDPRESS_URL}/2026/11/30/story-1/">Related story</a>
      <a href="https://example.com/reference">Public source</a>
      <a href="${WORDPRESS_URL}/wp-admin/">Backend</a>
      <a href="javascript:alert(1)">Unsafe</a>
      <script>SECRET_SCRIPT</script><form>SECRET_FORM</form>
      <p>${WORDPRESS_URL}/wp-json/wp/v2/posts</p>`, content);
    assert(markdown.includes("#### Engine & care"));
    assert(markdown.includes("**useful**"));
    assert(markdown.includes("- Oil"));
    assert(markdown.includes("- Tyres"));
    assert(markdown.includes("https://www.motorhearts.com/article/story-1"));
    assert(markdown.includes("https://example.com/reference"));
    for (const omitted of [new URL(WORDPRESS_URL).host, "wp-admin", "wp-json", "SECRET_SCRIPT", "SECRET_FORM", "javascript:"]) assert(!markdown.includes(omitted), omitted);
    assert(!generateLlms(content).includes("Keep the engine healthy"));
    assert(generateLlmsFull(content).includes("Keep the engine healthy"));
  } finally { api.restore(); }
});

test("partial pagination/API failures reject rather than producing a cacheable partial or empty snapshot", async () => {
  const api = fixture(Array.from({ length: 101 }, (_, i) => post(i)), { failPage: 2 });
  try {
    await assert.rejects(loadWordPress(signal()), /HTTP 500/);
    const response = await llmsResponse(false, () => loadWordPress(signal()));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert(!String(await response.text()).includes(WORDPRESS_URL));
  } finally { api.restore(); }
});

test("responses are public server-generated UTF-8 text and valid empty publications are explicit", async () => {
  const empty: SiteContent = { articles: [], authors: [], categories: [], signups: [] };
  for (const full of [false, true]) {
    const response = await llmsResponse(full, async () => empty);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
    assert.equal(response.headers.get("cache-control"), "public, max-age=0, must-revalidate");
    assert((await response.text()).includes("No publicly published articles"));
  }
});
