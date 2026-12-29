import { menitTrip, urutan, type Stasiun, type Trip } from "./posisi";

export type Pindah = { stasiun: Stasiun; meter: number };
export type Naik = { jenis: "naik"; trip: Trip; dari: string; ke: string; pergi: number; tiba: number; henti: number };
export type Jalan = { jenis: "jalan"; dari: string; ke: string; meter: number; menit: number };
export type Langkah = Naik | Jalan;
export type Perjalanan = { langkah: Langkah[]; pergi: number; tiba: number };

type Sambungan = { dari: string; ke: string; pergi: number; tiba: number; trip: Trip; id: number; i: number };

const GANTI_MENIT = 3;
const METER_PER_MENIT = 75;
const SEHARI = 1440;

const cache = new WeakMap<Trip[], Sambungan[]>();
function daftarSambungan(trips: Trip[], stasiunRute: (rute: string) => Stasiun[]) {
  let hasil = cache.get(trips);
  if (hasil) return hasil;
  hasil = [];
  let id = 0;
  for (const trip of trips) {
    const s = urutan(trip, stasiunRute(trip.rute));
    const m = menitTrip(trip);
    const geser = [0, ...(m[m.length - 1] >= SEHARI ? [-SEHARI] : []), ...(m[0] < SEHARI / 2 ? [SEHARI] : [])];
    for (const g of geser) {
      id++;
      for (let i = 0; i + 1 < s.length; i++) hasil.push({ dari: s[i].kode, ke: s[i + 1].kode, pergi: m[i] + g, tiba: m[i + 1] + g, trip, id, i });
    }
  }
  hasil.sort((a, b) => a.pergi - b.pergi || a.tiba - b.tiba);
  cache.set(trips, hasil);
  return hasil;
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

function pindai(s: Sambungan[], pindah: (kode: string) => Pindah[], asal: string, tujuan: string, mulai: number): Perjalanan | null {
  const tiba = new Map<string, number>([[asal, mulai]]);
  const jejak = new Map<string, Langkah>();
  const dinaiki = new Map<number, Sambungan>();
  const jalanDari = (dari: string, saat: number) => {
    for (const p of pindah(dari)) {
      const menit = Math.ceil(p.meter / METER_PER_MENIT);
      const ke = p.stasiun.kode;
      if (saat + menit >= (tiba.get(ke) ?? Infinity)) continue;
      tiba.set(ke, saat + menit);
      jejak.set(ke, { jenis: "jalan", dari, ke, meter: p.meter, menit });
    }
  };
  jalanDari(asal, mulai);

  for (let i = mulaiDari(s, mulai); i < s.length; i++) {
    const c = s[i];
    if (c.pergi >= (tiba.get(tujuan) ?? Infinity)) break;
    let naik = dinaiki.get(c.id);
    if (!naik) {
      const t = tiba.get(c.dari);
      if (t === undefined || t + (jejak.get(c.dari)?.jenis === "naik" ? GANTI_MENIT : 0) > c.pergi) continue;
      dinaiki.set(c.id, (naik = c));
    }
    if (c.tiba >= (tiba.get(c.ke) ?? Infinity)) continue;
    tiba.set(c.ke, c.tiba);
    jejak.set(c.ke, { jenis: "naik", trip: c.trip, dari: naik.dari, ke: c.ke, pergi: naik.pergi, tiba: c.tiba, henti: c.i - naik.i + 1 });
    jalanDari(c.ke, c.tiba);
  }

  const sampai = tiba.get(tujuan);
  if (sampai === undefined || asal === tujuan) return null;
  const langkah: Langkah[] = [];
  for (let k = tujuan; k !== asal;) {
    const l = jejak.get(k);
    if (!l || langkah.length > 20) return null;
    langkah.unshift(l);
    k = l.dari;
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

export function cariPerjalanan(
  trips: Trip[],
  stasiunRute: (rute: string) => Stasiun[],
  pindah: (kode: string) => Pindah[],
  asal: string,
  tujuan: string,
  mulai: number,
  banyak = 3,
) {
  const s = daftarSambungan(trips, stasiunRute);
  const hasil: Perjalanan[] = [];
  for (let dari = mulai; dari < mulai + SEHARI;) {
    const p = pindai(s, pindah, asal, tujuan, dari);
    if (!p) break;
    const lalu = hasil[hasil.length - 1];
    if (lalu && p.tiba <= lalu.tiba) hasil[hasil.length - 1] = p;
    else if (hasil.length === banyak) break;
    else hasil.push(p);
    if (!p.langkah.some((l) => l.jenis === "naik")) break;
    dari = p.pergi + 1;
  }
  return hasil;
}
