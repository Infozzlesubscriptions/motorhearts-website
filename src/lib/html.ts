import { parseDocument } from "htmlparser2";
import { isTag, isText, type ChildNode } from "domhandler";

// Use the same parser in Node and the browser, including entity decoding.
export function parseHtml(html: string) {
  return parseDocument(html).children;
}

export function htmlText(html: string) {
  function text(node: ChildNode): string {
    if (isText(node)) return node.data;
    if (!isTag(node) || ["script", "style", "iframe", "object"].includes(node.name)) return "";
    return node.children.map(text).join("");
  }
  return parseHtml(html).map(text).join("").replace(/\s+/g, " ").trim();
}
