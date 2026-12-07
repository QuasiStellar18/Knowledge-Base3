const CACHE_NAME = "knowledge-discord-v185";
const APP_SHELL = [
    "./",
    "./index.html",
    "./style.css?v=185",
    "./db.js?v=185",
    "./app.js?v=185"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        (async () => {
            // Never install a new cache containing an older launch page.
            const fetched = await Promise.all(APP_SHELL.map(async (path) => {
                const request = new Request(new URL(path, self.registration.scope), { cache: "no-store" });
                const response = await fetch(request);
                if (!response.ok) throw new Error(`App update could not fetch ${path}`);
                if (path === "./" || path === "./index.html") {
                    const html = await response.clone().text();
                    if (!/app\.js\?v=185/.test(html)) throw new Error("The updated launch page is not available yet.");
                }
                return [request, response];
            }));
            const cache = await caches.open(CACHE_NAME);
            await Promise.all(fetched.map(([request, response]) => cache.put(request, response)));
            await self.skipWaiting();
        })()
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys
                .filter((key) => key.startsWith("knowledge-discord-") && key !== CACHE_NAME)
                .map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") return;
    const requestUrl = new URL(event.request.url);
    if (requestUrl.origin !== self.location.origin) return;
    // Large encrypted recordings are fetched on demand, not duplicated in Cache Storage.
    if (/\/audio\/(?:names|track\d+(?:\.part\d+)?)\.kba$/.test(requestUrl.pathname)) return;

    event.respondWith(
        caches.match(event.request).then((cached) => {
            if (cached) return cached;
            return fetch(event.request).then((response) => {
                if (!response || !response.ok) return response;
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
                return response;
            }).catch(() => {
                if (event.request.mode === "navigate") return caches.match("./index.html");
                return new Response("", { status: 503, statusText: "Offline" });
            });
        })
    );
});
