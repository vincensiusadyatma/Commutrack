import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MercatorCoordinate, type CustomLayerInterface, type Map as MaplibreMap } from "maplibre-gl";
import { PANJANG, type JenisGerbong, type KunciGaya, type Pose, type Skala } from "./gerbong";
import { menitDari } from "./posisi";
import { waktu } from "./jam";

export const faktorSiang = (menit: number) => Math.min(1, Math.max(0, (Math.sin((Math.PI * (menit / 60 - 6)) / 12) + 0.08) / 0.3));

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

  bagian() {
    const hasil: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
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
      geo.computeBoundingSphere();
      hasil.push({ geo, mat: BAHAN()[m] });
    }
    return hasil;
  }

  hasil() {
    const g = new THREE.Group();
    for (const { geo, mat } of this.bagian()) g.add(new THREE.Mesh(geo, mat));
    return g;
  }
}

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
  return r.bagian();
}

let papanGeo: THREE.PlaneGeometry | null = null;
function papanStasiun(nama: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1f4e9c";
  g.fillRect(0, 0, 512, 96);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 84, 512, 4);
  const teks = nama.toUpperCase();
  let ukuran = 54;
  do g.font = `700 ${ukuran--}px system-ui, sans-serif`;
  while (g.measureText(teks).width > 480 && ukuran > 20);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(teks, 256, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  papanGeo ??= new THREE.PlaneGeometry(3.6, 0.68);
  const papan: THREE.Object3D[] = [];
  const grup = new THREE.Group();
  for (const sisi of [0, Math.PI]) {
    const peronSisi = new THREE.Group();
    peronSisi.rotation.z = sisi;
    for (const x of [-40, 40]) {
      const b = new THREE.Group();
      b.position.set(x, 4.6, 3.25);
      for (const balik of [0, Math.PI]) {
        const muka = new THREE.Group();
        muka.rotation.z = balik;
        const m = new THREE.Mesh(papanGeo, mat);
        m.rotation.x = Math.PI / 2;
        m.position.y = -0.02;
        muka.add(m);
        b.add(muka);
      }
      peronSisi.add(b);
      papan.push(b);
    }
    grup.add(peronSisi);
  }
  return { grup, papan };
}

let peronCetak: THREE.Group | null = null;
const peron = () => {
  if (peronCetak) return peronCetak;
  const r = new Rakit();
  for (const s of [-1, 1]) {
    const y = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    r.kotak(["cat", "#c4c7cb"], -80, 80, ...y(1.75, 5.25), 0, 0.9);
    r.kotak(["cat", "#f2c230"], -80, 80, ...y(1.75, 2.0), 0.9, 0.92);
    for (let x = -60; x <= 60; x += 12) r.kotak(["baja", "#7d848c"], x - 0.12, x + 0.12, ...y(3.85, 4.1), 0.9, 5.4);
    r.kotak(["cat", "#56606b"], -64, 64, ...y(1.5, 5.7), 5.4, 5.58);
    for (const x of [-41.7, -38.3, 38.3, 41.7]) r.kotak(["baja", "#5d646c"], x - 0.05, x + 0.05, ...y(4.65, 4.73), 0.9, 3.6);
  }
  const g = r.hasil();
  const lampu: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) for (let x = -54; x <= 54; x += 12) lampu.push(new THREE.BoxGeometry(0.9, 0.25, 0.08).translate(x, s * 3.5, 5.36));
  g.add(new THREE.Mesh(mergeGeometries(lampu), LAMPU_PERON));
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(SINAR().geo, SINAR().mat);
    m.position.set(0, s * 3.5, 0.95);
    g.add(m);
  }
  return (peronCetak = g);
};

const LAMPU_PERON = new THREE.MeshBasicMaterial({ color: "#9aa0a6", toneMapped: false });
let sinar: { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } | null = null;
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
    geo: new THREE.PlaneGeometry(128, 3.4),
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

let gedungCetak: THREE.Group | null = null;
const gedung = () => {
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
  return (gedungCetak = r.hasil());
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

const DIESEL: Partial<Record<KunciGaya, boolean>> = { prameks: true, yia: true };

type Bagian = { geo: THREE.BufferGeometry; mat: THREE.Material; putar: boolean; geser: -1 | 0 | 1 };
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
  hasil = [
    ...r.bagian().map((b) => ({ ...b, putar, geser: 0 as const })),
    ...daunPintu(p, -1).map((b) => ({ ...b, putar, geser: -1 as const })),
    ...daunPintu(p, 1).map((b) => ({ ...b, putar, geser: 1 as const })),
  ];
  cetakan.set(kunci, hasil);
  return hasil;
}

const instans = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.frustumCulled = false;
  im.count = 0;
  return im;
};

export type Peron = { lng: number; lat: number; arah: number; nama: string; besar: boolean };
type Tiang = { mx: number; my: number; arah: number; garis: number; urut: number };
const ASAP_MAKS = 400;
const SOROT_MAKS = 64;
const JANGKAU_PERON = 2500;
const UMUR_ASAP = 2.4;

export function lapisanKereta3d(id: string, gelap: boolean) {
  let map: MaplibreMap | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.matrixWorldAutoUpdate = false;
  const langit = new THREE.HemisphereLight(0xffffff, 0x50555c, 1);
  scene.add(langit);
  const matahari = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(matahari);
  let tema = gelap ? 0.55 : 1;
  const PUTIH = new THREE.Color("#ffffff");
  const BULAN = new THREE.Color("#8fa6ff");
  const KACA_SIANG = new THREE.Color("#0b1e36");
  const KACA_MALAM = new THREE.Color("#ffbf66");
  const LAMPU_MATI = new THREE.Color("#9aa0a6");
  const LAMPU_NYALA = new THREE.Color("#ffe2a8");

  const aturCahaya = () => {
    const menit = menitDari(waktu());
    const f = faktorSiang(menit);
    const malam = 1 - f;
    const t = (Math.PI * (menit / 60 - 6)) / 12;
    langit.intensity = 1.1 * tema * (0.3 + 0.7 * f);
    matahari.intensity = 2.2 * tema * (0.15 + 0.85 * f);
    matahari.color.copy(BULAN).lerp(PUTIH, f);
    if (Math.sin(t) > -0.05) matahari.position.set(Math.cos(t), -0.35, Math.max(0.25, Math.sin(t)));
    else matahari.position.set(0.3, 0.4, 1);
    scene.environmentIntensity = tema * (0.3 + 0.7 * f);
    const kaca = BAHAN().kaca as THREE.MeshStandardMaterial;
    kaca.emissive.copy(KACA_SIANG).lerp(KACA_MALAM, malam);
    kaca.emissiveIntensity = 1 - 0.45 * malam;
    SOROT().mat.opacity = 0.6 * malam;
    SOROT().mat.visible = malam > 0.05;
    BAYANGAN().mat.opacity = 0.18 + 0.32 * f;
    LAMPU_PERON.color.copy(LAMPU_MATI).lerp(LAMPU_NYALA, malam);
    SINAR().mat.opacity = 0.45 * malam;
    SINAR().mat.visible = malam > 0.05;
    arahMatahari.copy(matahari.position).normalize();
    return f;
  };
  const arahMatahari = new THREE.Vector3();

  let peronData: (Peron & { mx: number; my: number })[] = [];
  const peronObj: (THREE.Object3D | undefined)[] = [];
  let pose: Pose[] = [];
  let skala: Skala = { panjang: 1, lebar: 1 };
  let envSiap = false;

  const asap = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: "#8e9197", roughness: 1, transparent: true, opacity: 0.3, depthWrite: false }),
    ASAP_MAKS,
  );
  asap.frustumCulled = false;
  asap.count = 0;
  scene.add(asap);
  const kepul: { mx: number; my: number; z: number; umur: number; sl: number }[] = [];
  let waktuLalu = 0;
  const bantu = new THREE.Matrix4();
  const tanpaPutar = new THREE.Quaternion();
  const putar = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "ZYX");
  const PUTAR_BALIK = new THREE.Matrix4().makeRotationZ(Math.PI);
  const matGerbong: THREE.Matrix4[] = [];
  const instansGerbong = new Map<string, THREE.InstancedMesh>();
  let bayanganIm = instans(BAYANGAN().geo, BAYANGAN().mat, 64);
  scene.add(bayanganIm);
  const sorotIm = instans(SOROT().geo, SOROT().mat, SOROT_MAKS);
  scene.add(sorotIm);
  const sumbuZ = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const ukuran = new THREE.Vector3();

  let tiangData: Tiang[] = [];
  let tiangDekat: Tiang[] = [];
  let pusatTiang = [Infinity, Infinity];
  const tiang = new THREE.InstancedMesh(TIANG(), new THREE.MeshStandardMaterial({ color: "#6f767e", metalness: 0.5, roughness: 0.45 }), TIANG_MAKS);
  tiang.frustumCulled = false;
  tiang.count = 0;
  scene.add(tiang);
  const kawatPos = new Float32Array(TIANG_MAKS * TINGGI_KAWAT.length * 6);
  const kawatGeo = new THREE.BufferGeometry();
  kawatGeo.setAttribute("position", new THREE.BufferAttribute(kawatPos, 3));
  const kawat = new THREE.LineSegments(kawatGeo, new THREE.LineBasicMaterial({ color: "#2f3338" }));
  kawat.frustumCulled = false;
  scene.add(kawat);

  const L = new THREE.Matrix4();
  const T = new THREE.Matrix4();
  const mata = new THREE.Vector4();

  const layer: CustomLayerInterface = {
    id,
    type: "custom",
    renderingMode: "3d",
    onAdd(m, gl) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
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
      const o = MercatorCoordinate.fromLngLat(map.getCenter(), 0);
      const s = o.meterInMercatorCoordinateUnits();
      L.fromArray(args.defaultProjectionData.mainMatrix).multiply(
        T.makeTranslation(o.x, o.y, 0).scale(new THREE.Vector3(s, -s, s)),
      );
      mata.set(0, 0, 1, 0).applyMatrix4(T.copy(L).invert());
      const e = Math.abs(mata.w) > 1e-12 ? new THREE.Vector3(mata.x / mata.w, mata.y / mata.w, mata.z / mata.w) : new THREE.Vector3();
      camera.projectionMatrix.copy(L).multiply(T.makeTranslation(e.x, e.y, e.z));
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.matrixWorld.makeTranslation(e.x, e.y, e.z);
      camera.matrixWorldInverse.makeTranslation(-e.x, -e.y, -e.z);

      const f = aturCahaya();
      const kini = performance.now();
      const dt = waktuLalu ? Math.min(0.1, (kini - waktuLalu) / 1000) : 0;
      waktuLalu = kini;
      const geser = f > 0.05 ? Math.min(3.5, 1.6 / Math.tan(Math.max(0.2, Math.asin(arahMatahari.z)))) * skala.lebar : 0;
      const datar = Math.hypot(arahMatahari.x, arahMatahari.y) || 1;
      const bx = (-arahMatahari.x / datar) * geser;
      const by = (-arahMatahari.y / datar) * geser;

      const kelompok = new Map<string, Pose[]>();
      for (const ps of pose) {
        const kunci = `${ps.gaya}|${ps.jenis}|${ps.warna}`;
        const daftar = kelompok.get(kunci);
        if (daftar) daftar.push(ps);
        else kelompok.set(kunci, [ps]);
      }
      while (matGerbong.length < pose.length) matGerbong.push(new THREE.Matrix4());
      if (bayanganIm.instanceMatrix.count < pose.length) {
        scene.remove(bayanganIm);
        bayanganIm.dispose();
        bayanganIm = instans(BAYANGAN().geo, BAYANGAN().mat, pose.length * 2);
        scene.add(bayanganIm);
      }
      let nBay = 0;
      let nSorot = 0;
      const dipakai = new Set<string>();
      for (const [kunci, daftar] of kelompok) {
        const bagian = gerbong(daftar[0].gaya, daftar[0].jenis, daftar[0].warna, kunci);
        daftar.forEach((ps, i) => {
          const m = MercatorCoordinate.fromLngLat([ps.lng, ps.lat], 0);
          const x = (m.x - o.x) / s;
          const y = -(m.y - o.y) / s;
          const goyang = 0.006 * Math.sin(kini / 160 + (nBay + i) * 1.7) * Math.min(1, ps.laju / 60);
          euler.set(ps.miring + goyang, 0, ps.arah);
          matGerbong[i].compose(v.set(x, y, 0), putar.setFromEuler(euler), ukuran.set(skala.panjang, skala.lebar, skala.lebar));
          const c = Math.cos(ps.arah);
          const sn = Math.sin(ps.arah);
          const lx = (bx * c + by * sn) / skala.panjang;
          const ly = (-bx * sn + by * c) / skala.lebar;
          bantu
            .compose(v.set(x, y, 0), putar.setFromAxisAngle(sumbuZ, ps.arah), ukuran.set(skala.panjang, skala.lebar, skala.lebar))
            .multiply(T.compose(v.set(lx / 2, ly / 2, 0.03), tanpaPutar, ukuran.set(1 + Math.abs(lx) / (PANJANG + 2.5), 1 + Math.abs(ly) / 4.6, 1)));
          bayanganIm.setMatrixAt(nBay++, bantu);
          if (ps.jenis === "depan" && nSorot < SOROT_MAKS) sorotIm.setMatrixAt(nSorot++, bantu.copy(matGerbong[i]).multiply(T.makeTranslation(XE + 23, 0, 0.06)));
          if (DIESEL[ps.gaya] && kepul.length < ASAP_MAKS && Math.random() < (0.8 + 6 * ps.gas) * dt)
            kepul.push({ mx: m.x, my: m.y, z: (PROFIL[ps.gaya].puncak + 0.3) * skala.lebar, umur: 0, sl: skala.lebar });
        });
        const lebarBuka = PROFIL[daftar[0].gaya].lebarPintu / 2 - 0.05;
        bagian.forEach((b, j) => {
          const idb = `${kunci}#${j}`;
          let im = instansGerbong.get(idb);
          if (!im || im.instanceMatrix.count < daftar.length) {
            if (im) {
              scene.remove(im);
              im.dispose();
            }
            im = instans(b.geo, b.mat, Math.max(8, daftar.length * 2));
            instansGerbong.set(idb, im);
            scene.add(im);
          }
          daftar.forEach((ps, i) => {
            bantu.copy(matGerbong[i]);
            if (b.putar) bantu.multiply(PUTAR_BALIK);
            if (b.geser) bantu.multiply(T.makeTranslation(b.geser * ps.pintu * lebarBuka, 0, 0));
            im.setMatrixAt(i, bantu);
          });
          im.count = daftar.length;
          im.instanceMatrix.needsUpdate = true;
          dipakai.add(idb);
        });
      }
      for (const [idb, im] of instansGerbong) if (!dipakai.has(idb)) im.count = 0;
      bayanganIm.count = nBay;
      bayanganIm.instanceMatrix.needsUpdate = true;
      sorotIm.count = nSorot;
      sorotIm.instanceMatrix.needsUpdate = true;

      for (let i = kepul.length - 1; i >= 0; i--) {
        const k = kepul[i];
        k.umur += dt;
        if (k.umur > UMUR_ASAP) kepul.splice(i, 1);
        else {
          k.z += 1.8 * k.sl * dt;
          k.mx += 0.6 * dt * s;
        }
      }
      kepul.forEach((k, i) => {
        const t = k.umur / UMUR_ASAP;
        const r = k.sl * (0.5 + 2.2 * t) * (t > 0.75 ? (1 - t) / 0.25 : 1);
        bantu.compose(v.set((k.mx - o.x) / s, -(k.my - o.y) / s, k.z), tanpaPutar, ukuran.setScalar(Math.max(0.01, r)));
        asap.setMatrixAt(i, bantu);
      });
      asap.count = kepul.length;
      asap.instanceMatrix.needsUpdate = true;

      const lihatPeron = map.getZoom() >= 16;
      for (let i = 0; i < peronData.length; i++) {
        const p = peronData[i];
        const dekat = lihatPeron && Math.abs(p.mx - o.x) < JANGKAU_PERON * s && Math.abs(p.my - o.y) < JANGKAU_PERON * s;
        let obj = peronObj[i];
        if (!dekat) {
          if (obj) obj.visible = false;
          continue;
        }
        if (!obj) {
          obj = peron().clone();
          const { grup, papan } = papanStasiun(p.nama);
          obj.add(grup);
          if (p.besar) obj.add(gedung().clone());
          obj.userData.papan = papan;
          scene.add((peronObj[i] = obj));
        }
        obj.visible = true;
        obj.position.set((p.mx - o.x) / s, -(p.my - o.y) / s, 0);
        obj.rotation.z = p.arah;
        obj.scale.set(1, skala.lebar, skala.lebar);
        for (const b of obj.userData.papan as THREE.Object3D[]) b.scale.x = skala.lebar;
      }

      let nTiang = 0;
      let nKawat = 0;
      if (map.getZoom() >= 16.5) {
        const jangkau = 1800 * s;
        if (Math.abs(o.x - pusatTiang[0]) > 500 * s || Math.abs(o.y - pusatTiang[1]) > 500 * s) {
          const luas = jangkau + 600 * s;
          tiangDekat = tiangData.filter((t) => Math.abs(t.mx - o.x) < luas && Math.abs(t.my - o.y) < luas);
          pusatTiang = [o.x, o.y];
        }
        let lalu: Tiang | null = null;
        let laluX = 0;
        let laluY = 0;
        for (const t of tiangDekat) {
          if (nTiang >= TIANG_MAKS) break;
          if (Math.abs(t.mx - o.x) > jangkau || Math.abs(t.my - o.y) > jangkau) {
            lalu = null;
            continue;
          }
          const x = (t.mx - o.x) / s;
          const y = -(t.my - o.y) / s;
          bantu.compose(v.set(x, y, 0), putar.setFromAxisAngle(sumbuZ, t.arah), ukuran.set(1, skala.lebar, skala.lebar));
          tiang.setMatrixAt(nTiang++, bantu);
          if (lalu && lalu.garis === t.garis && t.urut === lalu.urut + 1)
            for (const h of TINGGI_KAWAT) {
              kawatPos.set([laluX, laluY, h * skala.lebar, x, y, h * skala.lebar], nKawat * 6);
              nKawat++;
            }
          lalu = t;
          laluX = x;
          laluY = y;
        }
      }
      tiang.count = nTiang;
      tiang.instanceMatrix.needsUpdate = true;
      kawatGeo.setDrawRange(0, nKawat * 2);
      kawatGeo.attributes.position.needsUpdate = true;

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
      for (const obj of peronObj.splice(0)) {
        if (!obj) continue;
        scene.remove(obj);
        obj.traverse((x) => {
          if (x instanceof THREE.Mesh && x.geometry === papanGeo && x.material instanceof THREE.MeshBasicMaterial) {
            x.material.map?.dispose();
            x.material.dispose();
          }
        });
      }
      peronData = p.map((x) => {
        const m = MercatorCoordinate.fromLngLat([x.lng, x.lat], 0);
        return { ...x, mx: m.x, my: m.y };
      });
      map?.triggerRepaint();
    },
    aturKawat(garis: [number, number][][]) {
      tiangData = [];
      pusatTiang = [Infinity, Infinity];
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
            const m = MercatorCoordinate.fromLngLat([lng, lat], 0);
            tiangData.push({ mx: m.x, my: m.y, arah, garis: gi, urut });
          }
          mulai = d - l;
        }
      });
      map?.triggerRepaint();
    },
    aturTema(gelap: boolean) {
      tema = gelap ? 0.55 : 1;
    },
  };
}
