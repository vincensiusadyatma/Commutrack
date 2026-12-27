import { ANISOTROPI, BAHAN, type Cat, type Cetak, type V3, HITAM, KACA, kilap, panggangAO, Rakit, susun } from "./rakit";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Peron, papan nama, gedung, dan jembatan penyeberangan stasiun.
// Semua tulisan satu stasiun di satu kanvas (atlas) → satu mesh, satu draw call per stasiun.
const T_PAPAN = 448;
const WILAYAH = {
  utama: [0, 0, 512, 96],
  klasik: [0, 96, 512, 136],
  jalur1: [0, 232, 256, 80],
  jalur2: [256, 232, 256, 80],
  led: [0, 312, 512, 104],
  gelap: [0, 420, 64, 24],
} as const;
type Wilayah = keyof typeof WILAYAH;
// [x, y, z, setengah lebar, setengah tinggi, arah normal, isi, normal di sumbu x?] untuk sisi peron y > 0.
type Muka = [number, number, number, number, number, number, Wilayah, boolean?];
const X_LED = 20;
const X_KLASIK = 77;
const MUKA_PAPAN: Muka[] = [
  ...[-40, 40].flatMap((x): Muka[] => [
    [x, 4.58, 3.25, 1.8, 0.34, -1, "utama"],
    [x, 4.62, 3.25, 1.8, 0.34, 1, "utama"],
  ]),
  [0, 4.58, 3.25, 0.8, 0.25, -1, "jalur1"],
  [0, 4.62, 3.25, 0.8, 0.25, 1, "jalur1"],
  ...[-X_KLASIK, X_KLASIK].flatMap((x): Muka[] => [
    [x, 4.89, 2.9, 1.7, 0.45, -1, "klasik"],
    [x, 4.98, 2.9, 1.75, 0.5, 1, "gelap"],
  ]),
  ...[-X_LED, X_LED].flatMap((x) => [-1, 1].map((h): Muka => [x + h * 0.07, 3.1, 4.35, 1.05, 0.213, h, "led", true])),
];
// papan nama besar yang berdiri di tepi atap, supaya stasiun terbaca dari atas
const MUKA_ATAP: Muka[] = [
  [0, 5.84, 6.42, 2.9, 0.544, 1, "utama"],
  [0, 5.78, 6.42, 2.9, 0.544, -1, "utama"],
];
const duaSisi = (muka: Muka[]) => [...muka, ...muka.map(([x, y, z, l, t, h, w, lintang]): Muka => [-x, -y, z, l, t, -h, w === "jalur1" ? "jalur2" : w, lintang])];
export type JenisStasiun = "kecil" | "besar" | "modern";
const MUKA: Record<JenisStasiun, Muka[]> = {
  kecil: [...duaSisi([...MUKA_PAPAN, ...MUKA_ATAP]), [0, -13.42, 5.42, 2.4, 0.45, -1, "utama"]],
  besar: [
    ...duaSisi([...MUKA_PAPAN, ...MUKA_ATAP]),
    [0, -20.4, 6.55, 3.6, 0.675, -1, "utama"],
    [0, -6.3, 6.3, 3.2, 0.6, 1, "utama"], // berdiri di atas atap selasar
  ],
  modern: duaSisi(MUKA_PAPAN),
};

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

export function papanStasiun(nama: string, jenis: JenisStasiun) {
  const muka = MUKA[jenis];
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = T_PAPAN;
  const g = c.getContext("2d")!;
  const teks = nama.toUpperCase();
  tulis(g, teks, "utama", "#bf5200", "#ffffff");
  tulis(g, teks, "klasik", "#ffffff", "#111111", "#bf5200");
  tulis(g, "JALUR 1", "jalur1", "#f2c230", "#1b1b1b", "#1b1b1b");
  tulis(g, "JALUR 2", "jalur2", "#f2c230", "#1b1b1b", "#1b1b1b");
  const [lx, ly, ll, lt] = WILAYAH.led;
  g.fillStyle = "#07080a";
  g.fillRect(lx, ly, ll, lt);
  g.fillStyle = "#ff9d2e";
  g.font = "700 42px ui-monospace, Consolas, monospace";
  g.fillText(teks, lx + ll / 2, ly + 34, ll - 30);
  g.fillStyle = "#58e08a";
  g.font = "700 24px ui-monospace, Consolas, monospace";
  g.fillText("JAGA JARAK AMAN DARI TEPI PERON", lx + ll / 2, ly + 78, ll - 30);
  g.fillStyle = "#2a2e33";
  g.fillRect(...WILAYAH.gelap);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = ANISOTROPI;
  const pos = new THREE.BufferAttribute(new Float32Array(muka.length * 12), 3);
  const uv = new Float32Array(muka.length * 8);
  const indeks: number[] = [];
  muka.forEach(([, , , , , , w], i) => {
    const [x, y, lb, tg] = WILAYAH[w];
    const [u0, u1, v0, v1] = [(x + 2) / 512, (x + lb - 2) / 512, 1 - (y + tg - 2) / T_PAPAN, 1 - (y + 2) / T_PAPAN];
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
      muka.forEach(([x, y, z, l, t, h, , lintang], i) => {
        const dx = lintang ? 0 : -h * l * lebar;
        const dy = lintang ? h * l : 0;
        (pos.array as Float32Array).set([x - dx, y - dy, z - t, x + dx, y + dy, z - t, x + dx, y + dy, z + t, x - dx, y - dy, z + t], i * 12);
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

// ---- bahan: teduh di bawah atap peron, dan malam hari diterangi lampu-lampunya (dihitung dari letak titik, tanpa sumber cahaya)
const X_ATAP = 57;
const FUNGSI = `
float peron(vec3 p) {
  float y = abs(p.y);
  return step(abs(p.x), ${X_ATAP}.0) * smoothstep(1.3, 2.3, y) * (1.0 - smoothstep(5.3, 6.3, y));
}
vec3 lampuPeron(vec3 p, vec3 n) {
  float bawah = step(p.z, 5.2) * (0.3 + 0.45 * saturate(n.z));
  float plafon = step(5.1, p.z) * saturate(-n.z) * mix(0.5, 0.26, step(5.75, p.z)); // lebih redup di kubah yang tinggi
  return vec3(1.0, 0.8, 0.55) * (malam * peron(p) * (0.75 + 0.25 * cos(p.x * 1.0472)) * (bawah + plafon));
}
`;
const poles = <T extends THREE.Material>(m: T) => {
  m.onBeforeCompile = (sh) => kilap(sh, "1.0 - 0.38 * peron(vObj) * step(vObj.z, 5.3)", "lampuPeron(vObj, normalDunia)", FUNGSI);
  m.customProgramCacheKey = () => "stasiun";
  return m;
};
const bahan = new Map<THREE.Material, THREE.MeshStandardMaterial>();
export const bahanStasiun = (m: THREE.Material) => {
  if (m === BAHAN().nyala) return m;
  let x = bahan.get(m);
  if (!x) {
    x = poles((m as THREE.MeshStandardMaterial).clone());
    if (m === BAHAN().cat) x.roughness = 0.72; // beton, genting, dan kain tidak mengilap seperti cat kereta
    bahan.set(m, x);
  }
  return x;
};
const jadi = (tingkat: Rakit[]): Cetak => panggangAO(susun(tingkat.map((r) => r.bagian()))).map((b) => ({ ...b, mat: bahanStasiun(b.mat) }));

// ---- orang dan perabot
const acakDari = (benih: number) => () => ((benih = (Math.imul(benih, 1664525) + 1013904223) >>> 0) / 4294967296);
const pilih = <T>(xs: readonly T[], a: () => number) => xs[Math.floor(a() * xs.length)];
const BAJU = ["#c0392b", "#2e86de", "#f5f6fa", "#27ae60", "#f39c12", "#8e44ad", "#2c3e50", "#e84393", "#16a085", "#d35400", "#7f8c8d", "#1e3799", "#f1c40f"];
const CELANA = ["#2d3436", "#34495e", "#1e272e", "#576574", "#3d3d3d", "#4a3b2a"];
const KULIT = ["#c68642", "#e0ac69", "#8d5524", "#d9a066", "#b5774a"];
const KERUDUNG = ["#e84393", "#0984e3", "#6c5ce7", "#f8f8f8", "#2d3436", "#a29bfe", "#fd79a8", "#00b894"];
const TAS = ["#1b1b1b", "#2f3640", "#c23616", "#273c75", "#6d4c41"];
const BAJA: Cat = ["baja", "#8b929a"];
const BAJA_GELAP: Cat = ["baja", "#4c535b"];
const SUMBU_Y = new THREE.Vector3(0, 1, 0);
const geser = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

const tabung = (atas: number, bawah: number, t: number, segi = 7, terbuka = true) => new THREE.CylinderGeometry(atas, bawah, t, segi, 1, terbuka).rotateX(Math.PI / 2);
// Hadap ke +x lokal, telapak di permukaan peron.
function orang(r: Rakit, x: number, y: number, hadap: number, a: () => number, duduk = false) {
  const t = 0.9 + a() * 0.18;
  const M = geser(x, y, 0.9)
    .multiply(new THREE.Matrix4().makeRotationZ(hadap))
    .scale(new THREE.Vector3(t, t, t));
  const pasang = (warna: string, g: THREE.BufferGeometry, px: number, py: number, pz: number, miring = 0, skala: V3 = [1, 1, 1]) =>
    r.geo(["cat", warna], g, M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromAxisAngle(SUMBU_Y, miring), new THREE.Vector3(...skala))));
  const celana = pilih(CELANA, a);
  const baju = pilih(BAJU, a);
  const kulit = pilih(KULIT, a);
  const langkah = duduk ? 0 : a() < 0.3 ? 0.3 : 0.05;
  const z = duduk ? -0.34 : 0; // tubuh bagian atas turun saat duduk
  for (const s of [-1, 1]) {
    const m = s * langkah;
    if (duduk) {
      pasang(celana, tabung(0.065, 0.075, 0.42), 0.2, s * 0.09, 0.5, Math.PI / 2);
      pasang(celana, tabung(0.06, 0.05, 0.46), 0.4, s * 0.09, 0.27);
    } else pasang(celana, tabung(0.078, 0.055, 0.82), -0.41 * Math.sin(m), s * 0.085, 0.84 - 0.41 * Math.cos(m), m);
    pasang("#17181b", new THREE.BoxGeometry(0.25, 0.09, 0.07), duduk ? 0.45 : 0.04 - 0.82 * Math.sin(m), s * 0.088, 0.035);
    const l = duduk ? -0.55 : -0.8 * m;
    pasang(baju, tabung(0.052, 0.04, 0.56), -0.28 * Math.sin(l), s * 0.225, 1.38 + z - 0.28 * Math.cos(l), l);
  }
  pasang(baju, tabung(0.17, 0.145, 0.58, 8, false), 0, 0, 1.12 + z, 0, [0.62, 1.15, 1]);
  const kepala = () => new THREE.SphereGeometry(0.105, 8, 6);
  if (a() < 0.35) {
    const kain = pilih(KERUDUNG, a);
    pasang(kain, new THREE.SphereGeometry(0.135, 8, 6), -0.02, 0, 1.575 + z, 0, [1, 0.95, 1.15]);
    pasang(kain, tabung(0.09, 0.2, 0.24, 8), 0, 0, 1.4 + z, 0, [0.75, 1.05, 1]);
    pasang(kulit, kepala(), 0.035, 0, 1.57 + z, 0, [1, 0.85, 1.05]);
  } else {
    pasang(kulit, kepala(), 0, 0, 1.58 + z, 0, [1, 0.92, 1.18]);
    pasang(kulit, tabung(0.05, 0.055, 0.1, 6), 0, 0, 1.45 + z);
    pasang("#1b1716", new THREE.SphereGeometry(0.118, 8, 4, 0, Math.PI * 2, 0, 1.7).rotateX(Math.PI / 2), -0.014, 0, 1.6 + z);
  }
  if (duduk) return;
  const bawaan = a();
  if (bawaan < 0.35) pasang(pilih(TAS, a), new THREE.BoxGeometry(0.15, 0.28, 0.4), -0.19, 0, 1.16);
  else if (bawaan < 0.45) {
    pasang(pilih(TAS, a), new THREE.BoxGeometry(0.22, 0.38, 0.56), 0.02, 0.46, 0.34);
    pasang("#8b929a", new THREE.BoxGeometry(0.02, 0.2, 0.36), 0.02, 0.46, 0.78);
  }
}

const semak = (r: Rakit, x: number, y: number, z: number, besar: number) => {
  for (const [dx, dy, dz, j] of [[0, 0, 0.3, 0.34], [0.2, 0.12, 0.12, 0.26], [-0.18, -0.1, 0.16, 0.28]])
    r.geo(["cat", dz > 0.2 ? "#4f8f3d" : "#376f2e"], new THREE.IcosahedronGeometry(j * besar, 0), geser(x + dx * besar, y + dy * besar, z + dz * besar));
};

// ---- peron
export const VARIAN_PERON = 3;
const AKSEN = ["#e07b16", "#c8452f", "#2c8a57"];
const X_UJUNG = 80;
// penampang atap (sisi y > 0): sayap dengan talang di atas deretan kolom
const PENAMPANG: [number, number][] = [[1.4, 5.74], [2.6, 5.5], [3.97, 5.36], [5.0, 5.5], [5.8, 5.68]];
const rentang = (dari: number, sampai: number, tiap: number) => Array.from({ length: Math.floor((sampai - dari) / tiap + 1e-6) + 1 }, (_, i) => dari + i * tiap);
const KOLOM = rentang(-54, 54, 12);
const BANGKU = rentang(-48, 48, 12);
const cermin = (s: number) => (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);

// Lantai beton kedua peron; bibirnya menjorok di atas dinding penahan, dan kedua ujungnya landai turun.
function alas(r: Rakit) {
  for (const s of [-1, 1]) {
    const y = cermin(s);
    r.kotak(["cat", "#8a8d91"], -X_UJUNG, X_UJUNG, ...y(1.98, 5.25), 0, 0.72);
    r.kotak(["cat", "#c9cbcc"], -X_UJUNG, X_UJUNG, ...y(1.75, 5.25), 0.72, 0.9);
    const [ya, yb] = y(1.98, 5.25);
    for (const e of [-1, 1]) {
      const segi = (a: V3, b: V3, c: V3) => (e > 0 ? r.tri(["cat", "#b4b7b9"], a, b, c) : r.tri(["cat", "#b4b7b9"], a, c, b));
      const [x0, x1] = [e * X_UJUNG, e * (X_UJUNG + 4.5)];
      segi([x0, ya, 0.9], [x1, ya, 0], [x1, yb, 0]);
      segi([x0, ya, 0.9], [x1, yb, 0], [x0, yb, 0.9]);
      segi([x0, ya, 0], [x1, ya, 0], [x0, ya, 0.9]);
      segi([x0, yb, 0], [x0, yb, 0.9], [x1, yb, 0]);
    }
  }
}

function peronKasar(aksen: string) {
  const r = new Rakit();
  alas(r);
  for (const s of [-1, 1]) {
    const y = cermin(s);
    for (let i = 1; i < PENAMPANG.length; i++) {
      const [[y0, z0], [y1, z1]] = [PENAMPANG[i - 1], PENAMPANG[i]];
      const p: [number, number][] = [[y0, z0 - 0.09], [y1, z1 - 0.09], [y1, z1], [y0, z0]];
      r.prisma(["cat", "#dfe3e6"], -X_ATAP, X_ATAP, s > 0 ? p : [1, 0, 3, 2].map((k): [number, number] => [-p[k][0], p[k][1]]));
    }
    r.kotak(["cat", aksen], -X_ATAP - 0.06, X_ATAP + 0.06, ...y(1.33, 1.42), 5.52, 5.82);
    r.kotak(["cat", aksen], -X_ATAP - 0.06, X_ATAP + 0.06, ...y(5.78, 5.87), 5.46, 5.76);
    for (const x of KOLOM) r.silinder(BAJA, 0.12, 4.4, x, s * 3.97, 3.1, "z", 0.1);
    // kaki papan nama di tepi atap, dan gigi ventilasi di sepanjang punggungnya
    for (const x of [-2.2, 0, 2.2]) r.batang(BAJA_GELAP, [x, s * 5.81, 5.6], [x, s * 5.81, 6.0], 0.07);
    for (const x of rentang(-48, 48, 12)) r.prisma(["baja", "#aab1b8"], x + 5.2, x + 6.8, s > 0 ? [[2.7, 5.46], [3.5, 5.38], [3.4, 5.78], [2.9, 5.82]] : [[-3.5, 5.38], [-2.7, 5.46], [-2.9, 5.82], [-3.4, 5.78]]);
  }
  return r;
}

function bangku(r: Rakit, x: number, y: ReturnType<typeof cermin>, warna: string) {
  for (const dx of [-0.95, 0.95]) {
    r.kotak(BAJA_GELAP, x + dx - 0.03, x + dx + 0.03, ...y(4.45, 4.9), 0.9, 1.3);
    r.kotak(BAJA_GELAP, x + dx - 0.03, x + dx + 0.03, ...y(4.86, 4.91), 1.3, 1.82);
  }
  for (const k of [0, 1, 2]) r.kotak(["baja", "#b9bfc5"], x - 1.15, x + 1.15, ...y(4.42 + k * 0.15, 4.54 + k * 0.15), 1.3, 1.34);
  for (const z of [1.44, 1.64]) r.kotak(["cat", warna], x - 1.15, x + 1.15, ...y(4.9, 4.935), z, z + 0.14);
  for (const dx of [-1.12, 0, 1.12]) r.kotak(BAJA_GELAP, x + dx - 0.025, x + dx + 0.025, ...y(4.45, 4.88), 1.54, 1.575);
}

function mesinJual(r: Rakit, x: number, y: ReturnType<typeof cermin>, warna: string, a: () => number) {
  r.kotak(["cat", warna], x - 0.5, x + 0.5, ...y(4.35, 5.05), 0.9, 2.78);
  r.kotak(["nyala", "#e6f3ff"], x - 0.43, x + 0.17, ...y(4.325, 4.35), 1.45, 2.68);
  for (const k of [0, 1, 2, 3])
    for (let i = 0; i < 5; i++) r.kotak(["cat", pilih(BAJU, a)], x - 0.4 + i * 0.112, x - 0.32 + i * 0.112, ...y(4.3, 4.325), 1.52 + k * 0.29, 1.7 + k * 0.29);
  r.kotak(HITAM, x + 0.23, x + 0.43, ...y(4.33, 4.35), 1.7, 2.2);
  r.kotak(HITAM, x - 0.4, x + 0.14, ...y(4.33, 4.35), 1.02, 1.24);
}

// Kios makanan dengan tenda bergaris dan etalase menyala.
function kios(r: Rakit, x: number, s: number, warna: string, a: () => number) {
  const y = cermin(s);
  r.kotak(["cat", "#f1ede3"], x - 1.3, x + 1.3, ...y(4.1, 5.05), 0.9, 1.85);
  r.kotak(["cat", warna], x - 1.32, x + 1.32, ...y(4.08, 4.12), 1.05, 1.6);
  r.kotak(["cat", "#5b4634"], x - 1.36, x + 1.36, ...y(4.0, 5.05), 1.85, 1.92);
  for (const dx of [-1.24, 1.24]) for (const v of [4.12, 5.0]) r.kotak(BAJA_GELAP, x + dx - 0.03, x + dx + 0.03, ...y(v - 0.03, v + 0.03), 1.92, 3.05);
  r.kotak(["cat", "#d8cfbd"], x - 1.3, x + 1.3, ...y(4.98, 5.05), 1.92, 3.05);
  r.kotak(["nyala", "#fff3d2"], x - 1.1, x + 1.1, ...y(4.94, 4.98), 2.55, 2.95);
  for (let i = 0; i < 9; i++) r.kotak(["cat", pilih(BAJU, a)], x - 1.05 + i * 0.24, x - 0.89 + i * 0.24, ...y(4.72, 4.92), 1.92, 2.1 + a() * 0.25);
  const tenda: [number, number][] = [[3.55, 2.83], [5.05, 3.1], [5.05, 3.15], [3.55, 2.88]];
  const miring = s > 0 ? tenda : tenda.map(([v, z]): [number, number] => [-v, z]).reverse();
  for (let i = 0; i < 8; i++) r.prisma(["cat", i % 2 ? "#f6f4ee" : warna], x - 1.4 + i * 0.35, x - 1.05 + i * 0.35, miring);
  orang(r, x + 0.3, s * 4.5, -s * (Math.PI / 2), a);
}

// Rangka atap klasik: kolom, kuda-kuda, rumah lampu, kotak hidran, dan kamera.
function rangkaKlasik(aksen: string) {
  const r = new Rakit();
  for (const s of [-1, 1]) {
    const y = cermin(s);
    for (const x of KOLOM) {
      r.kotak(BAJA_GELAP, x - 0.24, x + 0.24, ...y(3.73, 4.21), 0.9, 0.95);
      r.silinder(["cat", aksen], 0.138, 0.55, x, s * 3.97, 1.75, "z");
      for (const [py, pz] of [[2.1, 5.5], [5.4, 5.48]]) r.batang(BAJA, [x, s * 3.97, 4.45], [x, s * py, pz], 0.09);
    }
    for (const x of rentang(-54, 54, 6)) {
      for (let i = 1; i < PENAMPANG.length; i++) {
        const [[y0, z0], [y1, z1]] = [PENAMPANG[i - 1], PENAMPANG[i]];
        r.batang(["baja", "#a7adb3"], [x, s * y0, z0 - 0.15], [x, s * y1, z1 - 0.15], 0.08);
      }
      r.kotak(["cat", "#e9ecee"], x - 0.72, x + 0.72, ...y(2.61, 2.79), 5.22, 5.3); // rumah lampu
    }
    for (const [py, pz] of PENAMPANG) r.kotak(["baja", "#a7adb3"], -X_ATAP + 0.2, X_ATAP - 0.2, ...y(py - 0.035, py + 0.035), pz - 0.2, pz - 0.1);
    for (const x of [-42, 6]) r.kotak(["cat", "#c62828"], x + 0.13, x + 0.42, ...y(3.85, 4.09), 1.5, 2.15);
    for (const x of [-30, 30]) {
      r.kotak(["cat", "#eef0f2"], x - 0.05, x + 0.05, ...y(3.5, 3.9), 4.66, 4.74);
      r.silinder(HITAM, 0.075, 0.1, x, s * 3.5, 4.61, "z");
    }
    // pipa talang turun di kolom ujung
    for (const x of [-54, 54]) r.batang(["cat", "#9aa1a8"], [x + 0.18, s * 3.97, 0.95], [x + 0.18, s * 3.97, 5.3], 0.08);
  }
  return r;
}

// Isi peron: papan, jam, bangku, kios, mesin, pagar, dan orang. atap(y) = tinggi tempat menggantung papan.
function isiPeron(benih: number, aksen: string, atap: (y: number) => number) {
  const r = new Rakit();
  const acak = acakDari(benih * 7919 + 17);
  for (const s of [-1, 1]) {
    const y = cermin(s);
    const keRel = -s * (Math.PI / 2);
    for (const x of rentang(-78, 78, 6)) r.kotak(["cat", "#686b70"], x - 0.04, x + 0.04, ...y(1.95, 1.99), 0, 0.72); // sambungan dinding
    // gantungan papan nama, tiang papan klasik, kotak layar, dan jam dua muka
    for (const x of [-41.4, -38.6, 38.6, 41.4, -0.6, 0.6]) r.kotak(BAJA, x - 0.02, x + 0.02, ...y(4.585, 4.615), 3.3, atap(4.6));
    for (const x of [-X_KLASIK, X_KLASIK]) for (const dx of [-1.5, 1.5]) r.kotak(BAJA, x + dx - 0.06, x + dx + 0.06, ...y(4.91, 4.96), 0.9, 3.42);
    for (const x of [-X_LED, X_LED]) {
      r.kotak(HITAM, x - 0.065, x + 0.065, ...y(2.0, 4.2), 4.1, 4.6);
      for (const v of [2.4, 3.8]) r.kotak(BAJA, x - 0.02, x + 0.02, ...y(v - 0.02, v + 0.02), 4.6, atap(v));
    }
    r.silinder(HITAM, 0.36, 0.14, 0, s * 3.1, 4.5, "x");
    r.silinder(["nyala", "#fbf8ea"], 0.31, 0.15, 0, s * 3.1, 4.5, "x");
    r.kotak(HITAM, -0.082, 0.082, ...y(3.085, 3.115), 4.5, 4.75);
    r.kotak(HITAM, -0.082, 0.082, ...y(3.1, 3.28), 4.485, 4.515);
    r.kotak(BAJA, -0.02, 0.02, ...y(3.08, 3.12), 4.85, atap(3.1));

    for (const x of BANGKU) {
      bangku(r, x, y, aksen);
      for (const dx of [-0.6, 0.05, 0.65]) if (acak() < 0.4) orang(r, x + dx, s * 4.62, keRel, acak, true);
    }
    // tempat sampah terpilah, mesin minuman, papan peta jalur, dan pot tanaman
    for (const x of [-21, 27])
      ["#2e8b57", "#e0a526", "#b9382c"].forEach((w, k) => {
        r.silinder(["cat", w], 0.17, 0.62, x + k * 0.42, s * 4.82, 1.21, "z");
        r.silinder(HITAM, 0.18, 0.05, x + k * 0.42, s * 4.82, 1.545, "z");
      });
    mesinJual(r, 32, y, "#c62828", acak);
    mesinJual(r, 33.1, y, "#f0a020", acak);
    r.kotak(BAJA_GELAP, -28.6, -26.4, ...y(4.92, 4.99), 1.35, 3.05);
    r.kotak(["cat", "#f3f5f7"], -28.5, -26.5, ...y(4.9, 4.93), 1.45, 2.95);
    ["#e23b3b", "#2f7de1", "#f0a020", "#2e9e5b"].forEach((w, k) => {
      const z = 1.75 + k * 0.3;
      r.kotak(["cat", w], -28.3, -26.7, ...y(4.885, 4.9), z, z + 0.05);
      for (let i = 0; i < 5; i++) r.kotak(HITAM, -28.2 + i * 0.34, -28.12 + i * 0.34, ...y(4.875, 4.9), z - 0.015, z + 0.065);
    });
    kios(r, 15.2, s, pilih(["#c8452f", "#2c8a57", "#8a4b1f", "#d98a1f"], acak), acak);
    // mesin tiket berderet dan papan iklan menyala
    for (const x of [-16.1, -15.2, -14.3]) {
      r.kotak(["cat", "#e8ebee"], x - 0.36, x + 0.36, ...y(4.5, 5.05), 0.9, 2.5);
      r.kotak(["nyala", "#bfe3ff"], x - 0.26, x + 0.26, ...y(4.475, 4.5), 1.75, 2.2);
      r.kotak(["cat", aksen], x - 0.36, x + 0.36, ...y(4.48, 4.5), 2.3, 2.5);
      r.kotak(HITAM, x - 0.2, x + 0.05, ...y(4.47, 4.5), 1.4, 1.52);
    }
    for (const x of [-34, 45]) {
      r.kotak(BAJA_GELAP, x - 0.95, x + 0.95, ...y(4.9, 5.02), 1.2, 3.1);
      r.kotak(["nyala", pilih(["#ffd9c2", "#cfe6ff", "#e3f5cf", "#ffe9a8"], acak)], x - 0.87, x + 0.87, ...y(4.875, 4.9), 1.28, 3.02);
      r.kotak(["cat", pilih(BAJU, acak)], x - 0.7, x + 0.1, ...y(4.865, 4.88), 1.5, 2.6);
      for (const z of [2.35, 2.1, 1.85]) r.kotak(HITAM, x + 0.2, x + 0.72, ...y(4.865, 4.88), z, z + 0.08);
    }
    for (const x of [-9, 9, -51.5, 51.5]) {
      r.silinder(["cat", "#ddd7ca"], 0.22, 0.45, x, s * 4.8, 1.125, "z", 0.3);
      semak(r, x, s * 4.8, 1.36, 1);
    }
    // pagar belakang, terbuka di tengah untuk jalan keluar
    for (const e of [-1, 1]) {
      const [a, b] = e > 0 ? [6, 79] : [-79, -6];
      for (const x of rentang(a, b, 2)) r.kotak(BAJA, x - 0.025, x + 0.025, ...y(5.13, 5.18), 0.9, 2.02);
      for (const z of [1.12, 1.55, 1.98]) r.kotak(BAJA, a, b, ...y(5.14, 5.17), z, z + 0.04);
    }
    for (let i = 0; i < 24; i++) {
      const hadap = keRel + (acak() < 0.3 ? acak() * Math.PI * 2 : (acak() - 0.5) * 0.9);
      orang(r, -56 + acak() * 112, s * (2.65 + acak() * 1.05), hadap, acak);
    }
  }
  return r;
}

// ---- peron MRT dan LRT: kubah berusuk dengan celah terbuka di atas rel (supaya keretanya tetap terlihat) dan pintu tepi peron
const kubah = (t: number): [number, number] => [6.1 * Math.cos(t), 2.6 + 6 * Math.sin(t)];
const SUDUT_KUBAH = Array.from({ length: 9 }, (_, i) => 0.17 + (i / 8) * 1.12);
const KACA_BENING: Cat = ["bening", "#cfe4ef"]; // bukan KACA: jendela gedung menyala di malam hari, atap dan pagar kaca tidak
const zKubah = (y: number) => 2.6 + 6 * Math.sqrt(1 - (y / 6.1) ** 2);
function modernKasar(aksen: string) {
  const r = new Rakit();
  alas(r);
  for (const s of [-1, 1]) {
    const y = cermin(s);
    for (let i = 1; i < SUDUT_KUBAH.length; i++) {
      const [[y0, z0], [y1, z1]] = [kubah(SUDUT_KUBAH[i - 1]), kubah(SUDUT_KUBAH[i])];
      const p: [number, number][] = [[y0, z0], [y0 + 0.09, z0 + 0.04], [y1 + 0.03, z1 + 0.09], [y1, z1]];
      // panel putih berselang jendela atap kaca di bagian yang lebih tinggi
      for (const x of rentang(-54, 54, 12)) {
        const kacaAtap = i > 3;
        r.prisma(kacaAtap ? KACA_BENING : ["cat", i < 3 ? "#c9ced3" : "#dadfe3"], x - 5.88, x + 5.88, s > 0 ? p : p.map(([a, b]): [number, number] => [-a, b]).reverse());
      }
    }
    const [yAtas, zAtas] = kubah(SUDUT_KUBAH[8]);
    r.kotak(["cat", aksen], -60.1, 60.1, ...y(yAtas - 0.16, yAtas + 0.1), zAtas - 0.14, zAtas + 0.2);
    r.kotak(["cat", "#aeb5bc"], -60.1, 60.1, ...y(5.86, 6.16), 3.38, 3.68);
    // balok utilitas panjang tempat lampu, seperti di stasiun LRT
    r.kotak(["cat", "#3b444f"], -57, 57, ...y(2.45, 3.3), 5.24, 5.6);
    for (const x of rentang(-54, 54, 12)) r.batang(["cat", "#f3f5f6"], [x, s * 5.2, 0.9], [x, s * 5.98, 3.5], 0.26);
  }
  return r;
}
function modernRinci(aksen: string) {
  const r = new Rakit();
  for (const s of [-1, 1]) {
    const y = cermin(s);
    for (const x of rentang(-60, 60, 6))
      for (let i = 1; i < SUDUT_KUBAH.length; i++) {
        const [[y0, z0], [y1, z1]] = [kubah(SUDUT_KUBAH[i - 1]), kubah(SUDUT_KUBAH[i])];
        r.batang(["cat", "#f7f9fa"], [x, s * (y0 + 0.1), z0 + 0.06], [x, s * (y1 + 0.1), z1 + 0.06], 0.24);
      }
    for (const x of rentang(-54, 54, 12)) for (const v of [2.6, 3.15]) r.batang(BAJA, [x, s * v, 5.6], [x, s * v, zKubah(v)], 0.05);
    r.kotak(["cat", aksen], -57, 57, ...y(2.43, 2.45), 5.34, 5.42);
    // pintu tepi peron setengah tinggi: kaca di antara tiang, daun pintu lebih gelap berpinggir kuning
    r.kotak(BAJA, -62, 62, ...y(1.9, 2.02), 0.9, 1.02);
    r.kotak(BAJA, -62, 62, ...y(1.9, 2.02), 2.2, 2.28);
    rentang(-61, 60, 2.2).forEach((x, i) => {
      const daun = i % 2 === 1;
      r.kotak(KACA_BENING, x + 0.06, x + 2.14, ...y(1.94, 1.98), 1.02, 2.2);
      r.kotak(["cat", daun ? "#e9b824" : "#dfe3e6"], x - 0.07, x + 0.07, ...y(1.88, 2.06), 0.9, 2.34);
      if (daun) r.kotak(["nyala", "#6fe39a"], x + 1.0, x + 1.2, ...y(1.93, 1.99), 2.28, 2.33);
    });
    // kotak lift kaca di kedua ujung peron
    for (const e of [-1, 1]) {
      const x = e * 68;
      r.kotak(["cat", "#cfd5da"], x - 1.2, x + 1.2, ...y(3.3, 5.1), 0.9, 1.0);
      for (const dx of [-1.15, 1.15]) for (const v of [3.35, 5.05]) r.kotak(BAJA_GELAP, x + dx - 0.05, x + dx + 0.05, ...y(v - 0.05, v + 0.05), 0.9, 3.9);
      r.kotak(KACA_BENING, x - 1.15, x + 1.15, ...y(3.33, 3.37), 1.0, 3.6);
      r.kotak(KACA_BENING, x - 1.15, x + 1.15, ...y(5.03, 5.07), 1.0, 3.6);
      r.kotak(KACA_BENING, x - e * 1.17 - 0.02, x - e * 1.17 + 0.02, ...y(3.35, 5.05), 1.0, 3.6);
      r.kotak(["cat", aksen], x - 1.3, x + 1.3, ...y(3.2, 5.2), 3.6, 3.95);
    }
  }
  return r;
}

const peronCetak: Cetak[] = [];
// Peron dua sisi beserta isinya (tanpa tulisan); digambar sebagai instans, sama untuk semua stasiun satu varian.
// Varian terakhir (VARIAN_PERON) = stasiun modern.
export const peronBagian = (varian: number) =>
  (peronCetak[varian] ??=
    varian === VARIAN_PERON
      ? jadi([modernKasar("#d96a08"), modernRinci("#d96a08"), isiPeron(varian, "#d96a08", zKubah)])
      : jadi([peronKasar(AKSEN[varian]), rangkaKlasik(AKSEN[varian]), isiPeron(varian, AKSEN[varian], () => 5.42)]));

// ---- portal kisi penyangga kawat listrik di kedua ujung peron, dengan tiang sinyal
let gantri: Cetak | null = null;
export const GANTRI = () => {
  if (gantri) return gantri;
  const r = new Rakit();
  const W: Cat = ["baja", "#858d95"];
  for (const e of [-1, 1]) {
    const x = e * (X_UJUNG + 7);
    for (const s of [-1, 1]) {
      const y = s * 6.6;
      r.kotak(["cat", "#a5a39c"], x - 0.45, x + 0.45, y - 0.45, y + 0.45, 0, 0.5);
      for (const [dx, dy] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) r.batang(W, [x + dx, y + dy, 0.5], [x + dx, y + dy, 8.1], 0.075);
      for (let k = 0; k < 10; k++) {
        const z = 0.5 + k * 0.76;
        for (const d of [-0.2, 0.2]) {
          r.batang(W, [x - 0.2, y + d, k % 2 ? z : z + 0.76], [x + 0.2, y + d, k % 2 ? z + 0.76 : z], 0.04);
          r.batang(W, [x + d, y - 0.2, k % 2 ? z + 0.76 : z], [x + d, y + 0.2, k % 2 ? z : z + 0.76], 0.04);
        }
      }
    }
    for (const dx of [-0.2, 0.2]) {
      for (const z of [7.4, 8.1]) r.batang(W, [x + dx, -6.8, z], [x + dx, 6.8, z], 0.08);
      for (let k = 0; k < 16; k++) r.batang(W, [x + dx, -6.8 + k * 0.85, k % 2 ? 8.1 : 7.4], [x + dx, -5.95 + k * 0.85, k % 2 ? 7.4 : 8.1], 0.045);
    }
    // penggantung kawat dengan isolator cokelat
    r.batang(W, [x, 0.9, 7.4], [x, 0.9, 5.4], 0.07);
    for (const z of [6.2, 5.4]) {
      r.batang(W, [x, 0.9, z], [x, 0.3, z], 0.05);
      r.silinder(["cat", "#7b4a2e"], 0.09, 0.3, x, 0.2, z);
    }
    // sinyal tiga aspek: kepala hitam berpayung, menghadap kereta yang datang
    const [xs, ys] = [e * (X_UJUNG + 5.4), e * 3.6];
    r.kotak(["cat", "#b9b6ae"], xs - 0.3, xs + 0.3, ys - 0.3, ys + 0.3, 0, 0.35);
    r.silinder(BAJA_GELAP, 0.07, 4.4, xs, ys, 2.4, "z");
    r.kotak(HITAM, xs - 0.1, xs + 0.1, ys - 0.24, ys + 0.24, 3.7, 5.0);
    ["#35d06f", "#5a4a14", "#5b1512"].forEach((w, k) => {
      r.silinder([k ? "cat" : "nyala", w], 0.12, 0.03, xs + e * 0.115, ys, 4.72 - k * 0.38, "x");
      r.kotak(HITAM, xs + (e > 0 ? 0.1 : -0.34), xs + (e > 0 ? 0.34 : -0.1), ys - 0.15, ys + 0.15, 4.85 - k * 0.38, 4.88 - k * 0.38);
    });
  }
  return (gantri = jadi([r]));
};

export const LAMPU_PERON = new THREE.MeshBasicMaterial({ color: "#9aa0a6", toneMapped: false });
// Kerucut cahaya di bawah tiap lampu; bahannya BAHAN_BERKAS.
let berkasPeron: THREE.BufferGeometry | null = null;
export const BERKAS_PERON = () =>
  (berkasPeron ??= mergeGeometries([-1, 1].flatMap((s) => rentang(-54, 54, 6).map((x) => new THREE.CylinderGeometry(1.75, 0.24, 4.2, 12, 1, true).rotateX(-Math.PI / 2).translate(x, s * 2.7, 3.08)))));
let lampuPeronGeo: THREE.BufferGeometry | null = null;
// satu tabung tiap 6 m, seirama dengan terang-redup di lampuPeron()
export const LAMPU_PERON_GEO = () =>
  (lampuPeronGeo ??= mergeGeometries([-1, 1].flatMap((s) => rentang(-54, 54, 6).map((x) => new THREE.BoxGeometry(1.3, 0.1, 0.05).translate(x, s * 2.7, 5.2)))));

// ---- permukaan peron dan atap: satu kanvas untuk modul 12 m (kolom di tengah, bangku di tepi), diulang sepanjang stasiun
const MODUL = 12;
const L_LANTAI = 1024;
const PX = L_LANTAI / MODUL; // piksel per meter
const BARIS_TEDUH = 0;
const BARIS_TERBUKA = 304;
const BARIS_ATAP = 614;
const Y_LANTAI = 1.72; // tepi atas baris lantai
const Y_ATAP = PENAMPANG[0][0];

function lukisLantai() {
  const c = document.createElement("canvas");
  c.width = c.height = L_LANTAI;
  const g = c.getContext("2d")!;
  const acak = acakDari(99);
  const kotak = (w: string, x: number, y: number, l: number, t: number) => {
    g.fillStyle = w;
    g.fillRect(x, y, l, t);
  };
  // noda teduh lonjong
  const teduh = (x: number, y: number, l: number, t: number, kuat: number) => {
    g.save();
    g.translate(x, y);
    g.scale(l, t);
    const grad = g.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    grad.addColorStop(0, `rgba(12,14,20,${kuat})`);
    grad.addColorStop(1, "rgba(12,14,20,0)");
    g.fillStyle = grad;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  for (const baris of [BARIS_TEDUH, BARIS_TERBUKA]) {
    g.save();
    g.beginPath();
    g.rect(0, baris, L_LANTAI, BARIS_TERBUKA);
    g.clip();
    g.setTransform(PX, 0, 0, PX, 0, baris - Y_LANTAI * PX);
    kotak("#b5b7b8", 0, 1.5, MODUL, 5);
    for (let x = 0; x < 20; x++)
      for (let y = 0; y < 5; y++) kotak(`rgba(${acak() < 0.5 ? "30,32,36" : "255,255,255"},${0.03 + 0.08 * acak()})`, x * 0.6, 2.5 + y * 0.6, 0.6, 0.6);
    for (let x = 0; x < 20; x++) kotak("rgba(45,48,54,0.32)", x * 0.6, 2.5, 0.016, 3);
    for (let y = 0; y < 5; y++) kotak("rgba(45,48,54,0.32)", 0, 2.5 + y * 0.6, MODUL, 0.016);
    for (let i = 0; i < 26; i++) teduh(acak() * MODUL, 2.6 + acak() * 2.6, 0.15 + acak() * 0.5, 0.1 + acak() * 0.3, 0.1);
    // bibir beton, garis putih, ubin pemandu kuning bertotol
    kotak("#d9dad7", 0, 1.5, MODUL, 0.44);
    kotak("#f6f6f3", 0, 1.94, MODUL, 0.08);
    kotak("#e9b824", 0, 2.12, MODUL, 0.36);
    g.fillStyle = "#b98d10";
    for (let x = 0; x < 120; x++)
      for (let y = 0; y < 4; y++) {
        g.beginPath();
        g.arc(x * 0.1 + 0.05, 2.17 + y * 0.087, 0.022, 0, 2 * Math.PI);
        g.fill();
      }
    // jalur antre di kiri-kanan pintu: panah naik putih, sisi turun hijau
    for (const x of [3, 9]) {
      for (const dx of [-0.75, 0.75]) {
        g.fillStyle = "rgba(250,250,248,0.85)";
        g.beginPath();
        g.moveTo(x + dx - 0.2, 3.25);
        g.lineTo(x + dx + 0.2, 3.25);
        g.lineTo(x + dx, 2.72);
        g.fill();
        kotak("rgba(250,250,248,0.85)", x + dx - 0.07, 3.25, 0.14, 0.4);
      }
      kotak("rgba(46,158,91,0.6)", x - 0.32, 2.62, 0.64, 0.75);
    }
    if (baris === BARIS_TEDUH) {
      teduh(MODUL / 2, 3.97, 0.75, 0.75, 0.75);
      for (const x of [0, MODUL]) teduh(x, 4.68, 1.7, 0.55, 0.6);
    }
    const belakang = g.createLinearGradient(0, 4.8, 0, 5.25);
    belakang.addColorStop(0, "rgba(12,14,20,0)");
    belakang.addColorStop(1, "rgba(12,14,20,0.35)");
    g.fillStyle = belakang;
    g.fillRect(0, 4.8, MODUL, 0.6);
    g.setTransform(1, 0, 0, 1, (MODUL / 2) * PX, baris + (2.72 - Y_LANTAI) * PX);
    g.font = "700 18px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(52,55,60,0.85)";
    g.fillText("BERDIRI DI BELAKANG GARIS KUNING", 0, 0);
    g.restore();
  }

  // atap seng: gelombang, talang, lembar tembus cahaya, panel surya, dan aliran karat
  g.setTransform(PX, 0, 0, PX, 0, BARIS_ATAP - Y_ATAP * PX);
  kotak("#939da4", 0, Y_ATAP - 0.07, MODUL, 5);
  for (let x = 0; x < 60; x++) {
    kotak("rgba(18,24,30,0.26)", x * 0.2, Y_ATAP - 0.07, 0.06, 5);
    kotak("rgba(255,255,255,0.24)", x * 0.2 + 0.06, Y_ATAP - 0.07, 0.04, 5);
  }
  for (let x = 0; x < 6; x++) kotak("rgba(18,24,30,0.35)", x * 2, Y_ATAP - 0.07, 0.03, 5);
  for (const x of [0.9, 9.9]) {
    for (const [y, t] of [[1.62, 2.05], [4.28, 1.25]]) {
      kotak("#d3e6ed", x, y, 1.2, t);
      for (let k = 0; k <= 3; k++) kotak("rgba(70,84,94,0.55)", x + k * 0.39, y, 0.03, t);
      kotak("rgba(70,84,94,0.55)", x, y + t / 2, 1.2, 0.03);
    }
  }
  for (const x of [2.7, 4.4, 6.1, 7.8]) {
    kotak("#c4cbd0", x - 0.03, 4.27, 1.56, 1.26);
    kotak("#14223d", x, 4.3, 1.5, 1.2);
    for (let k = 1; k < 6; k++) kotak("rgba(150,180,220,0.5)", x + k * 0.25, 4.3, 0.014, 1.2);
    for (let k = 1; k < 5; k++) kotak("rgba(150,180,220,0.35)", x, 4.3 + k * 0.24, 1.5, 0.01);
    kotak("rgba(255,255,255,0.1)", x, 4.3, 1.5, 0.35);
  }
  kotak("#525b63", 0, 3.84, MODUL, 0.27);
  kotak("rgba(0,0,0,0.35)", 0, 3.9, MODUL, 0.15);
  for (let i = 0; i < 70; i++) kotak("rgba(92,64,44,0.1)", acak() * MODUL, 1.5 + acak() * 2, 0.03 + acak() * 0.05, 0.4 + acak() * 1.6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = ANISOTROPI;
  return tex;
}

let bahanLantai: THREE.MeshStandardMaterial | null = null;
const lantai = new Map<boolean, { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }>();
// beratap: peron klasik juga memakai kanvas ini untuk atap sengnya
export const LANTAI = (beratap: boolean) => {
  const ada = lantai.get(beratap);
  if (ada) return ada;
  const pos: number[] = [];
  const uv: number[] = [];
  const indeks: number[] = [];
  const petak = (x0: number, x1: number, a: [number, number], b: [number, number], baris: number, yBaris: number) => {
    // sisi seberang diputar setengah lingkaran, bukan dicermin, supaya tulisannya tetap terbaca dari peron
    for (const s of [1, -1]) {
      const n = pos.length / 3;
      for (const [x, [y, z]] of [[x0, a], [x1, a], [x1, b], [x0, b]] as [number, [number, number]][]) {
        pos.push(s * x, s * y, z + 0.008);
        uv.push(-x / MODUL, 1 - (baris + (y - yBaris) * PX) / L_LANTAI);
      }
      indeks.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  };
  for (const [x0, x1, baris] of [[-X_UJUNG, -X_ATAP, BARIS_TERBUKA], [-X_ATAP, X_ATAP, BARIS_TEDUH], [X_ATAP, X_UJUNG, BARIS_TERBUKA]]) petak(x0, x1, [1.75, 0.9], [5.25, 0.9], baris, Y_LANTAI);
  if (beratap) for (let i = 1; i < PENAMPANG.length; i++) petak(-X_ATAP, X_ATAP, PENAMPANG[i - 1], PENAMPANG[i], BARIS_ATAP, Y_ATAP);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indeks);
  geo.computeVertexNormals();
  bahanLantai ??= poles(new THREE.MeshStandardMaterial({ map: lukisLantai(), roughness: 0.46, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  const baru = { geo, mat: bahanLantai };
  lantai.set(beratap, baru);
  return baru;
};

// ---- gedung stasiun besar
const PUTIH: Cat = ["cat", "#fbf6ea"];
const DINDING: Cat = ["cat", "#efe5d1"];
const LOGAM_PUTIH: Cat = ["baja", "#e6e9ec"];
// Bidang gambar (x, y) jadi dinding (x, z) yang menghadap -y (h = -1) atau +y (h = 1).
const diDinding = (x: number, y: number, z: number, h: number) =>
  geser(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationZ(h > 0 ? Math.PI : 0))
    .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
const lengkung = (l: number, t: number) =>
  new THREE.Shape()
    .moveTo(-l / 2, 0)
    .lineTo(l / 2, 0)
    .lineTo(l / 2, t - l / 2)
    .absarc(0, t - l / 2, l / 2, 0, Math.PI, false);
const tarik = (bentuk: THREE.Shape, dalam: number) => new THREE.ExtrudeGeometry(bentuk, { depth: dalam, bevelEnabled: false, curveSegments: 8 });
const poligon = (p: [number, number][]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));

function jendela(r: Rakit, x: number, y: number, z: number, h: number, l: number, t: number) {
  r.geo(PUTIH, tarik(lengkung(l + 0.36, t + 0.18), 0.07), diDinding(x, y, z, h));
  r.geo(KACA, new THREE.ShapeGeometry(lengkung(l, t), 8), diDinding(x, y + h * 0.085, z, h));
  const [a, b] = h > 0 ? [y + 0.07, y + 0.11] : [y - 0.11, y - 0.07];
  r.kotak(PUTIH, x - 0.035, x + 0.035, a, b, z, z + t);
  for (const k of [0.36, 0.7]) r.kotak(PUTIH, x - l / 2, x + l / 2, a, b, z + t * k - 0.03, z + t * k + 0.03);
  r.kotak(["cat", "#cfc6b3"], x - l / 2 - 0.25, x + l / 2 + 0.25, ...(h > 0 ? [y, y + 0.2] : [y - 0.2, y]) as [number, number], z - 0.14, z);
}

// Jendela persegi berbingkai di dinding samping (menghadap ±x), dengan lis di atas dan bawahnya.
function jendelaSamping(r: Rakit, x: number, h: number, y: number, z: number, l: number, t: number) {
  const luar = (a: number, b: number): [number, number] => (h > 0 ? [x + a, x + b] : [x - b, x - a]);
  r.kotak(PUTIH, ...luar(0, 0.07), y - l / 2 - 0.16, y + l / 2 + 0.16, z - 0.16, z + t + 0.2);
  r.kotak(KACA, ...luar(0.06, 0.09), y - l / 2, y + l / 2, z, z + t);
  r.kotak(PUTIH, ...luar(0.08, 0.12), y - 0.035, y + 0.035, z, z + t);
  r.kotak(PUTIH, ...luar(0.08, 0.12), y - l / 2, y + l / 2, z + t * 0.62, z + t * 0.62 + 0.06);
  r.kotak(["cat", "#cfc6b3"], ...luar(0, 0.22), y - l / 2 - 0.25, y + l / 2 + 0.25, z - 0.3, z - 0.16);
}

function mobil(r: Rakit, x: number, y: number, putar: number, warna: string) {
  const M = geser(x, y, 0.06).multiply(new THREE.Matrix4().makeRotationZ(putar));
  const pasang = (w: Cat, g: THREE.BufferGeometry, m: THREE.Matrix4) => r.geo(w, g, M.clone().multiply(m));
  pasang(["cat", warna], tarik(poligon([[-2.1, 0.32], [2.1, 0.32], [2.12, 0.8], [1.25, 0.95], [-1.95, 0.98], [-2.12, 0.85]]), 1.7), diDinding(0, 0.85, 0, -1));
  pasang(["cat", "#14181d"], tarik(poligon([[-1.75, 0.96], [1.2, 0.94], [0.55, 1.42], [-1.35, 1.44]]), 1.5), diDinding(0, 0.75, 0, -1));
  pasang(["cat", warna], new THREE.BoxGeometry(1.75, 1.46, 0.05), geser(-0.4, 0, 1.45));
  for (const dx of [-1.3, 1.3]) for (const s of [-1, 1]) pasang(["cat", "#17181a"], new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), geser(dx, s * 0.78, 0.32));
  for (const s of [-1, 1]) {
    pasang(["cat", "#f7f4e6"], new THREE.BoxGeometry(0.05, 0.32, 0.13), geser(2.1, s * 0.62, 0.7));
    pasang(["cat", "#a81f1a"], new THREE.BoxGeometry(0.05, 0.3, 0.13), geser(-2.1, s * 0.64, 0.76));
  }
}

function motor(r: Rakit, x: number, y: number, putar: number, warna: string) {
  const M = geser(x, y, 0.06).multiply(new THREE.Matrix4().makeRotationZ(putar));
  const pasang = (w: Cat, g: THREE.BufferGeometry, m: THREE.Matrix4) => r.geo(w, g, M.clone().multiply(m));
  for (const dx of [-0.62, 0.62]) pasang(["cat", "#17181a"], new THREE.CylinderGeometry(0.29, 0.29, 0.1, 12), geser(dx, 0, 0.29));
  pasang(["cat", warna], tarik(poligon([[-0.75, 0.55], [-0.1, 0.35], [0.35, 0.4], [0.55, 0.95], [0.42, 1.0], [0.1, 0.62], [-0.7, 0.78]]), 0.24), diDinding(0, 0.12, 0, -1));
  pasang(["cat", "#1c1d20"], new THREE.BoxGeometry(0.72, 0.25, 0.09), geser(-0.32, 0, 0.82));
  pasang(["cat", "#2a2c30"], new THREE.BoxGeometry(0.05, 0.62, 0.05), geser(0.46, 0, 1.05));
}

// Tiang lampu taman, pohon rindang, dan undakan dipakai di halaman kedua gedung.
function lampuTaman(r: Rakit, x: number, y: number) {
  r.silinder(BAJA_GELAP, 0.09, 4.3, x, y, 2.2, "z", 0.05);
  r.geo(["nyala", "#ffedc4"], new THREE.IcosahedronGeometry(0.24, 1), geser(x, y, 4.5));
}
function pohonHalaman(r: Rakit, x: number, y: number) {
  r.kotak(["cat", "#a59d8d"], x - 0.8, x + 0.8, y - 0.8, y + 0.8, 0, 0.35);
  r.silinder(["cat", "#6b4f37"], 0.16, 2.6, x, y, 1.3, "z", 0.11);
  semak(r, x, y, 2.5, 4);
}

// Jembatan penyeberangan di ujung atap peron: dek, dinding kaca, atap lengkung, dan tangga ke kedua peron.
const JPO: [number, number] = [59.5, 62.7];
const DEK = 7.25;
const TANGGA = { x: 73.5, n: 32 };
function jembatan(kasar: Rakit, rinci: Rakit) {
  const [x0, x1] = JPO;
  const xc = (x0 + x1) / 2;
  kasar.kotak(["cat", "#a9adb1"], x0, x1, -6.4, 6.4, DEK - 0.22, DEK);
  for (const x of [x0 - 0.06, x1 + 0.06]) kasar.kotak(["cat", AKSEN[0]], x - 0.07, x + 0.07, -6.45, 6.45, DEK - 0.55, DEK + 0.2);
  kasar.geo(["cat", "#d8dde1"], tarik(poligon([[-2.05, 0], [2.05, 0], [1.5, 0.4], [0.6, 0.62], [-0.6, 0.62], [-1.5, 0.4]]), 13.4), diDinding(xc, 6.7, DEK + 2.35, -1));
  for (const x of [x0 + 0.5, x1 - 0.5]) for (const y of [-5.85, 5.85]) kasar.silinder(BAJA, 0.2, DEK - 0.2, x, y, (DEK - 0.2) / 2, "z", 0.17);
  for (const x of [x0, x1]) for (const y of rentang(-6.3, 6.3, 1.575)) rinci.kotak(BAJA, x - 0.04, x + 0.04, y - 0.04, y + 0.04, DEK, DEK + 2.38);
  rinci.kotak(KACA_BENING, x0 - 0.02, x0 + 0.02, -6.3, 6.3, DEK + 0.3, DEK + 1.55);
  for (const [a, b] of [[-6.3, -4.95], [-3.25, 3.25], [4.95, 6.3]]) rinci.kotak(KACA_BENING, x1 - 0.02, x1 + 0.02, a, b, DEK + 0.3, DEK + 1.55);
  for (const s of [-1, 1]) {
    const y = cermin(s);
    const [l, t] = [(TANGGA.x - x1) / TANGGA.n, (DEK - 0.9) / TANGGA.n];
    for (const v of [3.27, 4.93]) {
      kasar.batang(["cat", AKSEN[0]], [x1, s * v, DEK - 0.18], [TANGGA.x, s * v, 0.86], 0.2);
      rinci.batang(BAJA, [x1, s * v, DEK + 1], [TANGGA.x, s * v, 1.95], 0.06);
      for (let k = 0; k <= TANGGA.n; k += 4) rinci.kotak(BAJA, x1 + k * l - 0.02, x1 + k * l + 0.02, s * v - 0.02, s * v + 0.02, DEK - k * t - 0.1, DEK - k * t + 1);
    }
    for (let k = 0; k < TANGGA.n; k++) {
      const z = DEK - (k + 1) * t;
      rinci.kotak(["cat", "#b9bcbe"], x1 + k * l, x1 + (k + 1) * l + 0.02, ...y(3.3, 4.9), z - 0.05, z);
      rinci.kotak(["cat", "#e9b824"], x1 + (k + 1) * l - 0.04, x1 + (k + 1) * l + 0.025, ...y(3.3, 4.9), z - 0.01, z + 0.012);
    }
  }
}

// Rumah stasiun kecil: satu lantai beratap pelana, serambi depan dengan papan nama, parkir motor, dan taman.
let gedungKecil: Cetak | null = null;
export const GEDUNG_KECIL = () => {
  if (gedungKecil) return gedungKecil;
  const kasar = new Rakit();
  const rinci = new Rakit();
  const acak = acakDari(777);
  kasar.kotak(["cat", "#b9b5ab"], -21, 21, -22, -5.3, 0, 0.06);
  kasar.kotak(["cat", "#a89f8f"], -10.2, 10.2, -12.9, -5.25, 0, 0.9);
  kasar.kotak(DINDING, -9.5, 9.5, -12.4, -7.2, 0.9, 4.5, 0.9);
  kasar.geo(["cat", "#a5452f"], tarik(poligon([[-5.8, 4.45], [-9.8, 6.9], [-13.8, 4.45]]), 21), new THREE.Matrix4().set(0, 0, 1, -10.5, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  kasar.kotak(PUTIH, -2.9, 2.9, -13.35, -12.2, 0.9, 6.05, 0.9);
  kasar.kotak(["cat", AKSEN[0]], -3.05, 3.05, -13.4, -12.15, 6.05, 6.25);
  for (const x of rentang(-10.2, 10.2, 0.85)) for (const h of [-1, 1]) rinci.batang(["cat", "#8a3726"], [x, -9.8 + h * 3.95, 4.52], [x, -9.8, 6.94], 0.09);
  rinci.kotak(["cat", "#7d3021"], -10.6, 10.6, -9.95, -9.65, 6.82, 7.04);
  for (const h of [-1, 1]) {
    const y = h > 0 ? -7.2 : -12.4;
    const luar = (t: number): [number, number] => (h > 0 ? [y, y + t] : [y - t, y]);
    rinci.kotak(["cat", "#c96f3f"], -9.56, 9.56, ...luar(0.06), 0.9, 1.75);
    rinci.kotak(PUTIH, -9.6, 9.6, ...luar(0.12), 4.1, 4.5);
    for (const x of [-7.6, -4.9, 4.9, 7.6]) jendela(rinci, x, y, 1.95, h, 1.35, 2.0);
  }
  for (const h of [-1, 1]) for (const y of [-11.2, -8.4]) jendelaSamping(rinci, h * 9.5, h, y, 1.95, 1.3, 1.6);
  jendela(rinci, 0, -13.35, 0.9, -1, 2.7, 3.4);
  jendela(rinci, 0, -7.2, 0.9, 1, 2.4, 3.0);
  // kanopi bertiang, undakan, dan loket di samping pintu
  rinci.kotak(["cat", "#33414f"], -4.4, 4.4, -16.2, -13.3, 4.35, 4.48);
  rinci.kotak(["cat", AKSEN[1]], -4.45, 4.45, -16.26, -16.16, 4.28, 4.6);
  for (const x of [-4.1, 4.1]) rinci.silinder(BAJA, 0.09, 4.3, x, -15.9, 2.2, "z");
  for (let k = 0; k < 4; k++) rinci.kotak(["cat", "#cbc5b8"], -3.4 - k * 0.25, 3.4 + k * 0.25, -13.7 - k * 0.38, -12.9, 0, 0.9 - k * 0.22);
  for (const x of [-18.5, 18.5]) {
    lampuTaman(rinci, x, -15);
    pohonHalaman(rinci, x, -9.5);
  }
  for (const x of [-12.6, 12.6]) for (let k = 0; k < 4; k++) semak(rinci, x, -7 - k * 1.6, 0.06, 1.5);
  // atap parkir motor
  kasar.kotak(["cat", "#8d979f"], 7.6, 17.4, -20.6, -17.6, 2.5, 2.58);
  for (const x of [7.9, 12.5, 17.1]) for (const y of [-20.3, -17.9]) rinci.silinder(BAJA_GELAP, 0.05, 2.5, x, y, 1.25, "z");
  for (let i = 0; i < 11; i++) motor(rinci, 8.3 + i * 0.84, -19.1, Math.PI / 2 + (acak() - 0.5) * 0.14, pilih(BAJU, acak));
  ["#d9dde1", "#7b1f1a", "#2b2f34"].forEach((w, i) => mobil(rinci, -16.5 + i * 5.4, -19.3, acak() < 0.5 ? 0 : Math.PI, w));
  for (let k = 0; k < 6; k++) {
    const o = new Rakit();
    orang(o, -6 + acak() * 12, -17 + acak() * 1.6, acak() * Math.PI * 2, acak);
    for (const g of o.ekstra.cat) rinci.ekstra.cat.push(g.translate(0, 0, -0.84));
  }
  return (gedungKecil = jadi([kasar, rinci]));
};

let gedungCetak: Cetak | null = null;
export const GEDUNG = () => {
  if (gedungCetak) return gedungCetak;
  const kasar = new Rakit();
  const rinci = new Rakit();
  const acak = acakDari(4242);

  // balai utama, atap pelana, portal bergewel, dan selasar ke peron
  kasar.kotak(["cat", "#a89f8f"], -32.3, 32.3, -19.3, -6.7, 0, 0.6);
  kasar.kotak(DINDING, -32, 32, -19, -7, 0, 7.45, 1.25);
  // penampang (y, z) atap ditarik sepanjang x
  kasar.geo(["cat", "#a5452f"], tarik(poligon([[-6.3, 7.45], [-13, 11.3], [-19.7, 7.45]]), 66), new THREE.Matrix4().set(0, 0, 1, -33, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  kasar.kotak(PUTIH, -7, 7, -20.3, -18.9, 0, 8.3, 1.2);
  kasar.geo(PUTIH, tarik(poligon([[-7, 0], [7, 0], [7, 0.6], [5, 0.95], [4, 2.3], [2, 2.9], [0, 3.9], [-2, 2.9], [-4, 2.3], [-5, 0.95], [-7, 0.6]]), 1.4), diDinding(0, -18.9, 8.3, -1));
  kasar.kotak(["cat", "#c9cbcc"], -20, 20, -7, -5.25, 0, 0.9);
  kasar.kotak(["cat", "#dfe3e6"], -20, 20, -7.1, -5.6, 5.5, 5.6);
  kasar.kotak(["cat", "#b6b2a8"], -36, 36, -29, -19.3, 0, 0.06);
  jembatan(kasar, rinci);

  // pilaster, bingkai mendatar, dan jendela lengkung berpasangan
  for (const [y, h] of [[-19, -1], [-7, 1]]) {
    const luar = (t: number): [number, number] => (h > 0 ? [y, y + t] : [y - t, y]);
    for (const x of rentang(-29.6, 29.6, 7.4)) if (h > 0 || Math.abs(x) > 7) rinci.kotak(PUTIH, x - 0.28, x + 0.28, ...luar(0.16), 0.6, 6.95);
    rinci.kotak(PUTIH, -32.2, 32.2, ...luar(0.3), 6.95, 7.45);
    rinci.kotak(["cat", "#d8cdb6"], -32.1, 32.1, ...luar(0.1), 1.55, 1.75);
    for (const x of rentang(-25.9, 25.9, 7.4)) if (h > 0 || Math.abs(x) > 8) for (const dx of [-1.35, 1.35]) jendela(rinci, x + dx, y, 2.25, h, 1.5, 3.7);
  }
  // dinding samping: tiga jendela besar, lis mendatar, dan lubang angin di segitiga atap
  for (const h of [-1, 1]) {
    const luar = (t: number): [number, number] => (h > 0 ? [32, 32 + t] : [-32 - t, -32]);
    for (const y of [-16.6, -13, -9.4]) jendelaSamping(rinci, h * 32, h, y, 2.4, 1.7, 3.2);
    rinci.kotak(PUTIH, ...luar(0.3), -19.1, -6.9, 6.95, 7.45);
    rinci.kotak(["cat", "#d8cdb6"], ...luar(0.1), -19, -7, 1.55, 1.75);
    for (const y of [-18.8, -14.8, -11.2, -7.2]) rinci.kotak(PUTIH, ...luar(0.16), y - 0.2, y + 0.2, 0.6, 6.95);
    rinci.silinder(PUTIH, 0.75, 0.2, h * 33.05, -13, 9, "x");
    rinci.silinder(HITAM, 0.55, 0.24, h * 33.05, -13, 9, "x");
  }
  // atap: jalur genting, bubungan, jendela atap, dan menara jam
  for (const x of rentang(-32.4, 32.4, 0.9)) for (const s of [-1, 1]) rinci.batang(["cat", "#8a3726"], [x, -13 + s * 6.65, 7.52], [x, -13, 11.34], 0.1);
  rinci.kotak(["cat", "#7d3021"], -33.05, 33.05, -13.18, -12.82, 11.2, 11.46);
  for (const x of [-21, -11, 11, 21])
    for (const h of [-1, 1]) {
      rinci.geo(DINDING, tarik(poligon([[-0.9, 0], [0.9, 0], [0.9, 0.9], [0, 1.7], [-0.9, 0.9]]), 2.2), diDinding(x, -13 + h * 2.4, 8.7, h));
      rinci.geo(KACA, new THREE.CircleGeometry(0.42, 16), diDinding(x, -13 + h * 4.62, 9.45, h));
    }
  kasar.kotak(PUTIH, -1.5, 1.5, -14.5, -11.5, 10.4, 14.2, 0.8);
  kasar.geo(["cat", "#8a3726"], new THREE.CylinderGeometry(0.02, 2.5, 2.6, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2), geser(0, -13, 15.5));
  rinci.kotak(["cat", "#d8cdb6"], -1.66, 1.66, -14.66, -11.34, 14.05, 14.25);
  // jam di menara (dua muka) dan di gewel portal
  for (const [y, z, h, j] of [[-14.5, 12.9, -1, 0.85], [-11.5, 12.9, 1, 0.85], [-20.3, 10.2, -1, 0.8]]) {
    rinci.geo(HITAM, new THREE.CylinderGeometry(j * 1.12, j * 1.12, 0.1, 28), geser(0, y + h * 0.05, z));
    rinci.geo(["nyala", "#fbf6e2"], new THREE.CylinderGeometry(j, j, 0.1, 28), geser(0, y + h * 0.07, z));
    const [a, b] = h > 0 ? [y + 0.11, y + 0.14] : [y - 0.14, y - 0.11];
    rinci.kotak(HITAM, -0.035, 0.035, a, b, z, z + j * 0.78);
    rinci.kotak(HITAM, 0, j * 0.52, a, b, z - 0.04, z + 0.04);
    for (let k = 0; k < 12; k++) rinci.kotak(HITAM, Math.sin((k * Math.PI) / 6) * j * 0.86 - 0.03, Math.sin((k * Math.PI) / 6) * j * 0.86 + 0.03, a, b, z + Math.cos((k * Math.PI) / 6) * j * 0.86 - 0.03, z + Math.cos((k * Math.PI) / 6) * j * 0.86 + 0.03);
  }
  // pintu masuk: tiga lengkung kaca, kanopi bergantung, undakan
  for (const x of [-4, 0, 4]) jendela(rinci, x, -20.3, 0.6, -1, 2.5, 4.3);
  rinci.kotak(["cat", "#33414f"], -8.6, 8.6, -23.6, -20.3, 5.2, 5.34);
  rinci.kotak(["cat", AKSEN[1]], -8.65, 8.65, -23.68, -23.58, 5.12, 5.46);
  for (const x of [-7.6, -2.6, 2.6, 7.6]) rinci.batang(BAJA, [x, -23.3, 5.34], [x, -20.3, 7.2], 0.06);
  for (let k = 0; k < 3; k++) rinci.kotak(["cat", "#cbc5b8"], -6 - k * 0.35, 6 + k * 0.35, -21.2 - k * 0.4, -20.3, 0, 0.6 - k * 0.2);
  // halaman: lampu taman, pohon, mobil, dan orang
  for (const x of [-30, -15, 15, 30]) {
    lampuTaman(rinci, x, -24.6);
    pohonHalaman(rinci, x + 3.4, -22.4);
  }
  // pola lantai halaman, tiang bendera, dan deretan motor
  for (const x of rentang(-35, 35, 3.5)) rinci.kotak(["cat", "#a19c90"], x - 0.04, x + 0.04, -29, -19.4, 0.06, 0.075);
  for (const y of rentang(-28, -20.5, 2.5)) rinci.kotak(["cat", "#a19c90"], -36, 36, y - 0.04, y + 0.04, 0.06, 0.075);
  rinci.silinder(LOGAM_PUTIH, 0.07, 9, -11, -22.6, 4.5, "z", 0.04);
  rinci.kotak(["cat", "#d3202b"], -10.95, -9.55, -22.62, -22.58, 8.45, 8.9);
  rinci.kotak(["cat", "#f7f7f5"], -10.95, -9.55, -22.62, -22.58, 8.0, 8.45);
  for (let i = 0; i < 9; i++) motor(rinci, 22 + i * 0.84, -20.8, Math.PI / 2 + (acak() - 0.5) * 0.14, pilih(BAJU, acak));
  for (const [i, w] of ["#d9dde1", "#1f3f73", "#b3261e", "#2b2f34", "#e8e4d8", "#4c6b57"].entries()) mobil(rinci, -23 + i * 9.2 + acak(), -27.2, acak() < 0.5 ? 0 : Math.PI, w);
  for (let k = 0; k < 10; k++) {
    const o = new Rakit();
    orang(o, -10 + acak() * 20, -24.5 + acak() * 2.4, acak() * Math.PI * 2, acak);
    for (const g of o.ekstra.cat) rinci.ekstra.cat.push(g.translate(0, 0, -0.84)); // halaman lebih rendah dari peron
  }
  return (gedungCetak = jadi([kasar, rinci]));
};
