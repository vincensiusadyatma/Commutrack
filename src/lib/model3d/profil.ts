import { type V3, type Cat, XE, Rakit } from "./rakit";
import type { Kuas } from "./stiker";
import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";

// Bentuk dan warna tiap tipe rangkaian.
export type Profil = {
  warnaJalur?: boolean; // badan memakai warna jalurnya
  panto?: boolean;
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
  sisi: (x: number, z: number, d: number, warna: string) => Cat;
  alur?: number[]; // ketinggian alur baja mendatar
  hias?: (g: CanvasRenderingContext2D, kabin: boolean, warna: string) => void; // lukisan tambahan di sisi, satuan meter (x, z)
  kacaMuka: [number, number, number]; // setengah lebar, bawah, atas; sedikit lebih besar dari lubang kaca di lukis()
  lukis: (k: Kuas, warna: string) => void;
  logo: { teks: string; warna: string; z: number; led: string };
  atas: (r: Rakit, jenis: JenisGerbong, p: Profil) => void;
  depan: (r: Rakit, p: Profil, warna: string) => void;
};

const KARET: Cat = ["cat", "#111316"];

const pantograf = (r: Rakit, x: number, z: number) => {
  const B: Cat = ["baja", "#8f959b"];
  r.kotak(["cat", "#2f3236"], x - 0.85, x + 0.85, -0.6, 0.6, z - 0.05, z + 0.1);
  for (const y of [-0.45, 0.45]) for (const dx of [-0.65, 0.65]) r.silinder(["cat", "#7b4a2e"], 0.07, 0.16, x + dx, y, z + 0.12, true);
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
    r.silinder(["baja", "#868c93"], Math.min(0.46, y - 0.22), 0.03, x, 0, z + tinggi + 0.012, true);
    r.silinder(["cat", "#22252a"], Math.min(0.4, y - 0.28), 0.03, x, 0, z + tinggi + 0.02, true);
    for (const [dx, dy] of [[0.4, 0], [0, 0.4]]) r.kotak(["baja", "#9aa0a7"], x - dx - 0.012, x + dx + 0.012, -dy - 0.012, dy + 0.012, z + tinggi + 0.035, z + tinggi + 0.045);
  }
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

const knalpot = (r: Rakit, x: number, z: number) => r.silinder(["cat", "#2c2e31"], 0.14, 0.4, x, 0.35, z + 0.12, true);

const KRL: Profil = {
  warnaJalur: true,
  panto: true,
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
  pintuWarna: ["baja", "#b4b9bf"],
  lorong: 0.62,
  zona: 1.1,
  kabinSisi: 1.9,
  jendelaKabin: [1.18, 1.78, 2.0, 2.78],
  sudut: 0.3,
  ujungAtap: 0.28,
  miring: (z) => (z < 2.2 ? 0 : (0.26 * (z - 2.2)) / 1.46),
  zBatas: [1.12, 1.2, 1.62, 1.8, 2.2, 3.03, 3.17, 3.3, 3.48],
  xKabin: [0.4],
  sisi: (_x, z, d, w) => {
    if (z > 3.3) return d < 0.3 && z < 3.48 ? ["cat", w] : ["cat", "#767c83"];
    if (d < 0.4 && z > 1.62) return ["cat", w];
    if ((z > 1.12 && z < 1.2) || (z > 1.62 && z < 1.8) || (z > 3.03 && z < 3.17)) return ["cat", w];
    return ["baja", "#b9bfc5"];
  },
  alur: [1.27, 1.34, 1.41, 1.48, 1.55, 1.86],
  hias: (g, kabin, w) => {
    if (!kabin) return;
    // warna muka menyapu miring ke belakang, dibatasi garis putih
    const sapu = (warna: string, d: number) => {
      g.fillStyle = warna;
      g.beginPath();
      for (const [x, z] of [[XE, 3.3], [XE - 1.95 - d, 3.3], [XE - 1.95 - d, 2.9], [XE - 0.75 - d, 1.62], [XE - 0.45 - d, 1.2], [XE, 1.2]]) g.lineTo(x, z);
      g.fill();
    };
    sapu("#f4f5f6", 0.09);
    sapu(w, 0);
  },
  kacaMuka: [1.06, 2.14, 3.24],
  lukis: (k, w) => {
    k.isi("#b4bac0", 1.4, 1, 3.66);
    k.isi("#767c83", 1.4, 3.56, 3.66);
    k.bentuk("#f4f5f6", [[0, 3.57], [1.4, 3.57], [1.4, 1.62], [0, 1.4, 1.02, 1.42]]);
    k.bentuk(w, [[0, 3.57], [1.4, 3.57], [1.4, 1.68], [0, 1.46, 1.02, 1.48]]);
    k.bentuk("#0c0e11", [[0, 3.57], [1.02, 3.57], [1.25, 3.3, 1.25, 3.55], [1.17, 2.2], [0.78, 1.82, 1.14, 1.83], [0, 1.8]]);
    k.bentuk(w, [[0, 3.6], [0.36, 3.6], [0.46, 3.5, 0.46, 3.6], [0.4, 3.27], [0, 3.27]]);
    k.kaca(1.03, 2.18, 3.2, 0.13);
    k.isi("#0c0e11", 0.028, 2.18, 3.2);
    k.isi("rgba(0,0,0,0.35)", 1.03, 3.1, 3.2, 0.05);
    k.wiper(1.02, 2.18);
    k.led("COMMUTER LINE", 0.52, 1.9, 2.1);
    k.lampu("utama", 0.18, 3.43, 0.085);
    k.lampu("utama", 0.8, 1.66, 0.1);
    k.lampu("ekor", 1.05, 1.8, 0.07);
    k.lampu("ekor", 1.26, 2.12, 0.045);
    k.isi("#f4f5f6", 0.13, 1.52, 1.76, 0.12);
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
    ac(r, -2.3, 2.3, 1.05, z, 0.32, "#b7bcc2");
    for (const x of [-8.2, -6.4, -4.6, 4.2, 7.9].slice(0, jenis === "panto" ? 3 : 5))
      r.prisma(["cat", "#8b9198"], x - 0.42, x + 0.42, [[-0.5, z - 0.08], [0.5, z - 0.08], [0.42, z + 0.09], [-0.42, z + 0.09]]);
    r.kotak(["cat", "#4b5057"], -3.6, -2.8, -0.45, 0.45, z - 0.05, z + 0.2);
    jalurKabel(r, z);
    if (jenis === "panto") pantograf(r, 5.6, z);
  },
  depan: (r, p, w) => {
    hidung(r, p, w, "#a5abb1");
    spion(r, p);
  },
};

const PRAMEKS: Profil = {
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
  zona: 2.8,
  kabinSisi: 2.9,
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

export const PROFIL: Record<KunciGaya, Profil> = { krl: KRL, prameks: PRAMEKS, yia: YIA, mrt: MRT, jbdb: JBDB, lrtj: LRTJ };
