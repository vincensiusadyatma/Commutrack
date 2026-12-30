import { readFileSync } from "node:fs";
import { RUTE } from "@/data/rute";
import { penyusunHari, type Data, type Sumber } from "@/lib/data";

const baca = (nama: string) => JSON.parse(readFileSync(new URL(`../src/data/${nama}.json`, import.meta.url), "utf8"));
const umum = { judul: "", atribusi: "", berlaku: "", legenda: "layanan" as const, djka: {} };

const jabodetabek = baca("jadwal-jabodetabek");
const jateng = baca("jadwal");

export const susunJabodetabek = penyusunHari({ ...umum, ...jabodetabek, tarifDariJarak: true, rel: baca("rel-jabodetabek") } as Sumber);
export const susunJateng = penyusunHari({ ...umum, ...jateng, rute: RUTE, tarifDariJarak: false, ganda: true, rel: baca("rel") } as Sumber);

export const wib = (teks: string) => new Date(`${teks}:00+07:00`);
export const menit = (jam: string) => {
  const [h, m] = jam.split(":").map(Number);
  return h * 60 + m;
};
export const kode = (d: Data, nama: string, layanan = "") =>
  d.SEMUA_STASIUN.find((s) => s.nama === nama && d.layananDi(s.kode).some((l) => l.includes(layanan)))!.kode;
