const VERSI = "commutrack-v4";
const BATAS = { "/_next/static/": 80, "/_next/image": 60, "/stasiun/": 40 };

const rapikan = async (cache, awalan) => {
  const milik = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith(awalan));
  await Promise.all(milik.slice(0, Math.max(0, milik.length - BATAS[awalan])).map((r) => cache.delete(r)));
};

const simpan = async (cache, kunci, res, alamat) => {
  try {
    await cache.put(kunci, res);
    const awalan = Object.keys(BATAS).find((x) => alamat.startsWith(x));
    if (awalan) await rapikan(cache, awalan);
  } catch {
    return;
  }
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

self.addEventListener("message", (e) => {
  const alamat = Array.isArray(e.data?.simpan) ? e.data.simpan.map((x) => new URL(x, self.location.origin)) : [];
  e.waitUntil(
    caches.open(VERSI).then((cache) =>
      Promise.all(
        alamat
          .filter((url) => url.origin === self.location.origin)
          .map(async (url) => {
            if (await cache.match(url.href)) return;
            const res = await fetch(url.href).catch(() => null);
            if (res?.ok) await simpan(cache, url.href, res, url.pathname);
          }),
      ),
    ),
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
        if (res.ok) e.waitUntil(simpan(cache, kunci, res.clone(), url.pathname));
        return res;
      } catch {
        return (await cache.match(kunci)) ?? Response.error();
      }
    }),
  );
});
