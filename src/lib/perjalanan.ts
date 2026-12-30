import { menitTrip, SEHARI, urutan, type Jadwal, type Stasiun, type Trip } from "./posisi";

export type Pindah = { stasiun: Stasiun; meter: number };
export type Naik = { jenis: "naik"; trip: Trip; dari: string; ke: string; pergi: number; tiba: number; henti: number; hari: number };
export type Jalan = { jenis: "jalan"; dari: string; ke: string; meter: number; menit: number };
export type Langkah = Naik | Jalan;
export type Perjalanan = { langkah: Langkah[]; pergi: number; tiba: number };
export type Pilihan = { tiba?: boolean; sedikit?: boolean };

type Sambungan = { dari: string; ke: string; pergi: number; tiba: number; trip: Trip; id: number; i: number; hari: number };
type Label = { saat: number; langkah?: Langkah; lapis: number };

const GANTI_MENIT = 3;
const METER_PER_MENIT = 75;
const TUNGGU_LANGSUNG = 60;
const JENDELA_KEMARIN = 180;

type StasiunRute = (rute: string) => Stasiun[];

const urut = (s: Sambungan[]) => s.sort((a, b) => a.pergi - b.pergi || a.tiba - b.tiba);

const harianCache = new WeakMap<Trip[], Sambungan[]>();
function sambunganHarian(trips: Trip[], stasiunRute: StasiunRute) {
  let hasil = harianCache.get(trips);
  if (!hasil) {
    hasil = urut(
      trips.flatMap((trip, id) => {
        const s = urutan(trip, stasiunRute(trip.rute));
        const m = menitTrip(trip);
        return s.slice(1).map((x, i) => ({ dari: s[i].kode, ke: x.kode, pergi: m[i], tiba: m[i + 1], trip, id, i, hari: 0 }));
      }),
    );
    harianCache.set(trips, hasil);
  }
  return hasil;
}

const geser = (s: Sambungan[], hari: number, sejak = -Infinity) =>
  s
    .filter((c) => c.pergi + hari * SEHARI >= sejak)
    .map((c) => ({ ...c, pergi: c.pergi + hari * SEHARI, tiba: c.tiba + hari * SEHARI, id: c.id + (hari + 1) * 100_000, hari }));

const cermin = (c: Sambungan): Sambungan => ({ ...c, dari: c.ke, ke: c.dari, pergi: -c.tiba, tiba: -c.pergi, i: -c.i });

const sambunganCache = new WeakMap<Jadwal, { maju?: Sambungan[]; mundur?: Sambungan[] }>();
function daftarSambungan(jadwal: Jadwal, stasiunRute: StasiunRute, mundur: boolean) {
  let c = sambunganCache.get(jadwal);
  if (!c) sambunganCache.set(jadwal, (c = {}));
  const hari = (trips: Trip[]) => sambunganHarian(trips, stasiunRute);
  if (mundur) return (c.mundur ??= urut([...geser(hari(jadwal.kemarin), -1, -JENDELA_KEMARIN), ...geser(hari(jadwal.kini), 0)].reverse().map(cermin)));
  return (c.maju ??= urut([...geser(hari(jadwal.kemarin), -1, 0), ...geser(hari(jadwal.kini), 0), ...geser(hari(jadwal.besok), 1)]));
}

function mulaiDari(s: Sambungan[], m: number) {
  let a = 0;
  let b = s.length;
  while (a < b) {
    const t = (a + b) >> 1;
    if (s[t].pergi < m) a = t + 1;
    else b = t;
  }
  return a;
}

function pindai(
  s: Sambungan[],
  pindah: (kode: string) => Pindah[],
  asal: string,
  tujuan: string,
  mulai: number,
  maks = 0,
  batas = Infinity,
): Perjalanan | null {
  if (asal === tujuan) return null;
  const label = Array.from({ length: maks + 1 }, () => new Map<string, Label>());
  const dinaiki = label.map(() => new Map<number, Sambungan>());
  const turun = label.map(() => new Map<string, Label & { tiba: number }>());
  let sampai = Infinity;
  let lapisSampai = 0;
  const taruh = (n: number, ke: string, tiba: number, jeda: number, langkah: Langkah, lapis: number) => {
    const saat = ke === tujuan ? tiba : tiba + jeda;
    if (saat >= (label[n].get(ke)?.saat ?? Infinity)) return false;
    label[n].set(ke, { saat, langkah, lapis });
    if (ke === tujuan && saat < sampai) [sampai, lapisSampai] = [saat, n];
    return true;
  };
  const jalanDari = (n: number, dari: string, saat: number, jeda: number) => {
    for (const p of pindah(dari)) {
      const menit = Math.ceil(p.meter / METER_PER_MENIT);
      const ke = p.stasiun.kode;
      taruh(n, ke, saat + menit, jeda, { jenis: "jalan", dari, ke, meter: p.meter, menit }, n);
    }
  };
  label[0].set(asal, { saat: mulai, lapis: 0 });
  jalanDari(0, asal, mulai, 0);

  for (let i = mulaiDari(s, mulai); i < s.length; i++) {
    const c = s[i];
    if (c.pergi >= sampai || c.pergi > batas) break;
    for (let n = 0; n < Math.max(1, maks); n++) {
      let naik = dinaiki[n].get(c.id);
      if (!naik) {
        if ((label[n].get(c.dari)?.saat ?? Infinity) > c.pergi) continue;
        dinaiki[n].set(c.id, (naik = c));
      }
      const ke = Math.min(n + 1, maks);
      const langkah: Naik = { jenis: "naik", trip: c.trip, dari: naik.dari, ke: c.ke, pergi: naik.pergi, tiba: c.tiba, henti: c.i - naik.i + 1, hari: c.hari };
      taruh(ke, c.ke, c.tiba, GANTI_MENIT, langkah, n);
      if (c.tiba < (turun[ke].get(c.ke)?.tiba ?? Infinity)) {
        turun[ke].set(c.ke, { saat: c.tiba, tiba: c.tiba, langkah, lapis: n });
        jalanDari(ke, c.ke, c.tiba, GANTI_MENIT);
      }
    }
  }

  if (sampai === Infinity) return null;
  const langkah: Langkah[] = [];
  for (let kode = tujuan, n = lapisSampai; kode !== asal;) {
    const l = langkah[0]?.jenis === "jalan" ? turun[n].get(kode) : label[n].get(kode);
    if (!l?.langkah || langkah.length > 20) return null;
    langkah.unshift(l.langkah);
    kode = l.langkah.dari;
    n = l.lapis;
  }
  let jalan = 0;
  let pergi = mulai;
  for (const l of langkah) {
    if (l.jenis === "jalan") jalan += l.menit;
    else {
      pergi = l.pergi - jalan;
      break;
    }
  }
  return { langkah, pergi, tiba: sampai };
}

const balik = (p: Perjalanan): Perjalanan => ({
  langkah: [...p.langkah].reverse().map((l) => ({ ...l, dari: l.ke, ke: l.dari, ...(l.jenis === "naik" && { pergi: -l.tiba, tiba: -l.pergi }) })),
  pergi: -p.tiba,
  tiba: -p.pergi,
});

export const jumlahNaik = (p: Perjalanan) => p.langkah.filter((l) => l.jenis === "naik").length;

export function cariPerjalanan(
  jadwal: Jadwal,
  stasiunRute: StasiunRute,
  pindah: (kode: string) => Pindah[],
  asal: string,
  tujuan: string,
  saat: number,
  { tiba = false, sedikit = false }: Pilihan = {},
  banyak = 3,
) {
  const s = daftarSambungan(jadwal, stasiunRute, tiba);
  const [dariKode, keKode] = tiba ? [tujuan, asal] : [asal, tujuan];
  const mulai = tiba ? -saat : saat;
  const cari = (sejak: number, maks?: number, batas?: number) => pindai(s, pindah, dariKode, keKode, sejak, maks, batas);

  let maks = 0;
  const tercepat = sedikit ? cari(mulai) : null;
  if (tercepat)
    for (let n = 1; n <= jumlahNaik(tercepat) && !maks; n++) {
      const batas = tercepat.tiba + TUNGGU_LANGSUNG;
      const p = cari(mulai, n, batas);
      if (p && p.tiba <= batas) maks = n;
    }

  const hasil: Perjalanan[] = [];
  for (let dari = mulai; dari < mulai + SEHARI;) {
    const p = cari(dari, maks);
    if (!p || (tiba && p.tiba > Math.max(0, mulai + JENDELA_KEMARIN))) break;
    const lalu = hasil[hasil.length - 1];
    if (lalu && p.tiba <= lalu.tiba) hasil[hasil.length - 1] = p;
    else if (hasil.length === banyak) break;
    else hasil.push(p);
    if (!jumlahNaik(p)) break;
    dari = p.pergi + 1;
  }
  return tiba ? hasil.map(balik) : hasil;
}
