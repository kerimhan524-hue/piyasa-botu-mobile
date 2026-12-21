// FININTCORE AI service worker: uygulama kabuğunu önbelleğe alır. Sohbet istekleri (başka adres) buradan geçmez.
const V = "fc-s1";
const SHELL = ["./", "app.js", "chat.css", "manifest.webmanifest", "icon-192.png", "icon-512.png", "../auth.js", "../auth-config.js", "../auth.css", "../vendor/supabase.js", "../finintcore.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k.startsWith("fc-")).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(req).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(req, cp)); } return res; }).catch(() => caches.match(req, { ignoreSearch: true })));
});
