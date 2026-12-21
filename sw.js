// Service worker: uygulama kabuğunu önbelleğe alır, internet yokken uygulamanın açılmasını sağlar.
// Yalnızca kendi dosyalarımız önbelleğe alınır; veri istekleri başka adreslere gider ve buradan geçmez.
const V = "piyasa-s10";
const SHELL = ["./", "app.js", "auth.js", "auth-config.js", "auth.css", "gizlilik.html", "kosullar.html", "vendor/supabase.js", "finintcore.js", "ai-view.js", "ai-chat.js", "ai-core.js", "ai.css", "manifest.webmanifest", "icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Önce ağ (güncel dosyalar gelsin), olmazsa önbellek
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(V).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
