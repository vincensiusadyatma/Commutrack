export type Harga = [termurah: number, termahal: number];

export function tarifJarak(sistem: string | undefined, km: number): Harga {
  if (sistem === "lrtj") return [5000, 5000];
  if (sistem === "mrt") {
    const h = Math.min(14000, Math.round((3000 + 700 * km) / 1000) * 1000);
    return [h, h];
  }
  if (sistem === "jbdb") {
    const h = Math.min(20000, 5000 + Math.ceil(Math.max(0, km - 1)) * 700);
    return [Math.min(h, 10000), h];
  }
  const h = 3000 + Math.ceil(Math.max(0, km - 25) / 10) * 1000;
  return [h, h];
}

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
export const tulisTarif = ([a, b]: Harga) => (a === b ? rupiah(a) : `${rupiah(a)}–${rupiah(b)}`);
