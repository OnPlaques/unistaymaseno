/* UniStay push notifications. Only handles pushes and taps; it does not cache or change how the site loads. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (_) { d = {}; }
  const title = d.title || "UniStay";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: d.body || "",
      icon: "/favicon-192.png",
      badge: "/favicon-96.png",
      data: { url: d.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if ("focus" in c) { try { await c.navigate(url); } catch (_) { /* ignore */ } return c.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
