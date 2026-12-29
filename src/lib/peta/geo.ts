import type { Peron } from "@/lib/model3d";
import { GESER, LEBAR_KORIDOR_KM, MINI } from "./konstanta";
import { keDunia, keLokal } from "./jalan";
import { koridor } from "@/lib/koridor";
import { kunciLegenda, type Data } from "@/lib/data";
import type { Rute } from "@/data/rute";
import { KRL } from "@/lib/gerbong";
import { jejak, kedepan, type Aktif, type Garis } from "@/lib/posisi";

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

export const lahanStasiun = (peron: Peron[]) => ({
  type: "MultiLineString" as const,
  coordinates: peron.flatMap((p) => {
    const garis = (setengah: number, y: number) => [keDunia(p, -setengah, y), keDunia(p, setengah, y)];
    return [garis(82, 0), ...(p.modern ? [] : [p.besar ? garis(26, -17) : garis(9, -13)])];
  }),
});

const PANJANG_PASKAN = 80;
const SAMBUNG_REL_M = 100;
const jarakM = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]) * 111_320;
const MIRING_MAKS = 0.5;
const GESER_MAKS = 12;
type Rantai = { rute: Rute; semua: string[]; garis: Garis };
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
  const semuaRel = relUnik();
  const buntu = (t: [number, number], sendiri: Garis) => !semuaRel.some((g) => String(g) !== String(sendiri) && g.some((x) => jarakM(x, t) < 8));
  const lanjut = (g: Garis, ujung: [number, number]): [number, number] | null => {
    const sebelum = g.find((x) => jarakM(x, ujung) > 20);
    if (!sebelum) return null;
    const k = SAMBUNG_REL_M / jarakM(sebelum, ujung);
    return [ujung[0] + (ujung[0] - sebelum[0]) * k, ujung[1] + (ujung[1] - sebelum[1]) * k];
  };
  const panjangkan = (daftar: Garis[]) =>
    daftar.map((g) => {
      const [a, z] = [g[0], g[g.length - 1]];
      const awal = buntu(a, g) ? lanjut(g, a) : null;
      const akhir = buntu(z, g) ? lanjut([...g].reverse(), z) : null;
      return [...(awal ? [awal] : []), ...g, ...(akhir ? [akhir] : [])];
    });
  const SEMUA_REL = panjangkan(semuaRel);
  const KAWAT = panjangkan(relUnik([...KRL, "mrt"]));
  const REL_DATAR = panjangkan(relUnik([...KRL, "prameks", "yia"]));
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

  const relDi: Record<string, Garis[]> = {};
  for (const r of d.RUTE) {
    const rel = d.relRute(r.id);
    d.stasiunRute(r.id).forEach((s, i) => {
      const daftar = (relDi[s.kode] ??= []);
      if (rel?.[i]) daftar.push(rel[i]);
      if (rel?.[i - 1]) daftar.push([...rel[i - 1]].reverse());
    });
  }
  const paskan = (p: Peron, garis: Garis[]): Peron => {
    const titik: [number, number][] = [];
    for (const g of garis) {
      let lalu = keLokal(p, { lng: g[0][0], lat: g[0][1] });
      let tempuh = 0;
      for (let i = 1; i < g.length && tempuh < PANJANG_PASKAN; i++) {
        const kini = keLokal(p, { lng: g[i][0], lat: g[i][1] });
        const l = Math.hypot(kini[0] - lalu[0], kini[1] - lalu[1]);
        for (let t = 0; t < l && tempuh + t <= PANJANG_PASKAN; t += 5)
          titik.push([lalu[0] + ((kini[0] - lalu[0]) * t) / l, lalu[1] + ((kini[1] - lalu[1]) * t) / l]);
        tempuh += l;
        lalu = kini;
      }
    }
    if (titik.length < 4) return p;
    const [mx, my] = titik.reduce(([a, b], [x, y]) => [a + x / titik.length, b + y / titik.length], [0, 0]);
    let [xx, xy, yy] = [0, 0, 0];
    for (const [x, y] of titik) [xx, xy, yy] = [xx + (x - mx) ** 2, xy + (x - mx) * (y - my), yy + (y - my) ** 2];
    const miring = Math.atan2(2 * xy, xx - yy) / 2;
    const samping = my * Math.cos(miring) - mx * Math.sin(miring);
    if (Math.abs(miring) > MIRING_MAKS || Math.abs(samping) > GESER_MAKS) return p;
    const [lng, lat] = keDunia(p, -samping * Math.sin(miring), samping * Math.cos(miring));
    return { ...p, lng, lat, arah: p.arah + miring };
  };

  const ujung = new Set(d.JALUR.flatMap(({ stasiun }) => [stasiun[0]?.kode, stasiun[stasiun.length - 1]?.kode]));
  const peronDi: Record<string, Peron> = {};
  for (const r of d.RUTE) {
    const st = d.stasiunRute(r.id);
    const rel = d.relRute(r.id);
    st.forEach((s, i) => {
      if (peronDi[s.kode]) return;
      const tetangga = st[i + 1] ?? st[i - 1] ?? s;
      const g: [number, number][] =
        rel?.[i] ??
        (rel?.[i - 1]
          ? [...rel[i - 1]].reverse()
          : [
              [s.lng, s.lat],
              [tetangga.lng, tetangga.lat],
            ]);
      const a = g[0];
      const kx = Math.cos((a[1] * Math.PI) / 180);
      const b = g.find((x) => Math.hypot((x[0] - a[0]) * kx, x[1] - a[1]) * 111_320 > 60) ?? g[g.length - 1];
      const besar = (ruteDiStasiun[s.kode]?.size ?? 0) > 1 || ujung.has(s.kode);
      const gaya = d.gayaRute(r.id);
      peronDi[s.kode] = {
        lng: a[0],
        lat: a[1],
        arah: Math.atan2(b[1] - a[1], (b[0] - a[0]) * kx),
        nama: s.nama,
        besar,
        modern: ["mrt", "jbdb", "lrtj"].includes(gaya),
        listrik: KRL.includes(gaya),
      };
    });
  }
  const PERON = Object.entries(peronDi).map(([kode, p]) => paskan(p, relDi[kode] ?? []));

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
      .map(
        (t, i) =>
          `${i ? "L" : "M"}${keMini(t)
            .map((n) => n.toFixed(1))
            .join(" ")}`,
      )
      .join(""),
  }));

  return { GARIS_RUTE, RUTE_GRUP, GARIS_REL, KORIDOR, TITIK_STASIUN, BATAS, PERON, WARNA_STASIUN, KAWAT, REL_DATAR, SEMUA_REL, keMini, JALUR_MINI };
}

const geoCache = new WeakMap<Data["JALUR"], ReturnType<typeof bangunGeo>>();
export const geoWilayah = (d: Data) => {
  let g = geoCache.get(d.JALUR);
  if (!g) geoCache.set(d.JALUR, (g = bangunGeo(d)));
  return g;
};
