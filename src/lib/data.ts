import jadwal from "@/data/jadwal.json";
import dataRel from "@/data/rel.json";
import { RUTE } from "@/data/rute";
import { frekuensiJam, intervalMenit, type Garis, type Stasiun, type Trip } from "./posisi";

const STASIUN: Record<string, Stasiun[]> = jadwal.stasiun;
// geometri rel OpenStreetMap per rute: segmen antar stasiun berurutan
const REL = dataRel as unknown as Record<string, Garis[]>;
export const TRIPS: Trip[] = jadwal.trip;
export const FREKUENSI = frekuensiJam(TRIPS);
export const intervalRute = (rute: string) => intervalMenit(TRIPS, rute);

export const stasiunRute = (rute: string) => STASIUN[rute] ?? [];
export const relRute = (rute: string): Garis[] | undefined => REL[rute];

// seluruh garis rel satu rute (segmen disambung); tanpa geometri: garis lurus antar stasiun
export const garisRute = (rute: string): Garis =>
  REL[rute]?.flatMap((g, i) => (i === 0 ? g : g.slice(1))) ?? stasiunRute(rute).map((s) => [s.lng, s.lat] as [number, number]);

// semua stasiun tanpa duplikat (Yogyakarta ada di beberapa rute)
export const SEMUA_STASIUN: Stasiun[] = [
  ...new Map(Object.values(STASIUN).flat().map((s) => [s.kode, s])).values(),
];

// rute yang punya jadwal, beserta urutan stasiunnya (untuk garis rute di peta)
export const JALUR = RUTE.filter((r) => STASIUN[r.id]).map((r) => ({ rute: r, stasiun: STASIUN[r.id] }));

export const warnaRute = (id: string) => RUTE.find((r) => r.id === id)?.warna ?? "#52525b";

// layanan yang singgah di stasiun, tanpa duplikat (Kutoarjo & Kebumen sama-sama "Commuter Line Prameks")
export const layananDi = (kode: string) => [
  ...new Set(JALUR.filter((j) => j.stasiun.some((s) => s.kode === kode)).map((j) => j.rute.layanan)),
];
