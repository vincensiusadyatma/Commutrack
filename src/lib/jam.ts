import { tanggalWib } from "./hari";

let acuanNyata = Date.now();
let acuanSim = acuanNyata;
let laju = 1;
let versi = 0;
const pendengar = new Set<() => void>();

const ubah = () => {
  versi++;
  pendengar.forEach((f) => f());
};

export const waktu = () => new Date(acuanSim + (Date.now() - acuanNyata) * laju);
export const lajuJam = () => laju;
export const jamDigeser = () => laju !== 1 || Math.abs(acuanSim - acuanNyata) > 30_000;

export function setelWaktu(ms: number) {
  acuanNyata = Date.now();
  acuanSim = ms;
  ubah();
}

export const setelTanggal = (tanggal: string) => setelWaktu(waktu().getTime() + Date.parse(tanggal) - Date.parse(tanggalWib(waktu())));

export function setelLaju(x: number) {
  const kini = Date.now();
  acuanSim = acuanSim + (kini - acuanNyata) * laju;
  acuanNyata = kini;
  laju = x;
  ubah();
}

export function kembaliSekarang() {
  acuanNyata = acuanSim = Date.now();
  laju = 1;
  ubah();
}

export const langgananJam = (f: () => void) => {
  pendengar.add(f);
  return () => pendengar.delete(f);
};
export const versiJam = () => versi;
