import { createElement, useMemo, type ReactNode } from "react";
import Reveal from "./Reveal";
import { imageUrl, WORDPRESS_URL } from "@/lib/wordpress";
import { useContent, type Story } from "@/lib/ContentContext";
import { isTag, isText, type ChildNode } from "domhandler";
import { parseHtml } from "@/lib/html";

const allowed = new Set(["p", "h2", "h3", "h4", "h5", "h6", "strong", "em", "b", "i", "u", "s", "a", "ul", "ol", "li", "blockquote", "figure", "figcaption", "img", "br", "hr", "div", "span", "table", "thead", "tbody", "tr", "th", "td", "pre", "code", "sup", "sub", "video", "audio", "source"]);
const omitted = new Set(["script", "style", "iframe", "object", "embed", "form", "input", "button", "svg", "math", "template"]);
function renderNode(node: ChildNode, key: number, stories: Story[]): ReactNode {
  if (isText(node)) return node.data;
  if (!isTag(node)) return null;
  const tag = node.name.toLowerCase();
  if (omitted.has(tag)) return null;
  const children = node.children.map((child, index) => renderNode(child, index, stories));
  if (!allowed.has(tag)) return children;
  const props: Record<string, unknown> = { key };
  if (node.attribs.id) props.id = node.attribs.id;
  if (tag === "a") {
    const href = node.attribs.href ?? "";
    try {
      const backend = new URL(`${WORDPRESS_URL}/`);
      const url = new URL(href, backend);
      if (["https:", "mailto:", "tel:"].includes(url.protocol)) {
        const lastSegment = url.pathname.split("/").filter(Boolean).pop();
        const isBackend = url.origin === backend.origin && url.pathname.startsWith(backend.pathname);
        const story = isBackend ? stories.find(article => article.slug === lastSegment || (url.searchParams.has("p") && article.wordpressId === Number(url.searchParams.get("p")))) : undefined;
        props.href = href.startsWith("#") ? href : story ? `/article/${story.slug}${url.hash}` : url.href;
      }
    } catch { /* An unsafe or malformed link remains plain text. */ }
    props.className = "underline decoration-primary underline-offset-4 hover:text-primary";
  }
  if (["img", "source", "video", "audio"].includes(tag)) {
    const src = imageUrl(node.attribs.src, "");
    if (src) props.src = src;
    if (tag === "img") { if (!src) return null; props.alt = node.attribs.alt ?? ""; props.loading = "lazy"; props.className = "h-auto max-w-full rounded-2xl"; }
    else if (tag !== "source") { props.controls = true; props.preload = "metadata"; props.className = "w-full rounded-2xl"; }
  }
  if (/^h[2-6]$/.test(tag)) props.className = "font-display text-2xl font-bold leading-tight text-foreground sm:text-3xl";
  if (tag === "blockquote") props.className = "my-12 border-l-2 border-primary py-2 pl-7 font-display text-2xl font-semibold leading-snug text-foreground sm:text-3xl";
  if (tag === "ul" || tag === "ol") props.className = `space-y-2 pl-7 ${tag === "ul" ? "list-disc" : "list-decimal"}`;
  if (tag === "div") props.className = "space-y-7";
  if (tag === "figure") props.className = "overflow-x-auto";
  if (tag === "figcaption") props.className = "mt-3 text-sm text-muted-foreground";
  if (tag === "pre") props.className = "overflow-x-auto rounded-xl bg-card p-5 text-sm";
  if (tag === "table") props.className = "w-full border-collapse text-base";
  if (tag === "th" || tag === "td") props.className = "border border-border p-3 text-left";
  return ["img", "br", "hr", "source"].includes(tag) ? createElement(tag, props) : createElement(tag, props, ...children);
}
export default function WordPressBody({ html, pullQuote }: { html: string; pullQuote: string }) {
  const { content } = useContent();
  const blocks = useMemo(() => {
    return parseHtml(html).filter(node => !isText(node) || node.data.trim()).map((node, index) => renderNode(node, index, content.articles));
  }, [html, content.articles]);
  return <>{blocks.map((block, index) => <div key={index}><Reveal>{block}</Reveal>{index === 1 && pullQuote && <Reveal><blockquote className="my-12 border-l-2 border-primary py-2 pl-7 font-display text-2xl font-semibold leading-snug text-foreground sm:text-3xl">“{pullQuote}”</blockquote></Reveal>}</div>)}</>;
}
