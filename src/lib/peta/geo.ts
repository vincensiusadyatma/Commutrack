import type { Peron } from "@/lib/model3d";
import { GESER, MINI } from "./konstanta";
import type { Data } from "@/lib/data";
import { jejak, kedepan, type Aktif } from "@/lib/posisi";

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

function bangunGeo(d: Data) {
  const GARIS_RUTE = {
    type: "FeatureCollection" as const,
    features: d.JALUR.map(({ rute }) => ({
      type: "Feature" as const,
      properties: { rute: rute.id, warna: rute.warna, geser: GESER[rute.id] ?? 0 },
      geometry: { type: "LineString" as const, coordinates: d.garisRute(rute.id) },
    })),
  };

  const titikKoridor = (rute: string) => {
    const g = d.garisRute(rute);
    const hasil = [g[0]];
    for (const x of g) {
      const a = hasil[hasil.length - 1];
      if (Math.hypot((x[0] - a[0]) * Math.cos((x[1] * Math.PI) / 180), x[1] - a[1]) * 111_320 > 2000) hasil.push(x);
    }
    hasil.push(g[g.length - 1]);
    return hasil.map(([lng, lat]) => ({ lng, lat }));
  };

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
      peronDi[s.kode] = { lng: a[0], lat: a[1], arah: Math.atan2(b[1] - a[1], (b[0] - a[0]) * kx), nama: s.nama, besar };
    });
  }
  const PERON = Object.values(peronDi);

  const WARNA_STASIUN: Record<string, string[]> = {};
  for (const [kode, rute] of Object.entries(ruteDiStasiun)) WARNA_STASIUN[kode] = [...new Set([...rute].map(d.warnaRute))];

  const KAWAT = d.JALUR.filter(({ rute }) => ["krl", "mrt"].includes(d.gayaRute(rute.id))).map(({ rute }) => d.garisRute(rute.id));
  const REL_DATAR = d.JALUR.filter(({ rute }) => ["krl", "prameks", "yia"].includes(d.gayaRute(rute.id))).map(({ rute }) => d.garisRute(rute.id));
  const SEMUA_REL = d.JALUR.map(({ rute }) => d.garisRute(rute.id));

  const kx = Math.cos((((rute[1] + rute[3]) / 2) * Math.PI) / 180);
  const lebarMini = (rute[2] - rute[0]) * kx;
  const tinggiMini = rute[3] - rute[1];
  const skalaMini = Math.min((MINI.w - 12) / lebarMini, (MINI.h - 12) / tinggiMini);
  const keMini = ([x, y]: [number, number]): [number, number] => [
    MINI.w / 2 + (x - (rute[0] + rute[2]) / 2) * kx * skalaMini,
    MINI.h / 2 - (y - (rute[1] + rute[3]) / 2) * skalaMini,
  ];
  const JALUR_MINI = d.JALUR.map(({ rute: r }) => ({
    warna: r.warna,
    d: d
      .garisRute(r.id)
      .filter((_, i, g) => i % 8 === 0 || i === g.length - 1)
      .map((t, i) => `${i ? "L" : "M"}${keMini(t).map((n) => n.toFixed(1)).join(" ")}`)
      .join(""),
  }));

  return { GARIS_RUTE, titikKoridor, TITIK_STASIUN, BATAS, PERON, WARNA_STASIUN, KAWAT, REL_DATAR, SEMUA_REL, keMini, JALUR_MINI };
}

const geoCache = new WeakMap<Data, ReturnType<typeof bangunGeo>>();
export const geoWilayah = (d: Data) => {
  let g = geoCache.get(d);
  if (!g) geoCache.set(d, (g = bangunGeo(d)));
  return g;
};
