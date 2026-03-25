const CACHE_NAME = "daily-puzzle-logic-game-v2";
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/assets/brand/logo/logo.webp",
  "/assets/brand/logo/logo.png",
  "/assets/brand/logo/logo.jpg"
];

const readPrecacheEntries = async () => {
  try {
    const response = await fetch("/precache-manifest.json", { cache: "no-store" });
    if (!response.ok) {
      return APP_SHELL;
    }

    const payload = await response.json();
    if (!Array.isArray(payload.entries)) {
      return APP_SHELL;
    }

    return Array.from(new Set([...APP_SHELL, ...payload.entries]));
  } catch {
    return APP_SHELL;
  }
};

const putInCache = async (request, response) => {
  if (!response || !response.ok) {
    return response;
  }

  const cache = await caches.open(CACHE_NAME);
  await cache.put(request, response.clone());
  return response;
};

const isAppAsset = (request) => {
  const url = new URL(request.url);
  return (
    url.origin === self.location.origin &&
    (request.destination === "script" ||
      request.destination === "style" ||
      request.destination === "font" ||
      request.destination === "image" ||
      url.pathname.startsWith("/assets/") ||
      url.pathname.endsWith(".webmanifest"))
  );
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    readPrecacheEntries().then(async (entries) => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(entries);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => {
            return caches.delete(key);
          })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => putInCache(event.request, response))
        .catch(async () => {
          return (await caches.match(event.request)) || caches.match("/index.html");
        })
    );
    return;
  }

  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
    event.respondWith(
      fetch(event.request)
        .then((response) => putInCache(event.request, response))
        .catch(async () => {
          return caches.match(event.request);
        })
    );
    return;
  }

  if (isAppAsset(event.request)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) {
          return cached;
        }

        return fetch(event.request).then((response) => putInCache(event.request, response));
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => putInCache(event.request, response))
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("/index.html")))
  );
});
