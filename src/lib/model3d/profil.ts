import { type V3, type Cat, XE, Rakit, KACA, HITAM } from "./rakit";
import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";

// Bentuk dan warna tiap tipe rangkaian.
export type Profil = {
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
  pintuWarna: Cat;
  garisPintu?: Cat;
  zona: number;
  kabinSisi: number;
  jendelaKabin?: [number, number, number, number];
  sudut: number;
  ujungAtap: number;
  miring: (z: number) => number;
  zBatas: number[];
  uBatas: number[];
  xKabin?: number[];
  sisi: (x: number, z: number, d: number, warna: string) => Cat;
  muka: (a: number, z: number, ekor: boolean, warna: string) => Cat;
  atas?: (r: Rakit, jenis: JenisGerbong, p: Profil) => void;
  depan?: (r: Rakit, warna: string) => void;
};

const lampuUtama = (ekor: boolean): Cat => (ekor ? ["cat", "#d8d6cc"] : ["nyala", "#fff4d6"]);
const lampuEkor = (ekor: boolean): Cat => (ekor ? ["nyala", "#ff2414"] : ["cat", "#5c1212"]);

const pantograf = (r: Rakit, x: number, z: number) => {
  const B: Cat = ["baja", "#8f959b"];
  r.kotak(["cat", "#2f3236"], x - 0.85, x + 0.85, -0.6, 0.6, z - 0.05, z + 0.1);
  for (const y of [-0.45, 0.45]) for (const dx of [-0.65, 0.65]) r.silinder(["cat", "#7b4a2e"], 0.07, 0.16, x + dx, y, z + 0.12, true);
  const lutut: V3 = [x + 0.95, 0, z + 0.8];
  const kepala: V3 = [x - 0.15, 0, z + 1.4];
  for (const y of [-0.32, 0.32]) r.batang(B, [x - 0.55, y, z + 0.2], [lutut[0], y * 0.3, lutut[2]], 0.05);
  r.batang(B, lutut, kepala, 0.045);
  r.kotak(B, kepala[0] - 0.07, kepala[0] + 0.07, -0.9, 0.9, kepala[2], kepala[2] + 0.06);
};

const KRL: Profil = {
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
  pintuWarna: ["baja", "#b4b9bf"],
  zona: 1.1,
  kabinSisi: 1.9,
  jendelaKabin: [0.68, 1.45, 2.0, 2.78],
  sudut: 0.3,
  ujungAtap: 0.28,
  miring: (z) => (z < 2.2 ? 0 : (0.26 * (z - 2.2)) / 1.46),
  zBatas: [1.25, 1.36, 1.42, 1.56, 1.75, 1.9, 1.98, 2.18, 2.28, 2.95, 3.08, 3.15, 3.2, 3.28, 3.42, 3.48],
  uBatas: [0.025, 0.18, 0.32, 0.5, 0.7, 0.74, 0.8, 0.86, 0.9],
  xKabin: [0.5],
  sisi: (_x, z, d, w) => {
    if (z > 3.3) return d < 0.3 && z < 3.48 ? ["cat", w] : ["cat", "#7f858c"];
    if (d < 0.5 && z > 1.75) return ["cat", w];
    if ((z > 1.25 && z < 1.42) || (z > 2.95 && z < 3.15)) return ["cat", w];
    return ["baja", "#c5cacf"];
  },
  muka: (a, z, ekor, w) => {
    const M: Cat = ["cat", w];
    if (z < 1.75) {
      if (z > 1.36 && z < 1.56 && a > 0.5 && a < 0.7) return lampuUtama(ekor);
      if (z > 1.36 && z < 1.56 && a > 0.74 && a < 0.9) return lampuEkor(ekor);
      return ["baja", "#b2b7bd"];
    }
    if (z < 1.9) return M;
    if (z < 3.2) {
      if (a > 0.86) return M;
      if (z > 1.98 && z < 2.18 && a < 0.32) return ["nyala", "#ff8a1c"];
      if (z > 2.28 && z < 3.08 && a < 0.8 && a > 0.025) return KACA;
      return HITAM;
    }
    if (z > 3.28 && z < 3.42 && a < 0.18) return lampuUtama(ekor);
    return z < 3.48 ? M : ["cat", "#7f858c"];
  },
  atas: (r, jenis, p) => {
    const z = p.puncak;
    r.kotak(["baja", "#b7bcc2"], -2.3, 2.3, -1.05, 1.05, z - 0.12, z + 0.28);
    for (const x of [-1.1, 1.1]) r.silinder(["cat", "#3a3e43"], 0.38, 0.04, x, 0, z + 0.3, true);
    for (const x of [-7.6, 7.6]) r.kotak(["baja", "#9da3a9"], x - 0.5, x + 0.5, -0.5, 0.5, z - 0.08, z + 0.1);
    if (jenis === "panto") pantograf(r, 5.6, z);
  },
  depan: (r, w) => {
    r.kotak(["cat", w], XE - 0.6, XE - 0.02, -1.15, 1.15, 0.32, 1.0);
    r.kotak(["cat", "#1f2124"], XE - 0.2, XE + 0.3, -0.18, 0.18, 0.6, 0.86);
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
  pintuWarna: ["cat", "#e4e6e0"],
  garisPintu: ["cat", "#cf3528"],
  zona: 0.9,
  kabinSisi: 1.8,
  jendelaKabin: [0.5, 1.3, 2.0, 2.8],
  sudut: 0.22,
  ujungAtap: 0.38,
  miring: (z) => (z < 2.15 ? 0 : (0.14 * (z - 2.15)) / 1.53),
  zBatas: [1.18, 1.35, 1.45, 1.68, 1.72, 1.85, 1.95, 2.03, 2.14, 2.2, 3.02, 3.1, 3.25, 3.3, 3.44, 3.5],
  uBatas: [0.17, 0.24, 0.46, 0.76, 0.79, 0.84, 0.9, 0.92],
  sisi: (_x, z) => {
    if (z > 3.28) return ["cat", "#aeb2b6"];
    if (z > 3.1) return ["cat", "#d63a29"];
    if (z > 1.45 && z < 1.72) return ["cat", "#bfa947"];
    if (z < 1.18) return ["cat", "#55595e"];
    return ["cat", "#eef0ea"];
  },
  muka: (a, z, ekor) => {
    const PUTIH: Cat = ["cat", "#eef0ea"];
    const TOPENG: Cat = ["cat", "#e2452d"];
    if (z < 1.35) return ["cat", "#4f5358"];
    if (z < 1.85) {
      if (z > 1.45 && z < 1.68 && a > 0.46 && a < 0.76) return lampuUtama(ekor);
      if (z > 1.45 && z < 1.68 && a > 0.79 && a < 0.9) return lampuEkor(ekor);
      return PUTIH;
    }
    if (z < 3.25) {
      if (a > 0.92) return PUTIH;
      if (z > 2.2 && z < 3.02 && a < 0.84) return KACA;
      if (z > 1.95 && z < 2.2 && a < 0.84) return a < 0.24 && z > 2.03 && z < 2.14 ? ["cat", "#f5f5f5"] : HITAM;
      return TOPENG;
    }
    if (a < 0.17 && z > 3.3 && z < 3.44) return lampuUtama(ekor);
    return z < 3.5 ? TOPENG : ["cat", "#b8bbbf"];
  },
  atas: (r, _j, p) => {
    for (const [a, b] of [[-7.2, -4.4], [4.4, 7.2]]) r.kotak(["baja", "#a3a8ae"], a, b, -0.95, 0.95, p.puncak - 0.12, p.puncak + 0.3);
    r.kotak(["cat", "#3b3e42"], -0.4, 0.4, -0.3, 0.3, p.puncak - 0.05, p.puncak + 0.18);
  },
  depan: (r) => {
    r.kotak(["cat", "#cf3528"], XE - 0.5, XE - 0.02, -1.2, 1.2, 0.34, 1.0);
    r.kotak(["cat", "#1f2124"], XE - 0.2, XE + 0.3, -0.18, 0.18, 0.6, 0.86);
  },
};

const HIJAU: Cat = ["cat", "#74c043"];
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
  zona: 1.3,
  kabinSisi: 1.9,
  jendelaKabin: [0.55, 1.3, 2.1, 2.8],
  sudut: 0.42,
  ujungAtap: 0.32,
  miring: (z) => (z < 1.9 ? (0.1 * Math.max(0, z - 1.0)) / 0.9 : 0.1 + (0.36 * (z - 1.9)) / 1.82),
  zBatas: [1.2, 1.28, 1.52, 1.62, 1.8, 1.95, 2.0, 2.92, 2.94, 3.0, 3.06, 3.22, 3.36],
  uBatas: [0.3, 0.34, 0.4, 0.5, 0.64, 0.8, 0.86],
  xKabin: [1.5],
  sisi: (_x, z, d) => {
    if (z > 3.3) return ["cat", "#8d9399"];
    if (d < 1.5) return HIJAU;
    if (z > 2.92 && z < 3.06) return HIJAU;
    if (z < 1.2) return ["cat", "#5b6066"];
    return ["baja", "#c8ccd0"];
  },
  muka: (a, z, ekor) => {
    const GELAP: Cat = ["cat", "#2c3137"];
    if (z < 1.95) {
      if (a > 0.64) return HIJAU;
      if (z > 1.62 && z < 1.8 && a > 0.4) return lampuUtama(ekor);
      if (z > 1.62 && z < 1.8 && a > 0.34) return lampuEkor(ekor);
      if (z > 1.28 && z < 1.52 && a < 0.3) return ["cat", "#f3f4f6"];
      return ["cat", "#363b41"];
    }
    if (z < 3.0) {
      if (a > 0.86) return HIJAU;
      return a < 0.8 && z > 2.0 && z < 2.94 ? KACA : GELAP;
    }
    if (z < 3.36) {
      if (a >= 0.5) return HIJAU;
      return a < 0.3 && z > 3.06 && z < 3.22 ? ["nyala", "#ff9a1f"] : GELAP;
    }
    return ["cat", "#8d9399"];
  },
  atas: (r, _j, p) => {
    for (const x of [-6, -1.5, 3]) r.kotak(["baja", "#9aa0a6"], x - 1.1, x + 1.1, -0.9, 0.9, p.puncak - 0.12, p.puncak + 0.32);
    r.kotak(["cat", "#3b3e42"], 0.4, 0.9, -0.25, 0.25, p.puncak - 0.05, p.puncak + 0.18);
  },
  depan: (r) => {
    r.kotak(["cat", "#3c4147"], XE - 0.5, XE - 0.05, -1.2, 1.2, 0.34, 1.0);
    r.kotak(["cat", "#1f2124"], XE - 0.2, XE + 0.28, -0.18, 0.18, 0.6, 0.86);
  },
};

const MRT: Profil = {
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
  zona: 2.8,
  kabinSisi: 2.9,
  sudut: 1.0,
  ujungAtap: 0.5,
  miring: (z) => (z < 1.8 ? 0 : (1.1 * (z - 1.8)) / 1.82),
  zBatas: [1.42, 1.6, 1.9, 1.97, 2.0, 3.0, 3.3],
  uBatas: [0.45, 0.65, 0.82],
  sisi: (_x, z) => {
    if (z > 3.25) return ["cat", "#c3c8ce"];
    if (z < 1.9) return ["cat", "#1f2a63"];
    if (z < 1.97) return ["cat", "#2f6fd6"];
    return ["baja", "#b7bdc4"];
  },
  muka: (a, z, ekor) => {
    if (z < 1.95) return z > 1.42 && z < 1.6 && a > 0.45 && a < 0.65 ? lampuUtama(ekor) : ["cat", "#1f2a63"];
    if (z < 3.0) return a < 0.82 && z > 2.0 ? KACA : HITAM;
    return z < 3.3 ? ["cat", "#1f2a63"] : ["cat", "#c3c8ce"];
  },
  atas: (r, jenis, p) => {
    for (const [a, b] of [[-8.4, -4], [-2.4, 2.4], [4, 8.4]]) r.kotak(["baja", "#9ca2a9"], a, b, -0.8, 0.8, p.puncak - 0.1, p.puncak + 0.18);
    if (jenis === "panto") pantograf(r, 5.6, p.puncak);
  },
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
  pintuWarna: ["baja", "#c4c8ce"],
  zona: 2.4,
  kabinSisi: 2.5,
  sudut: 0.85,
  ujungAtap: 0.45,
  miring: (z) => (z < 1.9 ? 0.05 : 0.05 + (0.9 * (z - 1.9)) / 1.68),
  zBatas: [1.5, 1.7, 1.75, 1.95, 2.05, 2.92, 3.05, 3.08, 3.3],
  uBatas: [0.42, 0.62, 0.72, 0.78],
  sisi: (_x, z) => {
    if (z > 3.2) return ["cat", "#e9ebee"];
    if (z < 1.75 || (z > 2.92 && z < 3.08)) return MERAH_LRT;
    return ["cat", "#e4e6ea"];
  },
  muka: (a, z, ekor) => {
    if (a > 0.78) return MERAH_LRT;
    if (z < 1.95) return z > 1.5 && z < 1.7 && a > 0.42 && a < 0.62 ? lampuUtama(ekor) : HITAM;
    if (z < 3.05) return a < 0.72 && z > 2.05 ? KACA : HITAM;
    return z < 3.3 ? HITAM : ["cat", "#e9ebee"];
  },
  atas: (r, _j, p) => {
    for (const [a, b] of [[-7.6, -2.4], [2.4, 7.6]]) r.kotak(["baja", "#c3c7cd"], a, b, -0.8, 0.8, p.puncak - 0.1, p.puncak + 0.22);
  },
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
  pintuWarna: ["cat", "#d3d6db"],
  zona: 2.2,
  kabinSisi: 2.3,
  sudut: 0.9,
  ujungAtap: 0.45,
  miring: (z) => (z < 2.0 ? 0.08 : 0.08 + (0.6 * (z - 2.0)) / 1.55),
  zBatas: [1.45, 1.65, 2.0, 2.08, 2.1, 3.0, 3.15],
  uBatas: [0.4, 0.6, 0.7, 0.78, 0.84],
  sisi: (_x, z) => {
    if (z > 3.2) return ["cat", "#dfe2e6"];
    if (z > 2.0 && z < 2.08) return ["cat", "#d7263d"];
    return ["cat", "#f2f3f5"];
  },
  muka: (a, z, ekor) => {
    if (a > 0.84 || z > 3.15) return ["cat", "#f2f3f5"];
    if (a > 0.78) return ["cat", "#d7263d"];
    if (z < 2.0) return z > 1.45 && z < 1.65 && a > 0.4 && a < 0.6 ? lampuUtama(ekor) : HITAM;
    return a < 0.7 && z > 2.1 && z < 3.0 ? KACA : HITAM;
  },
  atas: (r, _j, p) => r.kotak(["baja", "#c3c7cd"], -6, 6, -0.8, 0.8, p.puncak - 0.1, p.puncak + 0.2),
};

export const PROFIL: Record<KunciGaya, Profil> = { krl: KRL, prameks: PRAMEKS, yia: YIA, mrt: MRT, jbdb: JBDB, lrtj: LRTJ };
