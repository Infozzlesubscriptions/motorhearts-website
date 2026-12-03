import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { parseDocument } from "htmlparser2";
import { isTag, isText } from "domhandler";

// Exercises actual Next.js cache/tag behaviour in an isolated dev process.
// The fake HTTPS hostname is intercepted only in that process; no CMS writes.
const secret = "local-test-secret-not-a-production-credential";
let failure = false;
let calls = 0;
const post = (id, modified = "2026-12-01T10:00:00") => ({
  id, slug: `cache-story-${id}`, status: "publish", date: "2026-11-30T10:00:00",
  modified, modified_gmt: modified, author: 1, categories: [1],
  title: { rendered: `Cache story ${id}` }, excerpt: { rendered: "<p>Public fixture excerpt.</p>" },
  content: { rendered: `<h2>Fixture body ${id}</h2><p>Public full content.</p>`, protected: false },
});
let posts = [post(1)];
const upstream = createServer((request, response) => {
  calls++;
  response.setHeader("Content-Type", "application/json");
  if (failure) { response.writeHead(500).end('{"error":"Fixture outage"}'); return; }
  response.setHeader("X-WP-TotalPages", "1");
  response.end(JSON.stringify(request.url.includes("/wp-json/wp/v2/posts") ? posts : [
    { id: 1, slug: "motorcycles", name: "Motorcycles", description: "Two wheels." },
  ]));
});
upstream.listen(0, "127.0.0.1");
await once(upstream, "listening");
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise(resolve => portProbe.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, [path.resolve("node_modules/next/dist/bin/next"), "dev", "--port", String(port)], {
  env: {
    ...process.env,
    NEXT_PUBLIC_WORDPRESS_URL: `https://wordpress-fixture.invalid/run-${randomUUID()}`,
    WORDPRESS_REVALIDATE_SECRET: secret,
    WORDPRESS_FIXTURE_ORIGIN: `http://127.0.0.1:${upstream.address().port}`,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --import "${pathToFileURL(path.resolve("tests/fixtures/wordpress-fetch.mjs")).href}"`,
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
child.stdout.on("data", data => { logs = (logs + data).slice(-20000); });
child.stderr.on("data", data => { logs = (logs + data).slice(-20000); });

async function eventually(check, message) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (await check()) return;
    await delay(100);
  }
  throw new Error(message);
}
async function document(pathname = "/llms.txt") {
  const response = await fetch(`${origin}${pathname}`);
  assert.equal(response.status, 200);
  return response.text();
}
async function invalidate(token = secret) {
  return fetch(`${origin}/api/revalidate-content`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
}
async function renderedArticle(id) {
  const response = await fetch(`${origin}/article/cache-story-${id}`, { headers: { "User-Agent": "Googlebot" } });
  assert.equal(response.status, 200);
  const document = parseDocument(await response.text());
  function scripts(node) {
    const own = isTag(node) && node.name === "script" && node.attribs.id === "motorhearts-page-schema" ? [node] : [];
    return own.concat((node.children || []).flatMap(scripts));
  }
  const script = scripts(document)[0];
  assert(script, "Schema must render in the raw HTML, not after hydration");
  return JSON.parse(script.children.map(node => isText(node) ? node.data : "").join(""))["@graph"].find(node => node["@type"] === "Article");
}
try {
  await eventually(async () => {
    try { return (await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(2000) })).status === 200; }
    catch { return false; }
  }, "Next test server did not start");
  assert((await document()).includes("/article/cache-story-1"));
  const initialCalls = calls;
  assert((await document("/llms-full.txt")).includes("Public full content."));
  await document();
  assert.equal(calls, initialCalls, "Both files reuse the shared cached snapshot");
  assert.equal((await invalidate("wrong-secret")).status, 401);
  assert.equal(calls, initialCalls);
  console.log("PASS shared cache reuse and webhook authorization");

  posts.push(post(2));
  assert.equal((await invalidate()).status, 200);
  await eventually(async () => (await document()).includes("/article/cache-story-2"), "Published post did not appear after invalidation");
  assert.equal((await renderedArticle(2)).headline, "Cache story 2");
  console.log("PASS publish invalidation");

  posts = [post(1), post(2, "2026-12-03T11:15:00")];
  await invalidate();
  await eventually(async () => (await document("/llms-full.txt")).includes("2026-12-03T11:15:00Z"), "Modification date did not refresh");
  await eventually(async () => (await renderedArticle(2)).dateModified === "2026-12-03T11:15:00Z", "Server-rendered article schema did not refresh after update");
  console.log("PASS update invalidation and modified date");

  posts = [post(2, "2026-12-03T11:15:00")];
  await invalidate();
  await eventually(async () => !(await document()).includes("/article/cache-story-1"), "Unpublished post was not removed");
  assert(!(await document("/llms-full.txt")).includes("/article/cache-story-1"));
  await eventually(async () => {
    const response = await fetch(`${origin}/article/cache-story-1`, { headers: { "User-Agent": "Googlebot" } });
    const html = await response.text();
    // Next dev can stream a not-found response with HTTP 200 after headers have
    // been sent. Either way, no removed Article entity may remain in the HTML.
    return [200, 404].includes(response.status) && /name="robots" content="noindex"/.test(html) && !html.includes('id="motorhearts-page-schema"');
  }, "Unpublished article schema was not removed");
  console.log("PASS unpublish removal in both files");

  const lastGood = await document();
  failure = true;
  const beforeFailure = calls;
  await invalidate();
  assert.equal(await document(), lastGood);
  await eventually(async () => calls > beforeFailure, "Upstream failure was not exercised");
  assert.equal(await document(), lastGood, "Failed refresh must not replace valid cached data");
  assert((await document("/llms-full.txt")).includes("/article/cache-story-2"));
  console.log("PASS failed revalidation preserves last-good cached content");

  failure = false;
  posts = [];
  await invalidate();
  await eventually(async () => (await document()).includes("No publicly published articles"), "Legitimate empty publication was not refreshed");
  console.log("PASS legitimate removal of all posts");
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill("SIGTERM");
  upstream.closeAllConnections();
  await new Promise(resolve => upstream.close(resolve));
}
