import { type V3, type Cat, XE, Rakit } from "./rakit";
import type { Kuas, KuasSisi } from "./stiker";
import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";

// Bentuk dan warna tiap tipe rangkaian, mengikuti foto asli di public/foto (lihat GAYA_FOTO di gerbong.ts).
export type Profil = {
  panto?: boolean;
  kursi: [string, boolean]; // warna kain; true: bangku menghadap ke depan, false: memanjang di sisi
  modern?: "kain" | "plastik"; // kereta baru: bangku gantung, layar di atas pintu, sekat kaca, tanpa rak bagasi; isinya bahan bangku
  pegangan3?: boolean; // gantungan tangan berbentuk segitiga (kereta Jepang)
  lebar: number;
  bawah: number;
  lantai: number;
  sisiAtas: number;
  puncak: number;
  pintu: number[];
  lebarPintu: number;
  pintuAtas: number;
  kacaPintu: number;
  kaca: [number, number];
  panel: number;
  palangKaca?: number; // tinggi palang jendela geser
  pintuWarna: Cat;
  garisPintu?: Cat;
  pitaPintu?: [number, number, string][]; // pita cat sisi yang menerus di daun pintu: [bawah, atas, warna]
  pegangan?: boolean; // pegangan tangan dan pijakan di tiap pintu
  lorong: number; // setengah lebar sambungan antargerbong
  zona: number;
  kabinSisi: number;
  jendelaKabin?: [number, number, number, number];
  sudut: number;
  ujungAtap: number;
  miring: (z: number) => number;
  zBatas: number[];
  xKabin?: number[];
  sisi: (x: number, z: number, d: number) => Cat; // d = jarak dari ujung hidung kabin
  alur?: number[]; // ketinggian alur baja mendatar
  hias?: (k: KuasSisi, kabin: boolean) => void; // lukisan tambahan di sisi, satuan meter (x, z)
  kacaMuka: [number, number, number]; // setengah lebar, bawah, atas; sedikit lebih besar dari lubang kaca di lukis()
  lukis: (k: Kuas) => void;
  logo: { teks: string; warna: string; z: number; led: string };
  atas: (r: Rakit, jenis: JenisGerbong, p: Profil) => void;
  depan: (r: Rakit, p: Profil) => void;
};

const bulat = (v: number, maks: number, r: number) => {
  const e = v - (maks - r);
  return e > 0 && r > 0 ? r - Math.sqrt(Math.max(0, r * r - e * e)) : 0;
};
// Letak permukaan hidung kabin di sumbu x.
export const hidungX = (p: Profil, y: number, z: number) =>
  Math.max(XE - p.zona + 0.05, XE - p.miring(z) - bulat(Math.abs(y), p.lebar / 2, p.sudut) - bulat(z, p.puncak, p.ujungAtap));

const KARET: Cat = ["cat", "#111316"];
const LOGAM: Cat = ["baja", "#cdd2d7"];
const PUTIH = "#f1f3f4";

const pantograf = (r: Rakit, x: number, z: number) => {
  const B: Cat = ["baja", "#8f959b"];
  r.kotak(["cat", "#2f3236"], x - 0.85, x + 0.85, -0.6, 0.6, z - 0.05, z + 0.1);
  for (const y of [-0.45, 0.45]) for (const dx of [-0.65, 0.65]) r.silinder(["cat", "#7b4a2e"], 0.07, 0.16, x + dx, y, z + 0.12, "z");
  const lutut: V3 = [x + 0.95, 0, z + 0.8];
  const kepala: V3 = [x - 0.15, 0, z + 1.4];
  for (const y of [-0.32, 0.32]) r.batang(B, [x - 0.55, y, z + 0.2], [lutut[0], y * 0.3, lutut[2]], 0.05);
  r.batang(["cat", "#b3202a"], [x - 0.35, 0, z + 0.18], [x + 0.25, 0, z + 0.5], 0.1);
  r.batang(B, lutut, kepala, 0.045);
  // dua bilah kontak dengan ujung melengkung turun
  for (const dx of [-0.2, 0.12]) {
    r.kotak(["cat", "#26282b"], kepala[0] + dx - 0.03, kepala[0] + dx + 0.03, -0.62, 0.62, kepala[2] + 0.02, kepala[2] + 0.07);
    for (const s of [-1, 1]) r.batang(B, [kepala[0] + dx, s * 0.62, kepala[2] + 0.05], [kepala[0] + dx, s * 0.92, kepala[2] - 0.13], 0.035);
  }
  for (const y of [-0.4, 0.4]) r.batang(B, [kepala[0] - 0.22, y, kepala[2]], [kepala[0] + 0.14, y, kepala[2]], 0.03);
};

// Unit AC atap: bahu miring, kisi samping, dan kipas.
const ac = (r: Rakit, x0: number, x1: number, y: number, z: number, tinggi: number, warna: string, kipas = 2) => {
  const W: Cat = ["baja", warna];
  const bahu = z + tinggi * 0.55;
  r.prisma(W, x0, x1, [[-y, z - 0.16], [y, z - 0.16], [y, bahu], [y - 0.2, z + tinggi], [-y + 0.2, z + tinggi], [-y, bahu]]);
  const n = Math.max(2, Math.round((x1 - x0) / 0.7));
  const w = (x1 - x0 - 0.3) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + 0.15 + i * w;
    r.kotak(["cat", "#30343a"], a + 0.05, a + w - 0.05, -y - 0.012, y + 0.012, z - 0.02, bahu - 0.05);
  }
  r.kotak(["baja", "#8d939a"], (x0 + x1) / 2 - 0.02, (x0 + x1) / 2 + 0.02, -y + 0.2, y - 0.2, z + tinggi, z + tinggi + 0.012);
  for (let i = 0; i < kipas; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / kipas;
    r.silinder(["baja", "#868c93"], Math.min(0.46, y - 0.22), 0.03, x, 0, z + tinggi + 0.012, "z");
    r.silinder(["cat", "#22252a"], Math.min(0.4, y - 0.28), 0.03, x, 0, z + tinggi + 0.02, "z");
    for (const [dx, dy] of [[0.4, 0], [0, 0.4]]) r.kotak(["baja", "#9aa0a7"], x - dx - 0.012, x + dx + 0.012, -dy - 0.012, dy + 0.012, z + tinggi + 0.035, z + tinggi + 0.045);
  }
};

// Penutup AC membulat (kereta Jepang): satu lengkung perak di tengah atap.
const acBulat = (r: Rakit, x0: number, x1: number, y: number, z: number, tinggi: number, warna: string) => {
  const lengkung = Array.from({ length: 9 }, (_, i): [number, number] => [y * Math.cos((i * Math.PI) / 8), z + tinggi * Math.sin((i * Math.PI) / 8) ** 0.7]);
  r.prisma(["baja", warna], x0, x1, [[-y, z - 0.16], [y, z - 0.16], ...lengkung]);
  for (const x of [x0 + 0.02, (x0 + x1) / 2, x1 - 0.06]) r.prisma(["baja", "#8f969d"], x, x + 0.04, [[-y - 0.01, z - 0.16], [y + 0.01, z - 0.16], ...lengkung.map(([a, b]): [number, number] => [a * 1.01, b + 0.012])]);
  for (const s of [-1, 1]) for (let x = x0 + 0.3; x < x1 - 0.5; x += 0.62) r.kotak(["cat", "#2b2f35"], x, x + 0.42, s * y - 0.012, s * y + 0.012, z - 0.1, z + 0.06);
};
// Ventilator kecil berderet di atap.
const ventilasi = (r: Rakit, xs: number[], z: number, warna: string) => {
  for (const x of xs) r.prisma(["cat", warna], x - 0.42, x + 0.42, [[-0.5, z - 0.08], [0.5, z - 0.08], [0.42, z + 0.09], [-0.42, z + 0.09]]);
};

const jalurKabel = (r: Rakit, z: number) => {
  for (const s of [-1, 1]) r.kotak(["cat", "#666c73"], -XE + 0.6, XE - 1.6, s * 0.98 - 0.04, s * 0.98 + 0.04, z - 0.1, z + 0.03);
};

// Bagian bawah muka: rongga perangkai, penutup samping, dan bilah penyapu rel berbentuk V.
const hidung = (r: Rakit, p: Profil, bilah: string, penutup = "#8d949b") => {
  const mundur = Math.max(0, p.sudut - 0.3) * 0.75; // tepi mengikuti hidung yang membulat
  r.kotak(["cat", "#1b1e22"], XE - 0.9 - mundur, XE - 0.32 - mundur, -1.2, 1.2, 0.5, 1.0);
  for (const s of [-1, 1]) {
    const y: [number, number] = s > 0 ? [0.72, 1.24] : [-1.24, -0.72];
    r.kotak(["cat", penutup], XE - 0.8 - mundur, XE - 0.2 - mundur, ...y, 0.7, 1.0);
    r.kotak(["cat", "#24282d"], XE - 0.7 - mundur, XE - 0.36 - mundur, ...y, 0.5, 0.7);
  }
  const W: Cat = ["cat", bilah];
  // [x, y, bawah, atas] dari tengah ke tepi
  const t: [number, number, number, number][] = [[XE + 0.1, 0, 0.24, 0.6], [XE + 0.04, 0.55, 0.24, 0.6], [XE - 0.4 - mundur, 1.24, 0.34, 0.62]];
  for (const s of [-1, 1])
    for (let i = 1; i < t.length; i++) {
      const [a, b] = s > 0 ? [t[i - 1], t[i]] : [t[i], t[i - 1]];
      const A: V3 = [a[0], s * a[1], a[2]];
      const B: V3 = [b[0], s * b[1], b[2]];
      const C: V3 = [b[0] - 0.1, s * b[1], b[3]];
      const D: V3 = [a[0] - 0.1, s * a[1], a[3]];
      r.tri(W, A, B, C);
      r.tri(W, A, C, D);
      r.tri(["cat", "#2a2d31"], A, C, B);
      r.tri(["cat", "#2a2d31"], A, D, C);
    }
  for (const y of [-0.62, 0.62]) r.kotak(["cat", "#2a2d31"], XE - 0.4, XE - 0.08, y - 0.04, y + 0.04, 0.42, 0.95);
  // perangkai otomatis dengan selang udara
  const G: Cat = ["baja", "#5a5f66"];
  r.kotak(G, XE - 0.4, XE + 0.16, -0.1, 0.1, 0.7, 0.88);
  r.prisma(G, XE + 0.12, XE + 0.34, [[-0.2, 0.62], [0.16, 0.62], [0.2, 0.7], [0.2, 0.96], [-0.16, 0.96], [-0.2, 0.88]]);
  r.kotak(["cat", "#17191c"], XE + 0.335, XE + 0.35, -0.1, 0.12, 0.7, 0.88);
  for (const s of [-1, 1]) {
    r.batang(KARET, [XE - 0.2, s * 0.34, 0.96], [XE + 0.08, s * 0.38, 0.78], 0.045);
    r.batang(KARET, [XE + 0.08, s * 0.38, 0.78], [XE + 0.04, s * 0.3, 0.56], 0.045);
    r.batang(["cat", "#b3202a"], [XE - 0.2, s * 0.5, 0.94], [XE + 0.02, s * 0.52, 0.72], 0.04);
  }
};

const spion = (r: Rakit, p: Profil) => {
  for (const s of [-1, 1]) {
    const y = s * (p.lebar / 2 + 0.13);
    r.kotak(KARET, XE - 0.62, XE - 0.54, y - 0.08, y + 0.08, 2.35, 2.72);
    r.batang(KARET, [XE - 0.58, s * (p.lebar / 2 - 0.02), 2.66], [XE - 0.58, y, 2.66], 0.03);
  }
};

// Rok penuh selebar badan (Tokyo Metro 7000): bilah bawah, dua sisi berlubang, dan rongga perangkai di tengah.
const rok = (r: Rakit, warna: string) => {
  const W: Cat = ["cat", warna];
  const [x0, x1] = [XE - 0.34, XE - 0.02];
  r.kotak(["cat", "#17191d"], XE - 0.9, XE - 0.3, -1.25, 1.25, 0.45, 1.0);
  r.prisma(W, x0, x1, [[-1.2, 0.26], [1.2, 0.26], [1.38, 0.42], [1.38, 0.56], [-1.38, 0.56], [-1.38, 0.42]]);
  for (const s of [-1, 1]) {
    const y = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    r.kotak(W, x0, x1, ...y(0.58, 0.72), 0.56, 1.0);
    r.kotak(W, x0, x1, ...y(1.24, 1.38), 0.56, 1.0);
    r.kotak(W, x0, x1, ...y(0.72, 1.24), 0.9, 1.0);
    r.silinder(["baja", "#6c737a"], 0.05, 0.3, XE - 0.3, s * 0.95, 0.74, "x");
  }
  const G: Cat = ["baja", "#4d5259"];
  r.kotak(G, XE - 0.4, XE + 0.14, -0.1, 0.1, 0.7, 0.88);
  r.kotak(G, XE + 0.1, XE + 0.3, -0.19, 0.19, 0.6, 0.98);
  r.kotak(KARET, XE + 0.295, XE + 0.31, -0.1, 0.12, 0.7, 0.88);
};

const knalpot = (r: Rakit, x: number, z: number) => r.silinder(["cat", "#2c2e31"], 0.14, 0.4, x, 0.35, z + 0.12, "z");

// ---- KRL KfW (INKA-Bombardier i9000): topeng hitam dengan bingkai berwarna dan lampu di punuk atap
type WarnaKfw = { muka: string; dasar: string; badan: Cat; pintu: Cat; pita?: string; bilah: string; led: [string, string]; kursi: string };
const kfw = (c: WarnaKfw): Profil => ({
  panto: true,
  kursi: [c.kursi, false],
  lebar: 2.8,
  bawah: 1.0,
  lantai: 1.15,
  sisiAtas: 3.3,
  puncak: 3.66,
  pintu: [-7.2, -2.4, 2.4, 7.2],
  lebarPintu: 1.3,
  pintuAtas: 3.0,
  kacaPintu: 1.95,
  kaca: [1.95, 2.82],
  panel: 1.7,
  palangKaca: 2.52,
  pintuWarna: c.pintu,
  pitaPintu: c.pita ? [[1.62, 1.8, c.pita]] : undefined,
  lorong: 0.62,
  zona: 1.1,
  kabinSisi: 1.9,
  jendelaKabin: [1.18, 1.78, 2.0, 2.78],
  sudut: 0.3,
  ujungAtap: 0.28,
  miring: (z) => (z < 2.2 ? 0 : (0.26 * (z - 2.2)) / 1.46),
  zBatas: [1.12, 1.2, 1.62, 1.8, 2.2, 3.03, 3.17, 3.3, 3.48],
  xKabin: [0.4],
  sisi: (_x, z, d) => {
    if (z > 3.3) return ["cat", d < 0.3 && z < 3.48 ? c.muka : "#767c83"];
    if ((d < 0.4 && z > 1.62) || (z > 1.12 && z < 1.2) || (z > 3.03 && z < 3.17)) return ["cat", c.muka];
    if (c.pita && z > 1.62 && z < 1.8) return ["cat", c.pita];
    return c.badan;
  },
  alur: [1.27, 1.34, 1.41, 1.48, 1.55, 1.86],
  hias: (k, kabin) => {
    if (!kabin) return;
    // warna muka menyapu miring ke belakang, dibatasi garis putih
    const sapu = (warna: string, d: number) =>
      k.poli(warna, [[XE, 3.3], [XE - 1.95 - d, 3.3], [XE - 1.95 - d, 2.9], [XE - 0.75 - d, 1.62], [XE - 0.45 - d, 1.2], [XE, 1.2]]);
    sapu(PUTIH, 0.09);
    sapu(c.muka, 0);
  },
  kacaMuka: [1.06, 2.14, 3.24],
  lukis: (k) => {
    const w = c.muka;
    k.isi(c.dasar, 1.4, 1, 3.66);
    k.isi("#767c83", 1.4, 3.56, 3.66);
    k.bentuk(PUTIH, [[0, 3.57], [1.4, 3.57], [1.4, 1.62], [0, 1.4, 1.02, 1.42]]);
    k.bentuk(w, [[0, 3.57], [1.4, 3.57], [1.4, 1.68], [0, 1.46, 1.02, 1.48]]);
    k.bentuk("#0c0e11", [[0, 3.57], [1.02, 3.57], [1.25, 3.3, 1.25, 3.55], [1.17, 2.2], [0.78, 1.82, 1.14, 1.83], [0, 1.8]]);
    k.bentuk(w, [[0, 3.6], [0.36, 3.6], [0.46, 3.5, 0.46, 3.6], [0.4, 3.27], [0, 3.27]]);
    k.kaca(1.03, 2.18, 3.2, 0.13);
    k.isi("#0c0e11", 0.028, 2.18, 3.2);
    k.isi("rgba(0,0,0,0.35)", 1.03, 3.1, 3.2, 0.05);
    k.wiper(1.02, 2.18);
    k.led(c.led[0], 0.52, 1.9, 2.1, c.led[1]);
    k.lampu("utama", 0.18, 3.43, 0.085);
    k.lampu("utama", 0.8, 1.66, 0.1);
    k.lampu("ekor", 1.05, 1.8, 0.07);
    k.lampu("ekor", 1.26, 2.12, 0.045);
    k.lampu("utama", 1.25, 1.94, 0.04);
    k.isi(PUTIH, 0.13, 1.52, 1.76, 0.12);
    k.isi("#1f5fa8", 0.11, 1.54, 1.74, 0.1);
    // rongga perangkai, kisi samping, dan garis sambungan badan bawah
    k.isi("#121417", 0.6, 1, 1.3, 0.05);
    k.poli("#1c1f23", [[0.8, 1.1], [1.2, 1.12], [1.2, 1.27], [0.8, 1.25]]);
    for (const z of [1.14, 1.18, 1.22]) k.poli("#5b6168", [[0.83, z], [1.17, z + 0.01], [1.17, z + 0.022], [0.83, z + 0.012]]);
    k.isi("rgba(74,58,42,0.18)", 1.4, 1, 1.1);
  },
  logo: { teks: "KAI Commuter", warna: "#1d2a6b", z: 1.4, led: "COMMUTER LINE" },
  atas: (r, jenis, p) => {
    const z = p.puncak;
    for (const [a, b] of jenis === "panto" ? [[-7.8, -3.9], [-0.6, 3.3]] : [[-7.8, -3.9], [2.2, 6.1]]) ac(r, a, b, 1.02, z, 0.3, "#8d949c");
    ventilasi(r, [-2.4], z, "#7d848b");
    r.kotak(["cat", "#4b5057"], -1.7, -1.0, -0.45, 0.45, z - 0.05, z + 0.2);
    jalurKabel(r, z);
    if (jenis === "panto") pantograf(r, 5.6, z);
  },
  depan: (r, p) => {
    hidung(r, p, c.bilah, "#a5abb1");
    spion(r, p);
  },
});
// Livery merah lin Yogyakarta: badan perak, pintu merah.
const KRL = kfw({ muka: "#d5202d", dasar: "#aeb4ba", badan: ["baja", "#b4b9bf"], pintu: ["cat", "#b8242f"], bilah: "#d5202d", led: ["YOGYA - PALUR", "#ff4038"], kursi: "#6d4a35" });
// Livery oranye lin Tanjung Priok: badan putih.
const KFW = kfw({ muka: "#ef8a22", dasar: "#e6e9eb", badan: ["cat", "#e3e6e8"], pintu: ["cat", "#d5d9dc"], pita: "#ef8a22", bilah: "#b9344a", led: ["TG PRIUK", "#ff4038"], kursi: "#2f5f8f" });

// ---- JR East 205: baja nirkarat Jepang, muka datar berbingkai putih, kaca depan tidak simetris
const MERAH_KCI = "#c91f2e";
const JR205: Profil = {
  panto: true,
  kursi: ["#27508f", false],
  pegangan3: true,
  lebar: 2.8,
  bawah: 1.0,
  lantai: 1.15,
  sisiAtas: 3.36,
  puncak: 3.68,
  pintu: [-7.23, -2.41, 2.41, 7.23],
  lebarPintu: 1.3,
  pintuAtas: 3.0,
  kacaPintu: 2.0,
  kaca: [1.94, 2.84],
  panel: 1.6,
  pintuWarna: ["baja", "#aeb4ba"],
  pitaPintu: [[1.64, 1.8, MERAH_KCI], [1.58, 1.64, PUTIH], [1.55, 1.58, "#24418f"]],
  lorong: 0.6,
  zona: 0.6,
  kabinSisi: 1.86,
  jendelaKabin: [1.12, 1.64, 2.0, 2.8],
  sudut: 0.14,
  ujungAtap: 0.16,
  miring: (z) => (z < 2.0 ? 0 : (0.12 * (z - 2.0)) / 1.68),
  zBatas: [1.55, 1.58, 1.64, 1.8, 2.0, 3.06, 3.1, 3.22],
  sisi: (_x, z) => {
    if (z > 3.36) return ["cat", "#8a9097"];
    if ((z > 1.64 && z < 1.8) || (z > 3.1 && z < 3.22)) return ["cat", MERAH_KCI];
    if ((z > 1.58 && z < 1.64) || (z > 3.06 && z < 3.1)) return ["cat", PUTIH];
    if (z > 1.55 && z < 1.58) return ["cat", "#24418f"];
    return ["baja", "#b9bec3"];
  },
  alur: [1.14, 1.2, 1.26, 1.32, 1.38, 1.44, 1.5, 1.86],
  hias: (k, kabin) => {
    if (!kabin) return;
    // samping kabin merah dengan garis putih miring, lalu sapuan merah-putih di belakang pintu masinis
    k.poli(MERAH_KCI, [[XE, 3.36], [XE - 1.02, 3.36], [XE - 1.02, 1], [XE, 1]]);
    k.poli("#b4bac0", [[XE - 0.12, 1], [XE - 1.02, 1], [XE - 1.02, 1.74]]);
    k.poli(PUTIH, [[XE, 1], [XE - 0.14, 1], [XE - 1.02, 1.72], [XE - 1.02, 1.86]]);
    k.poli(PUTIH, [[XE, 3.36], [XE - 0.1, 3.36], [XE - 0.1, 1], [XE, 1]]);
    k.poli(MERAH_KCI, [[XE - 1.76, 3.36], [XE - 2.4, 3.36], [XE - 1.9, 1], [XE - 1.76, 1]]);
    k.poli(PUTIH, [[XE - 2.4, 3.36], [XE - 2.5, 3.36], [XE - 2.0, 1], [XE - 1.9, 1]]);
  },
  kacaMuka: [1.18, 2.42, 3.36],
  lukis: (k) => {
    k.isi("#c3c9ce", 1.4, 1, 3.68);
    k.isi(PUTIH, 1.37, 1, 3.6, 0.16);
    // bidang hitam menerus sampai di bawah jendela
    k.isi("#0d1016", 1.24, 2.02, 3.47, 0.15);
    k.isi("#171e30", 1.21, 2.05, 2.42, 0.08);
    // dilihat dari depan: jendela sempit di kiri, jendela masinis lebar di kanan
    for (const [a, b] of [[-1.17, -0.6], [-0.51, 1.17]]) {
      k.kotak("#050607", a, b, 2.42, 3.38, 0.1);
      k.lubang(a + 0.045, b - 0.045, 2.465, 3.335, 0.07);
    }
    k.teks("205", -0.89, 3.22, 0.11, "#57e39a", true, false);
    k.sapu(-0.98, 2.44, -0.74);
    k.sapu(-0.2, 2.44, 0.28);
    k.sapu(0.45, 2.44, 0.92);
    // pita merah di antara bidang putih, lampu bulat berbingkai krom
    k.isi("#a9b0b7", 1.37, 1.95, 1.968);
    k.isi(MERAH_KCI, 1.4, 1.46, 1.88);
    k.isi("rgba(70,6,14,0.45)", 1.4, 1.46, 1.485);
    k.isi("#d4d9dd", 0.85, 1.9, 1.925, 0.01);
    k.lampu("utama", 1.12, 1.65, 0.115);
    k.lampu("ekor", 1.08, 1.31, 0.075);
    // pijakan berlubang dan debu rel
    k.isi("#99a0a7", 1.02, 1.08, 1.17);
    for (let y = -0.98; y < 0.98; y += 0.07) k.kotak("#5d646b", y, y + 0.035, 1.1, 1.15);
    k.isi("rgba(74,58,42,0.16)", 1.4, 1, 1.08);
  },
  logo: { teks: "KAI Commuter", warna: "#1d2a6b", z: 1.34, led: "COMMUTER LINE" },
  atas: (r, jenis, p) => {
    const z = p.puncak;
    acBulat(r, -2.4, 2.4, 1.02, z, 0.34, "#c9ced2");
    ventilasi(r, jenis === "panto" ? [-8.4, -6.6, -4.8, 3.6] : [-8.4, -6.6, -4.8, 4.4, 6.2, 8.0], z, "#8aa0ae");
    jalurKabel(r, z);
    if (jenis === "panto") pantograf(r, 6.2, z);
  },
  depan: (r, p) => {
    hidung(r, p, MERAH_KCI, "#25292e");
    // braket kawat pelindung kaca, pijakan, dan pegangan
    for (const y of [-1.02, -0.62, 0.1, 0.92]) r.kotak(KARET, XE - 0.28, XE - 0.02, y - 0.04, y + 0.04, 3.42, 3.52);
    r.kotak(["baja", "#aab0b6"], XE - 0.1, XE + 0.12, -1.02, 1.02, 1.05, 1.09);
    r.batang(LOGAM, [XE + 0.05, -0.85, 1.92], [XE + 0.05, 0.85, 1.92], 0.026);
    r.silinder(KARET, 0.03, 0.42, XE - 0.7, 0.55, p.puncak + 0.2, "z");
  },
};

// ---- Tokyo Metro 7000: aluminium, muka marun-kuning dengan pintu darurat di tengah dan kaca lebar di kanan
const MARUN = "#a61f36";
const KUNING = "#e2b41b";
const TM7000: Profil = {
  panto: true,
  kursi: ["#8c2f3c", false],
  pegangan3: true,
  lebar: 2.8,
  bawah: 1.0,
  lantai: 1.15,
  sisiAtas: 3.36,
  puncak: 3.7,
  pintu: [-7.2, -2.4, 2.4, 7.2],
  lebarPintu: 1.3,
  pintuAtas: 2.98,
  kacaPintu: 2.12,
  kaca: [1.96, 2.82],
  panel: 1.5,
  palangKaca: 2.4,
  pintuWarna: ["baja", "#bcc1c5"],
  pitaPintu: [[1.74, 1.88, MERAH_KCI], [1.71, 1.74, PUTIH], [1.57, 1.71, KUNING]],
  lorong: 0.58,
  zona: 0.7,
  kabinSisi: 1.9,
  jendelaKabin: [1.02, 1.56, 2.02, 2.78],
  sudut: 0.18,
  ujungAtap: 0.22,
  miring: (z) => (z < 1.4 ? 0.03 : 0.03 + (0.2 * (z - 1.4)) / 2.3),
  zBatas: [1.4, 1.57, 1.71, 1.74, 1.88, 3.02, 3.08, 3.2],
  xKabin: [0.34],
  sisi: (_x, z, d) => {
    if (z > 3.36) return ["cat", d < 0.34 ? MARUN : "#a3a9ae"];
    if ((z > 1.57 && z < 1.71) || (z > 3.02 && z < 3.08)) return ["cat", KUNING];
    if (z > 1.71 && z < 1.74) return ["cat", PUTIH];
    if (d < 0.34) return ["cat", MARUN];
    if ((z > 1.74 && z < 1.88) || (z > 3.08 && z < 3.2)) return ["cat", MERAH_KCI];
    return ["baja", "#c6cace"];
  },
  alur: [1.2, 1.34, 1.48],
  kacaMuka: [1.32, 2.16, 3.52],
  lukis: (k) => {
    k.isi(MARUN, 1.4, 1, 3.7);
    k.isi("#8d1a2e", 1.4, 1, 1.46);
    k.isi("#f2ede2", 1.4, 1.45, 2.05);
    k.isi(KUNING, 1.4, 1.487, 2.013);
    k.isi("#f2ede2", 1.4, 1.1, 1.19);
    k.isi("#121417", 0.5, 1, 1.19, 0.05);
    // jendela sempit kiri, rambu tujuan, dan pintu darurat bernomor rangkaian
    k.kotak("#090b0d", -1.34, -1.02, 2.2, 3.3, 0.12);
    k.lubang(-1.295, -1.065, 2.245, 3.255, 0.09);
    k.kotak("#090b0d", -0.96, -0.26, 3.35, 3.56, 0.05);
    k.teks("TANGERANG", -0.61, 3.45, 0.11, "#f6f7f8", true, false);
    for (const [a, b, c, d] of [[-0.985, -0.965, 1.22, 3.32], [-0.255, -0.235, 1.22, 3.32], [-0.985, -0.235, 3.3, 3.32], [-0.985, -0.235, 1.22, 1.24]]) k.kotak("rgba(45,4,14,0.7)", a, b, c, d);
    k.kotak("#c9ced2", -0.36, -0.3, 1.95, 2.13, 0.02);
    k.teks("7117", -0.61, 2.24, 0.2, "#fbfbf8", false, false);
    // kaca masinis dengan kawat pelindung
    k.kotak("#090b0d", -0.2, 1.345, 2.14, 3.55, 0.14);
    k.lubang(-0.14, 1.285, 2.2, 3.49, 0.1);
    k.kisi(-0.14, 1.285, 2.2, 3.49, 0.075, "rgba(10,12,14,0.5)");
    k.kotak("#6b1424", 0, 0.62, 2.22, 2.36, 0.02);
    k.teks("Tangerang", 0.31, 2.29, 0.085, "#ffffff", true, false);
    k.sapu(0.5, 2.18, 0.95);
    // lampu utama bulat di pita kuning, lampu ekor kotak di bawahnya
    k.lampu("utama", 1.16, 1.75, 0.115);
    for (const s of [-1, 1]) {
      k.kotak("#ece8dd", s * 1.18 - 0.13, s * 1.18 + 0.13, 1.22, 1.43, 0.05);
      k.kotak("#1a1c1f", s * 1.18 - 0.095, s * 1.18 + 0.095, 1.25, 1.4, 0.03);
    }
    k.lampu("ekor", 1.18, 1.325, 0.05);
    k.isi("rgba(60,40,30,0.16)", 1.4, 1, 1.08);
  },
  logo: { teks: "KAI Commuter", warna: "#1d2a6b", z: 1.32, led: "COMMUTER LINE" },
  atas: (r, jenis, p) => {
    const z = p.puncak;
    for (const [a, b] of jenis === "panto" ? [[-6.6, -2.9], [-1.0, 2.7]] : [[-6.6, -2.9], [2.9, 6.6]]) acBulat(r, a, b, 1.1, z, 0.42, "#d3d7da");
    jalurKabel(r, z);
    if (jenis === "panto") pantograf(r, 5.8, z);
  },
  depan: (r, p) => {
    rok(r, MARUN);
    // dua antena berkaki di tepi depan atap dan cermin merah di kedua sisi
    for (const y of [0.05, 0.55]) {
      r.silinder(LOGAM, 0.09, 0.08, XE - 0.75, y, p.puncak + 0.02, "z");
      r.silinder(LOGAM, 0.045, 0.3, XE - 0.75, y, p.puncak + 0.2, "z", 0.035);
    }
    for (const s of [-1, 1]) r.kotak(["cat", "#8d1a2e"], XE - 0.5, XE - 0.42, ...(s > 0 ? [1.41, 1.52] : [-1.52, -1.41]) as [number, number], 1.85, 2.12);
    r.batang(LOGAM, [XE + 0.04, -0.98, 1.25], [XE + 0.04, -0.24, 1.25], 0.03);
  },
};

// ---- CRRC SFC120-V (CLI-125): topeng hitam mengilap, bingkai merah-jingga, badan perak bercorak lengkung
const JINGGA = "#ec3b2b";
const CLI125: Profil = {
  panto: true,
  kursi: ["#b23a2e", false],
  modern: "kain",
  lebar: 2.95,
  bawah: 1.0,
  lantai: 1.13,
  sisiAtas: 3.32,
  puncak: 3.74,
  pintu: [-7.2, -2.4, 2.4, 7.2],
  lebarPintu: 1.4,
  pintuAtas: 3.04,
  kacaPintu: 1.55,
  kaca: [1.86, 2.86],
  panel: 3.2,
  pintuWarna: ["baja", "#a4abb2"],
  lorong: 0.72,
  zona: 1.5,
  kabinSisi: 2.05,
  jendelaKabin: [1.5, 1.92, 1.95, 2.85],
  sudut: 0.5,
  ujungAtap: 0.4,
  miring: (z) => (z < 1.7 ? (0.14 * Math.max(0, 1.5 - z)) / 0.5 : 0.56 * ((z - 1.7) / 2.04) ** 1.35),
  zBatas: [1.12, 1.36, 1.5, 1.7, 2.1, 2.5, 2.95],
  sisi: (_x, z) => {
    if (z > 3.32) return ["cat", "#ccd1d6"];
    if (z < 1.12) return ["cat", "#54595f"];
    return ["baja", "#c1c7cc"];
  },
  hias: (k, kabin) => {
    // sapuan merah dan putih melengkung di antara pintu, berulang sepanjang rangkaian
    for (const x of kabin ? [-4.8, 0.1] : [-4.8, 4.8]) {
      k.poli(PUTIH, [[x - 1.7, 1.12], [x + 0.35, 3.32, x + 0.1, 1.5], [x + 0.8, 3.32], [x - 1.1, 1.12, x + 0.5, 1.5]]);
      k.poli(JINGGA, [[x - 1.1, 1.12], [x + 0.8, 3.32, x + 0.5, 1.5], [x + 1.75, 3.32], [x + 0.2, 1.12, x + 1.5, 1.6]]);
      k.poli("#a3b0ba", [[x + 0.45, 1.12], [x + 1.95, 3.32, x + 1.75, 1.7], [x + 2.1, 3.32], [x + 0.62, 1.12, x + 1.9, 1.7]]);
    }
    if (!kabin) return;
    k.poli(PUTIH, [[XE, 1.12], [XE - 1.3, 1.12], [XE - 0.7, 1.5, XE - 0.95, 1.2], [XE, 1.5]]);
    k.poli(JINGGA, [[XE, 3.32], [XE - 0.95, 3.32], [XE - 1.18, 2.1, XE - 1.25, 2.7], [XE - 0.5, 1.34, XE - 1.0, 1.5], [XE, 1.34]]);
  },
  kacaMuka: [1.1, 2.14, 3.06],
  lukis: (k) => {
    k.isi("#d4d8dc", 1.475, 1, 3.74);
    k.bentuk(JINGGA, [[0, 3.74], [1.475, 3.74], [1.475, 1.34], [1.05, 1.52, 1.3, 1.36], [0, 1.6]]);
    k.bentuk("#090b0e", [[0, 3.74], [0.95, 3.74], [1.24, 3.35, 1.2, 3.66], [1.2, 2.05], [0.92, 1.66, 1.17, 1.7], [0, 1.62]]);
    k.bentuk("#d4d8dc", [[0, 1.63], [0.9, 1.67], [1.3, 1.36, 1.12, 1.44], [1.3, 1], [0, 1]]);
    k.kaca(1.05, 2.18, 3.02, 0.12);
    k.isi("rgba(6,8,10,0.55)", 1.05, 2.92, 3.02, 0.04);
    k.sapu(-0.55, 2.2, -0.1);
    k.led("CIKARANG", 0.42, 3.14, 3.3, "#ffb02e");
    k.teks("KAI", 0, 2.02, 0.17, "#ffffff");
    k.teks("Commuter", 0, 1.86, 0.08, "#ffffff", false, false);
    // lampu LED tipis miring di kiri-kanan logo
    k.sorot("utama", [[0.48, 1.86], [0.95, 2.02], [0.99, 1.93], [0.52, 1.78]]);
    k.sorot("ekor", [[1.0, 2.05], [1.12, 2.12], [1.14, 2.02], [1.03, 1.95]]);
    k.teks("CLI-125", 0, 1.5, 0.09, "#2b2f35", false, false);
    k.poli("#2c3036", [[0.6, 1], [1.28, 1], [1.32, 1.26], [0.68, 1.22]]);
    k.poli("#0e1013", [[0.74, 1.04], [1.12, 1.05], [1.16, 1.18], [0.78, 1.16]]);
    k.isi("#101215", 0.55, 1, 1.24, 0.05);
  },
  logo: { teks: "KAI Commuter", warna: "#1d2a6b", z: 1.36, led: "COMMUTER LINE" },
  atas: (r, jenis, p) => {
    const z = p.puncak;
    for (const [a, b] of jenis === "panto" ? [[-7.6, -3.4], [-1.4, 2.8]] : [[-7.6, -3.4], [2.4, 6.6]]) ac(r, a, b, 1.05, z, 0.24, "#c5cad0");
    jalurKabel(r, z);
    if (jenis === "panto") pantograf(r, 5.8, z);
  },
  depan: (r, p) => {
    hidung(r, p, JINGGA, "#2c3036");
    for (const s of [-1, 1]) r.batang(LOGAM, [XE - 1.34, s * (p.lebar / 2 + 0.05), 1.3], [XE - 1.34, s * (p.lebar / 2 + 0.05), 2.6], 0.03);
  },
};

const PRAMEKS: Profil = {
  kursi: ["#1f4f45", true],
  lebar: 2.99,
  bawah: 1.0,
  lantai: 1.15,
  sisiAtas: 3.28,
  puncak: 3.68,
  pintu: [-5.6, 5.6],
  lebarPintu: 1.3,
  pintuAtas: 3.0,
  kacaPintu: 1.95,
  kaca: [1.95, 2.85],
  panel: 1.6,
  palangKaca: 2.5,
  pintuWarna: ["cat", "#e4e6e0"],
  garisPintu: ["cat", "#cf3528"],
  pegangan: true,
  lorong: 0.6,
  zona: 0.9,
  kabinSisi: 1.8,
  jendelaKabin: [0.98, 1.6, 2.0, 2.8],
  sudut: 0.22,
  ujungAtap: 0.38,
  miring: (z) => (z < 2.15 ? 0 : (0.14 * (z - 2.15)) / 1.53),
  zBatas: [1.18, 1.45, 1.72, 2.15, 3.1, 3.3, 3.5],
  sisi: (_x, z) => {
    if (z > 3.28) return ["cat", "#aeb2b6"];
    if (z > 3.1) return ["cat", "#d63a29"];
    if (z > 1.45 && z < 1.72) return ["cat", "#bfa947"];
    if (z < 1.18) return ["cat", "#55595e"];
    return ["cat", "#eef0ea"];
  },
  kacaMuka: [0.98, 2.2, 3.0],
  lukis: (k) => {
    k.isi("#eef0ea", 1.495, 1, 3.68);
    k.isi("#b8bbbf", 1.495, 3.54, 3.68);
    k.isi("#4f5560", 1.495, 1, 1.46);
    k.poli("#e2452d", [[-0.01, 1.6], [0.95, 1.6], [1.18, 2.0], [1.3, 3.1], [1.12, 3.54], [-0.01, 3.54]]);
    k.isi("#101216", 1.04, 1.8, 3.04, 0.16);
    k.kaca(0.94, 2.24, 2.96, 0.08);
    k.wiper(0.94, 2.24);
    k.teks("KAI", 0, 2.02, 0.28, "#ffffff");
    k.poli("#1a1d21", [[0.72, 1.5], [1.28, 1.52], [1.42, 1.78], [0.88, 1.68]]);
    k.lampu("utama", 0.98, 1.6, 0.07);
    k.lampu("ekor", 1.24, 1.64, 0.06);
    k.lampu("utama", 0.15, 3.3, 0.1);
    k.isi("#14161a", 0.72, 1, 1.42, 0.04);
  },
  logo: { teks: "KAI", warna: "#d63a29", z: 1.86, led: "PRAMEKS" },
  atas: (r, _j, p) => {
    for (const [a, b] of [[-7.2, -4.4], [4.4, 7.2]]) ac(r, a, b, 0.95, p.puncak, 0.34, "#a3a8ae");
    for (const x of [-2.4, 2.4]) r.kotak(["cat", "#8d9297"], x - 0.8, x + 0.8, -0.3, 0.3, p.puncak - 0.05, p.puncak + 0.1);
    knalpot(r, 0, p.puncak);
  },
  depan: (r, p) => {
    hidung(r, p, "#cf3528", "#4f5560");
    spion(r, p);
  },
};

const HIJAU: Cat = ["cat", "#5cb63c"];
const YIA: Profil = {
  kursi: ["#28406b", true],
  lebar: 2.99,
  bawah: 1.0,
  lantai: 1.15,
  sisiAtas: 3.3,
  puncak: 3.72,
  pintu: [-5.4, 5.4],
  lebarPintu: 1.3,
  pintuAtas: 3.02,
  kacaPintu: 1.9,
  kaca: [1.95, 2.85],
  panel: 1.5,
  pintuWarna: ["baja", "#b9bec2"],
  pegangan: true,
  lorong: 0.62,
  zona: 1.3,
  kabinSisi: 1.9,
  jendelaKabin: [1.32, 1.8, 2.05, 2.8],
  sudut: 0.42,
  ujungAtap: 0.32,
  miring: (z) => (z < 1.9 ? (0.1 * Math.max(0, z - 1.0)) / 0.9 : 0.1 + (0.36 * (z - 1.9)) / 1.82),
  zBatas: [1.2, 1.64, 1.72, 1.9, 2.92, 3.06, 3.36],
  xKabin: [1.5],
  sisi: (_x, z, d) => {
    if (z > 3.3) return ["cat", "#8d9399"];
    if (d < 1.5) return HIJAU;
    if ((z > 2.92 && z < 3.06) || (z > 1.64 && z < 1.72)) return HIJAU;
    if (z < 1.2) return ["cat", "#5b6066"];
    return ["baja", "#c8ccd0"];
  },
  kacaMuka: [1.02, 2.0, 3.0],
  lukis: (k) => {
    k.isi(HIJAU[1], 1.495, 1, 3.72);
    k.isi("#2c3137", 1.2, 3.3, 3.72, 0.2);
    k.poli("#22262b", [[-0.01, 1.5], [0.72, 1.5], [1.0, 2.0], [1.14, 3.36], [-0.01, 3.36]]);
    k.kaca(0.98, 2.04, 2.96, 0.1);
    k.wiper(0.98, 2.04);
    k.led("BANDARA YIA", 0.5, 3.03, 3.21);
    k.isi("#f3f4f6", 0.44, 1.6, 1.93, 0.08);
    k.teks("KAI", 0, 1.765, 0.27, "#1d4f9e");
    k.poli("#14171a", [[0.62, 1.68], [1.0, 1.62], [1.14, 1.9], [0.72, 1.86]]);
    k.lampu("utama", 0.82, 1.77, 0.07);
    k.lampu("ekor", 1.02, 1.77, 0.055);
    k.lampu("utama", 0.55, 3.42, 0.05);
    k.isi("#14161a", 0.85, 1, 1.38, 0.05);
  },
  logo: { teks: "KAI Bandara", warna: "#1d4f9e", z: 1.42, led: "BANDARA YIA" },
  atas: (r, _j, p) => {
    for (const x of [-6, -1.5, 3]) ac(r, x - 1.1, x + 1.1, 0.9, p.puncak, 0.36, "#9aa0a6", 1);
    knalpot(r, 0.65, p.puncak);
  },
  depan: (r, p) => hidung(r, p, "#3c4147"),
};

const MRT: Profil = {
  panto: true,
  kursi: ["#1c59ad", false],
  modern: "plastik",
  lebar: 2.95,
  bawah: 1.0,
  lantai: 1.13,
  sisiAtas: 3.25,
  puncak: 3.62,
  pintu: [-7.0, -2.35, 2.35, 7.0],
  lebarPintu: 1.3,
  pintuAtas: 3.0,
  kacaPintu: 1.9,
  kaca: [1.95, 2.85],
  panel: 1.6,
  pintuWarna: ["baja", "#a9b0b8"],
  lorong: 0.95,
  zona: 2.25, // pintu depan (sampai 7,65 m) harus bebas dari hidung yang melengkung
  kabinSisi: 2.33,
  sudut: 1.0,
  ujungAtap: 0.5,
  miring: (z) => (z < 1.8 ? 0 : (1.1 * (z - 1.8)) / 1.82),
  zBatas: [1.25, 1.8, 1.88, 2.92, 3.3],
  xKabin: [1.5],
  sisi: (_x, z, d) => {
    if (z > 3.25) return ["cat", "#a4aab1"];
    if (z > 1.88 && z < 2.92) return ["cat", "#14171b"];
    if (z > 1.8 && z < 1.88) return ["cat", "#2f8cff"];
    if (z < 1.25 || (d < 1.5 && z < 1.8)) return ["cat", "#1f2a63"];
    return ["baja", "#b7bdc4"];
  },
  kacaMuka: [1.17, 2.0, 3.06],
  lukis: (k) => {
    k.isi("#a4aab1", 1.475, 1, 3.62);
    k.isi("#1f2a63", 1.475, 1, 1.9);
    k.isi("#0d0f12", 1.36, 1.55, 3.46, 0.42);
    k.poli("#1f2a63", [[-0.01, 1], [1.3, 1], [1.36, 1.9], [0.9, 1.62], [-0.01, 1.5]]);
    k.garis("#2f8cff", 0.05, [-1.4, 1.95], [0, 1.08], [1.4, 1.95]);
    k.kaca(1.12, 2.04, 3.02, 0.24);
    k.poli("#0d0f12", [[0.34, 2.04], [0.38, 2.04], [0.38, 3.02], [0.34, 3.02]]);
    k.wiper(1.1, 2.04);
    k.led("MRT", 0.28, 3.1, 3.28);
    k.teks("MRT", 0.42, 1.84, 0.2, "#ffffff");
    k.lampu("utama", 0.98, 1.72, 0.07);
    k.lampu("ekor", 1.17, 1.84, 0.055);
    k.isi("#0b0d12", 0.6, 1.02, 1.3, 0.1);
  },
  logo: { teks: "MRT Jakarta", warna: "#1f2a63", z: 1.53, led: "MRT JAKARTA" },
  atas: (r, jenis, p) => {
    for (const [a, b] of [[-8.4, -4], [-2.4, 2.4]]) ac(r, a, b, 0.95, p.puncak, 0.24, "#c9ced4");
    r.kotak(["baja", "#9ca2a9"], 4, jenis === "panto" ? 4.6 : 7.6, -0.8, 0.8, p.puncak - 0.1, p.puncak + 0.18);
    if (jenis === "panto") pantograf(r, 5.8, p.puncak);
  },
  depan: (r, p) => hidung(r, p, "#22262c", "#2c3138"),
};

const MERAH_LRT: Cat = ["cat", "#d21f2c"];
const JBDB: Profil = {
  kursi: ["#a3262d", false],
  modern: "plastik",
  lebar: 2.65,
  bawah: 1.0,
  lantai: 1.12,
  sisiAtas: 3.2,
  puncak: 3.58,
  pintu: [-6.2, 0, 6.2],
  lebarPintu: 1.3,
  pintuAtas: 2.98,
  kacaPintu: 1.9,
  kaca: [1.95, 2.85],
  panel: 1.6,
  pintuWarna: ["baja", "#dfe2e6"],
  lorong: 0.9,
  zona: 2.4,
  kabinSisi: 2.5,
  sudut: 0.85,
  ujungAtap: 0.45,
  miring: (z) => (z < 1.9 ? 0.05 : 0.05 + (0.9 * (z - 1.9)) / 1.68),
  zBatas: [1.58, 1.76, 1.9, 2.92, 3.3],
  sisi: (_x, z) => {
    if (z > 3.2) return ["cat", "#c9ccd1"];
    if (z > 1.76 && z < 2.92) return ["cat", "#14171b"];
    if (z > 1.58 && z < 1.76) return ["cat", "#eceef1"];
    return MERAH_LRT;
  },
  hias: (k, kabin) => {
    if (!kabin) return;
    // garis putih melengkung turun ke hidung, dan bidang hitam menyatu dengan kaca depan
    k.poli(MERAH_LRT[1], [[XE, 1.76], [XE - 4.4, 1.76], [XE - 4.4, 1.5], [XE, 1.5]]);
    k.poli("#eceef1", [[XE - 4.4, 1.76], [XE, 1.2, XE - 1.7, 1.74], [XE, 1.02], [XE - 4.4, 1.58, XE - 1.9, 1.5]]);
    k.poli("#14171b", [[XE - 2.45, 3.05], [XE - 0.5, 2.75, XE - 1.1, 3.05], [XE - 0.9, 1.9, XE - 0.5, 2.1], [XE - 2.45, 1.8]]);
  },
  kacaMuka: [1.0, 2.04, 3.12],
  lukis: (k) => {
    k.isi(MERAH_LRT[1], 1.325, 1, 3.58);
    k.isi("#0d0f12", 1.1, 1.3, 3.58, 0.4);
    k.garis("#eceef1", 0.09, [-1.33, 1.68], [0, 0.95], [1.33, 1.68]);
    k.kaca(0.95, 2.08, 3.08, 0.26);
    k.wiper(0.95, 2.08);
    k.led("LRT", 0.26, 3.16, 3.33);
    k.teks("KAI", 0, 1.8, 0.24, "#ffffff");
    k.poli("#f4f5f7", [[0.88, 1.62], [1.1, 1.72], [1.22, 2.12], [1.04, 1.92]]);
    k.lampu("utama", 1.05, 1.82, 0.07);
    k.lampu("ekor", 0.8, 1.6, 0.055);
    k.isi("#15171a", 0.6, 1, 1.24, 0.05);
  },
  logo: { teks: "LRT Jabodebek", warna: "#ffffff", z: 1.35, led: "LRT JABODEBEK" },
  atas: (r, _j, p) => {
    for (const [a, b] of [[-7.4, -2.4], [2.4, 7.4]]) ac(r, a, b, 0.85, p.puncak, 0.26, "#c3c7cd");
    r.kotak(["cat", "#8d9297"], -1.2, 1.2, -0.4, 0.4, p.puncak - 0.05, p.puncak + 0.12);
  },
  depan: (r, p) => hidung(r, p, "#22262c", "#2c3138"),
};

const LRTJ: Profil = {
  kursi: ["#8b9097", false],
  modern: "plastik",
  lebar: 2.65,
  bawah: 1.0,
  lantai: 1.12,
  sisiAtas: 3.2,
  puncak: 3.55,
  pintu: [-4.8, 4.8],
  lebarPintu: 1.3,
  pintuAtas: 2.98,
  kacaPintu: 1.9,
  kaca: [1.95, 2.85],
  panel: 1.6,
  pintuWarna: ["cat", "#d7263d"],
  lorong: 0.9,
  zona: 2.2,
  kabinSisi: 2.3,
  sudut: 0.9,
  ujungAtap: 0.45,
  miring: (z) => (z < 2.0 ? 0.08 : 0.08 + (0.6 * (z - 2.0)) / 1.55),
  zBatas: [1.2, 1.8, 1.87, 2.0, 2.92, 3.15],
  sisi: (_x, z) => {
    if (z > 3.2) return ["cat", "#dfe2e6"];
    if (z > 1.87 && z < 2.92) return ["cat", "#15181c"];
    if (z > 1.8 && z < 1.87) return ["cat", "#d7263d"];
    if (z < 1.2) return ["cat", "#8f949b"];
    return ["cat", "#f2f3f5"];
  },
  kacaMuka: [0.93, 2.02, 2.96],
  lukis: (k) => {
    k.isi("#f2f3f5", 1.325, 1, 3.55);
    k.isi("#d7263d", 1.06, 1.36, 3.46, 0.32);
    k.isi("#0d0f12", 0.98, 1.44, 3.4, 0.27);
    k.kaca(0.88, 2.06, 2.92, 0.14);
    k.wiper(0.88, 2.06);
    k.led("LRT", 0.3, 3.02, 3.22);
    k.teks("JAKARTA", 0, 1.9, 0.14, "#ffffff");
    k.lampu("utama", 0.46, 1.64, 0.08);
    k.lampu("ekor", 0.74, 1.68, 0.06);
    k.isi("#15171a", 0.55, 1, 1.22, 0.05);
  },
  logo: { teks: "LRT Jakarta", warna: "#d7263d", z: 1.5, led: "LRT JAKARTA" },
  atas: (r, _j, p) => {
    for (const [a, b] of [[-6.4, -1.6], [1.6, 6.4]]) ac(r, a, b, 0.85, p.puncak, 0.24, "#c3c7cd");
  },
  depan: (r, p) => hidung(r, p, "#5b6067", "#d9dce0"),
};

export const PROFIL: Record<KunciGaya, Profil> = { krl: KRL, kfw: KFW, jr205: JR205, tm7000: TM7000, cli125: CLI125, prameks: PRAMEKS, yia: YIA, mrt: MRT, jbdb: JBDB, lrtj: LRTJ };
