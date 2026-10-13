/* قوائم PWA — غيّر رقم الإصدار عند تعديل غلاف التطبيق الثابت. */
const VERSION = "2026.10.13.1";
const CORE_CACHE = `qwaeem-core-${VERSION}`;
const RUNTIME_CACHE = "qwaeem-runtime-v1";
const CACHE_PREFIX = "qwaeem-";
const APP_SHELL = [
  "/",
  "/offline.html",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/qwaeem-192.png",
  "/icons/qwaeem-512.png",
  "/icons/qwaeem-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE).then(async (cache) => {
      await Promise.allSettled(
        APP_SHELL.map((url) => cache.add(new Request(url, { cache: "reload" }))),
      );
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter(
                (key) =>
                  key.startsWith(CACHE_PREFIX) && key !== CORE_CACHE && key !== RUNTIME_CACHE,
              )
              .map((key) => caches.delete(key)),
          ),
        ),
      self.clients.claim(),
    ]),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

async function remember(cacheName, request, response) {
  if (!response || response.status !== 200 || response.type !== "basic") return response;
  const cache = await caches.open(cacheName);
  await cache.put(request, response.clone());
  if (cacheName === RUNTIME_CACHE) {
    const keys = await cache.keys();
    await Promise.all(
      keys.slice(0, Math.max(0, keys.length - 100)).map((key) => cache.delete(key)),
    );
  }
  return response;
}

async function navigationResponse(request) {
  try {
    const response = await fetch(request);
    await remember(RUNTIME_CACHE, request, response);
    return response;
  } catch {
    return (
      (await caches.match(request)) ||
      (await caches.match("/")) ||
      (await caches.match("/offline.html")) ||
      Response.error()
    );
  }
}

async function assetResponse(request) {
  const cached = await caches.match(request);
  const network = fetch(request)
    .then((response) => remember(RUNTIME_CACHE, request, response))
    .catch(() => null);
  return cached || (await network) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  event.respondWith(
    request.mode === "navigate" ? navigationResponse(request) : assetResponse(request),
  );
});
