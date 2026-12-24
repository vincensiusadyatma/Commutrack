import * as THREE from "three";
import { XE, urut } from "./rakit";
import type { Profil } from "./profil";

// Muka kabin, sisi badan, logo, dan papan LED dilukis di kanvas lalu ditempel di atas badan kereta.
// Kaca dan pintu dilubangi, jadi isi gerbong di belakangnya tetap terlihat.
// Ukurannya cukup untuk ±1 titik per piksel di zoom terdekat; lebih besar hanya memakan memori GPU.
const L = 256;
const T_MUKA = 256;
const T_PITA = 48; // pita bawah: kiri logo samping, kanan LED samping
const T = T_MUKA + T_PITA;
type Kanvas = CanvasRenderingContext2D;

export const uvMuka = (p: Profil, y: number, z: number): [number, number] => [
  (y / (p.lebar / 2) + 1) / 2,
  1 - (((p.puncak - z) / (p.puncak - p.bawah)) * T_MUKA) / T,
];
// [u0, v0, u1, v1]
export const UV_LOGO = [0, 0, 0.5, T_PITA / T];
export const UV_LED = [0.5, 0, 1, T_PITA / T];
export const RASIO_PITA = T_PITA / (L / 2);

// Satuan meter: y ke kanan bagi yang melihat dari depan, z ke atas dari rel. g = warna, n = bagian yang menyala.
function kuas(p: Profil, g: Kanvas, n: Kanvas, ekor: boolean) {
  const sy = L / p.lebar;
  const sz = T_MUKA / (p.puncak - p.bawah);
  for (const c of [g, n]) c.setTransform(sy, 0, 0, -sz, L / 2, p.puncak * sz);
  const isi = (warna: string, y: number, z0: number, z1: number, r = 0) => {
    g.fillStyle = warna;
    g.beginPath();
    g.roundRect(-y, z0, 2 * y, z1 - z0, r);
    g.fill();
  };
  const garis = (warna: string, tebal: number, a: [number, number], kendali: [number, number], b: [number, number]) => {
    g.strokeStyle = warna;
    g.lineWidth = tebal;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(...a);
    g.quadraticCurveTo(...kendali, ...b);
    g.stroke();
  };
  // Huruf digambar dalam piksel: ukuran huruf pecahan meter tidak dirender rapi oleh peramban.
  const teks = (isiTeks: string, y: number, z: number, tinggi: number, warna: string, nyala = false) => {
    for (const c of nyala ? [g, n] : [g]) {
      c.save();
      c.setTransform(1, 0, 0, 1, (y + p.lebar / 2) * sy, (p.puncak - z) * sz);
      c.font = `italic 900 ${Math.round(tinggi * sz)}px Arial, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = warna;
      c.fillText(isiTeks, 0, 0);
      c.restore();
    }
  };
  return {
    isi,
    // Bidang tertutup dan simetris: separuh kanan dari tengah atas ke tengah bawah, [y, z, kendali y, kendali z].
    bentuk(warna: string, p: [number, number, number?, number?][]) {
      const ruas = (y: number, z: number, cy?: number, cz?: number) => (cy === undefined || cz === undefined ? g.lineTo(y, z) : g.quadraticCurveTo(cy, cz, y, z));
      g.fillStyle = warna;
      g.beginPath();
      g.moveTo(p[0][0], p[0][1]);
      for (const x of p.slice(1)) ruas(...x);
      for (let i = p.length - 1; i > 0; i--) {
        const c = p[i][2];
        ruas(-p[i - 1][0], p[i - 1][1], c === undefined ? undefined : -c, p[i][3]);
      }
      g.fill();
    },
    garis,
    teks,
    // bidang yang dicerminkan kiri-kanan
    poli(warna: string, titik: [number, number][]) {
      g.fillStyle = warna;
      for (const s of [-1, 1]) {
        g.beginPath();
        for (const [y, z] of titik) g.lineTo(s * y, z);
        g.fill();
      }
    },
    kaca(y: number, z0: number, z1: number, r: number) {
      g.globalCompositeOperation = "destination-out";
      isi("#000", y, z0, z1, r);
      g.globalCompositeOperation = "source-over";
    },
    // Sepasang lampu bulat; jenis menentukan menyala di depan atau di belakang rangkaian.
    lampu(jenis: "utama" | "ekor", y: number, z: number, r: number) {
      const hidup = (jenis === "ekor") === ekor;
      const warna = jenis === "ekor" ? (hidup ? "#ff2a18" : "#5c1212") : hidup ? "#fff6de" : "#c9ccd0";
      const bulat = (c: Kanvas, w: string, jari: number) => {
        c.fillStyle = w;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.arc(s * y, z, jari, 0, 2 * Math.PI);
          c.fill();
        }
      };
      bulat(g, "#15171a", r * 1.3);
      bulat(g, warna, r);
      if (hidup) bulat(n, warna, r);
    },
    led(isiTeks: string, y: number, z0: number, z1: number) {
      isi("#050506", y, z0, z1, 0.03);
      teks(isiTeks, 0, (z0 + z1) / 2, (z1 - z0) * 0.72, "#ff8a1c", true);
    },
    wiper(y: number, z: number) {
      for (const s of [-1, 1]) garis("#0b0c0e", 0.022, [s * y * 0.25, z], [s * y * 0.5, z + 0.1], [s * y * 0.75, z + 0.42]);
    },
  };
}
export type Kuas = ReturnType<typeof kuas>;

const cache = new Map<string, THREE.MeshStandardMaterial>();
export function bahanStiker(p: Profil, ekor: boolean, warna: string, kunci: string) {
  let mat = cache.get(kunci);
  if (mat) return mat;
  const [g, n] = [0, 1].map(() => {
    const c = document.createElement("canvas");
    c.width = L;
    c.height = T;
    return c.getContext("2d")!;
  });
  n.fillRect(0, 0, L, T);
  p.lukis(kuas(p, g, n, ekor), warna);

  const tengah = T_MUKA + T_PITA / 2;
  for (const c of [g, n]) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.textAlign = "center";
    c.textBaseline = "middle";
  }
  g.clearRect(0, T_MUKA, L, T_PITA);
  g.font = "italic 900 22px Arial, sans-serif";
  g.fillStyle = p.logo.warna;
  g.fillText(p.logo.teks, L / 4, tengah, L / 2 - 6);
  g.fillStyle = "#050506";
  g.fillRect(L / 2, T_MUKA, L / 2, T_PITA);
  for (const c of [g, n]) {
    c.font = "700 23px Arial, sans-serif";
    c.fillStyle = "#ff8a1c";
    c.fillText(p.logo.led, (L * 3) / 4, tengah, L / 2 - 10);
  }

  const [map, emissiveMap] = [g, n].map((c) => {
    const t = new THREE.CanvasTexture(c.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
  mat = new THREE.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: "#ffffff",
    emissiveIntensity: 1.6,
    metalness: 0.15,
    roughness: 0.28,
    transparent: true,
    depthWrite: false,
    // menempel rapat di badan tanpa berebut kedalaman
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  cache.set(kunci, mat);
  return mat;
}

// ---- sisi badan: baris 0 = gerbong tengah, baris 1 = gerbong berkabin
const L_SISI = 1024;
const T_SISI = 128;
export const uvSisi = (p: Profil, kabin: boolean, x: number, z: number): [number, number] => [
  (x + XE) / (2 * XE),
  1 - (+kabin + 0.004 + 0.992 * ((p.sisiAtas - z) / (p.sisiAtas - p.bawah))) / 2,
];

function lukisSisi(g: Kanvas, p: Profil, kabin: boolean, warna: string, panes: [number, number][]) {
  const sz = T_SISI / (p.sisiAtas - p.bawah);
  g.setTransform(L_SISI / (2 * XE), 0, 0, -sz, L_SISI / 2, +kabin * T_SISI + p.sisiAtas * sz);
  const kotak = (w: string, x0: number, x1: number, z0: number, z1: number, r = 0) => {
    g.fillStyle = w;
    g.beginPath();
    g.roundRect(x0, z0, x1 - x0, z1 - z0, r);
    g.fill();
  };
  const lubang = (x0: number, x1: number, z0: number, z1: number, r = 0) => {
    g.globalCompositeOperation = "destination-out";
    kotak("#000", x0, x1, z0, z1, r);
    g.globalCompositeOperation = "source-over";
  };
  const penuh = (w: string, z0: number, z1: number) => kotak(w, -XE, XE, z0, z1);
  const h = p.lebarPintu / 2;

  // cat dasar dari profil
  const zs = urut([p.bawah, ...p.zBatas.filter((z) => z > p.bawah && z < p.sisiAtas), p.sisiAtas]);
  const xs = urut([-XE, ...(kabin ? (p.xKabin ?? []).map((d) => XE - d) : []), XE]);
  for (let i = 1; i < zs.length; i++)
    for (let j = 1; j < xs.length; j++) {
      const x = (xs[j - 1] + xs[j]) / 2;
      kotak(p.sisi(x, (zs[i - 1] + zs[i]) / 2, kabin ? XE - x : Infinity, warna)[1], xs[j - 1], xs[j] + 0.01, zs[i - 1] - 0.005, zs[i]);
    }
  // alur baja: garis gelap dengan pantulan terang tepat di bawahnya
  for (const z of p.alur ?? []) {
    penuh("rgba(20,24,30,0.22)", z, z + 0.012);
    penuh("rgba(255,255,255,0.3)", z - 0.014, z);
  }
  p.hias?.(g, kabin, warna);

  // sambungan panel di tepi pintu dan ujung gerbong
  for (const c of p.pintu)
    for (const x of [c - h - 0.16, c + h + 0.16]) {
      kotak("rgba(10,12,16,0.3)", x - 0.008, x + 0.006, p.bawah, p.sisiAtas);
      kotak("rgba(255,255,255,0.22)", x + 0.006, x + 0.018, p.bawah, p.sisiAtas);
    }
  // teduh di bawah talang, debu rel di bagian bawah
  for (let k = 0; k < 6; k++) {
    penuh("rgba(10,14,20,0.07)", p.sisiAtas - 0.03 * (k + 1), p.sisiAtas);
    penuh("rgba(74,58,42,0.055)", p.bawah, p.bawah + 0.075 * (k + 1));
  }
  // bekas air hujan di bawah jendela
  for (let k = 0; k < 90; k++) {
    const x = -XE + ((k * 7.919) % (2 * XE));
    const t = 0.25 + ((k * 0.373) % 0.6);
    kotak("rgba(60,55,48,0.07)", x, x + 0.012 + ((k * 0.0131) % 0.03), p.kaca[0] - 0.06 - t, p.kaca[0] - 0.05);
  }

  const jendela = (x0: number, x1: number, z0: number, z1: number, palang?: number) => {
    kotak("rgba(255,255,255,0.35)", x0 - 0.06, x1 + 0.06, z0 - 0.065, z1 + 0.05, 0.1);
    kotak("#16191d", x0 - 0.045, x1 + 0.045, z0 - 0.045, z1 + 0.045, 0.09);
    lubang(x0, x1, z0, z1, 0.06);
    // kaca sedikit masuk: bibir atas membayangi kaca
    kotak("rgba(0,0,0,0.5)", x0, x1, z1 - 0.03, z1);
    kotak("rgba(0,0,0,0.25)", x0, x1, z1 - 0.07, z1 - 0.03);
    if (palang) {
      kotak("#1d2125", x0, x1, palang - 0.022, palang + 0.022);
      kotak("rgba(255,255,255,0.25)", x0, x1, palang + 0.012, palang + 0.022);
    }
  };
  for (const [a, b] of panes) jendela(a, b, p.kaca[0], p.kaca[1], p.palangKaca);

  for (const c of p.pintu) {
    kotak("rgba(10,12,16,0.5)", c - h - 0.05, c + h + 0.05, p.lantai - 0.05, p.pintuAtas + 0.05, 0.05);
    lubang(c - h, c + h, p.lantai, p.pintuAtas);
    // lampu tanda pintu dan stiker peringatan
    kotak("#ff8a1c", c - 0.05, c + 0.05, p.pintuAtas + 0.07, p.pintuAtas + 0.11, 0.02);
    for (const s of [-1, 1]) kotak("#f2c230", c + s * (h + 0.1) - 0.035, c + s * (h + 0.1) + 0.035, 1.9, 1.99, 0.01);
  }

  const jk = kabin ? p.jendelaKabin : undefined;
  if (jk) {
    // pintu awak: garis pinggir, pegangan, lalu jendelanya
    const [a, b] = [XE - jk[1] - 0.09, XE - jk[0] + 0.09];
    for (const [x0, x1, z0, z1] of [[a, a + 0.016, p.lantai, 3.02], [b - 0.016, b, p.lantai, 3.02], [a, b, 3.004, 3.02], [a, b, p.lantai, p.lantai + 0.016]]) kotak("rgba(8,10,14,0.55)", x0, x1, z0, z1);
    kotak("#d5d9dd", a + 0.06, a + 0.1, 1.5, 1.86, 0.02);
    jendela(XE - jk[1], XE - jk[0], jk[2], jk[3]);
  }
}

export function bahanSisi(p: Profil, warna: string, kunci: string, panes: (kabin: boolean) => [number, number][]) {
  const k = `sisi|${kunci}`;
  let mat = cache.get(k);
  if (mat) return mat;
  const c = document.createElement("canvas");
  c.width = L_SISI;
  c.height = 2 * T_SISI;
  const g = c.getContext("2d")!;
  for (const kabin of [false, true]) lukisSisi(g, p, kabin, warna, panes(kabin));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  mat = new THREE.MeshStandardMaterial({
    map,
    metalness: 0.35,
    roughness: 0.36,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  cache.set(k, mat);
  return mat;
}
