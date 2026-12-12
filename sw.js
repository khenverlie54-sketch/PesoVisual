// Tuklasin service worker: intentionally does nothing.
// Earlier versions (Peso Visual / Ilanto) cached the whole app for offline use. Tuklasin needs the internet (Learn and Game call the AI helper),
// so this worker only deletes those old caches and then passes every request straight to the network.
// A fetch handler is kept so browsers still treat the site as installable.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", () => { /* network as usual */ });
