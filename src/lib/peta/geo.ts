import type { Peron } from "@/lib/model3d";
import { GESER, LEBAR_KORIDOR_KM, MINI } from "./konstanta";
import { koridor } from "@/lib/koridor";
import { kunciLegenda, type Data } from "@/lib/data";
import type { Rute } from "@/data/rute";
import { KRL } from "@/lib/gerbong";
import { jejak, kedepan, type Aktif, type Garis } from "@/lib/posisi";

// Data GeoJSON turunan dari jadwal satu wilayah.
export const ruteDipilih = (k: Aktif, d: Data) => {
  const s = d.stasiunRute(k.rute);
  const rel = d.relRute(k.rute);
  const geser = (GESER[k.rute] ?? 0) * (k.tujuan === s[0].nama ? -1 : 1);
  const f = (jenis: string, coordinates: [number, number][]) => ({
    type: "Feature" as const,
    properties: { jenis, warna: d.warnaRute(k.rute), geser },
    geometry: { type: "LineString" as const, coordinates },
  });
  return { type: "FeatureCollection" as const, features: [f("lewat", jejak(k, s, rel, Infinity)), f("depan", kedepan(k, s, rel))] };
};

// Garis tengah peron dan gedung stasiun; gedung peta dasar di dekat garis ini diganti model stasiun (lihat gedung-3d).
export const lahanStasiun = (peron: Peron[]) => ({
  type: "MultiLineString" as const,
  coordinates: peron.flatMap((p) => {
    const kx = 111_320 * Math.cos((p.lat * Math.PI) / 180);
    const [c, s] = [Math.cos(p.arah), Math.sin(p.arah)];
    const titik = (x: number, y: number) => [p.lng + (x * c - y * s) / kx, p.lat + (x * s + y * c) / 111_320];
    const garis = (setengah: number, y: number) => [titik(-setengah, y), titik(setengah, y)];
    return [garis(82, 0), ...(p.modern ? [] : [p.besar ? garis(26, -17) : garis(9, -13)])];
  }),
});

type Rantai = { rute: Rute; semua: string[]; garis: Garis };
// Puluhan variasi rute menumpang rel yang sama. Tiap ruas diambil sekali per kelompok, lalu disambung jadi garis
// sepanjang mungkin. pisah: garis diputus saat daftar rute yang lewat berubah (tebal garis bergantung padanya).
export function rantai(d: Data, daftar: Rute[], kelompok: (r: Rute) => string, pisah = false): Rantai[] {
  const lewat = new Map<string, string[]>();
  const kunci = (r: Rute, g: Garis) => `${kelompok(r)}#${d.nomorRuas(g)}`;
  for (const r of daftar)
    for (const g of d.relRute(r.id) ?? []) {
      const k = kunci(r, g);
      const x = lewat.get(k);
      if (!x) lewat.set(k, [r.id]);
      else if (!x.includes(r.id)) x.push(r.id);
    }
  const hasil: Rantai[] = [];
  const sudah = new Set<string>();
  for (const r of daftar) {
    let kini: Rantai | null = null;
    for (const g of d.relRute(r.id) ?? []) {
      const k = kunci(r, g);
      if (sudah.has(k)) {
        kini = null;
        continue;
      }
      sudah.add(k);
      const semua = lewat.get(k)!;
      if (kini && (!pisah || String(kini.semua) === String(semua))) for (let i = 1; i < g.length; i++) kini.garis.push(g[i]);
      else hasil.push((kini = { rute: r, semua, garis: [...g] }));
    }
  }
  return hasil;
}

function bangunGeo(d: Data) {
  const semuaRute = d.JALUR.map((j) => j.rute);
  const jalurWarna = rantai(d, semuaRute, (r) => `${kunciLegenda(r)}|${GESER[r.id] ?? 0}`, true);
  const GARIS_RUTE = {
    type: "FeatureCollection" as const,
    features: jalurWarna.map(({ rute, semua, garis }, grup) => ({
      type: "Feature" as const,
      properties: { grup, kunci: kunciLegenda(rute), rute: `|${semua.join("|")}|`, warna: rute.warna, geser: GESER[rute.id] ?? 0 },
      geometry: { type: "LineString" as const, coordinates: garis },
    })),
  };
  const RUTE_GRUP = jalurWarna.map((x) => x.semua);
  const relUnik = (gaya?: string[]) => rantai(d, gaya ? semuaRute.filter((r) => gaya.includes(d.gayaRute(r.id))) : semuaRute, () => "").map((x) => x.garis);
  const SEMUA_REL = relUnik();
  const KAWAT = relUnik([...KRL, "mrt"]);
  const REL_DATAR = relUnik([...KRL, "prameks", "yia"]);
  const GARIS_REL = { type: "Feature" as const, properties: {}, geometry: { type: "MultiLineString" as const, coordinates: SEMUA_REL } };

  const titikKoridor = (g: Garis) => {
    const hasil = [g[0]];
    for (const x of g) {
      const a = hasil[hasil.length - 1];
      if (Math.hypot((x[0] - a[0]) * Math.cos((x[1] * Math.PI) / 180), x[1] - a[1]) * 111_320 > 2000) hasil.push(x);
    }
    hasil.push(g[g.length - 1]);
    return hasil.map(([lng, lat]) => ({ lng, lat }));
  };

  const KORIDOR = SEMUA_REL.map((g) => koridor(titikKoridor(g), LEBAR_KORIDOR_KM));

  const ruteDiStasiun: Record<string, Set<string>> = {};
  for (const r of d.RUTE) for (const s of d.stasiunRute(r.id)) (ruteDiStasiun[s.kode] ??= new Set<string>()).add(r.id);
  const TITIK_STASIUN = {
    type: "FeatureCollection" as const,
    features: d.SEMUA_STASIUN.map((s) => ({
      type: "Feature" as const,
      properties: { nama: s.nama, kode: s.kode, transit: (ruteDiStasiun[s.kode]?.size ?? 0) > 1 ? 1 : 0 },
      geometry: { type: "Point" as const, coordinates: [s.lng, s.lat] },
    })),
  };

  const lng = d.SEMUA_STASIUN.map((s) => s.lng);
  const lat = d.SEMUA_STASIUN.map((s) => s.lat);
  const rute: [number, number, number, number] = [Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)];
  const maks: [number, number, number, number] = [rute[0] - 0.06, rute[1] - 0.06, rute[2] + 0.06, rute[3] + 0.01];
  const BATAS = { rute, maks };

  const ujung = new Set(d.JALUR.flatMap(({ stasiun }) => [stasiun[0]?.kode, stasiun[stasiun.length - 1]?.kode]));
  const peronDi: Record<string, Peron> = {};
  for (const r of d.RUTE) {
    const st = d.stasiunRute(r.id);
    const rel = d.relRute(r.id);
    st.forEach((s, i) => {
      if (peronDi[s.kode]) return;
      const tetangga = st[i + 1] ?? st[i - 1] ?? s;
      const g: [number, number][] = rel?.[i] ?? (rel?.[i - 1] ? [...rel[i - 1]].reverse() : [[s.lng, s.lat], [tetangga.lng, tetangga.lat]]);
      const a = g[0];
      const kx = Math.cos((a[1] * Math.PI) / 180);
      const b = g.find((x) => Math.hypot((x[0] - a[0]) * kx, x[1] - a[1]) * 111_320 > 60) ?? g[g.length - 1];
      const besar = (ruteDiStasiun[s.kode]?.size ?? 0) > 1 || ujung.has(s.kode);
      const gaya = d.gayaRute(r.id);
      peronDi[s.kode] = { lng: a[0], lat: a[1], arah: Math.atan2(b[1] - a[1], (b[0] - a[0]) * kx), nama: s.nama, besar, modern: ["mrt", "jbdb", "lrtj"].includes(gaya), listrik: KRL.includes(gaya) };
    });
  }
  const PERON = Object.values(peronDi);

  const WARNA_STASIUN: Record<string, string[]> = {};
  for (const [kode, rute] of Object.entries(ruteDiStasiun)) WARNA_STASIUN[kode] = [...new Set([...rute].map(d.warnaRute))];

  const kx = Math.cos((((rute[1] + rute[3]) / 2) * Math.PI) / 180);
  const lebarMini = (rute[2] - rute[0]) * kx;
  const tinggiMini = rute[3] - rute[1];
  const skalaMini = Math.min((MINI.w - 12) / lebarMini, (MINI.h - 12) / tinggiMini);
  const keMini = ([x, y]: [number, number]): [number, number] => [
    MINI.w / 2 + (x - (rute[0] + rute[2]) / 2) * kx * skalaMini,
    MINI.h / 2 - (y - (rute[1] + rute[3]) / 2) * skalaMini,
  ];
  const JALUR_MINI = rantai(d, semuaRute, (r) => r.warna).map(({ rute, garis }) => ({
    warna: rute.warna,
    d: garis
      .filter((_, i, g) => i % 8 === 0 || i === g.length - 1)
      .map((t, i) => `${i ? "L" : "M"}${keMini(t).map((n) => n.toFixed(1)).join(" ")}`)
      .join(""),
  }));

  return { GARIS_RUTE, RUTE_GRUP, GARIS_REL, KORIDOR, TITIK_STASIUN, BATAS, PERON, WARNA_STASIUN, KAWAT, REL_DATAR, SEMUA_REL, keMini, JALUR_MINI };
}

const geoCache = new WeakMap<Data, ReturnType<typeof bangunGeo>>();
export const geoWilayah = (d: Data) => {
  let g = geoCache.get(d);
  if (!g) geoCache.set(d, (g = bangunGeo(d)));
  return g;
};
