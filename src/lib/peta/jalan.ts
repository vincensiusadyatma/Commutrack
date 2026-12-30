import type { Pilihan } from "@/components/Peta";
import { JARAK_GERBONG, type Pose } from "@/lib/gerbong";
import type { Denah, Pemain, Peron } from "@/lib/model3d";
import type { Aktif } from "@/lib/posisi";
import { BELOK_DI, bentukDi, PAGAR_SEBERANG, tataDi, TENGAH_PULAU } from "@/lib/sepur";

type Titik = { lng: number; lat: number };
type Rangka = Titik & { arah: number };
type Xy = { x: number; y: number };
type Tujuan = { jenis: "naik" | "turun" | "duduk"; no: string; urut: number; titik: [number, number][]; kursi: number; sisa: number };
type Tumpangan = Pilihan & { urut: number };
export type KeretaDekat = { k: Aktif; gerbong: Pose[] };
export type Dunia = {
  peron: Peron[];
  kereta: KeretaDekat[];
  denah: (p: Pose) => Denah;
  penumpang: (p: Pose) => (Xy & { kursi?: number })[];
  warga: (nama: string) => Xy[];
};
export type StatusJalan = { naik: Tumpangan | null; pintu: Tumpangan | null; kursi: "duduk" | "berdiri" | null };
export type Pejalan = Titik & {
  x: number;
  y: number;
  z: number;
  hadap: number;
  pandang: number;
  tunduk: number;
  jarak: { luar: number; dalam: number };
  lengan: number;
  pinggang: number;
  susul: [number, number, number];
  maju: number;
  samping: number;
  lari: boolean;
  putar: number;
  laju: number;
  langkah: number;
  bebas: number;
  gelap: number;
  naik: Tumpangan | null;
  gerbong: Pose | null;
  berbalik: boolean;
  duduk: { kursi: number; t: number; bangun: boolean; dari: [number, number, number] } | null;
  tuju: Tujuan | null;
};

export const DIAM: StatusJalan = { naik: null, pintu: null, kursi: null };
const M_PER_DERAJAT = 111_320;
const LAJU = { jalan: 1.75, lari: 4.8, dalam: 1.3, bergegas: 2.2 };
const JARI = 0.24;
const JARI_DALAM = 0.19;
const TINGGI_PERON = 0.9;
const UJUNG_PERON = 80;
const LANDAI = 4.5;
const JARAK_TEPI = 0.2;
const AWAL_PERON = 2.45;
const JANGKAU_STASIUN = 150;
const JANGKAU_PINTU = 16;
const JANGKAU_AMBANG = 3;
const JANGKAU_KURSI = 3.4;
const LORONG_KURSI = 0.3;
const LEWAT_TIANG = 0.35;
const RUANG_LUTUT = 0.4;
const LAMA_DUDUK = 0.75;
const TUNDUK = [-0.75, 0.7] as const;
const TUNDUK_BIASA = { luar: 0.17, dalam: 0.05 };
const JARAK_BIASA = { luar: 3.6, dalam: 2.1 };
const JARAK_MAKS = { luar: 7, dalam: 2.6 };
const ORANG_PERTAMA = 0.55;
const BADAN_TAMPAK = 0.62;
const LEHER = 1.1;
const JEDA_IKUT = 1.1;
const PUTAR_SAMPING = 0.9;
const PUTAR_BADAN = 7.5;
const LAJU_PUTAR = 0.42;
const TINGGI_MATA = { berdiri: 1.58, duduk: 1.17 };
const TINGGI_POROS = { berdiri: 1.44, duduk: 1 };

const jepit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const halus = (t: number) => t * t * (3 - 2 * t);
const susut = (laju: number, dt: number) => 1 - Math.exp(-laju * dt);
const beda = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const tanda = (x: number) => (x < 0 ? -1 : 1);
const perBujur = (lat: number) => M_PER_DERAJAT * Math.cos((lat * Math.PI) / 180);
const titikDari = ([lng, lat]: [number, number]): Titik => ({ lng, lat });

export function keLokal(r: Rangka, { lng, lat }: Titik): [number, number] {
  const dx = (lng - r.lng) * perBujur(r.lat);
  const dy = (lat - r.lat) * M_PER_DERAJAT;
  const [c, s] = [Math.cos(r.arah), Math.sin(r.arah)];
  return [dx * c + dy * s, dy * c - dx * s];
}
export function keDunia(r: Rangka, x: number, y: number): [number, number] {
  const [c, s] = [Math.cos(r.arah), Math.sin(r.arah)];
  return [r.lng + (x * c - y * s) / perBujur(r.lat), r.lat + (x * s + y * c) / M_PER_DERAJAT];
}
const panjangSiklus = (laju: number) => {
  const lari = halus(jepit((laju - 2.5) / 0.8, 0, 1));
  return Math.max(0.35, 1.18 * Math.sqrt(laju)) * (1 - lari) + (0.62 * laju + 0.3) * lari;
};
const jarakKe = (r: Titik, j: Titik) => Math.hypot((r.lng - j.lng) * perBujur(j.lat), (r.lat - j.lat) * M_PER_DERAJAT);
const terdekat = (peron: Peron[], j: Titik) => peron.reduce((a, b) => (jarakKe(b, j) < jarakKe(a, j) ? b : a));

type Balok = [number, number, number, number, number];
type Halangan = { balok: Balok[]; bulat: [number, number, number][] };
const PERABOT: Balok[] = [
  ...[-48, -36, -24, -12, 0, 12, 24, 36, 48].map((x): Balok => [x - 1.17, x + 1.17, 4.42, 4.95, 1.8]),
  ...[-21, 27].map((x): Balok => [x - 0.18, x + 1.02, 4.64, 5, 1.6]),
  ...[-34, 45].map((x): Balok => [x - 0.97, x + 0.97, 4.86, 5.03, 3.1]),
  [31.5, 33.62, 4.3, 5.05, 2.8],
  [13.84, 16.56, 4, 5.05, 3.2],
  [-16.46, -13.94, 4.47, 5.05, 2.5],
  [-28.62, -26.38, 4.87, 5, 3.05],
  [6, 79, 5.1, 5.6, 2],
  [-79, -6, 5.1, 5.6, 2],
];
const TANGGA: Balok = [66, 73.6, 3.2, 5, 4];
const GEDUNG: Record<"besar" | "kecil", Balok[]> = {
  besar: [
    [-32.3, 32.3, -19.3, -7, 7.5],
    [-7, 7, -20.3, -19, 7.5],
  ],
  kecil: [
    [-9.6, 9.6, -12.5, -7.1, 4.5],
    [-2.9, 2.9, -13.4, -12, 6],
  ],
};
const PERABOT_PULAU: Balok[] = [
  ...[-48, -36, -24, -12, 0, 12, 24, 36, 48].map((x): Balok => [x - 1.17, x + 1.17, TENGAH_PULAU - 0.27, TENGAH_PULAU + 0.25, 1.8]),
  ...[-21, 27].map((x): Balok => [x - 0.18, x + 1.02, TENGAH_PULAU - 0.18, TENGAH_PULAU + 0.18, 1.6]),
  ...[-75, 75].map((x): Balok => [x - 1.6, x + 1.6, TENGAH_PULAU - 0.05, TENGAH_PULAU + 0.05, 3.4]),
];
const duaSisi = (b: Balok[]) => [...b, ...b.map(([a, c, y0, y1, t]): Balok => [a, c, -y1, -y0, t])];
const susunHalangan = (jenis: "modern" | "besar" | "kecil"): Halangan => ({
  balok: [...duaSisi(jenis === "besar" ? [...PERABOT, TANGGA] : PERABOT), ...(jenis === "modern" ? [] : GEDUNG[jenis])],
  bulat: [
    ...[-51.5, -9, 9, 51.5].map((x) => [x, 4.8, 0.32]),
    ...(jenis === "modern" ? [] : Array.from({ length: 10 }, (_, i) => [-54 + 12 * i, 3.97, 0.17])),
  ].flatMap(([x, y, r]): [number, number, number][] => [
    [x, y, r],
    [x, -y, r],
  ]),
});
const HALANGAN = { modern: susunHalangan("modern"), besar: susunHalangan("besar"), kecil: susunHalangan("kecil") };
const halanganJawa = new Map<string, Halangan>();
function susunHalanganJawa(p: Peron): Halangan {
  const { sisi, pulau, geser } = tataDi(p);
  const b = bentukDi(p);
  const kolom = Array.from({ length: 10 }, (_, i) => -54 + 12 * i);
  return {
    balok: [
      ...sisi.flatMap(([s, g]) => PERABOT.map(([x0, x1, y0, y1, t]): Balok => (s > 0 ? [x0, x1, y0 + g, y1 + g, t] : [x0, x1, -y1 - g, -y0 - g, t]))),
      ...(pulau ? [...duaSisi(PERABOT_PULAU), [-84, 84, PAGAR_SEBERANG, PAGAR_SEBERANG + 0.24, 1.95] as Balok] : []),
      ...(b ? [[-b.x, b.x, b.muka - geser, -7 - geser, 7] as Balok] : []),
    ],
    bulat: [
      ...sisi.flatMap(([s, g]) => [
        ...[-51.5, -9, 9, 51.5].map((x): [number, number, number] => [x, s * (4.8 + g), 0.32]),
        ...kolom.map((x): [number, number, number] => [x, s * (3.97 + g), 0.17]),
      ]),
      ...(pulau
        ? [-TENGAH_PULAU, TENGAH_PULAU].flatMap((y) => [
            ...kolom.map((x): [number, number, number] => [x, y, 0.17]),
            ...[-68, -62, 62, 68].map((x): [number, number, number] => [x, y, 0.32]),
          ])
        : []),
      ...(b ? b.tiang.flatMap(([x, y, r]) => [-x, x].map((u): [number, number, number] => [u, y - geser, r])) : []),
    ],
  };
}
const halanganDi = (p: Peron) => {
  if (!p.jawa) return HALANGAN[p.modern ? "modern" : p.besar ? "besar" : "kecil"];
  const kunci = p.jawa.kode;
  let h = halanganJawa.get(kunci);
  if (!h) halanganJawa.set(kunci, (h = susunHalanganJawa(p)));
  return h;
};
const pintuGedung = (p: Peron): [number, number] | null => {
  const b = bentukDi(p);
  if (b) return [b.muka - tataDi(p).geser, -7 - tataDi(p).geser];
  return p.modern || p.jawa ? null : p.besar ? [-20.3, -7] : [-13.4, -7.1];
};
const diPeron = (p: Peron, y: number, lebih = 0) => tataDi(p).peron.some(([a, b]) => y >= a - lebih && y <= b + lebih);
const diCelah = (p: Peron, y: number) => tataDi(p).celah.some(([a, b]) => y > a + JARAK_TEPI && y < b - JARAK_TEPI);
export function jalurKereta(p: Peron, rute: string, dari: Titik | undefined, ke: Titik | undefined) {
  if (!p.jawa || (!dari && !ke)) return null;
  const maju = ke ? keLokal(p, ke)[0] > 0 : keLokal(p, dari!)[0] < 0;
  if (p.jawa.sepur === 2) return maju ? 1 : 2;
  const belok = BELOK_DI[rute]?.includes(p.jawa.kode);
  return maju ? (belok ? 1 : 2) : belok ? 4 : 3;
}
const adaPeron = (peron: Peron[], g: Pose, sisi: number) => {
  const p = terdekat(peron, g);
  return diPeron(p, keLokal(p, titikDari(keDunia(g, 0, sisi * 2.6)))[1]);
};
const sisiPeron = (peron: Peron[], g: Pose, sisi: number) => (!adaPeron(peron, g, sisi) && adaPeron(peron, g, -sisi) ? -sisi : sisi);

export function lantai(p: Peron, x: number, y: number) {
  const ax = Math.abs(x);
  if (diPeron(p, y)) return TINGGI_PERON * jepit((UJUNG_PERON + LANDAI - ax) / LANDAI, 0, 1);
  if (p.jawa) {
    const b = bentukDi(p);
    const v = y + tataDi(p).geser;
    if (!b || v > -5) return 0;
    if (ax <= b.x && v >= -7.05) return TINGGI_PERON;
    return ax <= b.portal + 1 && v >= b.muka - b.teras ? 0.3 : 0;
  }
  if (p.modern || y > -5) return 0;
  if (!p.besar) return ax <= 10.2 && y >= -12.9 ? TINGGI_PERON : ax <= 3.4 ? TINGGI_PERON * jepit((y + 15.2) / 2.3, 0, 1) : 0;
  if (ax <= 20 && y >= -7) return TINGGI_PERON;
  if (ax <= 32.3 && y >= -20.3) return 0.6;
  return ax <= 6 ? 0.6 * jepit((y + 22) / 1.7, 0, 1) : 0;
}

const tolakBalok = (o: Xy, [x0, x1, y0, y1]: readonly number[], r: number) => {
  const [qx, qy] = [jepit(o.x, x0, x1), jepit(o.y, y0, y1)];
  const [dx, dy] = [o.x - qx, o.y - qy];
  const d = Math.hypot(dx, dy);
  if (d >= r) return;
  if (d > 1e-6) {
    o.x = qx + (dx / d) * r;
    o.y = qy + (dy / d) * r;
    return;
  }
  const m = Math.min(o.x - x0, x1 - o.x, o.y - y0, y1 - o.y);
  if (m === o.x - x0) o.x = x0 - r;
  else if (m === x1 - o.x) o.x = x1 + r;
  else if (m === o.y - y0) o.y = y0 - r;
  else o.y = y1 + r;
};
const tolakBulat = (o: Xy, x: number, y: number, r: number) => {
  const [dx, dy] = [o.x - x, o.y - y];
  const d = Math.hypot(dx, dy);
  if (d >= r) return;
  if (d < 1e-6) {
    o.x = x + r;
    return;
  }
  o.x = x + (dx * r) / d;
  o.y = y + (dy * r) / d;
};

export function pejalanDi(peron: Peron[], stasiun: Titik, berikut?: Titik): Pejalan {
  const p = terdekat(peron, stasiun);
  const mundur = Boolean(berikut && keLokal(p, berikut)[0] < 0);
  const { jawa } = p;
  const geser = jawa ? tataDi({ jawa: { ...jawa, sepur: 2 } }).geser : 0;
  const [lng, lat] = keDunia(p, 0, (jawa && mundur ? 1 : -1) * (AWAL_PERON + geser));
  const arah = p.arah + (mundur ? 0 : Math.PI);
  return {
    lng,
    lat,
    x: 0,
    y: 0,
    z: TINGGI_PERON,
    hadap: arah,
    pandang: arah,
    tunduk: TUNDUK_BIASA.luar,
    jarak: { ...JARAK_BIASA },
    lengan: JARAK_BIASA.luar,
    pinggang: TINGGI_POROS.berdiri,
    susul: [0, 0, 0],
    maju: 0,
    samping: 0,
    lari: false,
    putar: 0,
    laju: 0,
    langkah: 0,
    bebas: 0,
    gelap: 0,
    naik: null,
    gerbong: null,
    berbalik: false,
    duduk: null,
    tuju: null,
  };
}

export function tengok(j: Pejalan, kanan: number, bawah: number) {
  j.pandang -= kanan;
  j.tunduk = jepit(j.tunduk + bawah, ...TUNDUK);
  j.bebas = JEDA_IKUT;
}
export function dekatkan(j: Pejalan, kali: number) {
  const ruang = j.naik ? "dalam" : "luar";
  const baru = (j.jarak[ruang] || (kali > 1 ? 1 : 0)) * kali;
  j.jarak[ruang] = baru < 0.95 ? 0 : Math.min(JARAK_MAKS[ruang], baru);
}
export function gantiSudut(j: Pejalan) {
  const pertama = (j.naik ? j.jarak.dalam : j.jarak.luar) === 0;
  j.jarak = pertama ? { ...JARAK_BIASA } : { luar: 0, dalam: 0 };
}

const pintuTerdekat = (d: Denah, x: number) => d.pintu.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
const terbuka = (k: Aktif) => k.berhenti && k.pintu > 0.55;
const milik = (kereta: KeretaDekat[], no: string) => kereta.find((x) => x.k.no === no);

type Tawaran = Tumpangan & { pintu: number; sisi: number };
function tawaranNaik(j: Titik, { kereta, denah }: Pick<Dunia, "kereta" | "denah">): Tawaran | null {
  let batas = JANGKAU_PINTU;
  let hasil: Tawaran | null = null;
  for (const { k, gerbong } of kereta) {
    if (!terbuka(k) || k.akhir) continue;
    for (const g of gerbong) {
      const [x, y] = keLokal(g, j);
      const c = pintuTerdekat(denah(g), x);
      const jarak = Math.hypot(x - c, y);
      if (jarak >= batas) continue;
      batas = jarak;
      hasil = { no: k.no, rute: k.rute, tujuan: k.tujuan, urut: g.urut, pintu: c, sisi: tanda(y) };
    }
  }
  return hasil;
}

const depanKursi = (d: Denah, { x, y }: Xy): [number, number] => (d.lintang ? [x, tanda(y) * 0.08] : [x, tanda(y) * (d.yw - 0.86)]);
function kursiKosong(j: Pejalan, g: Pose, w: Dunia) {
  const d = w.denah(g);
  const orang = w.penumpang(g);
  const terisi = new Set(orang.map((o) => o.kursi));
  const berdiri = orang.filter((o) => o.kursi === undefined);
  let batas = JANGKAU_KURSI;
  let hasil = -1;
  d.kursi.forEach((k, i) => {
    const jarak = Math.hypot(k.x - j.x, k.y - j.y);
    if (jarak >= batas || terisi.has(i)) return;
    const [x, y] = depanKursi(d, k);
    if (!berdiri.some((o) => Math.hypot(o.x - x, o.y - y) < RUANG_LUTUT)) [batas, hasil] = [jarak, i];
  });
  return hasil;
}

export function mulaiNaik(j: Pejalan, w: Dunia) {
  const t = j.naik ? null : tawaranNaik(j, w);
  const g = t && milik(w.kereta, t.no)?.gerbong[t.urut];
  if (!t || !g) return;
  const d = w.denah(g);
  j.tuju = {
    jenis: "naik",
    no: t.no,
    urut: t.urut,
    titik: [
      [t.pintu, t.sisi * (d.hw + 0.75)],
      [t.pintu, t.sisi * (d.yw - 0.5)],
      [t.pintu + (d.tiang.length ? 0.45 : 0), 0.05],
      [t.pintu - tanda(t.pintu) * 1.7, 0.02],
    ],
    kursi: -1,
    sisa: 10,
  };
}
export function mulaiTurun(j: Pejalan, w: Dunia) {
  const { naik, gerbong: g } = j;
  if (!naik || !g) return;
  const d = w.denah(g);
  const c = pintuTerdekat(d, j.x);
  const s = sisiPeron(w.peron, g, Math.abs(j.y) > 0.25 ? tanda(j.y) : tanda(Math.sin(j.pandang)));
  if (j.duduk) j.duduk.bangun = true;
  const lorong = s * (d.tiang.length ? LEWAT_TIANG : 0);
  const lewat: [number, number][] =
    Math.abs(c - j.x) > 0.6
      ? [
          [jepit(j.x, d.xa + 0.6, d.xb - 0.6), lorong],
          [c - tanda(c - j.x) * 0.3, lorong],
        ]
      : [];
  j.tuju = {
    jenis: "turun",
    no: naik.no,
    urut: naik.urut,
    titik: [...lewat, [c, s * (d.yw - 0.5)], [c, s * (d.hw + 1)]],
    kursi: -1,
    sisa: 10,
  };
}
export function gantiDuduk(j: Pejalan, w: Dunia) {
  const { naik, gerbong: g } = j;
  if (!naik || !g) return;
  if (j.duduk) {
    j.duduk.bangun = true;
    return;
  }
  const kursi = kursiKosong(j, g, w);
  if (kursi < 0) return;
  const d = w.denah(g);
  const depan = depanKursi(d, d.kursi[kursi]);
  const jauh = depan[0] - j.x;
  const lewat: [number, number][] = d.lintang || Math.abs(jauh) < 1.1 ? [] : [[depan[0] - tanda(jauh) * 0.6, tanda(depan[1]) * LORONG_KURSI]];
  j.tuju = { jenis: "duduk", no: naik.no, urut: naik.urut, titik: [...lewat, depan], kursi, sisa: 6 };
}

function kemudi(j: Pejalan, dt: number, haluan: Xy | null) {
  const tekan = haluan ? 1 : Math.min(1, Math.hypot(j.maju, j.samping));
  const cepat = j.lari && !haluan;
  const batas = j.naik ? (cepat ? LAJU.bergegas : LAJU.dalam) : cepat ? LAJU.lari : LAJU.jalan;
  j.laju += (tekan * batas - j.laju) * susut(tekan ? 6 : 9, dt);
  if (!tekan && j.laju < 0.05) j.laju = 0;
  if (haluan) j.laju = Math.min(j.laju, batas * Math.max(0.1, Math.cos(beda(Math.atan2(haluan.y, haluan.x), j.hadap))));
  if (tekan) {
    const arah = haluan ? Math.atan2(haluan.y, haluan.x) : j.pandang - Math.atan2(j.samping, j.maju);
    j.hadap += jepit(beda(arah, j.hadap) * susut(11, dt), -PUTAR_BADAN * dt, PUTAR_BADAN * dt);
    j.berbalik = false;
  } else if (!j.laju) {
    const sisa = beda(j.pandang, j.hadap);
    j.berbalik = Math.abs(sisa) > (j.berbalik ? 0.1 : 1.15);
    if (j.berbalik) j.hadap += jepit(sisa * susut(6, dt), -2.6 * dt, 2.6 * dt);
  }
  j.langkah += ((j.laju || (j.berbalik ? LAJU_PUTAR : 0)) * dt) / panjangSiklus(j.laju || LAJU_PUTAR);
}

function pindahkan(j: Pejalan, dt: number, o: Xy, arah: number, tahan: (o: Xy) => void) {
  const d = j.laju * dt;
  const n = Math.max(1, Math.ceil(d / 0.09));
  const [x, y] = [o.x, o.y];
  for (let i = 0; i < n; i++) {
    o.x += (Math.cos(arah) * d) / n;
    o.y += (Math.sin(arah) * d) / n;
    tahan(o);
  }
  if (d > 0.002 && Math.hypot(o.x - x, o.y - y) < 0.25 * d) j.laju *= 1 - 0.8 * susut(14, dt);
}

function tersusul(j: Pejalan, arah: number, x: number, y: number, z: number, dt: number) {
  const [c, s] = [Math.cos(arah), Math.sin(arah)];
  const [a, b] = [Math.exp(-13 * dt), Math.exp(-7 * dt)];
  const [sx, sy, sz] = j.susul;
  j.susul = [(sx - x * c + y * s) * a, (sy - x * s - y * c) * a, (sz - z) * b];
}

function lewatPintu(j: Pejalan, p: Peron, q: Xy, arah: number) {
  const pintu = pintuGedung(p);
  if (!pintu || Math.abs(q.x) > 1.15 || q.y > pintu[1] + 0.5 || q.y < pintu[0] - 0.5) return false;
  const [luar, dalam] = pintu;
  const keDalam = Math.sin(arah) > 0;
  if (keDalam ? q.y > luar + 0.5 : q.y < dalam - 0.5) return false;
  if (keDalam ? q.y > luar - 0.35 : q.y < dalam + 0.35) {
    q.y = keDalam ? dalam + 0.45 : luar - 0.45;
    j.gelap = 1;
    j.susul = [0, 0, 0];
  }
  return true;
}

function diLuar(j: Pejalan, dt: number, w: Dunia) {
  const target = j.tuju && milik(w.kereta, j.tuju.no);
  if (j.tuju && (j.tuju.jenis === "duduk" || !target || !terbuka(target.k))) j.tuju = null;
  const p = terdekat(w.peron, j);
  const stasiun = jarakKe(p, j) < JANGKAU_STASIUN ? p : null;
  const r = stasiun ?? { lng: j.lng, lat: j.lat, arah: 0 };
  const [x0, y0] = keLokal(r, j);
  const o = { x: x0, y: y0 };
  let haluan: Xy | null = null;
  if (j.tuju && target) {
    const g = target.gerbong[j.tuju.urut];
    const [gx, gy] = keLokal(g, j);
    const { titik, jenis } = j.tuju;
    const sampai = Math.hypot(titik[0][0] - gx, titik[0][1] - gy) < 0.2;
    if (sampai && titik.length > 3) titik.shift();
    if (sampai && jenis === "turun") j.tuju = null;
    else {
      const h = Math.atan2(titik[0][1] - gy, titik[0][0] - gx) + g.arah;
      haluan = { x: Math.cos(h), y: Math.sin(h) };
    }
  }
  kemudi(j, dt, haluan);
  const { balok, bulat } = stasiun ? halanganDi(stasiun) : { balok: [], bulat: [] };
  const warga = stasiun && !haluan ? w.warga(stasiun.nama) : [];
  const dekat = w.kereta.flatMap((x) => x.gerbong.filter((g) => jarakKe(g, j) < 16).map((g) => ({ x, g, d: w.denah(g) })));
  let naik: { x: KeretaDekat; g: Pose; gx: number; gy: number } | undefined;
  const portal = j.gelap;
  let ambang = 0;
  pindahkan(j, dt, o, j.hadap - r.arah, (q) => {
    ambang = 0;
    const titik = titikDari(keDunia(r, q.x, q.y));
    for (const { x, g, d } of dekat) {
      const [gx, gy] = keLokal(g, titik);
      if (Math.abs(gx) > 11 || Math.abs(gy) > d.hw + JANGKAU_AMBANG) continue;
      const c = pintuTerdekat(d, gx);
      const lebar = d.lebarPintu / 2 - JARI * 0.75;
      let [bx, by] = [gx, gy];
      if (terbuka(x.k) && Math.abs(gx - c) < lebar + 0.32 && Math.abs(gy) < d.hw + JANGKAU_AMBANG) ambang = d.zl;
      if (terbuka(x.k) && Math.abs(gx - c) < lebar + 0.32 && Math.abs(gy) < d.hw + 0.62) {
        const tengah = jepit(gx, c - lebar, c + lebar);
        bx = Math.abs(gy) > d.hw + 0.3 ? gx + (tengah - gx) * 0.35 : tengah;
        if (Math.abs(gy) < d.hw - 0.12) naik = { x, g, gx: bx, gy };
      } else if (Math.abs(gx) < 10.5 + JARI && Math.abs(gy) < d.hw + JARI) by = tanda(gy) * (d.hw + JARI);
      if (bx !== gx || by !== gy) [q.x, q.y] = keLokal(r, titikDari(keDunia(g, bx, by)));
    }
    if (naik || !stasiun) return;
    if (!ambang && Math.abs(q.x) < UJUNG_PERON) for (const [a, b] of tataDi(stasiun).celah) if (q.y > a && q.y < b) q.y = q.y - a < b - q.y ? a : b;
    if (!portal && lewatPintu(j, stasiun, q, j.hadap - r.arah)) return;
    for (const b of balok) tolakBalok(q, b, JARI);
    for (const [x, y, jari] of bulat) tolakBulat(q, x, y, jari + JARI);
    for (const s of warga) tolakBulat(q, s.x, s.y, 0.42);
    for (const { x, g, d } of dekat) {
      const [gx, gy] = keLokal(g, titikDari(keDunia(r, q.x, q.y)));
      const diPintu = terbuka(x.k) && Math.abs(gx - pintuTerdekat(d, gx)) < d.lebarPintu / 2 - JARI * 0.75 + 0.32;
      if (!diPintu && Math.abs(gx) < 10.5 + JARI && Math.abs(gy) < d.hw + JARI) [q.x, q.y] = keLokal(r, titikDari(keDunia(g, gx, tanda(gy) * (d.hw + JARI))));
    }
  });
  const mentok = j.tuju?.jenis === "naik" && !naik && stasiun && j.tuju.sisa < 8.5 && Math.hypot(o.x - x0, o.y - y0) < 0.5 * dt;
  if (mentok && target) {
    const g = target.gerbong[j.tuju!.urut];
    const [gx, gy] = j.tuju!.titik[j.tuju!.titik.length - 3];
    naik = { x: target, g, gx, gy };
    j.gelap = 1;
  }
  const z = j.z;
  if (naik) {
    const { x, g, gx, gy } = naik;
    const { no, rute, tujuan } = x.k;
    Object.assign(j, { x: gx, y: gy, gerbong: g, naik: { no, rute, tujuan, urut: g.urut } });
    j.hadap -= g.arah;
    j.pandang -= g.arah;
  } else [j.lng, j.lat] = keDunia(r, o.x, o.y);
  const diAmbang = ambang && stasiun && diCelah(stasiun, o.y);
  const dasar = naik ? w.denah(naik.g).zl : !stasiun ? 0 : diAmbang ? ambang : lantai(stasiun, o.x, o.y);
  j.z += (dasar - z) * susut(12, dt);
  if (j.gelap <= portal) tersusul(j, r.arah, o.x - x0, o.y - y0, j.z - z, dt);
}

function tahanDalam(o: Xy, d: Denah, buka: (sisi: number) => boolean, orang: Xy[]) {
  const r = d.lintang ? 0.15 : JARI_DALAM;
  for (const b of d.padat) tolakBalok(o, b, r);
  for (const [x, y] of d.tiang) tolakBulat(o, x, y, r + 0.08);
  for (const s of orang) tolakBulat(o, s.x, s.y, r + 0.17);
  const c = pintuTerdekat(d, o.x);
  const celah = d.lebarPintu / 2 - r;
  const samping = d.yw - r;
  if (Math.abs(o.y) > samping) {
    if (Math.abs(o.x - c) < celah + 0.12) {
      o.x = jepit(o.x, c - celah, c + celah);
      if (!buka(tanda(o.y))) o.y = jepit(o.y, r + 0.09 - d.hw, d.hw - 0.09 - r);
    } else o.y = jepit(o.y, -samping, samping);
  }
  const lorong = d.lorong - r * 0.8;
  for (const [i, batas] of [d.xa, d.xb].entries()) {
    const arah = i ? 1 : -1;
    const lewat = (o.x - batas) * arah;
    if (lewat < -r) continue;
    const muat = d.tembus[i] && Math.abs(o.y) < lorong + 0.1;
    if (muat || lewat >= 0.3) o.y = jepit(o.y, -lorong, lorong);
    else o.x = batas - arah * r;
  }
}

function dudukkan(j: Pejalan, dt: number, d: Denah) {
  const s = j.duduk!;
  s.t = jepit(s.t + (s.bangun ? -dt : dt) / LAMA_DUDUK, 0, 1);
  const k = d.kursi[s.kursi];
  const u = halus(s.t);
  const [x, y, hadap] = s.dari;
  j.x = x + (k.x - x) * u;
  j.y = y + (k.y - y) * u;
  j.hadap = hadap + beda(k.hadap, hadap) * halus(Math.min(1, s.t * 1.7));
  j.laju = 0;
  if (!s.bangun && !j.bebas && s.t < 1) {
    const pertama = j.jarak.dalam === 0;
    const serong = d.lintang ? tanda(k.y) * 0.75 : 0.32;
    j.pandang += beda(k.hadap + (pertama ? 0 : Math.PI + serong), j.pandang) * susut(5, dt);
    j.tunduk += ((pertama ? 0.06 : d.lintang ? 0.3 : 0.12) - j.tunduk) * susut(5, dt);
  }
  if (s.bangun && s.t === 0) j.duduk = null;
  else if (s.t === 1 && Math.hypot(j.maju, j.samping) > 0.6) s.bangun = true;
}

function diDalam(j: Pejalan, dt: number, w: Dunia, { k, gerbong }: KeretaDekat) {
  let g = gerbong[j.naik!.urut];
  const d = w.denah(g);
  const [x0, y0, z0] = [j.x, j.y, j.z];
  j.gerbong = g;
  if (j.duduk) dudukkan(j, dt, d);
  else {
    if (j.tuju?.jenis === "naik" && j.tuju.titik.length > 2) j.tuju.titik.splice(0, j.tuju.titik.length - 2);
    if (j.tuju?.jenis === "turun" && !terbuka(k)) j.tuju = null;
    let haluan: Xy | null = null;
    if (j.tuju) {
      const { titik, kursi, jenis } = j.tuju;
      const [x, y] = [titik[0][0] - j.x, titik[0][1] - j.y];
      if (Math.hypot(x, y) > (jenis === "duduk" ? 0.09 : 0.14)) haluan = { x, y };
      else if (titik.length > 1) titik.shift();
      else {
        j.tuju = null;
        if (jenis === "duduk") j.duduk = { kursi, t: 0, bangun: false, dari: [j.x, j.y, j.hadap] };
      }
    }
    kemudi(j, dt, haluan);
    const orang = haluan ? [] : w.penumpang(g).filter((o) => o.kursi === undefined);
    const kereta = g;
    const buka = (sisi: number) => terbuka(k) && sisiPeron(w.peron, kereta, sisi) === sisi;
    pindahkan(j, dt, j, j.hadap, (o) => tahanDalam(o, d, buka, orang));
  }
  j.z += (d.zl - j.z) * susut(12, dt);
  tersusul(j, g.arah, j.x - x0, j.y - y0, j.z - z0, dt);
  const sebelah = Math.abs(j.x) > 10.6 ? gerbong[g.urut - tanda(j.x)] : undefined;
  if (sebelah) {
    const lompat = tanda(j.x) * JARAK_GERBONG;
    j.x -= lompat;
    for (const t of j.tuju?.titik ?? []) t[0] -= lompat;
    j.hadap += g.arah - sebelah.arah;
    j.pandang += g.arah - sebelah.arah;
    j.naik = { ...j.naik!, urut: sebelah.urut };
    j.gerbong = g = sebelah;
  }
  if (Math.abs(j.y) > d.hw + 0.04) keluar(j, g);
  else [j.lng, j.lat] = keDunia(g, j.x, j.y);
}
function keluar(j: Pejalan, g: Pose) {
  [j.lng, j.lat] = keDunia(g, j.x, j.y);
  j.hadap += g.arah;
  j.pandang += g.arah;
  j.naik = j.gerbong = j.duduk = null;
}

function ikutiPandang(j: Pejalan, dt: number) {
  j.pandang += j.putar * 2.1 * dt;
  j.bebas = Math.max(0, j.bebas - dt);
  if (j.laju < 0.3 || j.duduk || j.bebas) return;
  if (j.tuju) j.pandang += beda(j.hadap, j.pandang) * susut(2.6, dt);
  else if (j.lengan < ORANG_PERTAMA) return;
  else j.pandang -= PUTAR_SAMPING * j.samping * Math.min(1, j.laju / 1.6) * dt;
  j.tunduk += ((j.naik ? TUNDUK_BIASA.dalam : TUNDUK_BIASA.luar) - j.tunduk) * susut(j.tuju ? 2.6 : 0.35, dt);
}

export function majukan(j: Pejalan, dt: number, w: Dunia): StatusJalan {
  if (j.tuju && ((j.tuju.sisa -= dt) < 0 || Math.hypot(j.maju, j.samping) > 0.4)) j.tuju = null;
  j.gelap = Math.max(0, j.gelap - dt * 2.6);
  const kereta = j.naik && milik(w.kereta, j.naik.no);
  if (j.naik && !kereta && j.gerbong) {
    j.y = sisiPeron(w.peron, j.gerbong, tanda(j.y)) * (w.denah(j.gerbong).hw + 0.9);
    keluar(j, j.gerbong);
    j.z = TINGGI_PERON;
    j.gelap = 1;
  }
  if (j.naik && kereta) diDalam(j, dt, w, kereta);
  else diLuar(j, dt, w);
  ikutiPandang(j, dt);
  if (!j.naik || !j.gerbong) return { naik: null, pintu: tawaranNaik(j, w), kursi: null };
  const boleh = j.tuju?.jenis === "duduk" || kursiKosong(j, j.gerbong, w) >= 0;
  const kursi = j.duduk ? (j.duduk.bangun ? null : "berdiri") : boleh ? "duduk" : null;
  return { naik: j.naik, pintu: kereta && terbuka(kereta.k) ? j.naik : null, kursi };
}

type Arah = [number, number, number];
const LANGKAH_LENGAN = 0.1;
function lenganDalam(d: Denah, buka: boolean, x0: number, y0: number, z0: number, [fx, fy, fz]: Arah, jarak: number) {
  const gantungan = d.yw - 0.54;
  for (let t = LANGKAH_LENGAN; t <= jarak; t += LANGKAH_LENGAN) {
    const [x, y, z] = [x0 + fx * t, y0 + fy * t, z0 + fz * t];
    const ay = Math.abs(y);
    const diPintu = Math.abs(x - pintuTerdekat(d, x)) < d.lebarPintu / 2;
    if (z < 0.3 || z > 2.15) return t - LANGKAH_LENGAN;
    if (ay > d.yw - 0.16 && !(buka && diPintu && z < 1.8)) return t - LANGKAH_LENGAN;
    if (t > 0.45 && !d.lintang && z > 1.52 && Math.abs(ay - gantungan) < 0.17) return t - LANGKAH_LENGAN;
    if (t > 0.45 && !diPintu && ay > (d.lintang ? 0.34 : d.yw - 0.5) && z < (d.lintang ? 1.45 : 1.28)) return t - LANGKAH_LENGAN;
    for (const [i, batas] of [d.xa, d.xb].entries()) {
      const lewat = (x - batas) * (i ? 1 : -1);
      if (lewat > -0.15 && !(d.tembus[i] && ay < d.lorong - 0.12)) return t - LANGKAH_LENGAN;
    }
  }
  return jarak;
}
function lenganLuar(j: Pejalan, w: Dunia, arah: number, [datar, , naik]: Arah, jarak: number) {
  const p = terdekat(w.peron, j);
  const stasiun = jarakKe(p, j) < JANGKAU_STASIUN ? p : null;
  const [x0, y0] = stasiun ? keLokal(stasiun, j) : [0, 0];
  const beratap = stasiun && Math.abs(x0) < 57 && diPeron(stasiun, y0, 0.75);
  const { balok, bulat } = stasiun ? halanganDi(stasiun) : { balok: [], bulat: [] };
  const tinggi = balok.filter((b) => b[4] > 2.2);
  const gerbong = w.kereta.flatMap((x) => x.gerbong).filter((g) => jarakKe(g, j) < 20);
  for (let t = 0.25; t <= jarak; t += 0.15) {
    const z = j.pinggang + naik * t;
    if (z < 0.25 || (beratap && j.z + z > 5)) return t - 0.15;
    const q = titikDari(keDunia({ lng: j.lng, lat: j.lat, arah }, datar * t, 0));
    if (stasiun) {
      const [x, y] = keLokal(stasiun, q);
      if (tinggi.some((b) => j.z + z < b[4] + 0.15 && x > b[0] - 0.2 && x < b[1] + 0.2 && y > b[2] - 0.2 && y < b[3] + 0.2)) return t - 0.15;
      if (bulat.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r + 0.3)) return t - 0.15;
    }
    for (const g of gerbong) {
      const [x, y] = keLokal(g, q);
      if (Math.abs(x) < 10.7 && Math.abs(y) < 1.72 && j.z + z < 4) return t - 0.15;
    }
  }
  return jarak;
}

export type Pandangan = { lng: number; lat: number; tinggi: number; arah: number; tunduk: number };
export function kameraJalan(j: Pejalan, dt: number, w: Dunia, tenang = false): Pandangan {
  const g = j.gerbong;
  const t = j.duduk ? halus(j.duduk.t) : 0;
  const kereta = j.naik && milik(w.kereta, j.naik.no);
  const buka = Boolean(kereta && terbuka(kereta.k));
  const arah = j.pandang + (g?.arah ?? 0);
  const dekat = 1 - halus(jepit(j.lengan / 1.3, 0, 1));
  const antara = (x: { berdiri: number; duduk: number }) => x.berdiri + (x.duduk - x.berdiri) * t;
  j.pinggang += (antara(TINGGI_POROS) + (antara(TINGGI_MATA) - antara(TINGGI_POROS)) * dekat - j.pinggang) * susut(12, dt);
  const [c, s] = [Math.cos(j.tunduk), Math.sin(j.tunduk)];
  let jarak = g ? j.jarak.dalam : j.jarak.luar;
  if (jarak)
    jarak = g
      ? lenganDalam(w.denah(g), buka, j.x, j.y, j.pinggang, [-Math.cos(j.pandang) * c, -Math.sin(j.pandang) * c, s], jarak)
      : lenganLuar(j, w, arah + Math.PI, [c, 0, s], jarak);
  j.lengan += (jarak - j.lengan) * susut(jarak > j.lengan ? 3.5 : g ? 7 : 16, dt);
  if (j.lengan < 0.02) j.lengan = 0;
  const [lng, lat] = g ? keDunia(g, j.x, j.y) : [j.lng, j.lat];
  const ayun = tenang || j.duduk ? 0 : 0.011 * dekat * Math.min(1, j.laju / 1.5) * Math.cos(4 * Math.PI * j.langkah);
  const poros = titikDari(keDunia({ lng, lat, arah: 0 }, j.susul[0], j.susul[1]));
  let [mx, my] = keDunia({ ...poros, arah }, 0.1 * dekat - j.lengan * c, g ? 0 : -0.2 * (1 - dekat));
  if (g && !buka) {
    const batas = w.denah(g).yw - 0.1;
    const [x, y] = keLokal(g, { lng: mx, lat: my });
    if (Math.abs(y) > batas) [mx, my] = keDunia(g, x, tanda(y) * batas);
  }
  return { lng: mx, lat: my, tinggi: j.z + j.susul[2] + j.pinggang + j.lengan * s + ayun, arah, tunduk: j.tunduk };
}

export function kameraMasinis(g: Pose, { letak: [x, y, tinggi], tunduk }: { letak: Arah; tunduk: number }): Pandangan {
  const [lng, lat] = keDunia(g, x, y);
  return { lng, lat, tinggi, arah: g.arah, tunduk };
}

export function pemainDari(j: Pejalan, w: Dunia): Pemain {
  const g = j.gerbong;
  const [lng, lat] = g ? keDunia(g, j.x, j.y) : [j.lng, j.lat];
  return {
    lng,
    lat,
    z: j.z,
    hadap: j.hadap + (g?.arah ?? 0),
    tampak: j.lengan > BADAN_TAMPAK,
    laju: j.laju,
    berputar: j.berbalik,
    toleh: jepit(beda(j.pandang, j.hadap), -LEHER, LEHER),
    angguk: 0.55 * j.tunduk,
    duduk: j.duduk ? halus(j.duduk.t) : 0,
    kursi: g ? w.denah(g).tinggiKursi : 0,
    kereta: j.naik && { no: j.naik.no, urut: j.naik.urut, kursi: j.duduk?.kursi ?? null },
  };
}
