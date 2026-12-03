// Test-only transport. Production never imports this module. No WordPress data
// is changed: the isolated Next dev process talks to an in-process fixture API.
const originalFetch = globalThis.fetch;
globalThis.fetch = function fixtureFetch(input, init) {
  const address = typeof input === "string" || input instanceof URL ? String(input) : input.url;
  const url = new URL(address);
  if (url.hostname === "wordpress-fixture.invalid") {
    return originalFetch(`${process.env.WORDPRESS_FIXTURE_ORIGIN}${url.pathname}${url.search}`, init);
  }
  return originalFetch(input, init);
};
