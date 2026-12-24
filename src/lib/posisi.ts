import { tx } from "./bahasa";
export type Stasiun = { kode: string; nama: string; lat: number; lng: number };
export type Trip = { no: string; rute: string; tujuan: string; jam: string[]; hari?: string };
export type Aktif = {
  no: string;
  rute: string;
  tujuan: string;
  lat: number;
  lng: number;
  berhenti: boolean;
  berikutnya: string;
  ke: number;
  tiba: string;
  maju: number;
  kmj: number;
  sisaM: number;
  berangkat: number;
  pintu: number;
  gas: number;
};

const BERHENTI_MENIT = 1;
const AKSELERASI = 0.2;

const jepit = (x: number) => Math.min(1, Math.max(0, x));

const menit = (j: string) => {
  const [h, m] = j.split(":").map(Number);
  return h * 60 + m;
};

export const menitDari = (d: Date) => {
  const w = new Date(d.getTime() + 7 * 3_600_000);
  return w.getUTCHours() * 60 + w.getUTCMinutes() + w.getUTCSeconds() / 60 + w.getUTCMilliseconds() / 60_000;
};

// hitung mundur: "Sekarang", "12 mnt", "2 j 5 mnt"
export const formatLagi = (m: number) => {
  if (m < 1) return tx("Sekarang");
  if (m < 60) return tx("{0} mnt", { 0: Math.floor(m) });
  const sisa = Math.floor(m % 60);
  return tx("{0} j{1}", { 0: Math.floor(m / 60), 1: sisa ? ` ${tx("{0} mnt", { 0: sisa })}` : "" });
};

export const jamDari = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;

const stasiunTerbalik = new WeakMap<Stasiun[], Stasiun[]>();
export const urutan = (t: { tujuan: string }, stasiun: Stasiun[]) => {
  if (t.tujuan !== stasiun[0].nama) return stasiun;
  let r = stasiunTerbalik.get(stasiun);
  if (!r) stasiunTerbalik.set(stasiun, (r = [...stasiun].reverse()));
  return r;
};

const waktuCache = new WeakMap<Trip, { m: number[]; henti: number[] }>();
function waktu(t: Trip) {
  let w = waktuCache.get(t);
  if (!w) {
    let tambah = 0;
    const m = t.jam.map((j, i) => {
      if (i > 0 && menit(j) < menit(t.jam[i - 1])) tambah = 1440;
      return menit(j) + tambah;
    });
    const akhir = m.length - 1;
    const henti = m.map((x, i) => (i === akhir ? 0 : i === 0 ? BERHENTI_MENIT : Math.min(BERHENTI_MENIT, (x - m[i - 1]) * 0.3)));
    waktuCache.set(t, (w = { m, henti }));
  }
  return w;
}
export const menitTrip = (t: Trip) => waktu(t).m;

export function gerak(t: number) {
  const a = AKSELERASI;
  const v = 1 / (1 - a);
  if (t < a) return (v * t * t) / (2 * a);
  if (t > 1 - a) return 1 - (v * (1 - t) ** 2) / (2 * a);
  return v * (t - a / 2);
}
function laju(t: number) {
  const a = AKSELERASI;
  const v = 1 / (1 - a);
  return t < a ? (v * t) / a : t > 1 - a ? (v * (1 - t)) / a : v;
}

export type Status = "berjalan" | "belum" | "selesai";

export const status = (t: Trip, stasiun: Stasiun[], now: number): Status =>
  posisi(t, stasiun, now) ? "berjalan" : now < menitTrip(t)[0] ? "belum" : "selesai";

export type Garis = [number, number][];
const DERAJAT = 111_320;
const panjangCache = new WeakMap<Garis, number[]>();
const balikCache = new WeakMap<Garis, Garis>();

function kumulatif(g: Garis) {
  let c = panjangCache.get(g);
  if (!c) {
    c = [0];
    for (let i = 1; i < g.length; i++) {
      const kx = Math.cos((g[i][1] * Math.PI) / 180);
      c.push(c[i - 1] + Math.hypot((g[i][0] - g[i - 1][0]) * kx, g[i][1] - g[i - 1][1]) * DERAJAT);
    }
    panjangCache.set(g, c);
  }
  return c;
}

function segmen(t: { tujuan: string }, stasiun: Stasiun[], rel: Garis[] | undefined, i: number): Garis {
  const balik = t.tujuan === stasiun[0].nama;
  const g = rel?.[balik ? stasiun.length - 2 - i : i];
  if (!g) {
    const s = urutan(t, stasiun);
    return [
      [s[i].lng, s[i].lat],
      [s[i + 1].lng, s[i + 1].lat],
    ];
  }
  if (!balik) return g;
  let r = balikCache.get(g);
  if (!r) balikCache.set(g, (r = [...g].reverse()));
  return r;
}

function titikPada(g: Garis, p: number): { titik: [number, number]; sebelum: number } {
  const c = kumulatif(g);
  const target = p * c[c.length - 1];
  let i = 1;
  while (i < c.length - 1 && c[i] < target) i++;
  const f = c[i] === c[i - 1] ? 0 : (target - c[i - 1]) / (c[i] - c[i - 1]);
  return {
    titik: [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * f, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * f],
    sebelum: i - 1,
  };
}

export function posisi(t: Trip, stasiun: Stasiun[], now: number, rel?: Garis[]): Aktif | null {
  const s = urutan(t, stasiun);
  const { m, henti } = waktu(t);
  const akhir = m.length - 1;

  for (const n of [now, now + 1440]) {
    for (let i = 0; i < akhir; i++) {
      if (n >= m[i] - henti[i] && n < m[i]) {
        const [lng, lat] = segmen(t, stasiun, rel, i)[0];
        return {
          no: t.no,
          rute: t.rute,
          tujuan: t.tujuan,
          lat,
          lng,
          berhenti: true,
          berikutnya: s[i].nama,
          ke: i,
          tiba: t.jam[i],
          maju: 0,
          kmj: 0,
          sisaM: 0,
          berangkat: m[i] - n,
          pintu: jepit((henti[i] - (m[i] - n) - 0.06) / 0.04) * jepit((m[i] - n - 0.12) / 0.04),
          gas: 0.15,
        };
      }
      const tiba = m[i + 1] - henti[i + 1];
      if (n >= m[i] && n < tiba) {
        const w = (n - m[i]) / (tiba - m[i]);
        const p = gerak(w);
        const g = segmen(t, stasiun, rel, i);
        const [lng, lat] = titikPada(g, p).titik;
        const panjang = kumulatif(g).at(-1)!;
        return {
          kmj: (laju(w) * panjang * 0.06) / (tiba - m[i]),
          sisaM: (1 - p) * panjang,
          berangkat: 0,
          pintu: 0,
          gas: w < AKSELERASI ? 1 : w > 1 - AKSELERASI ? 0.05 : 0.35,
          no: t.no,
          rute: t.rute,
          tujuan: t.tujuan,
          lat,
          lng,
          maju: p,
          berhenti: false,
          berikutnya: s[i + 1].nama,
          ke: i + 1,
          tiba: t.jam[i + 1],
        };
      }
    }
  }
  return null;
}

export const jejak = (k: Aktif, stasiun: Stasiun[], rel?: Garis[], panjang = 1500): Garis => {
  const j: Garis = [[k.lng, k.lat]];
  let tempuh = 0;
  const tambah = (titik: [number, number][]) => {
    for (const x of titik) {
      const a = j[j.length - 1];
      tempuh += Math.hypot((x[0] - a[0]) * Math.cos((x[1] * Math.PI) / 180), x[1] - a[1]) * DERAJAT;
      j.push(x);
    }
  };
  if (!k.berhenti) {
    const g = segmen(k, stasiun, rel, k.ke - 1);
    tambah(g.slice(0, titikPada(g, k.maju).sebelum + 1).reverse());
  }
  for (let i = (k.berhenti ? k.ke : k.ke - 1) - 1; i >= 0 && tempuh < panjang; i--) tambah([...segmen(k, stasiun, rel, i)].reverse().slice(1));
  if (j.length < 2) {
    const [, b] = segmen(k, stasiun, rel, 0);
    j.push([2 * k.lng - b[0], 2 * k.lat - b[1]]);
  }
  return j;
};

export const kedepan = (k: Aktif, stasiun: Stasiun[], rel?: Garis[]): Garis => {
  const j: Garis = [[k.lng, k.lat]];
  if (!k.berhenti) {
    const g = segmen(k, stasiun, rel, k.ke - 1);
    j.push(...g.slice(titikPada(g, k.maju).sebelum + 1));
  }
  for (let i = k.ke; i < stasiun.length - 1; i++) j.push(...segmen(k, stasiun, rel, i).slice(1));
  return j;
};

export const mungkinBerjalan = (t: Trip, now: number) => {
  const m = menitTrip(t);
  const a = m[0] - 2;
  const b = m[m.length - 1] + 2;
  return (now >= a && now <= b) || (now + 1440 >= a && now + 1440 <= b);
};

export const keretaAktif = (
  trips: Trip[],
  stasiunRute: (rute: string) => Stasiun[],
  now: number,
  relRute?: (rute: string) => Garis[] | undefined,
) => trips.filter((t) => mungkinBerjalan(t, now)).map((t) => posisi(t, stasiunRute(t.rute), now, relRute?.(t.rute))).filter((k): k is Aktif => k !== null);

const menuju = (m: number, now: number) => (((m - now) % 1440) + 1440) % 1440;

// Keberangkatan per stasiun, dibangun sekali per daftar perjalanan (ribuan perjalanan × puluhan stasiun).
const indeksCache = new WeakMap<Trip[], Map<string, [Trip, number][]>>();
function indeksStasiun(trips: Trip[], stasiunRute: (rute: string) => Stasiun[]) {
  let x = indeksCache.get(trips);
  if (!x) {
    x = new Map();
    for (const t of trips) {
      const s = urutan(t, stasiunRute(t.rute));
      for (let i = 0; i < t.jam.length - 1; i++) {
        const daftar = x.get(s[i].kode);
        if (daftar) daftar.push([t, i]);
        else x.set(s[i].kode, [[t, i]]);
      }
    }
    indeksCache.set(trips, x);
  }
  return x;
}

export type Keberangkatan = { trip: Trip; jam: string; lagi: number };

export function keberangkatan(trips: Trip[], stasiunRute: (rute: string) => Stasiun[], kode: string, now: number, batas = 6) {
  const hasil = (indeksStasiun(trips, stasiunRute).get(kode) ?? []).map(([t, i]): Keberangkatan => ({ trip: t, jam: t.jam[i], lagi: menuju(menitTrip(t)[i], now) }));
  return hasil.sort((a, b) => a.lagi - b.lagi).slice(0, batas);
}

export function sisaMenit(t: Trip, now: number) {
  const m = menitTrip(t);
  const n = [now, now + 1440].find((x) => x >= m[0] - BERHENTI_MENIT && x < m[m.length - 1]);
  return n === undefined ? null : m[m.length - 1] - n;
}

export function intervalMenit(trips: Trip[], rute: string): number | null {
  const arah = new Map<string, number[]>();
  for (const t of trips) {
    if (t.rute !== rute) continue;
    arah.set(t.tujuan, [...(arah.get(t.tujuan) ?? []), menitTrip(t)[0] % 1440]);
  }
  const selisih: number[] = [];
  for (const jam of arah.values()) {
    jam.sort((a, b) => a - b);
    for (let i = 1; i < jam.length; i++) if (jam[i] > jam[i - 1]) selisih.push(jam[i] - jam[i - 1]);
  }
  if (!selisih.length) return null;
  selisih.sort((a, b) => a - b);
  return selisih[Math.floor(selisih.length / 2)];
}

export function frekuensiJam(trips: Trip[]): number[] {
  const hitung = Array<number>(24).fill(0);
  for (const t of trips) hitung[Math.floor((menitTrip(t)[0] % 1440) / 60)]++;
  return hitung;
}
