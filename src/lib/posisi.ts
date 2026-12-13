export type Stasiun = { kode: string; nama: string; lat: number; lng: number };
export type Trip = { no: string; rute: string; tujuan: string; jam: string[]; hari?: string };
export type Aktif = {
  no: string;
  rute: string;
  tujuan: string;
  lat: number;
  lng: number;
  berhenti: boolean; // sedang berhenti di stasiun `berikutnya`
  berikutnya: string; // stasiun tempat berhenti, atau stasiun yang dituju
  ke: number; // indeks stasiun `berikutnya` dalam urutan perjalanan
  tiba: string; // jam jadwal di stasiun `berikutnya`
  maju: number; // fraksi jarak (0..1) yang sudah ditempuh pada segmen sekarang
};

const BERHENTI_MENIT = 1; // lama berhenti sebelum jam berangkat di tiap stasiun
const AKSELERASI = 0.2; // fraksi waktu tempuh untuk mempercepat dan untuk mengerem

const menit = (j: string) => {
  const [h, m] = j.split(":").map(Number);
  return h * 60 + m;
};

// menit sejak 00:00 WIB (UTC+7), apa pun zona waktu perangkat; jadwal semuanya dalam WIB
export const menitDari = (d: Date) => {
  const w = new Date(d.getTime() + 7 * 3_600_000);
  return w.getUTCHours() * 60 + w.getUTCMinutes() + w.getUTCSeconds() / 60 + w.getUTCMilliseconds() / 60_000;
};

// "05:07" dari menit
export const jamDari = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;

// Fungsi di bawah dipanggil tiap frame animasi untuk semua trip, jadi hasil yang tetap di-cache per trip /
// per daftar stasiun. Array hasil cache dipakai bersama: jangan diubah.

// stasiun di JSON urut dari Yogyakarta; trip yang menuju stasiun pertama berjalan terbalik
const stasiunTerbalik = new WeakMap<Stasiun[], Stasiun[]>();
export const urutan = (t: { tujuan: string }, stasiun: Stasiun[]) => {
  if (t.tujuan !== stasiun[0].nama) return stasiun;
  let r = stasiunTerbalik.get(stasiun);
  if (!r) stasiunTerbalik.set(stasiun, (r = [...stasiun].reverse()));
  return r;
};

// jam tiap stasiun dalam menit (jam yang mundur = lewat tengah malam: mulai titik itu +24 jam)
// & lama berhenti tiap stasiun (terminal tujuan 0, segmen pendek dibatasi 30% waktu tempuhnya)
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

// Profil kecepatan trapesium: waktu 0..1 -> jarak 0..1 (mempercepat, melaju rata, mengerem)
export function gerak(t: number) {
  const a = AKSELERASI;
  const v = 1 / (1 - a);
  if (t < a) return (v * t * t) / (2 * a);
  if (t > 1 - a) return 1 - (v * (1 - t) ** 2) / (2 * a);
  return v * (t - a / 2);
}

export type Status = "berjalan" | "belum" | "selesai";

export const status = (t: Trip, stasiun: Stasiun[], now: number): Status =>
  posisi(t, stasiun, now) ? "berjalan" : now < menitTrip(t)[0] ? "belum" : "selesai";

// Geometri rel: rel[i] = garis [lng, lat] dari stasiun[i] ke stasiun[i+1] (urutan JSON). Tanpa rel: garis lurus.
export type Garis = [number, number][];
const DERAJAT = 111_320;
const panjangCache = new WeakMap<Garis, number[]>();
const balikCache = new WeakMap<Garis, Garis>();

// jarak kumulatif (meter) tiap titik garis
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

// segmen ke-i dalam urutan perjalanan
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

// titik pada fraksi jarak p (0..1) sepanjang garis, plus indeks titik terakhir sebelum posisi itu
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

// Jam di jadwal = jam berangkat (terakhir = jam tiba). Kereta tiba BERHENTI_MENIT lebih awal dan menunggu.
export function posisi(t: Trip, stasiun: Stasiun[], now: number, rel?: Garis[]): Aktif | null {
  const s = urutan(t, stasiun);
  const { m, henti } = waktu(t);
  const akhir = m.length - 1;

  // sesudah 00:00, now + 1440 mencocokkan trip kemarin yang masih berjalan
  for (const n of [now, now + 1440]) {
    for (let i = 0; i < akhir; i++) {
      if (n >= m[i] - henti[i] && n < m[i]) {
        return { no: t.no, rute: t.rute, tujuan: t.tujuan, lat: s[i].lat, lng: s[i].lng, berhenti: true, berikutnya: s[i].nama, ke: i, tiba: t.jam[i], maju: 0 };
      }
      const tiba = m[i + 1] - henti[i + 1];
      if (n >= m[i] && n < tiba) {
        const p = gerak((n - m[i]) / (tiba - m[i]));
        const [lng, lat] = titikPada(segmen(t, stasiun, rel, i), p).titik;
        return {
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

// Jalur yang sudah dilewati, mulai dari kepala kereta lalu mundur menyusuri rel (≥ `panjang` meter);
// dipakai agar gerbong 3D ikut menikung. `panjang` harus ≥ panjang rangkaian 3D.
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
  // segmen yang sedang dilalui: titik-titik sebelum kepala
  if (!k.berhenti) {
    const g = segmen(k, stasiun, rel, k.ke - 1);
    tambah(g.slice(0, titikPada(g, k.maju).sebelum + 1).reverse());
  }
  // segmen-segmen sebelumnya, mundur
  for (let i = (k.berhenti ? k.ke : k.ke - 1) - 1; i >= 0 && tempuh < panjang; i--) tambah([...segmen(k, stasiun, rel, i)].reverse().slice(1));
  // masih di stasiun asal: titik bantu di belakangnya (berlawanan arah perjalanan) supaya arah tetap benar
  if (j.length < 2) {
    const [, b] = segmen(k, stasiun, rel, 0);
    j.push([2 * k.lng - b[0], 2 * k.lat - b[1]]);
  }
  return j;
};

// stasiunRute / relRute: daftar stasiun & geometri rel milik rute trip
// trip yang bisa sedang berjalan pada `now` (menit): cukup jendela waktunya, posisi tidak perlu dihitung untuk yang lain
const mungkinBerjalan = (t: Trip, now: number) => {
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

// kemunculan berikutnya dari jam jadwal `m` (menit, bisa ≥ 1440 untuk bagian trip lewat tengah malam), dalam menit dari `now`
const menuju = (m: number, now: number) => Math.min(...[m - 1440, m, m + 1440].filter((x) => x >= now)) - now;

export type Keberangkatan = { trip: Trip; jam: string; lagi: number };

// Keberangkatan berikutnya dari stasiun `kode` (semua rute), urut paling dekat; stasiun tujuan akhir tidak dihitung
export function keberangkatan(trips: Trip[], stasiunRute: (rute: string) => Stasiun[], kode: string, now: number, batas = 6) {
  const hasil: Keberangkatan[] = [];
  for (const t of trips) {
    const i = urutan(t, stasiunRute(t.rute)).findIndex((s) => s.kode === kode);
    if (i < 0 || i === t.jam.length - 1) continue;
    hasil.push({ trip: t, jam: t.jam[i], lagi: menuju(menitTrip(t)[i], now) });
  }
  return hasil.sort((a, b) => a.lagi - b.lagi).slice(0, batas);
}

// Menit tersisa sampai tiba di tujuan akhir untuk perjalanan yang sedang berlangsung (termasuk menunggu di asal); null bila tidak
export function sisaMenit(t: Trip, now: number) {
  const m = menitTrip(t);
  const n = [now, now + 1440].find((x) => x >= m[0] - BERHENTI_MENIT && x < m[m.length - 1]);
  return n === undefined ? null : m[m.length - 1] - n;
}

// median selisih jam berangkat antar kereta satu rute, dihitung per arah; null bila belum ada dua keberangkatan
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

// jumlah keberangkatan dari titik awal per jam (indeks 0 = 00:00–00:59)
export function frekuensiJam(trips: Trip[]): number[] {
  const hitung = Array<number>(24).fill(0);
  for (const t of trips) hitung[Math.floor((menitTrip(t)[0] % 1440) / 60)]++;
  return hitung;
}
