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

// Nilai bersama semua shader; diisi tiap frame di cahaya.ts.
export const MALAM = { value: 0 };
export const TEPI = { value: new THREE.Color() };

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
// Dipasang di semua bahan: cahaya tepi fresnel (langit memantul di permukaan yang dilihat menyerong) dan oklusi ambien.
// oklusi, lampu, dan fungsi berisi GLSL; vObj = titik di ruang objek. Kamera peta tidak pernah diputar (putarannya ada di
// matriks proyeksi), jadi sumbu normal di shader = sumbu dunia dan z-nya menghadap ke atas.
export const kilap = (sh: Shader, oklusi = "1.0", lampu = "vec3(0.0)", fungsi = "") => {
  sh.uniforms.malam = MALAM;
  sh.uniforms.tepi = TEPI;
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
    .replace("#include <project_vertex>", "vObj = transformed;\n#include <project_vertex>");
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vObj;\nuniform float malam;\nuniform vec3 tepi;\n${fungsi}`)
    .replace(
      "#include <aomap_fragment>",
      `#include <aomap_fragment>
{
  float oklusi = ${oklusi};
  reflectedLight.indirectDiffuse *= oklusi;
  reflectedLight.indirectSpecular *= oklusi;
  float serong = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
  totalEmissiveRadiance += tepi * (oklusi * serong * serong * serong * (0.35 + 0.65 * saturate(geometryNormal.z + 0.5)));
  totalEmissiveRadiance += diffuseColor.rgb * (${lampu});
}`,
    );
};

const kaca = () =>
  new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.06, envMapIntensity: 1.8, emissive: "#0b1e36" });
let bahan: Record<Mat, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial> | null = null;
export const BAHAN = () => {
  if (bahan) return bahan;
  bahan = {
    baja: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.3 }),
    cat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.36 }),
    kaca: kaca(),
    ruang: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1, envMapIntensity: 0, emissive: "#ffffff" }),
    kabin: kaca(),
    nyala: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  for (const m of [bahan.baja, bahan.cat, bahan.kaca]) {
    m.onBeforeCompile = (sh) => kilap(sh);
    m.customProgramCacheKey = () => "kilap";
  }
  return bahan;
};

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

  // r1: jari-jari ujung sumbu positif
  silinder(w: Cat, r: number, h: number, x: number, y: number, z: number, sumbu: "x" | "y" | "z" = "y", r1 = r) {
    const m = new THREE.Matrix4().makeTranslation(x, y, z);
    if (sumbu === "z") m.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    if (sumbu === "x") m.multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2));
    this.geo(w, new THREE.CylinderGeometry(r1, r, h, r > 0.35 ? 20 : 12), m);
  }

  // Penampang [y, z] cembung (berlawanan jarum jam dilihat dari depan) ditarik sepanjang x; sisi datar.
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

  bagian(): Cetak {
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
      hasil.push({ geo, mat: BAHAN()[m], batas: [geo.index!.count] });
    }
    return hasil;
  }
}

// batas[k] = jumlah indeks sampai tingkat rincian k; sisanya dilewati lewat drawRange saat zoom jauh.
export type Cetak = { geo: THREE.BufferGeometry; mat: THREE.Material; batas: number[] }[];

// Beberapa tingkat rincian (kasar dulu) jadi satu mesh per bahan.
export function susun(tingkat: Cetak[]): Cetak {
  return [...new Set(tingkat.flat().map((b) => b.mat))].map((mat) => {
    const milik = tingkat.map((t) => t.filter((b) => b.mat === mat).map((b) => b.geo));
    let n = 0;
    return { mat, geo: mergeGeometries(milik.flat()), batas: milik.map((gs) => (n += gs.reduce((a, g) => a + g.index!.count, 0))) };
  });
}

const VOKSEL = 0.2;
const LANGKAH = 7;
const ARAH_AO: V3[] = [];
for (const x of [-1, 0, 1])
  for (const y of [-1, 0, 1])
    for (const z of [-1, 0, 1]) {
      const l = Math.hypot(x, y, z);
      if (l === 1 || l > 1.7) ARAH_AO.push([x / l, y / l, z / l]); // 6 sumbu dan 8 pojok
    }

// Oklusi ambien dipanggang ke warna titik sekali saat membangun, jadi gratis di GPU: segitiga ditandai di kisi voksel,
// lalu tiap titik menembakkan sinar pendek ke belahan normalnya. penuh: penghalang di luar model (gerbong sebelah).
export function panggangAO(cetak: Cetak, penuh: (x: number, y: number, z: number) => boolean = () => false) {
  const geos = cetak.filter((b) => b.mat !== BAHAN().nyala).map((b) => b.geo);
  const kotak = new THREE.Box3();
  for (const g of geos) {
    g.computeBoundingBox();
    kotak.union(g.boundingBox!);
  }
  const { x: x0, y: y0, z: z0 } = kotak.min;
  const [nx, ny, nz] = [kotak.max.x - x0, kotak.max.y - y0, kotak.max.z - z0].map((l) => Math.floor(l / VOKSEL) + 1);
  const isi = new Uint8Array(nx * ny * nz);
  for (const g of geos) {
    const p = g.getAttribute("position").array;
    const ix = g.index!.array;
    const jarak = (i: number, j: number) => Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2]);
    for (let i = 0; i < ix.length; i += 3) {
      let a = ix[i] * 3;
      let b = ix[i + 1] * 3;
      let c = ix[i + 2] * 3;
      // Mulai dari titik di seberang sisi terpanjang: segitiga panjang pipih cukup ditandai searah panjangnya.
      const [ab, bc, ca] = [jarak(a, b), jarak(b, c), jarak(c, a)];
      if (ab >= bc && ab >= ca) [a, b, c] = [c, a, b];
      else if (ca >= bc) [a, b, c] = [b, c, a];
      const n = Math.ceil(jarak(a, b) / VOKSEL) || 1;
      const m = Math.ceil(jarak(a, c) / VOKSEL) || 1;
      for (let j = 0; j <= n; j++)
        for (let k = 0; k <= m * (1 - j / n); k++) {
          const x = p[a] + ((p[b] - p[a]) * j) / n + ((p[c] - p[a]) * k) / m;
          const y = p[a + 1] + ((p[b + 1] - p[a + 1]) * j) / n + ((p[c + 1] - p[a + 1]) * k) / m;
          const z = p[a + 2] + ((p[b + 2] - p[a + 2]) * j) / n + ((p[c + 2] - p[a + 2]) * k) / m;
          isi[Math.floor((x - x0) / VOKSEL) + nx * (Math.floor((y - y0) / VOKSEL) + ny * Math.floor((z - z0) / VOKSEL))] = 1;
        }
    }
  }
  const tertutup = (x: number, y: number, z: number) => {
    if (z < 0 || penuh(x, y, z)) return true;
    const i = Math.floor((x - x0) / VOKSEL);
    const j = Math.floor((y - y0) / VOKSEL);
    const k = Math.floor((z - z0) / VOKSEL);
    return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && isi[i + nx * (j + ny * k)] > 0;
  };
  for (const g of geos) {
    const p = g.getAttribute("position").array;
    const n = g.getAttribute("normal").array;
    const c = g.getAttribute("color").array;
    for (let i = 0; i < p.length; i += 3) {
      let halang = 0;
      let total = 0;
      for (const [dx, dy, dz] of ARAH_AO) {
        const w = dx * n[i] + dy * n[i + 1] + dz * n[i + 2];
        if (w < 0.3) continue;
        total += w;
        for (let k = 1; k <= LANGKAH; k++) {
          // mulai 1,3 voksel di atas permukaan, supaya voksel permukaan itu sendiri tidak ikut menghalangi
          const x = p[i] + VOKSEL * (1.3 * n[i] + k * dx);
          const y = p[i + 1] + VOKSEL * (1.3 * n[i + 1] + k * dy);
          const z = p[i + 2] + VOKSEL * (1.3 * n[i + 2] + k * dz);
          if (!tertutup(x, y, z)) continue;
          halang += w * (1 - k / (LANGKAH + 1));
          break;
        }
      }
      const ao = 1 - (0.85 * halang) / (total || 1);
      c[i] *= ao;
      c[i + 1] *= ao;
      c[i + 2] *= ao;
    }
  }
  return cetak;
}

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
// Beberapa bahan di letak yang sama: matriksnya satu, jadi cukup diisi lewat mesh pertama dan dikirim ke GPU sekali.
export const instansBersama = (c: { geo: THREE.BufferGeometry; mat: THREE.Material }[], n: number) => {
  const ims = c.map((b) => instans(b.geo, b.mat, n));
  for (const im of ims) im.instanceMatrix = ims[0].instanceMatrix;
  return ims;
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
export const aturRinci = (im: THREE.InstancedMesh, batas: number[], tingkat: number) => im.geometry.setDrawRange(0, batas[Math.min(tingkat, batas.length - 1)]);
