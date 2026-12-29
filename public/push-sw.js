// Notifications only: this worker shows messages sent by the restaurant and never caches pages.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const url = typeof data.url === "string" && data.url.startsWith("/") && !data.url.startsWith("//") ? data.url : "/";
  event.waitUntil(self.registration.showNotification(typeof data.title === "string" && data.title ? data.title : "Dar Idtnaine", {
    body: typeof data.body === "string" ? data.body : "",
    icon: "/notification-icon.png",
    badge: "/notification-icon.png",
    data: { url },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    for (const client of windows) {
      if ("focus" in client && "navigate" in client) return client.navigate(target).then((c) => (c || client).focus()).catch(() => self.clients.openWindow(target));
    }
    return self.clients.openWindow(target);
  }));
});
