import { CCTV_JOGJA, DJKA, DJKA_JABODETABEK, DJKA_JOGJA, type Kamera } from "@/data/cctv";
import { RUTE as RUTE_JATENG, type Rute } from "@/data/rute";
import { gayaDari } from "./gerbong";
import { haluskan } from "./haluskan";
import { hariLayanan } from "./hari";
import type { Langkah, Pindah } from "./perjalanan";
import { frekuensiJam, intervalMenit, type Garis, type Stasiun, type Trip } from "./posisi";
import { tarifJarak, tulisTarif, type Harga } from "./tarif";

export type GrupSistem = "semua" | "krl" | "mrt" | "lrt";
const grupDari = (sistem?: string): Exclude<GrupSistem, "semua"> =>
  sistem === "mrt" ? "mrt" : sistem === "jbdb" || sistem === "lrtj" ? "lrt" : "krl";

type Sumber = {
  judul: string;
  atribusi: string;
  berlaku: string;
  legenda: "ke" | "layanan";
  // true: tarif dihitung dari jarak (Jabodetabek); false: tarif tetap per rute
  tarifDariJarak: boolean;
  stasiun: Record<string, Stasiun[]>;
  trip: Trip[];
  rel: Record<string, Garis[]>;
  rute: Rute[];
  cctv?: Kamera[];
  djka: Record<string, string>; // kode stasiun -> halaman CCTV DJKA
};

const JARAK_CCTV_M = 700; // kamera yang masih dianggap "di sekitar stasiun"
const PINDAH_M = 400; // stasiun lain sedekat ini bisa dicapai jalan kaki (pindah moda)

type Titik = { lat: number; lng: number };
const meter = (a: Titik, b: Titik) => Math.hypot((a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180), a.lat - b.lat) * 111_320;

export const kunciLegenda = (r: Rute) => r.layanan + r.warna;

function buatData(s: Sumber) {
  const STASIUN = s.stasiun;
  // Banyak variasi rute menumpang rel yang sama: tiap ruas dihaluskan sekali dan dipakai bersama, juga untuk arah sebaliknya.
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
  const hari = hariLayanan();
  // jam "HH:MM" bisa dibandingkan sebagai teks: tiba lebih kecil dari berangkat = melewati tengah malam
  const TRIPS = s.trip.filter(
    (t) => !t.hari || t.hari === "harian" || (t.hari === "akhir-pekan") === (t.jam[t.jam.length - 1] < t.jam[0] ? hari.lintas : hari.kini),
  );
  const FREKUENSI = frekuensiJam(TRIPS);

  const tripDi = new Map<string, Trip[]>();
  for (const t of TRIPS) {
    const daftar = tripDi.get(t.rute);
    if (daftar) daftar.push(t);
    else tripDi.set(t.rute, [t]);
  }
  const tripRute = (rute: string): Trip[] => tripDi.get(rute) ?? [];
  const interval = new Map(s.rute.map((r) => [r.id, intervalMenit(tripRute(r.id), r.id)]));
  const intervalRute = (rute: string) => interval.get(rute) ?? null;
  const stasiunRute = (rute: string): Stasiun[] => STASIUN[rute] ?? [];
  const relRute = (rute: string): Garis[] | undefined => REL[rute];

  const SEMUA_STASIUN: Stasiun[] = [...new Map(Object.values(STASIUN).flat().map((x) => [x.kode, x])).values()];

  const JALUR = RUTE.filter((r) => STASIUN[r.id]).map((r) => ({ rute: r, stasiun: STASIUN[r.id] }));

  const ruteById = new Map(RUTE.map((r) => [r.id, r]));
  const warnaRute = (id: string) => ruteById.get(id)?.warna ?? "#52525b";

  const gaya = new Map(RUTE.map((r) => [r.id, gayaDari(r)]));
  const gayaRute = (id: string) => gaya.get(id) ?? "krl";

  const grup = new Map(RUTE.map((r) => [r.id, grupDari(r.sistem)]));
  const grupRute = (rute: string) => grup.get(rute) ?? "krl";

  const layananDi = (kode: string) => [
    ...new Set(JALUR.filter((j) => j.stasiun.some((x) => x.kode === kode)).map((j) => j.rute.layanan)),
  ];

  // satu baris legenda bisa mewakili beberapa rute (arah/potongan) dengan warna yang sama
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
        .filter((p) => p.meter <= PINDAH_M),
    ]),
  );
  const pindah = (kode: string) => antarModa.get(kode) ?? [];

  // panjang rel (km) antara dua stasiun di satu rute
  const jarakKm = (rute: string, dari: string, ke: string) => {
    const st = stasiunRute(rute);
    const i = st.findIndex((x) => x.kode === dari);
    const j = st.findIndex((x) => x.kode === ke);
    let total = 0;
    for (let k = Math.min(i, j); k < Math.max(i, j); k++) {
      const g = REL[rute]?.[k] ?? [[st[k].lng, st[k].lat], [st[k + 1].lng, st[k + 1].lat]];
      for (let n = 1; n < g.length; n++) total += meter({ lng: g[n - 1][0], lat: g[n - 1][1] }, { lng: g[n][0], lat: g[n][1] });
    }
    return total / 1000;
  };

  // baris tarif untuk satu rute: [label, nilai]; null bila belum diketahui
  const tarifRute = (r: Rute): [string, string] | null => {
    if (!s.tarifDariJarak) return r.tarif ? ["Tarif", r.tarif] : null;
    const st = stasiunRute(r.id);
    return st.length ? ["Tarif terjauh", `±${tulisTarif(tarifJarak(r.sistem, jarakKm(r.id, st[0].kode, st[st.length - 1].kode)))}`] : null;
  };

  // tarif satu perjalanan; null bila ada ruas yang tarifnya belum diketahui
  const tarifPerjalanan = (langkah: Langkah[]): Harga | null => {
    let [a, b] = [0, 0];
    const tambah = (h: Harga) => {
      a += h[0];
      b += h[1];
    };
    // Jabodetabek: ganti kereta di sistem yang sama tanpa keluar stasiun, jadi jaraknya dijumlahkan dulu
    let ruas: { sistem: string; km: number } = { sistem: "", km: 0 };
    let ruteLalu = ""; // Jogja: ganti kereta di jalur yang sama tetap satu tiket
    const tutup = () => {
      if (ruas.sistem) tambah(tarifJarak(ruas.sistem, ruas.km));
      ruas = { sistem: "", km: 0 };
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
        ruas = { sistem, km: ruas.km + jarakKm(r.id, l.dari, l.ke) };
      } else if (r.id !== ruteLalu) {
        ruteLalu = r.id;
        // KA bandara: nomor YIA-X = Xpress, lainnya reguler
        const h: Harga | undefined = r.id === "yia" ? (l.trip.no.startsWith("YIA-X") ? [40000, 50000] : [20000, 20000]) : r.harga;
        if (!h) return null;
        tambah(h);
      }
    }
    tutup();
    return [a, b];
  };

  const CCTV = s.cctv ?? [];
  // kamera stasiun menempel pada kodenya; kamera jalan dipilih menurut jarak
  const cctvDekat = (x: Stasiun) => CCTV.filter((k) => (k.stasiun ? k.stasiun === x.kode : meter(k, x) <= JARAK_CCTV_M));

  const halamanDjka = (kode: string) => (s.djka[kode] ? DJKA + s.djka[kode] : null);

  return {
    halamanDjka,
    judul: s.judul,
    atribusi: s.atribusi,
    berlaku: s.berlaku,
    tarifDariJarak: s.tarifDariJarak,
    hari: hari.kunci,
    legenda,
    RUTE,
    TRIPS,
    FREKUENSI,
    SEMUA_STASIUN,
    JALUR,
    CCTV,
    cctvDekat,
    intervalRute,
    stasiunRute,
    relRute,
    nomorRuas: (g: Garis) => nomorRuas.get(g),
    tripRute,
    warnaRute,
    gayaRute,
    grupRute,
    layananDi,
    pindah,
    tarifRute,
    tarifPerjalanan,
  };
}

export type Data = ReturnType<typeof buatData>;

const MUAT = {
  jateng: async (): Promise<Sumber> => {
    const [j, r] = await Promise.all([import("@/data/jadwal.json"), import("@/data/rel.json")]);
    return {
      judul: "Commuter Jogja Live",
      atribusi: "Jadwal: Tribun Jogja, detikJateng, 168Railway",
      berlaku: "1 Des 2026",
      legenda: "ke",
      tarifDariJarak: false,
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
      berlaku: "1 Des 2026",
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

// kunci ikut jenis hari, supaya jadwal dimuat ulang saat hari kerja berganti akhir pekan/libur
const cache = new Map<string, Promise<Data>>();
export function muatWilayah(id: IdWilayah): Promise<Data> {
  const kunci = `${id}:${hariLayanan().kunci}`;
  let p = cache.get(kunci);
  if (!p) {
    // gagal (mis. sinyal putus) jangan diingat, supaya bisa dicoba lagi
    p = MUAT[id]().then(buatData, (e) => {
      cache.delete(kunci);
      throw e;
    });
    cache.set(kunci, p);
  }
  return p;
}
