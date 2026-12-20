import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MercatorCoordinate, type CustomLayerInterface, type Map as MaplibreMap } from "maplibre-gl";
import { PANJANG, type JenisGerbong, type KunciGaya, type Pose, type Skala } from "./gerbong";
import { menitDari } from "./posisi";
import { waktu } from "./jam";

const sudutMatahari = (menit: number) => (Math.PI * (menit / 60 - 6)) / 12;
export const faktorSiang = (menit: number) => Math.min(1, Math.max(0, (Math.sin(sudutMatahari(menit)) + 0.08) / 0.3));
// 0..1, puncak saat matahari baru terbit/terbenam (cahaya keemasan).
export const faktorSenja = (menit: number) => Math.max(0, 1 - Math.abs(Math.sin(sudutMatahari(menit)) - 0.08) / 0.3);
// Arah datang cahaya utama (x timur, y utara, z atas); malam memakai bulan.
export function arahCahaya(menit: number, keluar = new THREE.Vector3()) {
  const t = sudutMatahari(menit);
  return (Math.sin(t) > -0.05 ? keluar.set(Math.cos(t), -0.35, Math.max(0.25, Math.sin(t))) : keluar.set(0.3, 0.4, 1)).normalize();
}
export const mercX = (lng: number) => (180 + lng) / 360;
export const mercY = (lat: number) => (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360;

type V3 = [number, number, number];
type Mat = "baja" | "cat" | "kaca" | "nyala";
type Cat = readonly [Mat, string];

const MATS: Mat[] = ["baja", "cat", "kaca", "nyala"];
const XE = PANJANG / 2;

let bahan: Record<Mat, THREE.Material> | null = null;
const BAHAN = () =>
  (bahan ??= {
    baja: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.3 }),
    cat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.42 }),
    kaca: new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.35,
      roughness: 0.06,
      envMapIntensity: 1.8,
      emissive: new THREE.Color("#0b1e36"),
    }),
    nyala: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  });

const warnaCache = new Map<string, THREE.Color>();
const keWarna = (hex: string) => {
  let c = warnaCache.get(hex);
  if (!c) warnaCache.set(hex, (c = new THREE.Color(hex)));
  return c;
};

const urut = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.filter((x, i) => i === 0 || x - s[i - 1] > 1e-6);
};

class Rakit {
  pos: Record<Mat, number[]> = { baja: [], cat: [], kaca: [], nyala: [] };
  col: Record<Mat, number[]> = { baja: [], cat: [], kaca: [], nyala: [] };
  ekstra: Record<Mat, THREE.BufferGeometry[]> = { baja: [], cat: [], kaca: [], nyala: [] };

  tri(w: Cat, a: V3, b: V3, c: V3) {
    const k = keWarna(w[1]);
    this.pos[w[0]].push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col[w[0]].push(k.r, k.g, k.b);
  }

  geo(w: Cat, g: THREE.BufferGeometry, m: THREE.Matrix4) {
    const x = g.index ? g.toNonIndexed() : g;
    x.deleteAttribute("uv");
    x.applyMatrix4(m);
    const k = keWarna(w[1]);
    const n = x.getAttribute("position").count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
    x.setAttribute("color", new THREE.BufferAttribute(c, 3));
    this.ekstra[w[0]].push(x);
  }

  kotak(w: Cat, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    this.geo(w, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }

  silinder(w: Cat, r: number, h: number, x: number, y: number, z: number, tegak = false) {
    const m = new THREE.Matrix4().makeTranslation(x, y, z);
    if (tegak) m.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    this.geo(w, new THREE.CylinderGeometry(r, r, h, 12), m);
  }

  batang(w: Cat, a: V3, b: V3, t: number) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize());
    const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    this.geo(w, new THREE.BoxGeometry(d.length(), t, t), m);
  }

  // ao: pengali terang per ketinggian z (bayangan kontak murah, dihitung sekali saat membangun).
  bagian(ao?: (z: number) => number): Cetak {
    const hasil: Cetak = [];
    for (const m of MATS) {
      const geos: THREE.BufferGeometry[] = [];
      if (this.pos[m].length) {
        const h0 = new THREE.BufferGeometry();
        h0.setAttribute("position", new THREE.Float32BufferAttribute(this.pos[m], 3));
        h0.setAttribute("color", new THREE.Float32BufferAttribute(this.col[m], 3));
        const h = mergeVertices(h0);
        h.computeVertexNormals();
        geos.push(h.toNonIndexed());
      }
      geos.push(...this.ekstra[m]);
      if (!geos.length) continue;
      const geo = mergeGeometries(geos);
      if (ao && m !== "nyala") {
        const p = geo.getAttribute("position");
        const c = geo.getAttribute("color");
        for (let i = 0; i < p.count; i++) {
          const k = ao(p.getZ(i));
          c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
        }
      }
      hasil.push({ geo, mat: BAHAN()[m] });
    }
    return hasil;
  }
}

type Cetak = { geo: THREE.BufferGeometry; mat: THREE.Material }[];

const AO_KERETA = (z: number) => {
  const t = Math.min(1, Math.max(0, (z - 0.3) / 1.3));
  return 0.7 + 0.3 * t * t * (3 - 2 * t);
};

type Profil = {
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

const KACA: Cat = ["kaca", "#2d5a8c"];
const BINGKAI: Cat = ["cat", "#24272b"];
const HITAM: Cat = ["cat", "#121417"];
const KOLONG: Cat = ["cat", "#25272b"];
const RUANG: Cat = ["cat", "#1b1e22"];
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

const PROFIL: Record<KunciGaya, Profil> = { krl: KRL, prameks: PRAMEKS, yia: YIA, mrt: MRT, jbdb: JBDB, lrtj: LRTJ };

function panelSisi(p: Profil, kabin: boolean): [number, number][] {
  const h = p.lebarPintu / 2;
  const ujung = kabin ? XE - p.kabinSisi : XE - 0.5;
  const batas = [-XE + 0.5, ...p.pintu.flatMap((c) => [c - h - 0.3, c + h + 0.3]), ujung];
  const hasil: [number, number][] = [];
  for (let i = 0; i + 1 < batas.length; i += 2) {
    const a = batas[i];
    const s = Math.min(batas[i + 1], ujung) - a;
    if (s < 0.5) continue;
    const n = Math.ceil(s / p.panel);
    const w = (s - (n - 1) * 0.14) / n;
    for (let k = 0; k < n; k++) hasil.push([a + k * (w + 0.14), a + k * (w + 0.14) + w]);
  }
  return hasil;
}

const bulat = (v: number, maks: number, r: number) => {
  const e = v - (maks - r);
  return e > 0 && r > 0 ? r - Math.sqrt(Math.max(0, r * r - e * e)) : 0;
};

function badan(r: Rakit, p: Profil, kabin: boolean, ekor: boolean, warna: string) {
  const hw = p.lebar / 2;
  const panes = panelSisi(p, kabin);
  const jk = kabin ? p.jendelaKabin : undefined;

  const kelas = (x: number, z: number): Cat => {
    const d = kabin ? XE - x : Infinity;
    if (z > p.sisiAtas) return p.sisi(x, z, d, warna);
    if (jk && d > jk[0] - 0.05 && d < jk[1] + 0.05 && z > jk[2] - 0.05 && z < jk[3] + 0.05)
      return d > jk[0] && d < jk[1] && z > jk[2] && z < jk[3] ? KACA : BINGKAI;
    if (d > p.kabinSisi)
      for (const c of p.pintu) {
        const e = Math.abs(x - c);
        const h = p.lebarPintu / 2;
        if (e >= h || z <= p.lantai || z >= p.pintuAtas) continue;
        if (e > h - 0.04 || z > p.pintuAtas - 0.04) return p.garisPintu ?? BINGKAI;
        return RUANG;
      }
    for (const [a, b] of panes)
      if (x > a - 0.05 && x < b + 0.05 && z > p.kaca[0] - 0.05 && z < p.kaca[1] + 0.05)
        return x > a && x < b && z > p.kaca[0] && z < p.kaca[1] ? KACA : BINGKAI;
    return p.sisi(x, z, d, warna);
  };

  const zSisi = urut([
    p.bawah,
    p.bawah + 0.03,
    p.lantai,
    p.kacaPintu,
    p.pintuAtas - 0.04,
    p.pintuAtas,
    p.kaca[0] - 0.05,
    p.kaca[0],
    p.kaca[1],
    p.kaca[1] + 0.05,
    ...(jk ? [jk[2] - 0.05, jk[2], jk[3], jk[3] + 0.05] : []),
    ...p.zBatas,
    p.sisiAtas,
  ]).filter((z) => z >= p.bawah && z <= p.sisiAtas);
  const tAtap = p.puncak - p.sisiAtas;
  const sudutAtap = urut([
    ...Array.from({ length: 8 }, (_, k) => ((k + 1) / 8) * (Math.PI / 2)),
    ...p.zBatas.filter((z) => z > p.sisiAtas && z < p.puncak).map((z) => Math.asin(((z - p.sisiAtas) / tAtap) ** 1.5)),
  ]);
  const H: [number, number][] = [
    ...zSisi.map((z): [number, number] => [hw, z]),
    ...sudutAtap.map((t): [number, number] =>
      t > Math.PI / 2 - 1e-9 ? [0, p.puncak] : [hw * Math.cos(t) ** (2 / 3), p.sisiAtas + tAtap * Math.sin(t) ** (2 / 3)],
    ),
  ];
  const cincin: [number, number][] = [...H.map(([h, z]): [number, number] => [-h, z]), ...H.slice(0, -1).reverse()];
  const n = cincin.length;

  const h = p.lebarPintu / 2;
  const xs0 = [-XE, -XE + 0.03, XE - 0.03, XE, ...panes.flatMap(([a, b]) => [a - 0.05, a, b, b + 0.05])];
  for (const c of p.pintu) xs0.push(c - h, c - h + 0.04, c - h + 0.16, c - 0.08, c - 0.015, c + 0.015, c + 0.08, c + h - 0.16, c + h - 0.04, c + h);
  if (kabin) {
    for (let k = 1; k < 16; k++) xs0.push(XE - (p.zona * k) / 16);
    xs0.push(XE - p.kabinSisi, ...(p.xKabin ?? []).map((d) => XE - d));
    if (jk) xs0.push(...[jk[0] - 0.05, jk[0], jk[1], jk[1] + 0.05].map((d) => XE - d));
  }
  const xs = urut(xs0.filter((x) => x >= -XE && x <= XE));

  const x0 = XE - p.zona;
  const def = (x: number, y: number, z: number): V3 => {
    if (!kabin || x <= x0) return [x, y, z];
    const F = Math.max(x0 + 0.05, XE - p.miring(z) - bulat(Math.abs(y), hw, p.sudut) - bulat(z, p.puncak, p.ujungAtap));
    return [x0 + ((x - x0) / p.zona) * (F - x0), y, z];
  };

  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = cincin[j];
      const b = cincin[(j + 1) % n];
      const w = j === n - 1 ? KOLONG : kelas((xs[i] + xs[i + 1]) / 2, (a[1] + b[1]) / 2);
      const A = def(xs[i], a[0], a[1]);
      const B = def(xs[i + 1], a[0], a[1]);
      const C = def(xs[i + 1], b[0], b[1]);
      const D = def(xs[i], b[0], b[1]);
      r.tri(w, A, B, C);
      r.tri(w, A, C, D);
    }

  const tutup = (us: number[], x: number, muka: boolean) => {
    for (let i = 0; i < H.length - 1; i++)
      for (let j = 0; j < us.length - 1; j++) {
        const t = (ii: number, jj: number): V3 => (muka ? def(x, us[jj] * H[ii][0], H[ii][1]) : [x, us[jj] * H[ii][0], H[ii][1]]);
        const zm = (H[i][1] + H[i + 1][1]) / 2;
        const w = muka ? p.muka(Math.abs((us[j] + us[j + 1]) / 2), zm, ekor, warna) : p.sisi(x, zm, Infinity, warna);
        const [A, B, C, D] = [t(i, j), t(i, j + 1), t(i + 1, j + 1), t(i + 1, j)];
        if (x > 0) {
          r.tri(w, A, B, C);
          r.tri(w, A, C, D);
        } else {
          r.tri(w, A, C, B);
          r.tri(w, A, D, C);
        }
      }
  };
  tutup(kabin ? urut([...Array.from({ length: 21 }, (_, i) => i / 10 - 1), ...p.uBatas, ...p.uBatas.map((u) => -u)]) : [-1, 1], XE, kabin);
  tutup([-1, 1], -XE, false);
}

function kolong(r: Rakit, p: Profil, kabin: boolean) {
  for (const c of [-(XE - 3.1), XE - 3.1]) {
    r.kotak(KOLONG, c - 1.3, c + 1.3, -1.0, 1.0, 0.42, 0.85);
    for (const dx of [-1.05, 1.05]) for (const y of [-0.74, 0.74]) r.silinder(["baja", "#4a4d52"], 0.43, 0.13, c + dx, y, 0.43);
  }
  r.kotak(["cat", "#303337"], -4.6, -0.4, -1.05, 1.05, 0.5, p.bawah);
  r.kotak(["cat", "#2c2f33"], 0.4, 4.8, -1.05, 1.05, 0.55, p.bawah);
  const bordes: Cat = ["cat", "#2a2c30"];
  r.kotak(bordes, -XE - 0.6, -XE + 0.05, -0.62, 0.62, p.lantai, p.pintuAtas + 0.05);
  if (!kabin) r.kotak(bordes, XE - 0.05, XE + 0.6, -0.62, 0.62, p.lantai, p.pintuAtas + 0.05);
}

let bayangan: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
const BAYANGAN = () => {
  if (bayangan) return bayangan;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.shadowColor = "#000";
  g.shadowBlur = 14;
  g.shadowOffsetX = 1000;
  g.fillStyle = "#000";
  g.beginPath();
  g.roundRect(18 - 1000, 13, 220, 38, 12);
  g.fill();
  return (bayangan = {
    geo: new THREE.PlaneGeometry(PANJANG + 2.5, 4.6),
    mat: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }),
  });
};

let sorot: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
const SOROT = () => {
  if (sorot) return sorot;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(0, 64, 0, 0, 64, 256);
  grad.addColorStop(0, "rgba(255,240,205,0.95)");
  grad.addColorStop(1, "rgba(255,240,205,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 54);
  g.lineTo(256, 0);
  g.lineTo(256, 128);
  g.lineTo(0, 74);
  g.closePath();
  g.fill();
  return (sorot = {
    geo: new THREE.PlaneGeometry(45, 16),
    mat: new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  });
};

function daunPintu(p: Profil, arah: -1 | 1) {
  const r = new Rakit();
  const hw = p.lebar / 2;
  const h = p.lebarPintu / 2;
  for (const c of p.pintu) {
    const [a, b] = arah < 0 ? [c - h + 0.04, c - 0.008] : [c + 0.008, c + h - 0.04];
    const [ka, kb] = arah < 0 ? [a + 0.12, b - 0.07] : [a + 0.07, b - 0.12];
    for (const s of [-1, 1]) {
      const y = (d0: number, d1: number): [number, number] => (s > 0 ? [hw + d0, hw + d1] : [-hw - d1, -hw - d0]);
      r.kotak(p.pintuWarna, a, b, ...y(0.004, 0.04), p.lantai, p.pintuAtas - 0.04);
      r.kotak(KACA, ka, kb, ...y(0.004, 0.055), p.kacaPintu, p.kaca[1]);
    }
  }
  return r.bagian(AO_KERETA);
}

// Semua tulisan satu stasiun di satu kanvas (atlas) → satu mesh, satu draw call per stasiun.
const WILAYAH = {
  biru: [0, 0, 512, 96],
  klasik: [0, 96, 512, 136],
  jalur1: [0, 232, 256, 80],
  jalur2: [256, 232, 256, 80],
  gelap: [0, 312, 512, 72],
} as const;
type Wilayah = keyof typeof WILAYAH;
// [x, y, z, setengah lebar, setengah tinggi, arah normal di sumbu y, isi] untuk sisi peron y > 0.
type Muka = [number, number, number, number, number, number, Wilayah];
const MUKA_PAPAN: Muka[] = [
  ...[-40, 40].flatMap((x): Muka[] => [
    [x, 4.58, 3.25, 1.8, 0.34, -1, "biru"],
    [x, 4.62, 3.25, 1.8, 0.34, 1, "biru"],
  ]),
  [0, 4.58, 3.25, 0.8, 0.25, -1, "jalur1"],
  [0, 4.62, 3.25, 0.8, 0.25, 1, "jalur1"],
  ...[-70, 70].flatMap((x): Muka[] => [
    [x, 4.89, 2.9, 1.7, 0.45, -1, "klasik"],
    [x, 4.98, 2.9, 1.75, 0.5, 1, "gelap"],
  ]),
];
const SEMUA_MUKA: Muka[] = [...MUKA_PAPAN, ...MUKA_PAPAN.map(([x, y, z, l, t, h, w]): Muka => [-x, -y, z, l, t, -h, w === "jalur1" ? "jalur2" : w])];

function tulis(g: CanvasRenderingContext2D, teks: string, w: Wilayah, latar: string, tinta: string, bingkai?: string) {
  const [x, y, lb, tg] = WILAYAH[w];
  g.fillStyle = latar;
  g.fillRect(x, y, lb, tg);
  if (bingkai) {
    g.strokeStyle = bingkai;
    g.lineWidth = 10;
    g.strokeRect(x + 5, y + 5, lb - 10, tg - 10);
  } else {
    g.fillStyle = tinta;
    g.fillRect(x, y + tg - 12, lb, 4);
  }
  g.fillStyle = tinta;
  let ukuran = Math.round(tg * 0.56);
  do g.font = `700 ${ukuran--}px system-ui, sans-serif`;
  while (g.measureText(teks).width > lb - 42 && ukuran > 16);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(teks, x + lb / 2, y + tg / 2 + 2);
}

function papanStasiun(nama: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d")!;
  const teks = nama.toUpperCase();
  tulis(g, teks, "biru", "#1f4e9c", "#ffffff");
  tulis(g, teks, "klasik", "#ffffff", "#111111", "#1f2a63");
  tulis(g, "JALUR 1", "jalur1", "#f2c230", "#1b1b1b", "#1b1b1b");
  tulis(g, "JALUR 2", "jalur2", "#f2c230", "#1b1b1b", "#1b1b1b");
  g.fillStyle = "#2a2e33";
  g.fillRect(...WILAYAH.gelap);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const pos = new THREE.BufferAttribute(new Float32Array(SEMUA_MUKA.length * 12), 3);
  const uv = new Float32Array(SEMUA_MUKA.length * 8);
  const indeks: number[] = [];
  SEMUA_MUKA.forEach(([, , , , , , w], i) => {
    const [x, y, lb, tg] = WILAYAH[w];
    const [u0, u1, v0, v1] = [(x + 2) / 512, (x + lb - 2) / 512, 1 - (y + tg - 2) / 384, 1 - (y + 2) / 384];
    uv.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
    indeks.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", pos);
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(indeks);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  let lebarLalu = 0;
  return {
    mesh,
    letak(m: THREE.Matrix4, lebar: number) {
      mesh.matrix.copy(m);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.visible = true;
      if (lebar === lebarLalu) return;
      lebarLalu = lebar;
      // Induk hanya melebar di y/z, jadi lebar papan (x) dikali sendiri supaya tulisan tidak gepeng.
      SEMUA_MUKA.forEach(([x, y, z, l, t, h], i) => {
        const dx = -h * l * lebar;
        (pos.array as Float32Array).set([x - dx, y, z - t, x + dx, y, z - t, x + dx, y, z + t, x - dx, y, z + t], i * 12);
      });
      pos.needsUpdate = true;
    },
    buang() {
      geo.dispose();
      tex.dispose();
      mat.dispose();
    },
  };
}

const acakDari = (benih: number) => () => ((benih = (Math.imul(benih, 1664525) + 1013904223) >>> 0) / 4294967296);
const pilih = <T>(xs: readonly T[], a: () => number) => xs[Math.floor(a() * xs.length)];
const BAJU = ["#c0392b", "#2e86de", "#f5f6fa", "#27ae60", "#f39c12", "#8e44ad", "#2c3e50", "#e84393", "#16a085", "#d35400", "#7f8c8d", "#1e3799", "#f1c40f"];
const CELANA = ["#2d3436", "#34495e", "#1e272e", "#576574", "#3d3d3d", "#4a3b2a"];
const KULIT = ["#c68642", "#e0ac69", "#8d5524", "#d9a066", "#b5774a"];
const KERUDUNG = ["#e84393", "#0984e3", "#6c5ce7", "#f8f8f8", "#2d3436", "#a29bfe", "#fd79a8", "#00b894"];
const TAS = ["#1b1b1b", "#2f3640", "#c23616", "#273c75", "#6d4c41"];

function orang(r: Rakit, x: number, y: number, hadap: number, a: () => number) {
  const M = new THREE.Matrix4().makeTranslation(x, y, 0.9).multiply(new THREE.Matrix4().makeRotationZ(hadap));
  const t = 0.88 + a() * 0.22;
  const k = (w: Cat, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    r.geo(w, new THREE.BoxGeometry(x1 - x0, y1 - y0, (z1 - z0) * t), M.clone().multiply(new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, ((z0 + z1) / 2) * t)));
  const kulit: Cat = ["cat", pilih(KULIT, a)];
  const baju: Cat = ["cat", pilih(BAJU, a)];
  k(["cat", pilih(CELANA, a)], -0.11, 0.11, -0.17, 0.17, 0, 0.82);
  k(baju, -0.13, 0.13, -0.22, 0.22, 0.82, 1.4);
  for (const s of [-1, 1]) k(baju, -0.06, 0.06, s > 0 ? 0.22 : -0.29, s > 0 ? 0.29 : -0.22, 0.86, 1.38);
  if (a() < 0.35) {
    k(["cat", pilih(KERUDUNG, a)], -0.12, 0.12, -0.13, 0.13, 1.36, 1.7);
    k(kulit, 0.12, 0.13, -0.07, 0.07, 1.45, 1.6);
  } else {
    k(kulit, -0.1, 0.1, -0.09, 0.09, 1.4, 1.62);
    k(["cat", "#1b1b1b"], -0.11, 0.09, -0.1, 0.1, 1.58, 1.68);
  }
  if (a() < 0.35) k(["cat", pilih(TAS, a)], -0.26, -0.13, -0.14, 0.14, 0.95, 1.32);
}

const VARIAN_PERON = 3;
const peronCetak: Cetak[] = [];
// Peron dua sisi beserta isinya (tanpa tulisan); digambar sebagai instans, sama untuk semua stasiun satu varian.
function peronBagian(varian: number) {
  if (peronCetak[varian]) return peronCetak[varian];
  const r = new Rakit();
  const acak = acakDari(varian * 7919 + 17);
  for (const s of [-1, 1]) {
    const y = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    r.kotak(["cat", "#c4c7cb"], -80, 80, ...y(1.75, 5.25), 0, 0.9);
    r.kotak(["cat", "#f2c230"], -80, 80, ...y(1.75, 2.0), 0.9, 0.92);
    for (let x = -60; x <= 60; x += 12) r.kotak(["baja", "#7d848c"], x - 0.12, x + 0.12, ...y(3.85, 4.1), 0.9, 5.4);
    r.kotak(["cat", "#56606b"], -64, 64, ...y(1.5, 5.7), 5.4, 5.58);
    r.kotak(["cat", "#e6e8ea"], -64.1, 64.1, ...y(1.4, 1.5), 5.3, 5.62);
    for (const x of [-41.7, -38.3, 38.3, 41.7, -0.85, 0.85]) r.kotak(["baja", "#5d646c"], x - 0.05, x + 0.05, ...y(4.65, 4.73), 0.9, 3.6);
    for (const x of [-71.5, -68.5, 68.5, 71.5]) r.kotak(["baja", "#5d646c"], x - 0.06, x + 0.06, ...y(4.91, 4.96), 0.9, 3.4);
    for (let x = -54; x <= 54; x += 12) {
      r.kotak(["cat", "#2f6fb0"], x - 1.2, x + 1.2, ...y(4.3, 4.75), 1.32, 1.38);
      r.kotak(["cat", "#2f6fb0"], x - 1.2, x + 1.2, ...y(4.68, 4.75), 1.38, 1.85);
      for (const dx of [-1.0, 1.0]) r.kotak(["baja", "#5d646c"], x + dx - 0.04, x + dx + 0.04, ...y(4.4, 4.7), 0.9, 1.32);
    }
    for (const x of [-24, 24]) r.silinder(["cat", "#2e8b57"], 0.22, 0.75, x, s * 4.5, 1.275, true);
    for (let i = 0; i < 26; i++) {
      const hadap = (s > 0 ? -Math.PI / 2 : Math.PI / 2) + (acak() < 0.3 ? acak() * Math.PI * 2 : (acak() - 0.5) * 0.8);
      orang(r, -58 + acak() * 116, s * (2.3 + acak() * 1.4), hadap, acak);
    }
  }
  return (peronCetak[varian] = r.bagian());
}

const LAMPU_PERON = new THREE.MeshBasicMaterial({ color: "#9aa0a6", toneMapped: false });
let lampuPeronGeo: THREE.BufferGeometry | null = null;
const LAMPU_PERON_GEO = () =>
  (lampuPeronGeo ??= mergeGeometries([-1, 1].flatMap((s) => Array.from({ length: 10 }, (_, k) => new THREE.BoxGeometry(0.9, 0.25, 0.08).translate(-54 + k * 12, s * 3.5, 5.36)))));

let sinar: { geo: THREE.BufferGeometry; mat: THREE.MeshBasicMaterial } | null = null;
const SINAR = () => {
  if (sinar) return sinar;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 32;
  const g = c.getContext("2d")!;
  const lintang = g.createLinearGradient(0, 0, 0, 32);
  lintang.addColorStop(0, "rgba(255,214,150,0)");
  lintang.addColorStop(0.5, "rgba(255,214,150,0.9)");
  lintang.addColorStop(1, "rgba(255,214,150,0)");
  g.fillStyle = lintang;
  g.fillRect(0, 0, 256, 32);
  g.globalCompositeOperation = "destination-in";
  const bujur = g.createLinearGradient(0, 0, 256, 0);
  bujur.addColorStop(0, "rgba(0,0,0,0)");
  bujur.addColorStop(0.08, "rgba(0,0,0,1)");
  bujur.addColorStop(0.92, "rgba(0,0,0,1)");
  bujur.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = bujur;
  g.fillRect(0, 0, 256, 32);
  return (sinar = {
    geo: mergeGeometries([-1, 1].map((s) => new THREE.PlaneGeometry(128, 3.4).translate(0, s * 3.5, 0.95))),
    mat: new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  });
};

let gedungCetak: Cetak | null = null;
const GEDUNG = () => {
  if (gedungCetak) return gedungCetak;
  const r = new Rakit();
  r.kotak(["cat", "#b9b2a3"], -32.3, 32.3, -19.3, -6.7, 0, 0.6);
  r.kotak(["cat", "#ede3cf"], -32, 32, -19, -7, 0, 7.5);
  for (let k = 0; k < 8; k++) {
    const x0 = -29 + k * 7.4;
    r.kotak(KACA, x0, x0 + 5.4, -7.04, -6.96, 3.4, 5.9);
    r.kotak(KACA, x0, x0 + 5.4, -19.04, -18.96, 3.4, 5.9);
  }
  r.kotak(["cat", "#3a3f46"], -5, 5, -19.06, -18.98, 0.6, 3.2);
  r.kotak(["cat", "#56606b"], -9, 9, -22.5, -19, 4.2, 4.45);
  for (const x of [-8.6, 8.6]) r.kotak(["baja", "#7d848c"], x - 0.12, x + 0.12, -22.4, -22.16, 0, 4.2);
  const atap = new THREE.Shape([new THREE.Vector2(-6.4, 7.5), new THREE.Vector2(-13, 11.2), new THREE.Vector2(-19.6, 7.5)]);
  r.geo(["cat", "#9c3d2b"], new THREE.ExtrudeGeometry(atap, { depth: 66, bevelEnabled: false }), new THREE.Matrix4().set(0, 0, 1, -33, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  return (gedungCetak = r.bagian());
};

let tiangGeo: THREE.BufferGeometry | null = null;
const TIANG = () =>
  (tiangGeo ??= mergeGeometries(
    [
      new THREE.BoxGeometry(0.28, 0.28, 7).translate(0, 2.75, 3.5),
      new THREE.BoxGeometry(0.12, 2.9, 0.12).translate(0, 1.4, 6.2),
      new THREE.BoxGeometry(0.08, 2.9, 0.08).translate(0, 1.4, 5.2),
    ].map((g) => {
      g.deleteAttribute("uv");
      return g;
    }),
  ));
const JARAK_TIANG = 50;
const TIANG_MAKS = 600;
const TINGGI_KAWAT = [5.2, 6.2];

let palangCetak: { tiang: Cetak; lengan: Cetak; gardu: Cetak } | null = null;
// Rangka lokal satu sisi palang: x = arah jalan (menjauh dari rel), y = melintang jalan, tiang di y = -4.2.
const PALANG = () => {
  if (palangCetak) return palangCetak;
  const t = new Rakit();
  for (let k = 0; k < 8; k++) t.kotak(["cat", k % 2 ? "#f4f4f2" : "#1c1c1c"], -0.08, 0.08, -4.28, -4.12, k * 0.4, Math.min(3, (k + 1) * 0.4));
  t.kotak(["cat", "#d9d4c5"], -0.6, 0, -4.8, -4.32, 0, 0.85);
  for (const dy of [-0.32, 0.32]) {
    t.kotak(HITAM, 0.08, 0.3, -4.35 + dy, -4.05 + dy, 2.3, 2.6);
    t.kotak(HITAM, 0.3, 0.44, -4.35 + dy, -4.05 + dy, 2.58, 2.62);
  }
  t.kotak(HITAM, 0.06, 0.1, -4.75, -3.65, 2.22, 2.68);
  for (const s of [-1, 1]) {
    t.batang(["cat", "#d01f1f"], [0.13, -4.75, 3.25 - s * 0.35], [0.13, -3.65, 3.25 + s * 0.35], 0.2);
    t.batang(["cat", "#f4f4f2"], [0.17, -4.72, 3.25 - s * 0.33], [0.17, -3.68, 3.25 + s * 0.33], 0.13);
  }
  const l = new Rakit();
  for (let k = 0; k < 13; k++) l.kotak(["cat", k % 2 ? "#f4f4f2" : "#d01f1f"], -0.05, 0.05, k * 0.6, (k + 1) * 0.6, -0.07, 0.07);
  l.kotak(["cat", "#3a3e43"], -0.12, 0.12, -0.7, 0, -0.15, 0.15);
  const g = new Rakit();
  g.kotak(["cat", "#ece4d0"], 1, 3.4, -8, -5.6, 0, 2.5);
  g.kotak(KACA, 1.4, 3.0, -5.63, -5.57, 1.2, 2.0);
  g.kotak(KACA, 0.96, 1.04, -7.4, -6.2, 1.2, 2.0);
  g.kotak(["cat", "#5b3a29"], 3.38, 3.44, -7.6, -6.8, 0, 2.1);
  g.kotak(["cat", "#b5462f"], 0.8, 3.6, -8.2, -5.4, 2.5, 2.72);
  return (palangCetak = { tiang: t.bagian(), lengan: l.bagian(), gardu: g.bagian() });
};

let kilau: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
const KILAU = () => {
  if (kilau) return kilau;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return (kilau = {
    geo: new THREE.PlaneGeometry(1, 1),
    mat: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  });
};

let bayangBulat: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
const BAYANG_BULAT = () => {
  if (bayangBulat) return bayangBulat;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(0,0,0,0.85)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.55)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return (bayangBulat = {
    geo: new THREE.PlaneGeometry(1, 1),
    mat: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.3, depthWrite: false }),
  });
};

// Lambert + flat shading: murah per piksel, cocok untuk ratusan pohon low-poly.
const BAHAN_POHON = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
let pohonGeo: THREE.BufferGeometry[] | null = null;
// [rindang, kelapa]; warna tiap bagian bergradasi gelap (bawah) ke terang (atas).
const POHON = () => {
  if (pohonGeo) return pohonGeo;
  const w = new THREE.Color();
  const warnai = (g: THREE.BufferGeometry, bawah: string, atas = bawah) => {
    const x = g.index ? g.toNonIndexed() : g;
    x.deleteAttribute("uv");
    const p = x.getAttribute("position");
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < p.count; i++) {
      z0 = Math.min(z0, p.getZ(i));
      z1 = Math.max(z1, p.getZ(i));
    }
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      w.copy(keWarna(bawah)).lerp(keWarna(atas), (p.getZ(i) - z0) / (z1 - z0 || 1));
      c.set([w.r, w.g, w.b], i * 3);
    }
    x.setAttribute("color", new THREE.BufferAttribute(c, 3));
    return x;
  };
  const tegak = (r0: number, r1: number, h: number, segi: number, tingkat = 1) =>
    new THREE.CylinderGeometry(r0, r1, h, segi, tingkat, true).rotateX(Math.PI / 2).translate(0, 0, h / 2);
  const rindang = mergeGeometries([
    warnai(tegak(0.17, 0.28, 3.4, 6), "#3f2d1f", "#6b4f37"),
    ...[
      [0, 0, 4.9, 2.5],
      [1.3, 0.6, 4.2, 1.8],
      [-1.1, -0.8, 4.4, 1.9],
      [0.3, -0.2, 6.1, 1.7],
    ].map(([x, y, z, r]) => warnai(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), "#284f24", "#62a248")),
  ]);
  const batang = tegak(0.13, 0.2, 8, 5, 4);
  const p = batang.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.9 * (p.getZ(i) / 8) ** 2);
  const kelapa = mergeGeometries([
    warnai(batang, "#6e5d47", "#9a8668"),
    ...Array.from({ length: 7 }, (_, k) =>
      warnai(
        new THREE.BoxGeometry(3.2, 0.5, 0.05)
          .translate(1.6, 0, 0)
          .rotateY(0.35 + (k % 2) * 0.25)
          .rotateZ((k / 7) * Math.PI * 2 + 0.3)
          .translate(0.9, 0, 8),
        "#3a6f27",
        "#6fa83d",
      ),
    ),
    warnai(new THREE.IcosahedronGeometry(0.45, 0).translate(0.9, 0, 7.7), "#5a4620"),
  ]);
  return (pohonGeo = [rindang, kelapa]);
};

const DIESEL: Partial<Record<KunciGaya, boolean>> = { prameks: true, yia: true };

const bahanPintu = new Map<THREE.Material, THREE.Material>();
// Daun pintu digeser di shader (atribut `geser` per titik × `buka` per instans), jadi pintu ikut satu draw call dengan badan.
const PINTU = (m: THREE.Material) => {
  if (m === BAHAN().nyala) return m;
  let x = bahanPintu.get(m);
  if (!x) {
    x = m.clone();
    x.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float geser;\nattribute float buka;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += geser * buka;");
    };
    x.customProgramCacheKey = () => "pintu";
    bahanPintu.set(m, x);
  }
  return x;
};

type Bagian = { geo: THREE.BufferGeometry; mat: THREE.Material; putar: boolean };
const cetakan = new Map<string, Bagian[]>();
function gerbong(g: KunciGaya, jenis: JenisGerbong, warna: string, kunci: string) {
  let hasil = cetakan.get(kunci);
  if (hasil) return hasil;
  const p = PROFIL[g];
  const r = new Rakit();
  const kabin = jenis === "depan" || jenis === "belakang";
  const putar = jenis === "belakang";
  badan(r, p, kabin, putar, warna);
  kolong(r, p, kabin);
  p.atas?.(r, jenis, p);
  if (kabin) p.depan?.(r, warna);
  const perBahan = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const tambahkan = (bagian: Cetak, geser: number) => {
    for (const b of bagian) {
      b.geo.setAttribute("geser", new THREE.BufferAttribute(new Float32Array(b.geo.getAttribute("position").count).fill(geser), 1));
      perBahan.set(b.mat, [...(perBahan.get(b.mat) ?? []), b.geo]);
    }
  };
  tambahkan(r.bagian(AO_KERETA), 0);
  tambahkan(daunPintu(p, -1), -1);
  tambahkan(daunPintu(p, 1), 1);
  hasil = [...perBahan].map(([mat, geos]) => ({ geo: mergeGeometries(geos), mat: PINTU(mat), putar }));
  cetakan.set(kunci, hasil);
  return hasil;
}

const instans = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.frustumCulled = false;
  im.count = 0;
  im.visible = false;
  return im;
};
// Instans kosong disembunyikan: three.js tetap memasang shader & uniform untuk mesh dengan count 0.
const selesai = (im: THREE.InstancedMesh, n: number) => {
  im.count = n;
  im.visible = n > 0;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
};

export type Peron = { lng: number; lat: number; arah: number; nama: string; besar: boolean };
export type Perlintasan = { lng: number; lat: number; jalan: number; rel: number };
export type Pohon = { mx: number; my: number; jenis: number; besar: number; putar: number; rona: number };
type Tiang = { mx: number; my: number; arah: number; garis: number; urut: number };
type DataPalang = Perlintasan & { mx: number; my: number; asli: Perlintasan };
const PALANG_MAKS = 48;
const JANGKAU_PALANG = 1500;
const DEKAT_PALANG = 170;
const KILAU_MAKS = 512;
const ASAP_MAKS = 400;
const SOROT_MAKS = 64;
const UMUR_ASAP = 2.4;
const PERON_MAKS = 40;
const JANGKAU_PERON = 2500;
const PAPAN_JANGKAU = 1200;
const PAPAN_BUANG = 4000;
const POHON_MAKS = 1400;
export const JANGKAU_POHON = 1000;
export const ZOOM_POHON = 15.5;
// Benda diam baru dihitung ulang bila pusat peta bergeser sejauh ini (m), atau skala/zoom/data/menit berubah.
const GESER_STATIS = 250;
// Titik nol adegan dipindah bila pusat menjauh sejauh ini (m), supaya koordinat float tetap kecil.
const GESER_JANGKAR = 1500;

export function lapisanKereta3d(id: string, gelap: boolean) {
  let map: MaplibreMap | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.matrixWorldAutoUpdate = false;
  const langit = new THREE.HemisphereLight(0xffffff, 0x50555c, 1);
  const matahari = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(langit, matahari);
  let tema = gelap ? 0.55 : 1;
  const C = (hex: string) => new THREE.Color(hex);
  const SIANG = C("#fff4e2");
  const SENJA = C("#ffad66");
  const BULAN = C("#8fa6ff");
  const LANGIT_SIANG = C("#d6e6ff");
  const LANGIT_SENJA = C("#ffc9a0");
  const LANGIT_MALAM = C("#2c3a6a");
  const TANAH_SIANG = C("#7d725f");
  const TANAH_MALAM = C("#16171d");
  const KACA_SIANG = C("#0b1e36");
  const KACA_MALAM = C("#ffbf66");
  const LAMPU_MATI = C("#9aa0a6");
  const LAMPU_NYALA = C("#ffe2a8");
  const arahMatahari = new THREE.Vector3();

  const aturCahaya = (menit: number) => {
    const f = faktorSiang(menit);
    const senja = faktorSenja(menit);
    const malam = 1 - f;
    langit.intensity = 1.15 * tema * (0.3 + 0.7 * f);
    langit.color.copy(LANGIT_MALAM).lerp(LANGIT_SIANG, f).lerp(LANGIT_SENJA, 0.5 * senja);
    langit.groundColor.copy(TANAH_MALAM).lerp(TANAH_SIANG, f);
    matahari.intensity = 2.3 * tema * (0.15 + 0.85 * f);
    matahari.color.copy(BULAN).lerp(SIANG, f).lerp(SENJA, 0.8 * senja);
    arahMatahari.copy(arahCahaya(menit, matahari.position));
    scene.environmentIntensity = tema * (0.25 + 0.75 * f);
    for (const k of [BAHAN().kaca, PINTU(BAHAN().kaca)] as THREE.MeshStandardMaterial[]) {
      k.emissive.copy(KACA_SIANG).lerp(KACA_MALAM, malam);
      k.emissiveIntensity = 1 - 0.45 * malam;
    }
    SOROT().mat.opacity = 0.6 * malam;
    SOROT().mat.visible = malam > 0.05;
    BAYANGAN().mat.opacity = 0.18 + 0.32 * f;
    BAYANG_BULAT().mat.opacity = 0.1 + 0.3 * f;
    LAMPU_PERON.color.copy(LAMPU_MATI).lerp(LAMPU_NYALA, malam);
    SINAR().mat.opacity = 0.45 * malam;
    SINAR().mat.visible = malam > 0.05;
    return f;
  };

  const tambah = <T extends THREE.Object3D>(o: T) => {
    scene.add(o);
    return o;
  };
  const imDari = (c: Cetak, n: number) => c.map((b) => tambah(instans(b.geo, b.mat, n)));

  // Benda diam: matriksnya hanya ditulis di bangunStatis.
  const tiang = tambah(instans(TIANG(), new THREE.MeshStandardMaterial({ color: "#6f767e", metalness: 0.5, roughness: 0.45 }), TIANG_MAKS));
  const kawatPos = new Float32Array(TIANG_MAKS * TINGGI_KAWAT.length * 6);
  const kawatGeo = new THREE.BufferGeometry();
  kawatGeo.setAttribute("position", new THREE.BufferAttribute(kawatPos, 3));
  const kawat = tambah(new THREE.LineSegments(kawatGeo, new THREE.LineBasicMaterial({ color: "#2f3338" })));
  kawat.frustumCulled = false;
  const peronIm = Array.from({ length: VARIAN_PERON }, (_, k) => imDari(peronBagian(k), PERON_MAKS));
  const gedungIm = imDari(GEDUNG(), PERON_MAKS);
  const lampuPeronIm = tambah(instans(LAMPU_PERON_GEO(), LAMPU_PERON, PERON_MAKS * VARIAN_PERON));
  const sinarIm = tambah(instans(SINAR().geo, SINAR().mat, PERON_MAKS * VARIAN_PERON));
  const tiangPalang = imDari(PALANG().tiang, PALANG_MAKS * 2);
  const garduPalang = imDari(PALANG().gardu, PALANG_MAKS);
  const pohonIm = POHON().map((g) => tambah(instans(g, BAHAN_POHON, POHON_MAKS)));
  const bayangPohon = tambah(instans(BAYANG_BULAT().geo, BAYANG_BULAT().mat, POHON_MAKS * 2));
  bayangPohon.renderOrder = -1;
  // Benda bergerak: ditulis tiap frame.
  const lenganPalang = imDari(PALANG().lengan, PALANG_MAKS * 2);
  const lampuPalang = tambah(instans(new THREE.BoxGeometry(0.03, 0.2, 0.2), new THREE.MeshBasicMaterial({ toneMapped: false }), PALANG_MAKS * 4));
  const buatBayangan = (n: number) => {
    const im = tambah(instans(BAYANGAN().geo, BAYANGAN().mat, n));
    im.renderOrder = -1;
    return im;
  };
  let bayanganIm = buatBayangan(64);
  const sorotIm = tambah(instans(SOROT().geo, SOROT().mat, SOROT_MAKS));
  const asap = tambah(
    instans(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: "#8e9197", roughness: 1, transparent: true, opacity: 0.3, depthWrite: false }),
      ASAP_MAKS,
    ),
  );
  const kilauIm = tambah(instans(KILAU().geo, KILAU().mat, KILAU_MAKS));
  const instansGerbong = new Map<string, { ims: THREE.InstancedMesh[]; buka: (THREE.InstancedBufferAttribute | undefined)[] }>();

  let peronData: (Peron & { mx: number; my: number })[] = [];
  const papanObj: (ReturnType<typeof papanStasiun> | undefined)[] = [];
  let tiangData: Tiang[] = [];
  let palangData: DataPalang[] = [];
  let pohonData: Pohon[] = [];
  let pose: Pose[] = [];
  let skala: Skala = { panjang: 1, lebar: 1 };
  let envSiap = false;
  let versiData = 0;
  const bukaPalang = new WeakMap<Perlintasan, number>();
  const palangDekat: { p: DataPalang; dasar: [THREE.Matrix4, THREE.Matrix4] }[] = [];
  let nPalangDekat = 0;
  const kepul: { mx: number; my: number; z: number; umur: number; sl: number }[] = [];
  const kelompok = new Map<string, Pose[]>();
  const matGerbong: THREE.Matrix4[] = [];
  const titikKereta: number[] = [];
  let waktuLalu = 0;
  let bingkai = 0;
  let kunciStatis = "";
  const pusatStatis = { x: Infinity, y: Infinity };

  const bantu = new THREE.Matrix4();
  const L = new THREE.Matrix4();
  const T = new THREE.Matrix4();
  const R = new THREE.Matrix4();
  const PUTAR_BALIK = new THREE.Matrix4().makeRotationZ(Math.PI);
  const tanpaPutar = new THREE.Quaternion();
  const putar = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "ZYX");
  const sumbuZ = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const ukuran = new THREE.Vector3();
  const mata = new THREE.Vector4();
  const mataV = new THREE.Vector3();
  const warna = new THREE.Color();
  const KILAU_PUTIH = new THREE.Color(1, 0.9, 0.7);
  const KILAU_MERAH = new THREE.Color(1, 0.1, 0.05);
  const LAMPU_MERAH = new THREE.Color(1, 0.12, 0.08);
  const LAMPU_REDUP = new THREE.Color(0.22, 0.05, 0.05);
  const mKilau = new THREE.Matrix4();
  const besarKilau = new THREE.Vector3();
  let nKilau = 0;
  // Pendar lampu sebagai papan yang selalu menghadap kamera.
  const tambahKilau = (p: THREE.Vector3, besar: number, w: THREE.Color, kuat: number) => {
    if (nKilau >= KILAU_MAKS) return;
    mKilau.lookAt(mataV, p, sumbuZ).scale(besarKilau.setScalar(besar)).setPosition(p);
    kilauIm.setMatrixAt(nKilau, mKilau);
    kilauIm.setColorAt(nKilau++, warna.copy(w).multiplyScalar(kuat));
  };

  // Titik nol adegan (merkator) dan skala meter→merkator di sana.
  const jangkar = { x: 0, y: 0, s: 1, versi: 0 };
  const ke = (mx: number, my: number, z = 0) => v.set((mx - jangkar.x) / jangkar.s, -(my - jangkar.y) / jangkar.s, z);

  const bangunStatis = (px: number, py: number, s: number, zoom: number) => {
    const lebar = skala.lebar;

    let nTiang = 0;
    let nKawat = 0;
    if (zoom >= 16.5) {
      const r = 1800 * s;
      let lalu: Tiang | null = null;
      let lx = 0;
      let ly = 0;
      for (const t of tiangData) {
        if (nTiang >= TIANG_MAKS) break;
        if (Math.abs(t.mx - px) > r || Math.abs(t.my - py) > r) {
          lalu = null;
          continue;
        }
        ke(t.mx, t.my);
        const x = v.x;
        const y = v.y;
        tiang.setMatrixAt(nTiang++, bantu.compose(v, putar.setFromAxisAngle(sumbuZ, t.arah), ukuran.set(1, lebar, lebar)));
        if (lalu && lalu.garis === t.garis && t.urut === lalu.urut + 1)
          for (const h of TINGGI_KAWAT) kawatPos.set([lx, ly, h * lebar, x, y, h * lebar], nKawat++ * 6);
        lalu = t;
        lx = x;
        ly = y;
      }
    }
    selesai(tiang, nTiang);
    kawatGeo.setDrawRange(0, nKawat * 2);
    kawatGeo.attributes.position.needsUpdate = true;
    kawat.visible = nKawat > 0;

    const nPeron = [0, 0, 0];
    let nGedung = 0;
    let nLampu = 0;
    for (let i = 0; i < peronData.length; i++) {
      const p = peronData[i];
      const jauh = Math.max(Math.abs(p.mx - px), Math.abs(p.my - py)) / s;
      let papan = papanObj[i];
      if (papan && jauh > PAPAN_BUANG) {
        scene.remove(papan.mesh);
        papan.buang();
        papan = papanObj[i] = undefined;
      }
      const k = i % VARIAN_PERON;
      if (zoom < 16 || jauh > JANGKAU_PERON || nPeron[k] >= PERON_MAKS) {
        if (papan) papan.mesh.visible = false;
        continue;
      }
      bantu.compose(ke(p.mx, p.my), putar.setFromAxisAngle(sumbuZ, p.arah), ukuran.set(1, lebar, lebar));
      for (const im of peronIm[k]) im.setMatrixAt(nPeron[k], bantu);
      nPeron[k]++;
      lampuPeronIm.setMatrixAt(nLampu, bantu);
      sinarIm.setMatrixAt(nLampu++, bantu);
      if (p.besar && nGedung < PERON_MAKS) {
        for (const im of gedungIm) im.setMatrixAt(nGedung, bantu);
        nGedung++;
      }
      if (jauh > PAPAN_JANGKAU) {
        if (papan) papan.mesh.visible = false;
        continue;
      }
      if (!papan) scene.add((papan = papanObj[i] = papanStasiun(p.nama)).mesh);
      papan.letak(bantu, lebar);
    }
    peronIm.forEach((ims, k) => ims.forEach((im) => selesai(im, nPeron[k])));
    gedungIm.forEach((im) => selesai(im, nGedung));
    selesai(lampuPeronIm, nLampu);
    selesai(sinarIm, nLampu);

    let nSisi = 0;
    nPalangDekat = 0;
    if (zoom >= 16)
      for (const p of palangData) {
        if (nPalangDekat >= PALANG_MAKS) break;
        if (Math.abs(p.mx - px) > JANGKAU_PALANG * s || Math.abs(p.my - py) > JANGKAU_PALANG * s) continue;
        const slot = (palangDekat[nPalangDekat] ??= { p, dasar: [new THREE.Matrix4(), new THREE.Matrix4()] });
        slot.p = p;
        ke(p.mx, p.my);
        const x = v.x;
        const y = v.y;
        const d = (5.5 * lebar) / Math.max(0.4, Math.abs(Math.sin(p.jalan - p.rel)));
        slot.dasar.forEach((D, sisi) => {
          const th = p.jalan + sisi * Math.PI;
          D.compose(v.set(x + Math.cos(th) * d, y + Math.sin(th) * d, 0), putar.setFromAxisAngle(sumbuZ, th), ukuran.setScalar(lebar));
          for (const im of tiangPalang) im.setMatrixAt(nSisi, D);
          nSisi++;
        });
        for (const im of garduPalang) im.setMatrixAt(nPalangDekat, slot.dasar[0]);
        nPalangDekat++;
      }
    tiangPalang.forEach((im) => selesai(im, nSisi));
    garduPalang.forEach((im) => selesai(im, nPalangDekat));

    const nPohon = [0, 0];
    let nBayang = 0;
    if (zoom >= ZOOM_POHON) {
      const r = JANGKAU_POHON * s;
      const sl = Math.sqrt(lebar);
      const datar = Math.hypot(arahMatahari.x, arahMatahari.y) || 1;
      const ux = -arahMatahari.x / datar;
      const uy = -arahMatahari.y / datar;
      const kot = Math.min(1.6, datar / Math.max(0.3, arahMatahari.z));
      const sudut = Math.atan2(uy, ux);
      for (const t of pohonData) {
        const k = t.jenis;
        if (nPohon[k] >= POHON_MAKS || Math.abs(t.mx - px) > r || Math.abs(t.my - py) > r) continue;
        const sk = t.besar * sl;
        ke(t.mx, t.my);
        const x = v.x;
        const y = v.y;
        pohonIm[k].setMatrixAt(nPohon[k], bantu.compose(v, putar.setFromAxisAngle(sumbuZ, t.putar), ukuran.setScalar(sk)));
        pohonIm[k].setColorAt(nPohon[k]++, warna.setRGB(0.82 + 0.3 * t.rona, 1.02 - 0.1 * t.rona, 0.85 - 0.08 * t.rona));
        // Bayangan tajuk jatuh sejauh tinggi × kotangen elevasi matahari.
        const jari = (k ? 2.4 : 3) * sk;
        const geser = (k ? 7 : 4.6) * sk * kot;
        bayangPohon.setMatrixAt(
          nBayang++,
          bantu.compose(v.set(x + ux * geser, y + uy * geser, 0.04), putar.setFromAxisAngle(sumbuZ, sudut), ukuran.set(2 * jari + 0.6 * geser, 2 * jari, 1)),
        );
      }
    }
    pohonIm.forEach((im, k) => selesai(im, nPohon[k]));
    selesai(bayangPohon, nBayang);
  };

  const layer: CustomLayerInterface = {
    id,
    type: "custom",
    renderingMode: "3d",
    onAdd(m, gl) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
      renderer.toneMapping = THREE.NeutralToneMapping;
      envSiap = false;
    },
    onRemove() {
      renderer?.dispose();
      renderer = null;
      map = null;
    },
    render(gl, args) {
      if (!renderer || !map) return;
      if (!envSiap) {
        const pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        pm.dispose();
        envSiap = true;
      }
      const pusat = MercatorCoordinate.fromLngLat(map.getCenter(), 0);
      const s = pusat.meterInMercatorCoordinateUnits();
      if (Math.abs(pusat.x - jangkar.x) > GESER_JANGKAR * s || Math.abs(pusat.y - jangkar.y) > GESER_JANGKAR * s) {
        jangkar.x = pusat.x;
        jangkar.y = pusat.y;
        jangkar.s = s;
        jangkar.versi++;
      }
      L.fromArray(args.defaultProjectionData.mainMatrix).multiply(T.makeTranslation(jangkar.x, jangkar.y, 0).scale(ukuran.set(jangkar.s, -jangkar.s, jangkar.s)));
      mata.set(0, 0, 1, 0).applyMatrix4(T.copy(L).invert());
      if (Math.abs(mata.w) > 1e-12) mataV.set(mata.x / mata.w, mata.y / mata.w, mata.z / mata.w);
      camera.projectionMatrix.copy(L).multiply(T.makeTranslation(mataV.x, mataV.y, mataV.z));
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.matrixWorld.makeTranslation(mataV.x, mataV.y, mataV.z);
      camera.matrixWorldInverse.makeTranslation(-mataV.x, -mataV.y, -mataV.z);

      const menit = menitDari(waktu());
      const f = aturCahaya(menit);
      const malam = 1 - f;
      const kini = performance.now();
      const dt = waktuLalu ? Math.min(0.1, (kini - waktuLalu) / 1000) : 0;
      waktuLalu = kini;
      const zoom = map.getZoom();

      // Lebar dikuantisasi per 1/16 oktaf (≈4%): zoom yang berubah kontinu tidak membangun ulang statis tiap frame.
      const kunci = `${jangkar.versi}|${Math.round(Math.log2(skala.lebar) * 16)}|${+(zoom >= ZOOM_POHON)}${+(zoom >= 16)}${+(zoom >= 16.5)}|${versiData}|${Math.floor(menit)}`;
      if (kunci !== kunciStatis || Math.abs(pusat.x - pusatStatis.x) > GESER_STATIS * s || Math.abs(pusat.y - pusatStatis.y) > GESER_STATIS * s) {
        kunciStatis = kunci;
        pusatStatis.x = pusat.x;
        pusatStatis.y = pusat.y;
        bangunStatis(pusat.x, pusat.y, s, zoom);
      }

      nKilau = 0;
      titikKereta.length = 0;
      const geserBay = f > 0.05 ? Math.min(3.5, 1.6 / Math.tan(Math.max(0.2, Math.asin(arahMatahari.z)))) * skala.lebar : 0;
      const datar = Math.hypot(arahMatahari.x, arahMatahari.y) || 1;
      const bx = (-arahMatahari.x / datar) * geserBay;
      const by = (-arahMatahari.y / datar) * geserBay;
      for (const daftar of kelompok.values()) daftar.length = 0;
      for (const ps of pose) {
        const k = ps.gaya + "|" + ps.jenis + "|" + ps.warna;
        let daftar = kelompok.get(k);
        if (!daftar) kelompok.set(k, (daftar = []));
        daftar.push(ps);
      }
      while (matGerbong.length < pose.length) matGerbong.push(new THREE.Matrix4());
      if (bayanganIm.instanceMatrix.count < pose.length) {
        scene.remove(bayanganIm);
        bayanganIm.dispose();
        bayanganIm = buatBayangan(pose.length * 2);
      }
      let nBay = 0;
      let nSorot = 0;
      bingkai++;
      for (const [k, daftar] of kelompok) {
        if (!daftar.length) continue;
        const bagian = gerbong(daftar[0].gaya, daftar[0].jenis, daftar[0].warna, k);
        let set = instansGerbong.get(k);
        if (!set || set.ims[0].instanceMatrix.count < daftar.length) {
          for (const im of set?.ims ?? []) {
            scene.remove(im);
            im.dispose();
          }
          const n = Math.max(8, daftar.length * 2);
          set = {
            ims: bagian.map((b) => tambah(instans(b.geo, b.mat, n))),
            buka: bagian.map((b) => {
              if (b.mat === BAHAN().nyala) return undefined;
              const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
              b.geo.setAttribute("buka", a);
              return a;
            }),
          };
          instansGerbong.set(k, set);
        }
        const lebarBuka = PROFIL[daftar[0].gaya].lebarPintu / 2 - 0.05;
        for (let i = 0; i < daftar.length; i++) {
          const ps = daftar[i];
          const mx = mercX(ps.lng);
          const my = mercY(ps.lat);
          ke(mx, my);
          const x = v.x;
          const y = v.y;
          const goyang = 0.006 * Math.sin(kini / 160 + nBay * 1.7) * Math.min(1, ps.laju / 60);
          euler.set(ps.miring + goyang, 0, ps.arah);
          const M = matGerbong[i].compose(v.set(x, y, 0), putar.setFromEuler(euler), ukuran.set(skala.panjang, skala.lebar, skala.lebar));
          const c = Math.cos(ps.arah);
          const sn = Math.sin(ps.arah);
          const lx = (bx * c + by * sn) / skala.panjang;
          const ly = (-bx * sn + by * c) / skala.lebar;
          bantu
            .compose(v.set(x, y, 0), putar.setFromAxisAngle(sumbuZ, ps.arah), ukuran.set(skala.panjang, skala.lebar, skala.lebar))
            .multiply(T.compose(v.set(lx / 2, ly / 2, 0.03), tanpaPutar, ukuran.set(1 + Math.abs(lx) / (PANJANG + 2.5), 1 + Math.abs(ly) / 4.6, 1)));
          bayanganIm.setMatrixAt(nBay++, bantu);
          if (ps.jenis === "depan" && nSorot < SOROT_MAKS) sorotIm.setMatrixAt(nSorot++, bantu.copy(M).multiply(T.makeTranslation(XE + 23, 0, 0.06)));
          if (DIESEL[ps.gaya] && kepul.length < ASAP_MAKS && Math.random() < (0.8 + 6 * ps.gas) * dt)
            kepul.push({ mx, my, z: (PROFIL[ps.gaya].puncak + 0.3) * skala.lebar, umur: 0, sl: skala.lebar });
          titikKereta.push(mx, my);
          if (ps.jenis === "depan" || ps.jenis === "belakang") {
            const depan = ps.jenis === "depan";
            for (let sy = -1; sy <= 1; sy += 2)
              tambahKilau(
                v.set(depan ? XE + 0.5 : -XE - 0.5, sy * (depan ? 0.8 : 1), 1.55).applyMatrix4(M),
                (depan ? 1.8 : 1.1) * skala.lebar,
                depan ? KILAU_PUTIH : KILAU_MERAH,
                0.3 + 0.7 * malam,
              );
          }
          bantu.copy(M);
          if (bagian[0].putar) bantu.multiply(PUTAR_BALIK);
          for (let j = 0; j < set.ims.length; j++) {
            set.ims[j].setMatrixAt(i, bantu);
            set.buka[j]?.setX(i, ps.pintu * lebarBuka);
          }
        }
        for (const im of set.ims) {
          selesai(im, daftar.length);
          im.userData.bingkai = bingkai;
        }
        for (const a of set.buka) if (a) a.needsUpdate = true;
      }
      for (const { ims } of instansGerbong.values()) if (ims[0].userData.bingkai !== bingkai) for (const im of ims) im.visible = false;
      selesai(bayanganIm, nBay);
      selesai(sorotIm, nSorot);

      let nAsap = 0;
      for (const k of kepul) {
        k.umur += dt;
        if (k.umur > UMUR_ASAP) continue;
        k.z += 1.8 * k.sl * dt;
        k.mx += 0.6 * dt * s;
        const t = k.umur / UMUR_ASAP;
        const r = k.sl * (0.5 + 2.2 * t) * (t > 0.75 ? (1 - t) / 0.25 : 1);
        asap.setMatrixAt(nAsap, bantu.compose(ke(k.mx, k.my, k.z), tanpaPutar, ukuran.setScalar(Math.max(0.01, r))));
        kepul[nAsap++] = k;
      }
      kepul.length = nAsap;
      selesai(asap, nAsap);

      let nLengan = 0;
      let nLampu = 0;
      const kedip = Math.floor(kini / 450) % 2;
      const dekat2 = (DEKAT_PALANG * s) ** 2;
      for (let i = 0; i < nPalangDekat; i++) {
        const { p, dasar } = palangDekat[i];
        let tutup = false;
        for (let j = 0; j < titikKereta.length && !tutup; j += 2) {
          const dx = titikKereta[j] - p.mx;
          const dy = titikKereta[j + 1] - p.my;
          tutup = dx * dx + dy * dy < dekat2;
        }
        const buka = Math.min(1, Math.max(0, (bukaPalang.get(p.asli) ?? 1) + ((tutup ? -1 : 1) * dt) / 3));
        bukaPalang.set(p.asli, buka);
        const nyala = tutup || buka < 1;
        for (const D of dasar) {
          bantu.copy(D).multiply(T.makeTranslation(-0.3, -4.2, 1)).multiply(R.makeRotationX(buka * 1.45));
          for (const im of lenganPalang) im.setMatrixAt(nLengan, bantu);
          nLengan++;
          for (let k = 0; k < 2; k++) {
            const dy = k ? 0.32 : -0.32;
            const hidup = nyala && k === kedip;
            lampuPalang.setMatrixAt(nLampu, bantu.copy(D).multiply(T.makeTranslation(0.31, -4.2 + dy, 2.45)));
            lampuPalang.setColorAt(nLampu++, hidup ? LAMPU_MERAH : LAMPU_REDUP);
            if (hidup) tambahKilau(v.set(0.6, -4.2 + dy, 2.45).applyMatrix4(D), 1.6 * skala.lebar, KILAU_MERAH, 0.5 + 0.5 * malam);
          }
        }
      }
      lenganPalang.forEach((im) => selesai(im, nLengan));
      selesai(lampuPalang, nLampu);
      selesai(kilauIm, nKilau);

      renderer.resetState();
      renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      renderer.render(scene, camera);
    },
  };

  return {
    layer,
    atur(p: Pose[], s: Skala) {
      pose = p;
      skala = s;
      map?.triggerRepaint();
    },
    aturPeron(p: Peron[]) {
      for (const x of papanObj.splice(0)) {
        if (!x) continue;
        scene.remove(x.mesh);
        x.buang();
      }
      peronData = p.map((x) => ({ ...x, mx: mercX(x.lng), my: mercY(x.lat) }));
      versiData++;
      map?.triggerRepaint();
    },
    aturKawat(garis: [number, number][][]) {
      tiangData = [];
      const ada = new Set<string>();
      garis.forEach((g, gi) => {
        let urut = 0;
        let mulai = 0;
        for (let i = 1; i < g.length; i++) {
          const [a, b] = [g[i - 1], g[i]];
          const kx = Math.cos((a[1] * Math.PI) / 180);
          const dx = (b[0] - a[0]) * kx * 111_320;
          const dy = (b[1] - a[1]) * 111_320;
          const l = Math.hypot(dx, dy);
          if (!l) continue;
          const arah = Math.atan2(dy, dx);
          let d = mulai;
          for (; d < l; d += JARAK_TIANG) {
            const lng = a[0] + ((b[0] - a[0]) * d) / l;
            const lat = a[1] + ((b[1] - a[1]) * d) / l;
            const kunci = `${Math.round(lng * 2e4)},${Math.round(lat * 2e4)}`;
            urut++;
            if (ada.has(kunci)) continue;
            ada.add(kunci);
            tiangData.push({ mx: mercX(lng), my: mercY(lat), arah, garis: gi, urut });
          }
          mulai = d - l;
        }
      });
      versiData++;
      map?.triggerRepaint();
    },
    aturPalang(p: Perlintasan[]) {
      palangData = p.map((x) => ({ ...x, mx: mercX(x.lng), my: mercY(x.lat), asli: x }));
      versiData++;
      map?.triggerRepaint();
    },
    aturPohon(p: Pohon[]) {
      pohonData = p;
      versiData++;
      map?.triggerRepaint();
    },
    aturTema(gelap: boolean) {
      tema = gelap ? 0.55 : 1;
    },
  };
}
