import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PANJANG } from "@/lib/gerbong";

// Alat rakit geometri: kumpulkan segitiga/kotak per bahan, lalu gabung jadi sedikit mesh.
export type V3 = [number, number, number];
// ruang = lubang pintu terbuka, kabin = kaca kabin masinis; isinya digambar di interior.ts
type Mat = "baja" | "cat" | "kaca" | "ruang" | "kabin" | "nyala";
export type Cat = readonly [Mat, string];

const MATS: Mat[] = ["baja", "cat", "kaca", "ruang", "kabin", "nyala"];
const kosong = <T>() => Object.fromEntries(MATS.map((m) => [m, []])) as unknown as Record<Mat, T[]>;
export const XE = PANJANG / 2;

const kaca = () =>
  new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.06, envMapIntensity: 1.8, emissive: "#0b1e36" });
let bahan: Record<Mat, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial> | null = null;
export const BAHAN = () =>
  (bahan ??= {
    baja: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.3 }),
    cat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.34 }),
    kaca: kaca(),
    ruang: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1, envMapIntensity: 0, emissive: "#ffffff" }),
    kabin: kaca(),
    nyala: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  });

const warnaCache = new Map<string, THREE.Color>();
export const keWarna = (hex: string) => {
  let c = warnaCache.get(hex);
  if (!c) warnaCache.set(hex, (c = new THREE.Color(hex)));
  return c;
};

export const urut = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.filter((x, i) => i === 0 || x - s[i - 1] > 1e-6);
};

export class Rakit {
  pos = kosong<number>();
  col = kosong<number>();
  ekstra = kosong<THREE.BufferGeometry>();

  tri(w: Cat, a: V3, b: V3, c: V3) {
    const k = keWarna(w[1]);
    this.pos[w[0]].push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col[w[0]].push(k.r, k.g, k.b);
  }

  geo(w: Cat, g: THREE.BufferGeometry, m: THREE.Matrix4) {
    const x = g.index ? g : mergeVertices(g);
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
    this.geo(w, new THREE.CylinderGeometry(r, r, h, r > 0.35 ? 20 : 12), m);
  }

  // Penampang [y, z] (berlawanan jarum jam dilihat dari depan) ditarik sepanjang x; sisi datar.
  prisma(w: Cat, x0: number, x1: number, p: [number, number][]) {
    const pos: number[] = [];
    const segi = (...t: V3[]) => {
      for (let i = 1; i + 1 < t.length; i++) pos.push(...t[0], ...t[i], ...t[i + 1]);
    };
    segi(...p.map(([y, z]): V3 => [x1, y, z]));
    segi(...p.map(([y, z]): V3 => [x0, y, z]).reverse());
    p.forEach(([y, z], i) => {
      const [v, u] = p[(i + 1) % p.length];
      segi([x1, y, z], [x0, y, z], [x0, v, u], [x1, v, u]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.geo(w, g, new THREE.Matrix4());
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
        geos.push(h);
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

export type Cetak = { geo: THREE.BufferGeometry; mat: THREE.Material }[];

export const AO_KERETA = (z: number) => {
  const t = Math.min(1, Math.max(0, (z - 0.3) / 1.3));
  return 0.7 + 0.3 * t * t * (3 - 2 * t);
};

export const KACA: Cat = ["kaca", "#1f3a52"];
export const KACA_KABIN: Cat = ["kabin", "#141d26"];
export const BINGKAI: Cat = ["cat", "#24272b"];
export const HITAM: Cat = ["cat", "#121417"];
export const KOLONG: Cat = ["cat", "#25272b"];
export const RUANG: Cat = ["ruang", "#000000"];

export const instans = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.frustumCulled = false;
  im.matrixAutoUpdate = false;
  im.count = 0;
  im.visible = false;
  return im;
};
// Instans kosong disembunyikan: three.js tetap memasang shader & uniform untuk mesh dengan count 0.
export const selesai = (im: THREE.InstancedMesh, n: number) => {
  im.count = n;
  im.visible = n > 0;
  // hanya bagian yang dipakai yang dikirim ke GPU, bukan seluruh kapasitas
  im.instanceMatrix.clearUpdateRanges();
  im.instanceMatrix.addUpdateRange(0, n * 16);
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
};
