import { CCTV_JOGJA, DJKA, DJKA_JABODETABEK, DJKA_JOGJA, type Kamera } from "@/data/cctv";
import { RUTE as RUTE_JATENG, type Rute } from "@/data/rute";
import { gayaDari, KRL } from "./gerbong";
import { haluskan } from "./haluskan";
import { hariLayanan, type Hari } from "./hari";
import { waktu } from "./jam";
import type { Langkah, Pindah } from "./perjalanan";
import { frekuensiJam, intervalMenit, type Garis, type Jadwal, type Stasiun, type Trip } from "./posisi";
import { BELOK_DI } from "./sepur";
import { tarifMrt, tarifJarak, tulisTarif, type Harga } from "./tarif";

export type GrupSistem = "semua" | "krl" | "mrt" | "lrt";
const grupDari = (sistem?: string): Exclude<GrupSistem, "semua"> => (sistem === "mrt" ? "mrt" : sistem === "jbdb" || sistem === "lrtj" ? "lrt" : "krl");

export type Sumber = {
  judul: string;
  atribusi: string;
  legenda: "ke" | "layanan";
  tarifDariJarak: boolean;
  ganda?: boolean;
  stasiun: Record<string, Stasiun[]>;
  trip: Trip[];
  rel: Record<string, Garis[]>;
  rute: Rute[];
  cctv?: Kamera[];
  djka: Record<string, string>;
};

const JARAK_CCTV_M = 700;
const PINDAH_M = 400;
const TELAT_KRL_MENIT = 10 / 60;

type Titik = { lat: number; lng: number };
const PINDAH_TERPADU = new Set(["LRTJ-MRI MRI", "LRT-DKA MRT-DKA"]);
const meter = (a: Titik, b: Titik) => Math.hypot((a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180), a.lat - b.lat) * 111_320;

export const kunciLegenda = (r: Rute) => r.layanan + r.warna;

function buatDasar(s: Sumber) {
  const STASIUN = s.stasiun;
  const ruasDi = new Map<string, Garis>();
  const nomorRuas = new Map<Garis, number>();
  const ruas = (g: Garis): Garis => {
    let x = ruasDi.get(String(g));
    if (!x) {
      x = haluskan(g);
      const balik = [...x].reverse();
      ruasDi.set(String([...g].reverse()), balik).set(String(g), x);
      nomorRuas.set(x, ruasDi.size).set(balik, ruasDi.size);
    }
    return x;
  };
  const REL = Object.fromEntries(Object.entries(s.rel).map(([id, gs]) => [id, gs.map(ruas)]));
  const RUTE = s.rute;
  const stasiunRute = (rute: string): Stasiun[] => STASIUN[rute] ?? [];
  const relRute = (rute: string): Garis[] | undefined => REL[rute];
  const ganda = Boolean(s.ganda);
  const belok = new Map(
    RUTE.map((r) => [
      r.id,
      stasiunRute(r.id).flatMap((x, i): Garis => {
        const titik = REL[r.id]?.[i]?.[0] ?? REL[r.id]?.[i - 1]?.at(-1);
        return ganda && titik && BELOK_DI[r.id]?.includes(x.kode) ? [titik] : [];
      }),
    ]),
  );

  const SEMUA_STASIUN: Stasiun[] = [
    ...new Map(
      Object.values(STASIUN)
        .flat()
        .map((x) => [x.kode, x]),
    ).values(),
  ];

  const JALUR = RUTE.filter((r) => STASIUN[r.id]).map((r) => ({ rute: r, stasiun: STASIUN[r.id] }));

  const ruteById = new Map(RUTE.map((r) => [r.id, r]));
  const warnaRute = (id: string) => ruteById.get(id)?.warna ?? "#52525b";

  const gaya = new Map(RUTE.map((r) => [r.id, gayaDari(r)]));
  const gayaRute = (id: string) => gaya.get(id) ?? "krl";

  const grup = new Map(RUTE.map((r) => [r.id, grupDari(r.sistem)]));
  const grupRute = (rute: string) => grup.get(rute) ?? "krl";

  const layananDi = (kode: string) => [...new Set(JALUR.filter((j) => j.stasiun.some((x) => x.kode === kode)).map((j) => j.rute.layanan))];

  const barisLegenda = new Map<string, { kunci: string; warna: string; label: string; rute: string[] }>();
  for (const { rute: r } of JALUR) {
    const kunci = kunciLegenda(r);
    const b = barisLegenda.get(kunci) ?? { kunci, warna: r.warna, label: s.legenda === "layanan" ? r.layanan : r.ke, rute: [] };
    b.rute.push(r.id);
    barisLegenda.set(kunci, b);
  }
  const legenda = [...barisLegenda.values()];

  const antarModa = new Map<string, Pindah[]>(
    SEMUA_STASIUN.map((x) => [
      x.kode,
      SEMUA_STASIUN.filter((y) => y.kode !== x.kode)
        .map((y) => ({ stasiun: y, meter: Math.round(meter(x, y)) }))
        .filter((p) => p.meter <= PINDAH_M || PINDAH_TERPADU.has([x.kode, p.stasiun.kode].sort().join(" "))),
    ]),
  );
  const pindah = (kode: string) => antarModa.get(kode) ?? [];

  const jarakKm = (rute: string, dari: string, ke: string) => {
    const st = stasiunRute(rute);
    const i = st.findIndex((x) => x.kode === dari);
    const j = st.findIndex((x) => x.kode === ke);
    let total = 0;
    for (let k = Math.min(i, j); k < Math.max(i, j); k++) {
      const g = REL[rute]?.[k] ?? [
        [st[k].lng, st[k].lat],
        [st[k + 1].lng, st[k + 1].lat],
      ];
      for (let n = 1; n < g.length; n++) total += meter({ lng: g[n - 1][0], lat: g[n - 1][1] }, { lng: g[n][0], lat: g[n][1] });
    }
    return total / 1000;
  };

  const jumlahJalur = (kode: string) => JALUR.filter((j) => j.stasiun.some((x) => x.kode === kode)).length;
  const lewat = new Map(
    RUTE.flatMap((r): [string, string][] => {
      const kembar = RUTE.filter((x) => x.id !== r.id && x.dari === r.dari && x.ke === r.ke && x.layanan === r.layanan);
      const beda = stasiunRute(r.id).filter((a) => kembar.some((x) => !stasiunRute(x.id).some((b) => b.kode === a.kode)));
      if (!beda.length) return [];
      return [[r.id, beda.reduce((a, b) => (jumlahJalur(b.kode) > jumlahJalur(a.kode) ? b : a)).nama]];
    }),
  );
  const lewatRute = (rute: string) => lewat.get(rute);

  const tarifPasti = (r: Rute) => r.sistem === "mrt" || r.sistem === "lrtj";
  const tarifRuas = (sistem: string | undefined, km: number, dari: string, ke: string) => (sistem === "mrt" && tarifMrt(dari, ke)) || tarifJarak(sistem, km);

  const tarifRute = (r: Rute): [string, string] | null => {
    if (!s.tarifDariJarak) return r.tarif ? ["Tarif", r.tarif] : null;
    const st = stasiunRute(r.id);
    if (!st.length) return null;
    const [dari, ke] = [st[0].kode, st[st.length - 1].kode];
    return ["Tarif terjauh", `${tarifPasti(r) ? "" : "±"}${tulisTarif(tarifRuas(r.sistem, jarakKm(r.id, dari, ke), dari, ke))}`];
  };

  const tarifPerjalanan = (langkah: Langkah[]): Harga | null => {
    let [a, b] = [0, 0];
    const tambah = (h: Harga) => {
      a += h[0];
      b += h[1];
    };
    let ruas = { sistem: "", km: 0, dari: "", ke: "" };
    let ruteLalu = "";
    const tutup = () => {
      if (ruas.sistem) tambah(tarifRuas(ruas.sistem, ruas.km, ruas.dari, ruas.ke));
      ruas = { sistem: "", km: 0, dari: "", ke: "" };
    };
    for (const l of langkah) {
      if (l.jenis === "jalan") {
        tutup();
        ruteLalu = "";
        continue;
      }
      const r = ruteById.get(l.trip.rute)!;
      if (s.tarifDariJarak) {
        const sistem = r.sistem ?? "krl";
        if (ruas.sistem !== sistem) tutup();
        ruas = { sistem, km: ruas.km + jarakKm(r.id, l.dari, l.ke), dari: ruas.dari || l.dari, ke: l.ke };
      } else if (r.id !== ruteLalu) {
        ruteLalu = r.id;
        const h: Harga | undefined = r.id === "yia" ? (l.trip.no.startsWith("YIA-X") ? [40000, 50000] : [20000, 20000]) : r.harga;
        if (!h) return null;
        tambah(h);
      }
    }
    tutup();
    return [a, b];
  };

  const tarifPerkiraan = (langkah: Langkah[]) => s.tarifDariJarak && langkah.some((l) => l.jenis === "naik" && !tarifPasti(ruteById.get(l.trip.rute)!));

  const CCTV = s.cctv ?? [];
  const cctvDekat = (x: Stasiun) => CCTV.filter((k) => (k.stasiun ? k.stasiun === x.kode : meter(k, x) <= JARAK_CCTV_M));

  const halamanDjka = (kode: string) => (s.djka[kode] ? DJKA + s.djka[kode] : null);

  return {
    trip: s.trip,
    halamanDjka,
    judul: s.judul,
    atribusi: s.atribusi,
    tarifPerkiraan,
    legenda,
    RUTE,
    SEMUA_STASIUN,
    JALUR,
    CCTV,
    cctvDekat,
    stasiunRute,
    relRute,
    ganda,
    belokRute: (rute: string): Garis => belok.get(rute) ?? [],
    nomorRuas: (g: Garis) => nomorRuas.get(g),
    warnaRute,
    gayaRute,
    grupRute,
    layananDi,
    lewatRute,
    pindah,
    tarifRute,
    tarifPerjalanan,
  };
}

type Dasar = ReturnType<typeof buatDasar>;

const cocokHari = (t: Trip, libur: boolean) => !t.hari || t.hari === "harian" || (t.hari === "akhir-pekan") === libur;
const lintasMalam = (t: Trip) => t.jam[t.jam.length - 1] < t.jam[0];

function susunHari({ trip, ...dasar }: Dasar, perJenis: (libur: boolean) => Trip[], hari: Hari) {
  const JADWAL: Jadwal = { kemarin: perJenis(hari.kemarin), kini: perJenis(hari.kini), besok: perJenis(hari.besok) };
  const TRIPS = hari.lintas === hari.kini ? JADWAL.kini : trip.filter((t) => cocokHari(t, lintasMalam(t) ? hari.lintas : hari.kini));
  const FREKUENSI = frekuensiJam(TRIPS);

  const tripDi = new Map<string, Trip[]>();
  for (const t of TRIPS) {
    const daftar = tripDi.get(t.rute);
    if (daftar) daftar.push(t);
    else tripDi.set(t.rute, [t]);
  }
  const tripRute = (rute: string): Trip[] => tripDi.get(rute) ?? [];
  const interval = new Map(dasar.RUTE.map((r) => [r.id, intervalMenit(tripRute(r.id), r.id)]));
  const intervalRute = (rute: string) => interval.get(rute) ?? null;

  const tripNo = (no: string) => [TRIPS, JADWAL.besok, JADWAL.kemarin].flatMap((x) => x.find((t) => t.no === no) ?? [])[0];

  return { ...dasar, tripNo, JADWAL, TRIPS, FREKUENSI, tripRute, intervalRute };
}

export type Data = ReturnType<typeof susunHari>;

export function penyusunHari(sumber: Sumber) {
  const krl = new Set(sumber.rute.filter((r) => KRL.includes(gayaDari(r))).map((r) => r.id));
  const s = { ...sumber, trip: sumber.trip.map((t) => (krl.has(t.rute) ? { ...t, telat: TELAT_KRL_MENIT } : t)) };
  const dasar = buatDasar(s);
  const adaLibur = s.trip.some((t) => t.hari === "akhir-pekan");
  const kerja = adaLibur ? s.trip.filter((t) => cocokHari(t, false)) : s.trip;
  const libur = adaLibur ? s.trip.filter((t) => cocokHari(t, true)) : s.trip;
  const tersusun = new Map<string, Data>();
  return (d: Date): Data => {
    const hari = hariLayanan(d);
    const kunci = adaLibur ? Object.values(hari).join() : "";
    let data = tersusun.get(kunci);
    if (!data) tersusun.set(kunci, (data = susunHari(dasar, (x) => (x ? libur : kerja), hari)));
    return data;
  };
}

const MUAT = {
  jateng: async (): Promise<Sumber> => {
    const [j, r] = await Promise.all([import("@/data/jadwal.json"), import("@/data/rel.json")]);
    return {
      judul: "Commuter Jogja Live",
      atribusi: "Jadwal: Tribun Jogja, Harian Jogja, detikJateng, 168Railway",
      legenda: "ke",
      tarifDariJarak: false,
      ganda: true,
      stasiun: j.default.stasiun as Record<string, Stasiun[]>,
      trip: j.default.trip as Trip[],
      rel: r.default as unknown as Record<string, Garis[]>,
      rute: RUTE_JATENG,
      cctv: CCTV_JOGJA,
      djka: DJKA_JOGJA,
    };
  },
  jabodetabek: async (): Promise<Sumber> => {
    const [j, r] = await Promise.all([import("@/data/jadwal-jabodetabek.json"), import("@/data/rel-jabodetabek.json")]);
    return {
      judul: "KRL · MRT · LRT Jabodetabek",
      atribusi: "Jadwal: GAPEKA 2026 (KP-DJKA 116/2026), stasiun dari Open-KRL (CC-BY 4.0)",
      legenda: "layanan",
      tarifDariJarak: true,
      stasiun: j.default.stasiun as Record<string, Stasiun[]>,
      trip: j.default.trip as Trip[],
      rel: r.default as unknown as Record<string, Garis[]>,
      rute: j.default.rute as Rute[],
      djka: DJKA_JABODETABEK,
    };
  },
};

export type IdWilayah = keyof typeof MUAT;

const cache = new Map<IdWilayah, Promise<ReturnType<typeof penyusunHari>>>();
export async function muatWilayah(id: IdWilayah): Promise<Data> {
  let p = cache.get(id);
  if (!p) {
    p = MUAT[id]().then(penyusunHari);
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return (await p)(waktu());
}
