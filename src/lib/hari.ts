export const LIBUR = new Set([
  "2026-12-25",
  "2027-01-01",
  "2027-01-05",
  "2027-02-06",
  "2027-03-08",
  "2027-03-10",
  "2027-03-11",
  "2027-03-26",
  "2027-03-28",
  "2027-05-01",
  "2027-05-06",
  "2027-05-17",
  "2027-05-20",
  "2027-06-01",
  "2027-06-06",
  "2027-08-15",
  "2027-08-17",
  "2027-12-25",
  "2027-12-26",
]);

const SEHARI_MS = 86_400_000;
const WIB_MS = 7 * 3_600_000;

export const tanggalWib = (d: Date) => new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
export const awalHari = (d: Date) => Date.parse(tanggalWib(d)) - WIB_MS;

function akhirPekan(d: Date) {
  const tanggal = tanggalWib(d);
  const hari = new Date(tanggal).getUTCDay();
  return hari === 0 || hari === 6 || LIBUR.has(tanggal);
}

export const TANGGAL_AKHIR = `${[...LIBUR].at(-1)!.slice(0, 4)}-12-31`;
export const tanggalSah = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) && x >= tanggalWib(new Date()) && x <= TANGGAL_AKHIR;

export type Hari = { kemarin: boolean; kini: boolean; besok: boolean; lintas: boolean };

export function hariLayanan(d: Date): Hari {
  const pada = (geser: number) => akhirPekan(new Date(d.getTime() + geser * SEHARI_MS));
  const [kemarin, kini, besok] = [pada(-1), pada(0), pada(1)];
  const dini = d.getTime() - awalHari(d) < 3 * 3_600_000;
  return { kemarin, kini, besok, lintas: dini ? kemarin : kini };
}
