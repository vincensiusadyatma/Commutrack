// jaringan dulu; bila offline, pakai salinan terakhir dari cache (halaman, script, dan jadwal)
// peta dari server luar tidak di-cache, jadi peta tetap butuh sinyal
const VERSI = "commuter-v1";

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
  // hanya GET dari situs sendiri; permintaan RSC (navigasi Next.js) dilewati supaya tidak tercampur dengan HTML
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.headers.get("RSC") || req.headers.get("Next-Router-Prefetch")) return;

  e.respondWith(
    caches.open(VERSI).then(async (cache) => {
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        // query (?kereta=, ?wilayah=) diabaikan saat offline: halaman utama yang sama dipakai, App membaca query-nya sendiri
        return (await cache.match(req, { ignoreSearch: true })) ?? Response.error();
      }
    }),
  );
});
