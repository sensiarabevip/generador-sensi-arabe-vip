/* Service worker de Sensi Árabe VIP.
   - Red primero: siempre intenta traer la versión más nueva (así los
     cambios que subas a GitHub se ven al instante, sin quedarse en caché).
   - Si no hay internet, usa lo último guardado.
   - NO toca videos, ni Firebase/Firestore, ni nada de otros dominios. */
const CACHE = "sensi-vip-v1";
const BASICOS = [
  "./", "index.html", "calculo-boton.js", "estimar-modelo.js",
  "manifest.json", "icon-192.png", "icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(BASICOS.map((u) => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;               // Firebase, fuentes, Telegram, etc.
  if (req.headers.has("range") || req.destination === "video" ||
      /\.(mp4|webm|mov)$/i.test(url.pathname)) return;           // videos: directo de la red

  const siempreFresco = req.mode === "navigate" || /\.(html|js|json)$/i.test(url.pathname);
  e.respondWith(
    fetch(siempreFresco ? url.href : req, siempreFresco ? { cache: "no-cache" } : undefined)
      .then((res) => {
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copia)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("index.html")))
  );
});
