const VERSI = "commutrack-v4";

const BATAS_STATIS = 80;

const rapikan = async (cache) => {
  const statis = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith("/_next/static/"));
  await Promise.all(statis.slice(0, Math.max(0, statis.length - BATAS_STATIS)).map((r) => cache.delete(r)));
};

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((kunci) => Promise.all(kunci.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.headers.get("RSC") || req.headers.get("Next-Router-Prefetch")) return;

  const tetap = self.location.hostname !== "localhost" && url.pathname.startsWith("/_next/static/");
  const kunci = req.mode === "navigate" ? url.pathname : req;

  e.respondWith(
    caches.open(VERSI).then(async (cache) => {
      if (tetap) {
        const simpanan = await cache.match(kunci);
        if (simpanan) return simpanan;
      }
      try {
        const res = await fetch(req);
        if (res.ok)
          cache.put(kunci, res.clone()).then(
            () => tetap && rapikan(cache),
            () => {},
          );
        return res;
      } catch {
        return (await cache.match(kunci)) ?? Response.error();
      }
    }),
  );
});
