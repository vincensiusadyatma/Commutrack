export type Harga = [termurah: number, termahal: number];

export function tarifJarak(sistem: string | undefined, km: number): Harga {
  if (sistem === "lrtj") return [5000, 5000];
  if (sistem === "jbdb") {
    const h = Math.min(20000, 5000 + Math.ceil(Math.max(0, km - 1)) * 700);
    return [Math.min(h, 10000), h];
  }
  const h = 3000 + Math.ceil(Math.max(0, km - 25) / 10) * 1000;
  return [h, h];
}

const STASIUN_MRT = "LBB FTM CPR HJN BLA BLM ASN SNY IST BNH STB DKA BHI".split(" ").map((x) => `MRT-${x}`);
const TABEL_MRT = [
  [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 14],
  [4, 5, 6, 7, 7, 9, 9, 10, 11, 12, 13],
  [3, 4, 5, 6, 7, 8, 9, 9, 10, 11],
  [3, 4, 5, 6, 7, 8, 8, 9, 10],
  [3, 4, 5, 6, 7, 7, 8, 9],
  [3, 4, 5, 6, 6, 7, 8],
  [3, 4, 5, 6, 7, 7],
  [3, 4, 4, 5, 6],
  [3, 3, 4, 5],
  [3, 3, 4],
  [3, 4],
  [3],
];

export function tarifMrt(dari: string, ke: string): Harga | null {
  const [a, b] = [STASIUN_MRT.indexOf(dari), STASIUN_MRT.indexOf(ke)].sort((x, y) => x - y);
  const h = a < 0 ? undefined : TABEL_MRT[a]?.[b - a - 1];
  return h ? [h * 1000, h * 1000] : null;
}

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
export const tulisTarif = ([a, b]: Harga) => (a === b ? rupiah(a) : `${rupiah(a)}–${rupiah(b)}`);
