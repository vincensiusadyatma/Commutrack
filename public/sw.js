// aset ber-hash (/_next/static) langsung dari cache; selain itu jaringan dulu; bila offline, pakai salinan terakhir dari cache (halaman, script, dan jadwal)
// peta dari server luar tidak di-cache, jadi peta tetap butuh sinyal
const VERSI = "commuter-v3";

const BATAS_STATIS = 80; // jumlah file /_next/static yang disimpan

// buang yang paling lama disimpan, supaya file dari deploy lama tidak menumpuk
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
  // hanya GET dari situs sendiri; permintaan RSC (navigasi Next.js) dilewati supaya tidak tercampur dengan HTML
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.headers.get("RSC") || req.headers.get("Next-Router-Prefetch")) return;

  // nama file berisi hash hanya di production; di localhost (dev) isinya bisa berubah
  const tetap = self.location.hostname !== "localhost" && url.pathname.startsWith("/_next/static/");
  // Halaman disimpan tanpa query (?kereta=, ?wilayah=): satu salinan terbaru per halaman, App membaca query-nya sendiri.
  // Selain halaman, query ikut jadi kunci (mis. /_next/image?url=…), supaya offline tidak menampilkan foto yang salah.
  const kunci = req.mode === "navigate" ? url.pathname : req;

  e.respondWith(
    caches.open(VERSI).then(async (cache) => {
      if (tetap) {
        const simpanan = await cache.match(kunci);
        if (simpanan) return simpanan;
      }
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(kunci, res.clone()).then(() => tetap && rapikan(cache), () => {}); // kuota penuh: lewati
        return res;
      } catch {
        return (await cache.match(kunci)) ?? Response.error();
      }
    }),
  );
});
