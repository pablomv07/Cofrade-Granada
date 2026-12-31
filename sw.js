/* Cofrade Granada · service worker: caché sin conexión + notificaciones push */
const V = "cofrade-v7-20261231";
const TILES = "cofrade-tiles-v1";
const PUSH = new URL(self.location).searchParams.get("p") || "";

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(V);
  await c.addAll(["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"].concat(["./fotos/1-2.jpg", "./fotos/1.jpg", "./fotos/2-2.jpg", "./fotos/2.jpg", "./fotos/3-2.jpg", "./fotos/3.jpg", "./fotos/4-2.jpg", "./fotos/4.jpg", "./fotos/5-2.jpg", "./fotos/5.jpg", "./fotos/6-2.jpg", "./fotos/6.jpg", "./fotos/7.jpg", "./fotos/8.jpg", "./fotos/9-2.jpg", "./fotos/9.jpg", "./fotos/10-2.jpg", "./fotos/10.jpg", "./fotos/11-2.jpg", "./fotos/11.jpg", "./fotos/12-2.jpg", "./fotos/12.jpg", "./fotos/13-2.jpg", "./fotos/13.jpg", "./fotos/14-2.jpg", "./fotos/14.jpg", "./fotos/15-2.jpg", "./fotos/15.jpg", "./fotos/16-2.jpg", "./fotos/16.jpg", "./fotos/17-2.jpg", "./fotos/17.jpg", "./fotos/18-2.jpg", "./fotos/18.jpg", "./fotos/19-2.jpg", "./fotos/19.jpg", "./fotos/20-2.jpg", "./fotos/20.jpg", "./fotos/21-2.jpg", "./fotos/21.jpg", "./fotos/22-2.jpg", "./fotos/22.jpg", "./fotos/23-2.jpg", "./fotos/23.jpg", "./fotos/24-2.jpg", "./fotos/24.jpg", "./fotos/25.jpg", "./fotos/26.jpg", "./fotos/27-2.jpg", "./fotos/27.jpg", "./fotos/28.jpg", "./fotos/29-2.jpg", "./fotos/29.jpg", "./fotos/30-2.jpg", "./fotos/30.jpg", "./fotos/31-2.jpg", "./fotos/31.jpg", "./fotos/32-2.jpg", "./fotos/32.jpg", "./fotos/33.jpg", "./fotos/34.jpg"])).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) =>
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V && k !== TILES) await caches.delete(k);
    await self.clients.claim();
  })())
);

// Red primero y, si no hay conexión, lo último guardado (archivos de la propia app).
// El mapa (Leaflet y teselas de OpenStreetMap) se guarda al verlo para poder
// consultarlo sin conexión después, con un límite de teselas.
async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const url = new URL(r.url);
  if (url.origin !== location.origin) {
    if (/tile\.openstreetmap\.org$/.test(url.hostname) || url.hostname === "unpkg.com") {
      e.respondWith((async () => {
        const c = await caches.open(TILES);
        const hit = await c.match(r);
        if (hit) return hit;
        const res = await fetch(r);
        if (res.ok || res.type === "opaque") { c.put(r, res.clone()); trim(TILES, 300); }
        return res;
      })());
    }
    return;
  }
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res.ok) (await caches.open(V)).put(r, res.clone());
      return res;
    } catch (err) {
      return (await caches.match(r, { ignoreSearch: true })) || (await caches.match("./")) || Response.error();
    }
  })());
});

// Push sin carga: se pide al servidor qué avisos hay pendientes y se muestran
self.addEventListener("push", (e) =>
  e.waitUntil((async () => {
    let items = [];
    try {
      const s = await self.registration.pushManager.getSubscription();
      if (s && PUSH) {
        const r = await fetch(PUSH.replace(/\/$/, "") + "/pending", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: s.endpoint }),
        });
        if (r.ok) items = await r.json();
      }
    } catch (err) {}
    if (!items.length) items = [{ title: "Cofrade Granada", body: "Tienes novedades en la app.", url: "#", tag: "cg-novedades" }];
    await Promise.all(items.map((i) =>
      self.registration.showNotification(i.title, {
        body: i.body, icon: "icon-192.png", badge: "icon-192.png", tag: i.tag || "cg", data: { url: i.url || "#" },
      })
    ));
  })())
);

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const h = (e.notification.data || {}).url || "#";
  e.waitUntil((async () => {
    const cs = await clients.matchAll({ type: "window", includeUncontrolled: true });
    if (cs.length) { await cs[0].focus(); cs[0].postMessage({ hash: h }); return; }
    await clients.openWindow(self.registration.scope + h);
  })());
});
