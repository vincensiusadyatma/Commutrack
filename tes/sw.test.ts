import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const SITUS = "https://contoh.id";
const alamat = (x: string | { url: string }) => new URL(typeof x === "string" ? x : x.url, SITUS).href;

function pasang() {
  const isi = new Map<string, Response>();
  const cache = {
    keys: async () => [...isi.keys()].map((url) => ({ url })),
    match: async (x: string | Request) => isi.get(alamat(x))?.clone(),
    delete: async (x: { url: string }) => isi.delete(alamat(x)),
    put: async (x: string | Request, res: Response) => {
      isi.delete(alamat(x));
      isi.set(alamat(x), res);
    },
  };
  const jaringan = { hidup: true, dipanggil: [] as string[] };
  const pendengar: Record<string, (e: unknown) => void> = {};
  runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    URL,
    Response,
    caches: { open: async () => cache },
    fetch: async (x: string | Request) => {
      jaringan.dipanggil.push(alamat(x));
      if (!jaringan.hidup) throw new TypeError("offline");
      return new Response(alamat(x));
    },
    self: { location: new URL(SITUS), addEventListener: (nama: string, f: (e: unknown) => void) => (pendengar[nama] = f) },
  });
  const kirim = async (nama: string, isiPeristiwa: object) => {
    const tunggu: Promise<unknown>[] = [];
    let jawaban: Promise<Response> | undefined;
    pendengar[nama]({ ...isiPeristiwa, waitUntil: (p: Promise<unknown>) => tunggu.push(p), respondWith: (p: Promise<Response>) => (jawaban = p) });
    const res = await jawaban;
    await Promise.all(tunggu);
    return res;
  };
  const buka = (path: string, mode = "no-cors") => kirim("fetch", { request: { url: SITUS + path, method: "GET", mode, headers: new Headers() } });
  return { isi, jaringan, kirim, buka };
}

test("berkas kunjungan pertama bisa dibuka tanpa sinyal", async () => {
  const sw = pasang();
  await sw.kirim("message", { data: { simpan: ["/", `${SITUS}/_next/static/jadwal.js`, "https://lain.id/x.js"] } });
  assert.deepEqual([...sw.isi.keys()], [`${SITUS}/`, `${SITUS}/_next/static/jadwal.js`]);
  sw.jaringan.hidup = false;
  assert.equal(await (await sw.buka("/?wilayah=jateng", "navigate"))!.text(), `${SITUS}/`);
  assert.equal((await sw.buka("/_next/static/jadwal.js"))!.ok, true);
});

test("berkas yang sudah tersimpan tidak diunduh ulang", async () => {
  const sw = pasang();
  await sw.kirim("message", { data: { simpan: ["/_next/static/a.js"] } });
  await sw.kirim("message", { data: { simpan: ["/_next/static/a.js"] } });
  assert.equal(sw.jaringan.dipanggil.length, 1);
});

test("foto dibatasi 60 dan yang terbaru dipertahankan", async () => {
  const sw = pasang();
  for (let i = 0; i < 75; i++) await sw.buka(`/_next/image?url=${i}`);
  const foto = [...sw.isi.keys()];
  assert.equal(foto.length, 60);
  assert.equal(foto.at(-1), `${SITUS}/_next/image?url=74`);
});
