const CACHE_NAME = "iteka-shell-v2";

   const APP_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./config.js",
    "./app.js",
    "./manifest.json",
    "./offline.js",
    "./service-worker.js",
    "./tableau-admin.html",
    "./tableau-admin.js",
    "./tableau-agent.html",
    "./tableau-agent.js",
    "./tableau-client.html",
    "./tableau-client.js",
   "./reinitialiser-mot-de-passe.html",
      "./icon-192.png",
"./icon-512.png",
    "./logo.png"
];


// Kubika amadosiye y'ingenzi
self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);

        for (const file of APP_FILES) {
            try {
                await cache.add(file);
            } catch (error) {
                console.warn("Fichier non mis en cache :", file);
            }
        }

        await self.skipWaiting();
    })());
});

// Gukuraho ama cache ya kera
self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();

        await Promise.all(
            keys
                .filter(key => key !== CACHE_NAME)
                .map(key => caches.delete(key))
        );

        await self.clients.claim();
    })());
});

// Gufungura amadosiye yabitswe igihe Internet itariho
self.addEventListener("fetch", event => {
    const request = event.request;

    if (request.method !== "GET") return;

    const url = new URL(request.url);

    // Ntitubika amakuru ava muri Supabase
    if (url.hostname === "zowsejssgwjacgatilcs.supabase.co") {
        return;
    }

    // Ku mapaji ya site
    if (request.mode === "navigate") {
        event.respondWith((async () => {
            try {
                const response = await fetch(request);

                if (response.ok) {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(request, response.clone());
                }

                return response;
            } catch (error) {
                return await caches.match(request)
                    || await caches.match("./index.html");
            }
        })());

        return;
    }

    // Ku mafichiye ya site na Supabase JavaScript CDN
    if (
        url.origin === self.location.origin ||
        (url.hostname === "cdn.jsdelivr.net" &&
         request.destination === "script")
    ) {
        event.respondWith((async () => {
            const cached = await caches.match(request);

            if (cached) {
                fetch(request).then(async response => {
                    if (response.ok) {
                        const cache = await caches.open(CACHE_NAME);
                        await cache.put(request, response.clone());
                    }
                }).catch(() => {});

                return cached;
            }

            try {
                const response = await fetch(request);

                if (response.ok) {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(request, response.clone());
                }

                return response;
            } catch (error) {
                return Response.error();
            }
        })());
    }
});
