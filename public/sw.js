// Minimal PWA Service Worker for Efficient Tutors (network-first, zero stale-cache risk)
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});