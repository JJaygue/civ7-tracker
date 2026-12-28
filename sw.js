const CACHE_NAME = "civ7-tracker-v20261228g";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./js/constants.js",
  "./js/state.js",
  "./js/i18n.js",
  "./js/utils.js",
  "./js/data.js",
  "./js/filters.js",
  "./js/stats.js",
  "./js/storage.js",
  "./js/render.js",
  "./js/planner.js",
  "./js/sw-update.js",
  "./js/app.js",
  "./js/events.js",
  "./manifest.json",
  "./data/challenges.json",
  "./data/categories.json",
  "./data/dlc-packs.json",
  "./data/civ-icons.json"
];

function classifyServiceWorkerRequest(requestUrl, method, origin, mode = "") {
  if (String(method).toUpperCase() !== "GET") return "ignore";

  let url;
  try {
    url = new URL(requestUrl, origin);
  } catch {
    return "ignore";
  }
  if (url.origin !== origin) return "ignore";

  const pathname = url.pathname;
  if (
    mode === "navigate" ||
    /\.html?$/i.test(pathname) ||
    /\.(?:js|css)$/i.test(pathname) ||
    /\/manifest\.json$/i.test(pathname) ||
    /\/data\/[^/]+\.json$/i.test(pathname)
  ) {
    return "network-first";
  }
  if (/\/assets\/(?:icons|pwa)\/.+\.png$/i.test(pathname)) {
    return "cache-first";
  }
  return "ignore";
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.all(SHELL_FILES.map(async file => {
        const url = new URL(file, self.registration.scope);
        const request = new Request(url, { cache: "reload" });
        const response = await fetch(request);
        if (!response.ok) throw new Error(`Failed to precache ${url.href}: ${response.status}`);
        await cache.put(request, response);
      }));

      const getCachedJson = async file => {
        const response = await cache.match(new URL(file, self.registration.scope).href);
        if (!response) throw new Error(`Missing precached data file: ${file}`);
        return response.json();
      };
      const [challenges, categories, civilizationIcons] = await Promise.all([
        getCachedJson("./data/challenges.json"),
        getCachedJson("./data/categories.json"),
        getCachedJson("./data/civ-icons.json")
      ]);
      const iconPaths = new Set([
        "./assets/icons/antiquity.png",
        "./assets/icons/exploration.png",
        "./assets/icons/modern_age.png",
        "./assets/pwa/icon-192.png",
        "./assets/pwa/icon-512.png"
      ]);
      for (const entry of [...challenges, ...categories]) {
        if (typeof entry.ICONO === "string" && entry.ICONO) iconPaths.add(entry.ICONO);
      }
      for (const iconPath of Object.values(civilizationIcons)) {
        if (typeof iconPath === "string" && iconPath) iconPaths.add(iconPath);
      }

      const iconList = [...iconPaths];
      const iconBatchSize = 8;
      for (let index = 0; index < iconList.length; index += iconBatchSize) {
        const iconBatch = iconList.slice(index, index + iconBatchSize);
        await Promise.allSettled(iconBatch.map(async iconPath => {
          let url = iconPath;
          try {
            url = new URL(iconPath, self.registration.scope);
            if (classifyServiceWorkerRequest(url.href, "GET", self.location.origin) !== "cache-first") return;
            const cached = await cache.match(url.href);
            if (cached) return;
            const request = new Request(url, { cache: "reload" });
            const response = await fetch(request);
            if (!response.ok) {
              console.warn(`Skipping icon precache ${url.href}: HTTP ${response.status}`);
              return;
            }
            await cache.put(request, response);
          } catch (error) {
            console.warn(`Skipping icon precache ${url.href}:`, error);
          }
        }));
      }
    })
  );
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(
        names
          .filter(name => name.startsWith("civ7-tracker-") && name !== CACHE_NAME)
          .map(name => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const strategy = classifyServiceWorkerRequest(
    event.request.url,
    event.request.method,
    self.location.origin,
    event.request.mode
  );
  if (strategy === "ignore") return;

  if (strategy === "network-first") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(event.request, response.clone());
        return response;
      } catch (error) {
        const cached = await cache.match(event.request) ||
          await cache.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request) ||
      await cache.match(event.request, { ignoreSearch: true });
    if (cached) return cached;

    const response = await fetch(event.request);
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  })());
});
