import { type Cat, Rakit, type Cetak, KACA } from "./rakit";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Peron, papan nama, dan gedung stasiun.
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

export function papanStasiun(nama: string) {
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

export const VARIAN_PERON = 3;
const peronCetak: Cetak[] = [];
// Peron dua sisi beserta isinya (tanpa tulisan); digambar sebagai instans, sama untuk semua stasiun satu varian.
export function peronBagian(varian: number) {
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

export const LAMPU_PERON = new THREE.MeshBasicMaterial({ color: "#9aa0a6", toneMapped: false });
let lampuPeronGeo: THREE.BufferGeometry | null = null;
export const LAMPU_PERON_GEO = () =>
  (lampuPeronGeo ??= mergeGeometries([-1, 1].flatMap((s) => Array.from({ length: 10 }, (_, k) => new THREE.BoxGeometry(0.9, 0.25, 0.08).translate(-54 + k * 12, s * 3.5, 5.36)))));

let sinar: { geo: THREE.BufferGeometry; mat: THREE.MeshBasicMaterial } | null = null;
export const SINAR = () => {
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
export const GEDUNG = () => {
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
