const CACHE_NAME = "tgi-admin-shell-v1";
const SHELL_URLS = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

const cacheShell = async () => {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(SHELL_URLS);
};

const removeOldCaches = async () => {
  const cacheNames = await caches.keys();
  await Promise.all(
    cacheNames
      .filter((cacheName) => cacheName !== CACHE_NAME)
      .map((cacheName) => caches.delete(cacheName)),
  );
};

const answerNetworkFirst = async (request) => {
  try {
    const response = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    return cachedResponse || caches.match("/");
  }
};

self.addEventListener("install", (event) => {
  event.waitUntil(cacheShell());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(removeOldCaches());
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const isSameOrigin = new URL(event.request.url).origin === self.location.origin;
  if (event.request.method !== "GET" || !isSameOrigin) return;
  event.respondWith(answerNetworkFirst(event.request));
});
