import { isTag, isText, type ChildNode } from "domhandler";
import type { Author, Category, SiteContent, Story } from "./ContentContext";
import { isPublicCategory } from "./categories";
import { GUIDES_CATEGORY_SLUG, isGuideStory } from "./guides";
import { parseHtml } from "./html";
import { SITE_URL } from "./seo";
import { WORDPRESS_URL } from "./wordpress";

const mainPages = [
  ["/", "MotorHearts", "Automotive stories and the latest features."],
  ["/articles", "All articles", "Every story from the MotorHearts journal."],
  ["/guides", "Guides", "Practical knowledge and considered advice for the road."],
  ["/authors", "Our authors", "Editors and contributors behind the stories."],
  ["/about", "About MotorHearts", "The publication and its purpose."],
  ["/editorial-policy", "Editorial policy", "Editorial approach and publication limitations."],
  ["/privacy-policy", "Privacy policy", "Browser storage and third-party resources."],
] as const;

const escape = (value: string) => value.replace(/([\\`*_[\]<>#])/g, "\\$1");
const compact = (value: string) => value.replace(/\s+/g, " ").trim();
const canonical = (path: string) => `${SITE_URL}${path}`;
const articleUrl = (story: Story) => canonical(`/article/${story.slug}`);
const authorUrl = (author: Author) => canonical(`/author/${author.slug}`);

function unique<T>(items: T[], key: (item: T) => string) {
  return [...new Map(items.map(item => [key(item), item])).values()];
}

// Resolve known CMS permalinks to actual App Router paths. Never publish CMS,
// admin, REST, credential-bearing, or unknown internal URLs in the documents.
function publicUrl(value: string, content: SiteContent): string | undefined {
  try {
    const url = new URL(value, `${WORDPRESS_URL}/`);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return;
    if (/\/(?:wp-admin|wp-json|wp-login\.php)(?:\/|$)/i.test(url.pathname)) return;
    if (url.origin === new URL(SITE_URL).origin && /^\/api(?:\/|$)/.test(url.pathname)) return;
    if (url.origin !== new URL(WORDPRESS_URL).origin) return url.href;
    const segments = url.pathname.split("/").filter(Boolean);
    const slug = segments.at(-1);
    const story = content.articles.find(story => story.slug === slug || (url.searchParams.has("p") && story.wordpressId === Number(url.searchParams.get("p"))));
    if (story) return `${articleUrl(story)}${url.hash}`;
    if (segments.includes("category")) {
      if (slug === GUIDES_CATEGORY_SLUG && content.categories.some(category => category.slug === slug)) return canonical("/guides");
      const category = content.categories.find(category => category.slug === slug && isPublicCategory(category));
      if (category) return canonical(`/category/${category.slug}`);
    }
    if (segments.includes("author")) {
      const author = content.authors.find(author => author.slug === slug);
      if (author) return authorUrl(author);
    }
  } catch { /* Invalid links remain plain text. */ }
}

function publicText(value: string, content: SiteContent) {
  const rewritten = value.replace(/https?:\/\/[^\s<>"'`]+/g, match => {
    const suffix = match.match(/[),.;!?]+$/)?.[0] ?? "";
    return `${publicUrl(suffix ? match.slice(0, -suffix.length) : match, content) ?? ""}${suffix}`;
  });
  return rewritten.replaceAll(WORDPRESS_URL, "").replaceAll(new URL(WORDPRESS_URL).host, "");
}

function line(value: string, content: SiteContent) {
  return escape(compact(publicText(value, content)));
}

export function articleMarkdown(html: string, content: SiteContent): string {
  const omitted = new Set(["script", "style", "iframe", "object", "embed", "form", "input", "button", "svg", "math", "template", "noscript"]);
  function render(node: ChildNode): string {
    if (isText(node)) return escape(publicText(node.data, content));
    if (!isTag(node) || omitted.has(node.name)) return "";
    const tag = node.name;
    const inner = node.children.map(render).join("");
    if (/^h[1-6]$/.test(tag)) return `\n\n${"#".repeat(Math.max(4, Math.min(6, Number(tag[1]) + 2)))} ${compact(inner)}\n\n`;
    if (tag === "a") {
      const href = publicUrl(node.attribs.href ?? "", content);
      return href ? `[${compact(inner)}](${href.replace(/[()\s]/g, character => character === "(" ? "%28" : character === ")" ? "%29" : encodeURIComponent(character))})` : inner;
    }
    if (["strong", "b"].includes(tag)) return inner.trim() ? `**${inner}**` : "";
    if (["em", "i"].includes(tag)) return inner.trim() ? `*${inner}*` : "";
    if (tag === "li") {
      const marker = node.parent && isTag(node.parent) && node.parent.name === "ol" ? "1." : "-";
      return `\n${marker} ${inner.trim().replace(/\n+/g, "\n  ")}\n`;
    }
    if (tag === "blockquote") return `\n\n${inner.trim().split("\n").map(line => `> ${line}`).join("\n")}\n\n`;
    if (tag === "br") return "\n";
    if (tag === "hr") return "\n\n---\n\n";
    if (tag === "img") return node.attribs.alt ? ` ${escape(publicText(node.attribs.alt, content))} ` : "";
    if (["td", "th"].includes(tag)) return `${inner.trim()} | `;
    if (tag === "tr") return `\n${inner.trim()}\n`;
    if (["p", "div", "section", "article", "figure", "figcaption", "ul", "ol", "table", "pre"].includes(tag)) return `\n\n${inner.trim()}\n\n`;
    return inner;
  }
  return parseHtml(html).map(render).join("")
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function storyCategories(story: Story, content: SiteContent) {
  const ids = story.categoryIds ?? [story.categoryId];
  return content.categories.filter(category => ids.includes(category.id));
}

export function formatArticle(story: Story, content: SiteContent, full: boolean) {
  const description = story.dek || "";
  const categories = storyCategories(story, content);
  const author = content.authors.find(author => author.id === story.authorId);
  const fields = [
    `### ${line(story.title, content)}`,
    `- URL: ${articleUrl(story)}`,
    ...(description ? [`- Description: ${line(description, content)}`] : []),
    `- Published: ${line(story.publishedAt ?? story.date, content)}`,
    ...(story.modifiedAt ? [`- Last modified: ${line(story.modifiedAt, content)}`] : []),
    ...(author ? [`- Author: [${line(author.publicName || "Contributor profile (public author details unavailable)", content)}](${authorUrl(author)})`] : []),
    ...(categories.length ? [`- Categories: ${categories.map(category => line(category.name, content)).join(", ")}`] : []),
  ];
  if (full) {
    const body = story.bodyHtml !== undefined ? articleMarkdown(story.bodyHtml, content) : story.body.map(paragraph => line(paragraph, content)).join("\n\n");
    if (body) fields.push("", body);
  }
  return fields.join("\n");
}

function generate(content: SiteContent, full: boolean) {
  // Only actual WordPress records, never illustrative frontend fallback stories.
  const stories = unique(content.articles.filter(story => story.wordpressId !== undefined), story => articleUrl(story))
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  const categories = unique(content.categories.filter(category => Number(category.id) > 0), category => category.slug);
  const snapshot = { ...content, articles: stories, categories };
  const authors = unique(content.authors.filter(author => stories.some(story => story.authorId === author.id)), authorUrl);
  const publicCategories = categories.filter(isPublicCategory);
  const topicNames = categories.map(category => line(category.name, snapshot));
  const parts = [
    "# MotorHearts",
    "> An independent automotive publication for people who live to drive.",
    "## Website overview",
    `- Website: ${canonical("/")}`,
    "- Publisher: MotorHearts",
    "- Description: MotorHearts covers automotive culture through stories about machines, makers, and roads.",
    `- Logo: ${canonical("/motorhearts-logo.png")}`,
    ...(topicNames.length ? [`- Main automotive topics: ${topicNames.join(", ")}`] : []),
    "- Content purpose: Editorial stories and practical automotive knowledge. Consult the editorial policy for the publication's limitations.",
    "## Main website pages",
    mainPages.map(([path, title, description]) => `- [${title}](${canonical(path)}): ${description}`).join("\n"),
    "## Automotive categories",
    publicCategories.map(category => `- [${line(category.name, snapshot)}](${canonical(`/category/${category.slug}`)}): ${line(category.blurb, snapshot)}`).join("\n") || "No public category archives are currently available.",
    ...categories.filter(category => !isPublicCategory(category)).map(category => `- ${line(category.name, snapshot)}: WordPress topic; no public category archive is listed.`),
    "## Author information",
    // /authors is already linked in the page inventory; don't duplicate URLs.
    "See the author listing page in Main website pages.",
    authors.map(author => `- [${line(author.publicName || "Contributor profile (public author details unavailable)", snapshot)}](${authorUrl(author)})${author.publicBio ? `: ${line(author.publicBio, snapshot)}` : ""}`).join("\n") || "No contributor profiles are currently available.",
    "## Published articles",
  ];
  const articles = stories.filter(story => !isGuideStory(story, content.categories));
  // Group by primary category, so multi-category posts aren't duplicated.
  const groups = new Map<string, { category?: Category; stories: Story[] }>();
  for (const story of articles) {
    const key = story.categoryId;
    if (!groups.has(key)) groups.set(key, { category: categories.find(category => category.id === key), stories: [] });
    groups.get(key)!.stories.push(story);
  }
  for (const group of groups.values()) {
    parts.push(`## ${group.category ? line(group.category.name, snapshot) : "Other published articles"}`);
    parts.push(...group.stories.map(story => formatArticle(story, snapshot, full)));
  }
  if (!articles.length) parts.push("No publicly published articles are currently available.");
  parts.push("## Guides");
  const guides = stories.filter(story => isGuideStory(story, content.categories));
  parts.push(...(guides.length ? guides.map(story => formatArticle(story, snapshot, full)) : ["No publicly published guides are currently available."]));
  if (!full) parts.push("## Full article text", `- [MotorHearts full content directory](${canonical("/llms-full.txt")}): The same published content with full article text.`);
  return `${parts.join("\n\n").trim()}\n`;
}

export function generateLlms(content: SiteContent) {
  return generate(content, false);
}

export function generateLlmsFull(content: SiteContent) {
  return generate(content, true);
}
