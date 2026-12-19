import { RUTE as RUTE_JATENG, type Rute } from "@/data/rute";
import { gayaDari } from "./gerbong";
import { haluskan } from "./haluskan";
import { frekuensiJam, intervalMenit, type Garis, type Stasiun, type Trip } from "./posisi";

export type GrupSistem = "semua" | "krl" | "mrt" | "lrt";
const grupDari = (sistem?: string): Exclude<GrupSistem, "semua"> =>
  sistem === "mrt" ? "mrt" : sistem === "jbdb" || sistem === "lrtj" ? "lrt" : "krl";

type Sumber = {
  judul: string;
  atribusi: string;
  legenda: "ke" | "layanan";
  stasiun: Record<string, Stasiun[]>;
  trip: Trip[];
  rel: Record<string, Garis[]>;
  rute: Rute[];
};

const akhirPekan = () => {
  const h = new Date(Date.now() + 7 * 3600e3).getUTCDay();
  return h === 0 || h === 6;
};
const berlaku = (t: Trip) => !t.hari || t.hari === "harian" || (t.hari === "akhir-pekan") === akhirPekan();

function buatData(s: Sumber) {
  const STASIUN = s.stasiun;
  const REL = Object.fromEntries(Object.entries(s.rel).map(([id, gs]) => [id, gs.map(haluskan)]));
  const RUTE = s.rute;
  const TRIPS = s.trip.filter(berlaku);
  const FREKUENSI = frekuensiJam(TRIPS);

  const intervalRute = (rute: string) => intervalMenit(TRIPS, rute);
  const stasiunRute = (rute: string): Stasiun[] => STASIUN[rute] ?? [];
  const relRute = (rute: string): Garis[] | undefined => REL[rute];

  const garisRute = (rute: string): Garis =>
    REL[rute]?.flatMap((g, i) => (i === 0 ? g : g.slice(1))) ?? stasiunRute(rute).map((x) => [x.lng, x.lat] as [number, number]);

  const SEMUA_STASIUN: Stasiun[] = [...new Map(Object.values(STASIUN).flat().map((x) => [x.kode, x])).values()];

  const JALUR = RUTE.filter((r) => STASIUN[r.id]).map((r) => ({ rute: r, stasiun: STASIUN[r.id] }));

  const warnaRute = (id: string) => RUTE.find((r) => r.id === id)?.warna ?? "#52525b";

  const gaya = new Map(RUTE.map((r) => [r.id, gayaDari(r)]));
  const gayaRute = (id: string) => gaya.get(id) ?? "krl";

  const grup = new Map(RUTE.map((r) => [r.id, grupDari(r.sistem)]));
  const grupRute = (rute: string) => grup.get(rute) ?? "krl";

  const layananDi = (kode: string) => [
    ...new Set(JALUR.filter((j) => j.stasiun.some((x) => x.kode === kode)).map((j) => j.rute.layanan)),
  ];

  const legenda = [...new Map(JALUR.map(({ rute }) => [rute.layanan + rute.warna, rute])).values()].map((r) => ({
    warna: r.warna,
    label: s.legenda === "layanan" ? r.layanan : r.ke,
  }));

  return { judul: s.judul, atribusi: s.atribusi, legenda, RUTE, TRIPS, FREKUENSI, intervalRute, stasiunRute, relRute, garisRute, SEMUA_STASIUN, JALUR, warnaRute, gayaRute, layananDi, grupRute };
}

export type Data = ReturnType<typeof buatData>;

const MUAT = {
  jateng: async (): Promise<Sumber> => {
    const [j, r] = await Promise.all([import("@/data/jadwal.json"), import("@/data/rel.json")]);
    return {
      judul: "Commuter Jogja Live",
      atribusi: "Jadwal: tiptip.id, Kompas, Tribun Jogja, Metro TV",
      legenda: "ke",
      stasiun: j.default.stasiun as Record<string, Stasiun[]>,
      trip: j.default.trip as Trip[],
      rel: r.default as unknown as Record<string, Garis[]>,
      rute: RUTE_JATENG,
    };
  },
  jabodetabek: async (): Promise<Sumber> => {
    const [j, r] = await Promise.all([import("@/data/jadwal-jabodetabek.json"), import("@/data/rel-jabodetabek.json")]);
    return {
      judul: "KRL · MRT · LRT Jabodetabek",
      atribusi: "Jadwal: GAPEKA 2026 (KP-DJKA 116/2026), stasiun dari Open-KRL (CC-BY 4.0)",
      legenda: "layanan",
      stasiun: j.default.stasiun as Record<string, Stasiun[]>,
      trip: j.default.trip as Trip[],
      rel: r.default as unknown as Record<string, Garis[]>,
      rute: j.default.rute as Rute[],
    };
  },
};

export type IdWilayah = keyof typeof MUAT;

const cache = new Map<IdWilayah, Promise<Data>>();
export function muatWilayah(id: IdWilayah): Promise<Data> {
  let p = cache.get(id);
  if (!p) cache.set(id, (p = MUAT[id]().then(buatData)));
  return p;
}
