import { GPU_LEMAH } from "@/lib/peta/mutu";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PANJANG } from "@/lib/gerbong";

// Alat rakit geometri: kumpulkan segitiga/kotak per bahan, lalu gabung jadi sedikit mesh.
export type V3 = [number, number, number];
// ruang = lubang pintu terbuka, kabin = kaca kabin masinis; isinya digambar di interior.ts. bening = kaca tembus pandang.
type Mat = "baja" | "cat" | "kaca" | "ruang" | "kabin" | "nyala" | "bening";
export type Cat = readonly [Mat, string];

const MATS: Mat[] = ["baja", "cat", "kaca", "ruang", "kabin", "nyala", "bening"];
const kosong = <T>() => Object.fromEntries(MATS.map((m) => [m, []])) as unknown as Record<Mat, T[]>;
export const XE = PANJANG / 2;
// Penyaringan anisotropik semua tekstur; three.js membatasinya ke kemampuan GPU.
export const ANISOTROPI = GPU_LEMAH ? 4 : 16;

// Nilai bersama semua shader; diisi tiap frame di cahaya.ts.
export const MALAM = { value: 0 };
export const TEPI = { value: new THREE.Color() };

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
// Dipasang di semua bahan: cahaya tepi fresnel (langit memantul di permukaan yang dilihat menyerong) dan oklusi ambien.
// oklusi, lampu, dan fungsi berisi GLSL; vObj = titik di ruang objek, normalDunia = normal dengan z menghadap ke atas
// (kamera peta tidak pernah diputar karena putarannya ada di matriks proyeksi, tetapi kamera penampil model diputar).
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
  vec3 normalDunia = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix);
  float serong = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
  totalEmissiveRadiance += tepi * (oklusi * serong * serong * serong * (0.35 + 0.65 * saturate(normalDunia.z + 0.5)));
  totalEmissiveRadiance += diffuseColor.rgb * (${lampu});
}`,
    );
};

const kaca = () =>
  new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.06, envMapIntensity: 1.8, emissive: "#0b1e36" });
let bahan: Record<Mat, THREE.MeshStandardMaterial> | null = null;
export const BAHAN = () => {
  if (bahan) return bahan;
  bahan = {
    baja: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.8, roughness: 0.34 }),
    cat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.44 }),
    kaca: kaca(),
    ruang: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1, envMapIntensity: 0, emissive: "#ffffff" }),
    kabin: kaca(),
    nyala: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.5 }),
    bening: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.05, envMapIntensity: 1.6, transparent: true, opacity: 0.32, depthWrite: false }),
  };
  for (const m of [bahan.baja, bahan.cat, bahan.kaca, bahan.bening]) {
    m.onBeforeCompile = (sh) => kilap(sh);
    m.customProgramCacheKey = () => "kilap";
  }
  // permukaan biasa di siang hari, menyala sendiri saat gelap
  bahan.nyala.onBeforeCompile = (sh) => kilap(sh, "1.0", "vec3(1.8 * malam)");
  bahan.nyala.customProgramCacheKey = () => "nyala";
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
    const c = new Float32Array(x.getAttribute("position").count * 3);
    for (let i = 0; i < c.length; i += 3) {
      c[i] = k.r;
      c[i + 1] = k.g;
      c[i + 2] = k.b;
    }
    x.setAttribute("color", new THREE.BufferAttribute(c, 3));
    this.ekstra[w[0]].push(x);
  }

  // petak: sisi terpanjang satu petak (m) untuk dinding besar; tanpa ini oklusi di pojoknya melebar ke seluruh dinding.
  kotak(w: Cat, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, petak = Infinity) {
    const [l, d, t] = [x1 - x0, y1 - y0, z1 - z0];
    const bagi = (p: number) => Math.max(1, Math.ceil(p / petak));
    this.geo(w, new THREE.BoxGeometry(l, d, t, bagi(l), bagi(d), bagi(t)), new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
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
const TEPI_KISI = LANGKAH + 2; // voksel kosong di sekeliling model, sejauh jangkauan sinar
// arah sinar: 6 sumbu dan 8 pojok, berderet x, y, z
const ARAH_AO = new Float32Array(
  [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].flatMap((z) => {
    const l = Math.sqrt(x * x + y * y + z * z);
    return l === 1 || l > 1.7 ? [x / l, y / l, z / l] : [];
  }))),
);

// Oklusi ambien dipanggang ke warna titik sekali saat membangun, jadi gratis di GPU: segitiga ditandai di kisi voksel,
// lalu tiap titik menembakkan sinar pendek ke belahan normalnya. halangan: balok pejal [sudut terkecil, sudut terbesar] di
// luar model (gerbong sebelah). Berjalan di thread utama untuk ratusan ribu titik, jadi sengaja ditulis tanpa alokasi.
export function panggangAO(cetak: Cetak, halangan: [V3, V3][] = []) {
  const geos = cetak.filter((b) => b.mat !== BAHAN().nyala && b.mat !== BAHAN().bening).map((b) => b.geo);
  const kotak = new THREE.Box3();
  for (const g of geos) {
    g.computeBoundingBox();
    kotak.union(g.boundingBox!);
  }
  const [x0, y0, z0] = kotak.min.subScalar(TEPI_KISI * VOKSEL).toArray();
  const [nx, ny, nz] = kotak.max.toArray().map((v, i) => Math.floor((v - [x0, y0, z0][i]) / VOKSEL) + 1 + TEPI_KISI);
  const isi = new Uint8Array(nx * ny * nz);
  const tanah: [V3, V3] = [[-Infinity, -Infinity, -Infinity], [Infinity, Infinity, 0]];
  for (const [dari, sampai] of [tanah, ...halangan]) {
    const petak = (v: V3) => [x0, y0, z0].map((o, i) => Math.min([nx, ny, nz][i], Math.max(0, Math.round((v[i] - o) / VOKSEL))));
    const [i0, j0, k0] = petak(dari);
    const [i1, j1, k1] = petak(sampai);
    for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) isi.fill(1, nx * (j + ny * k) + i0, nx * (j + ny * k) + i1);
  }
  for (const g of geos) {
    const p = g.getAttribute("position").array;
    const ix = g.index!.array;
    const jarak2 = (i: number, j: number) => (p[i] - p[j]) ** 2 + (p[i + 1] - p[j + 1]) ** 2 + (p[i + 2] - p[j + 2]) ** 2;
    for (let i = 0; i < ix.length; i += 3) {
      let a = ix[i] * 3;
      let b = ix[i + 1] * 3;
      let c = ix[i + 2] * 3;
      // Mulai dari titik di seberang sisi terpanjang: segitiga panjang pipih cukup ditandai searah panjangnya.
      const ab = jarak2(a, b);
      const bc = jarak2(b, c);
      const ca = jarak2(c, a);
      if (ab >= bc && ab >= ca) {
        const t = c;
        c = b;
        b = a;
        a = t;
      } else if (ca >= bc) {
        const t = a;
        a = b;
        b = c;
        c = t;
      }
      const n = Math.ceil(Math.sqrt(jarak2(a, b)) / VOKSEL) || 1;
      const m = Math.ceil(Math.sqrt(jarak2(a, c)) / VOKSEL) || 1;
      const x = (p[a] - x0) / VOKSEL;
      const y = (p[a + 1] - y0) / VOKSEL;
      const z = (p[a + 2] - z0) / VOKSEL;
      const jx = (p[b] - p[a]) / VOKSEL / n;
      const jy = (p[b + 1] - p[a + 1]) / VOKSEL / n;
      const jz = (p[b + 2] - p[a + 2]) / VOKSEL / n;
      const kx = (p[c] - p[a]) / VOKSEL / m;
      const ky = (p[c + 1] - p[a + 1]) / VOKSEL / m;
      const kz = (p[c + 2] - p[a + 2]) / VOKSEL / m;
      for (let j = 0; j <= n; j++)
        for (let k = 0; k <= m * (1 - j / n); k++)
          isi[((x + jx * j + kx * k) | 0) + nx * (((y + jy * j + ky * k) | 0) + ny * ((z + jz * j + kz * k) | 0))] = 1;
    }
  }
  for (const g of geos) {
    const p = g.getAttribute("position").array;
    const n = g.getAttribute("normal").array;
    const c = g.getAttribute("color").array;
    for (let i = 0; i < p.length; i += 3) {
      let halang = 0;
      let total = 0;
      // mulai 1,3 voksel di atas permukaan, supaya voksel permukaan itu sendiri tidak ikut menghalangi
      const ax = (p[i] - x0) / VOKSEL + 1.3 * n[i];
      const ay = (p[i + 1] - y0) / VOKSEL + 1.3 * n[i + 1];
      const az = (p[i + 2] - z0) / VOKSEL + 1.3 * n[i + 2];
      for (let q = 0; q < ARAH_AO.length; q += 3) {
        const dx = ARAH_AO[q];
        const dy = ARAH_AO[q + 1];
        const dz = ARAH_AO[q + 2];
        const w = dx * n[i] + dy * n[i + 1] + dz * n[i + 2];
        if (w < 0.3) continue;
        total += w;
        for (let k = 1; k <= LANGKAH; k++) {
          if (!isi[((ax + k * dx) | 0) + nx * (((ay + k * dy) | 0) + ny * ((az + k * dz) | 0))]) continue;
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
