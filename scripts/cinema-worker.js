/* CACHE, RESOURCES and videoRange are provided by the site build. */
const ARTICLE = "/blog/istoriya-kino/";
const previousVersions = "tyter-cinema-";
const resources = new Set(RESOURCES);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        for (let index = 0; index < RESOURCES.length; index += 8) {
          await cache.addAll(
            RESOURCES.slice(index, index + 8).map(
              (url) => new Request(url, { cache: "reload" }),
            ),
          );
        }
      } catch (error) {
        await caches.delete(CACHE);
        throw error;
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter(
        (key) => key.startsWith(previousVersions) && key !== CACHE,
      );
      await Promise.all(old.slice(0, -1).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

async function serve(request, path) {
  const cache = await caches.open(CACHE);
  if (path === ARTICLE || path === "/blog-index.json") {
    try {
      const latest = await fetch(request, {
        signal: AbortSignal.timeout(2500),
      });
      if (latest.ok) return latest;
    } catch {
      /* Use the installed edition when the network is unavailable. */
    }
    return (await cache.match(path)) ?? Response.error();
  }

  const cached =
    (await cache.match(path)) ??
    (path.startsWith("/assets/") ? await caches.match(path) : undefined);
  if (!cached) return fetch(request);
  const range = request.headers.get("Range");
  return range && path.endsWith(".mp4") ? videoRange(cached, range) : cached;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = url.pathname === ARTICLE.slice(0, -1) ? ARTICLE : url.pathname;
  if (resources.has(path) || path.startsWith("/assets/")) {
    event.respondWith(serve(request, path));
  }
});
