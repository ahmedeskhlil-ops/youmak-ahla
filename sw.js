/* يومك أحلى — Service Worker: كاش + Web Push من الخادم */
const C = "youmak-ahla-v21";
const ASSETS = ["./", "index.html", "style.css", "config.js", "app.js", "data.js", "platform.js", "i18n.js", "privacy.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "hayya-ala-salah.mp3"];
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "يومك أحلى", {
    body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", dir: "rtl", lang: "ar",
    tag: d.tag || "youmak-prayer", renotify: true, silent: false, data: { url: d.url || "./", kind: d.kind, prayer: d.prayer }
  }));
});
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS).catch(() => {}))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  const fresh = r.mode === "navigate" || /\.(?:html|js|css|webmanifest)$/.test(u.pathname);
  e.respondWith(fetch(r, fresh ? { cache: "no-cache" } : undefined).then(res => { const c = res.clone(); caches.open(C).then(x => x.put(r, c)); return res; })
    .catch(() => caches.match(r).then(m => m || caches.match("index.html"))));
});
self.addEventListener("message", e => {
  const d = e.data || {};
  if (d.type === "SKIP_WAITING") self.skipWaiting();
  if (d.type === "SHOW_REMINDER") e.waitUntil(self.registration.showNotification(d.title || "يومك أحلى", {
    body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", dir: "rtl", lang: "ar", tag: d.tag || "youmak-reminder", data: { url: d.url || "./" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => {
    for (const c of l) { if ("focus" in c) return c.focus(); }
    return clients.openWindow((e.notification.data && e.notification.data.url) || "./");
  }));
});
