import * as THREE from "three";
import { ANISOTROPI, XE, keWarna, kilap, Rakit, urut, type Cat } from "./rakit";
import { OKLUSI_KERETA } from "./interior";
import type { Profil } from "./profil";
import { GPU_LEMAH } from "@/lib/peta/mutu";

// Muka kabin, sisi badan, logo, dan papan LED dilukis di kanvas lalu ditempel di atas badan kereta.
// Kaca dan pintu dilubangi, jadi isi gerbong di belakangnya tetap terlihat.
// Ukuran dasar (skala 1) cukup untuk ±1 titik per piksel di peta HP; layar besar memakai skala 2 bila GPU-nya kuat,
// penampil model lebih besar lagi.
export const SKALA_PETA = !GPU_LEMAH && Math.max(window.innerWidth, window.innerHeight) > 1000 ? 2 : 1;
const L = 256;
const T_MUKA = 256;
const T_PITA = 48; // pita bawah: kiri logo samping, kanan LED samping
const T = T_MUKA + T_PITA;
type Kanvas = CanvasRenderingContext2D;
export type Titik = [number, number, number?, number?]; // x, y, lalu titik kendali bila ruas menuju titik ini melengkung

const kanvas = (lebar: number, tinggi: number, baca = false) => {
  const c = document.createElement("canvas");
  c.width = lebar;
  c.height = tinggi;
  return c.getContext("2d", { willReadFrequently: baca })!;
};
const tekstur = (g: Kanvas, warna = false) => {
  const t = new THREE.CanvasTexture(g.canvas);
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISOTROPI;
  return t;
};
const kotak = (c: Kanvas, warna: string, x0: number, x1: number, y0: number, y1: number, r = 0) => {
  c.fillStyle = warna;
  c.beginPath();
  c.roundRect(x0, y0, x1 - x0, y1 - y0, r);
  c.fill();
};
const lubangi = (c: Kanvas, x0: number, x1: number, y0: number, y1: number, r = 0) => {
  c.globalCompositeOperation = "destination-out";
  kotak(c, "#000", x0, x1, y0, y1, r);
  c.globalCompositeOperation = "source-over";
};
const bidang = (c: Kanvas, warna: string, titik: Titik[], cermin = 1) => {
  c.fillStyle = warna;
  c.beginPath();
  for (const [x, y, cx, cy] of titik) {
    if (cx === undefined || cy === undefined) c.lineTo(cermin * x, y);
    else c.quadraticCurveTo(cermin * cx, cy, cermin * x, y);
  }
  c.fill();
};

export const uvMuka = (p: Profil, y: number, z: number): [number, number] => [
  (y / (p.lebar / 2) + 1) / 2,
  1 - (((p.puncak - z) / (p.puncak - p.bawah)) * T_MUKA) / T,
];
// [u0, v0, u1, v1]
export const UV_LOGO = [0, 0, 0.5, T_PITA / T];
export const UV_LED = [0.5, 0, 1, T_PITA / T];
export const RASIO_PITA = T_PITA / (L / 2);

// Sifat bahan muka kereta: merah = lapis bening, hijau = kasar, biru = logam (sama dengan SIFAT di sisi badan).
const MUKA = { cat: "#ff5200", topeng: "#ff1600", logam: "#0038ff", lensa: "#ff0a00" };
// Topeng kaca gelap sedikit menonjol dari badan bercat; tepinya jadi alur di peta normal.
const timbul = (warna: string): [string, string] => {
  const { r, g, b } = keWarna(warna);
  return r + g + b < 0.12 ? ["#969696", MUKA.topeng] : ["#808080", MUKA.cat];
};

// Satuan meter: y ke kanan bagi yang melihat dari depan, z ke atas dari rel. g = warna, n = bagian yang menyala.
// t dan o = tinggi permukaan dan sifat bahan, hanya dilukis untuk penampil model.
function kuas(p: Profil, g: Kanvas, n: Kanvas, ekor: boolean, t?: Kanvas, o?: Kanvas) {
  const skala = g.canvas.width / L;
  const sy = (skala * L) / p.lebar;
  const sz = (skala * T_MUKA) / (p.puncak - p.bawah);
  for (const c of [g, n, t, o]) {
    const k = c ? c.canvas.width / g.canvas.width : 1;
    c?.setTransform(k * sy, 0, 0, -k * sz, (k * skala * L) / 2, k * p.puncak * sz);
  }
  // lukis bentuk yang sama di warna, tinggi, dan sifat; warna tembus pandang hanya menodai warnanya
  const lapisi = (warna: string, lukis: (c: Kanvas, warna: string) => void) => {
    lukis(g, warna);
    if (!t || !o || warna[0] !== "#") return;
    const [tinggi, sifat] = timbul(warna);
    lukis(t, tinggi);
    lukis(o, sifat);
  };
  const isi = (warna: string, y: number, z0: number, z1: number, r = 0) => lapisi(warna, (c, w) => kotak(c, w, -y, y, z0, z1, r));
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
  const teks = (isiTeks: string, y: number, z: number, tinggi: number, warna: string, nyala = false, miring = true) => {
    for (const c of nyala ? [g, n] : [g]) {
      c.save();
      c.setTransform(1, 0, 0, 1, (y + p.lebar / 2) * sy, (p.puncak - z) * sz);
      c.font = `${miring ? "italic 900" : "700"} ${Math.round(tinggi * sz)}px Arial, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = warna;
      c.fillText(isiTeks, 0, 0);
      c.restore();
    }
  };
  const sapu = (y0: number, z: number, y1: number) => garis("#0b0c0e", 0.022, [y0, z], [y0 + (y1 - y0) * 0.4, z + 0.1], [y1, z + 0.42]);
  return {
    isi,
    kotak: (warna: string, y0: number, y1: number, z0: number, z1: number, r = 0) => lapisi(warna, (c, w) => kotak(c, w, y0, y1, z0, z1, r)),
    lubang: (y0: number, y1: number, z0: number, z1: number, r = 0) => lubangi(g, y0, y1, z0, z1, r),
    // Bidang tertutup dan simetris: separuh kanan dari tengah atas ke tengah bawah, [y, z, kendali y, kendali z].
    bentuk(warna: string, p: Titik[]) {
      lapisi(warna, (g, warna) => {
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
      });
    },
    garis,
    teks,
    // bidang yang dicerminkan kiri-kanan
    poli(warna: string, titik: Titik[]) {
      for (const s of [-1, 1]) lapisi(warna, (c, w) => bidang(c, w, titik, s));
    },
    kaca: (y: number, z0: number, z1: number, r: number) => lubangi(g, -y, y, z0, z1, r),
    // Kawat pelindung kaca: anyaman miring di dalam kotak.
    kisi(y0: number, y1: number, z0: number, z1: number, jarak: number, warna: string) {
      g.save();
      g.beginPath();
      g.rect(y0, z0, y1 - y0, z1 - z0);
      g.clip();
      g.strokeStyle = warna;
      g.lineWidth = 0.009;
      g.beginPath();
      for (let y = y0 - (z1 - z0); y < y1; y += jarak) {
        g.moveTo(y, z0);
        g.lineTo(y + (z1 - z0), z1);
        g.moveTo(y, z1);
        g.lineTo(y + (z1 - z0), z0);
      }
      g.stroke();
      g.restore();
    },
    // Sepasang lampu bulat; jenis menentukan menyala di depan atau di belakang rangkaian. Nyalanya hanya di kanvas n,
    // yang di shader dikalikan dengan malam: siang hari yang terlihat cuma lensanya.
    lampu(jenis: "utama" | "ekor", y: number, z: number, r: number) {
      const merah = jenis === "ekor";
      for (const s of [-1, 1]) {
        const bulat = (c: Kanvas, isiWarna: string | CanvasGradient, jari: number) => {
          c.fillStyle = isiWarna;
          c.beginPath();
          c.arc(s * y, z, jari, 0, 2 * Math.PI);
          c.fill();
        };
        bulat(g, "#101215", r * 1.32);
        bulat(g, "#c3c9ce", r * 1.18);
        bulat(g, "#2a2e33", r * 1.04);
        const lensa = g.createRadialGradient(s * y - r * 0.25, z + r * 0.3, r * 0.05, s * y, z, r);
        for (const [i, w] of (merah ? ["#e8695c", "#a3231a", "#4f0f0b"] : ["#ffffff", "#c4cdd5", "#6e7881"]).entries()) lensa.addColorStop(i / 2, w);
        bulat(g, lensa, r * 0.94);
        if (merah === ekor) bulat(n, merah ? "#ff2412" : "#fff0cc", r * 0.94);
        if (!t || !o) continue;
        // rumah lampu cekung, cincin krom menonjol, lensa cembung
        bulat(t, "#5a5a5a", r * 1.36);
        bulat(t, "#d0d0d0", r * 1.18);
        const kubah = t.createRadialGradient(s * y, z, 0, s * y, z, r);
        kubah.addColorStop(0, "#c8c8c8");
        kubah.addColorStop(1, "#606060");
        bulat(t, kubah, r);
        bulat(o, MUKA.logam, r * 1.2);
        bulat(o, MUKA.lensa, r * 0.98);
      }
    },
    // Sepasang lampu LED berbentuk bidang.
    sorot(jenis: "utama" | "ekor", titik: Titik[]) {
      for (const s of [-1, 1]) {
        lapisi(jenis === "ekor" ? "#a3231a" : "#e4ebf1", (c, w) => bidang(c, w, titik, s));
        if ((jenis === "ekor") === ekor) bidang(n, jenis === "ekor" ? "#ff2412" : "#eef5ff", titik, s);
      }
    },
    led(isiTeks: string, y: number, z0: number, z1: number, warna = "#ff8a1c") {
      isi("#050506", y, z0, z1, 0.03);
      teks(isiTeks, 0, (z0 + z1) / 2, (z1 - z0) * 0.72, warna, true, false);
    },
    // satu penyapu dari poros y0 ke ujung y1, dan sepasang yang simetris
    sapu,
    wiper(y: number, z: number) {
      for (const s of [-1, 1]) sapu(s * y * 0.25, z, s * y * 0.75);
    },
  };
}
export type Kuas = ReturnType<typeof kuas>;

const cache = new Map<string, THREE.MeshPhysicalMaterial>();
// Penampil model melepas tekstur besarnya saat berganti tipe atau ditutup. Bahannya dikembalikan untuk dibuang belakangan:
// selama masih ada yang memegang, shadernya dipakai ulang oleh tipe berikutnya tanpa dikompilasi lagi.
export function lepasBahan(skala: number) {
  const bekas: THREE.Material[] = [];
  for (const [kunci, m] of cache) {
    if (!kunci.endsWith(`|${skala}`)) continue;
    for (const t of new Set([m.map, m.emissiveMap, m.normalMap, m.roughnessMap])) t?.dispose();
    bekas.push(m);
    cache.delete(kunci);
  }
  return bekas;
}
// Penampil model memasang shadernya sendiri lewat olah.
export type Olah = (m: THREE.MeshPhysicalMaterial) => void;
const olahPeta: Olah = (m) => {
  m.onBeforeCompile = (sh) => {
    kilap(sh, OKLUSI_KERETA);
    // papan LED tetap terbaca redup di siang hari; lampu depan dan belakang baru menyala saat gelap
    sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.06 + 0.94 * malam;");
  };
  m.customProgramCacheKey = () => "stiker";
};
const bahan = (kunci: string, buat: () => THREE.MeshPhysicalMaterialParameters, olah: Olah) => {
  let m = cache.get(kunci);
  if (m) return m;
  // transparent + polygonOffset: menempel rapat di badan tanpa berebut kedalaman
  m = new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, polygonOffset: true, ...buat() });
  olah(m);
  cache.set(kunci, m);
  return m;
};

export const bahanStiker = (p: Profil, ekor: boolean, tipe: string, skala: number, olah = olahPeta) =>
  bahan(`${tipe}|${ekor}|${skala}`, () => {
    const l = L * skala;
    const [g, n] = [kanvas(l, T * skala), kanvas(l, T * skala)];
    n.fillRect(0, 0, l, T * skala);
    const rinci: THREE.MeshPhysicalMaterialParameters = {};
    if (olah === olahPeta) p.lukis(kuas(p, g, n, ekor));
    else {
      const [t, o] = [kanvas(l / 2, (T * skala) / 2, true), kanvas(l / 2, (T * skala) / 2)];
      for (const [c, w] of [[t, "#808080"], [o, MUKA.cat]] as const) {
        c.fillStyle = w;
        c.fillRect(0, 0, l, T * skala);
      }
      p.lukis(kuas(p, g, n, ekor, t, o));
      jadikanNormal(t, 0.007);
      const sifat = tekstur(o);
      Object.assign(rinci, { normalMap: tekstur(t), roughnessMap: sifat, metalnessMap: sifat, clearcoatMap: sifat, metalness: 1, roughness: 1, clearcoat: 1 });
    }

    const [atas, tinggi] = [T_MUKA * skala, T_PITA * skala];
    const tengah = atas + tinggi / 2;
    for (const c of [g, n]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.textAlign = "center";
      c.textBaseline = "middle";
    }
    g.clearRect(0, atas, l, tinggi);
    g.font = `italic 900 ${22 * skala}px Arial, sans-serif`;
    g.fillStyle = p.logo.warna;
    g.fillText(p.logo.teks, l / 4, tengah, l / 2 - 6 * skala);
    g.fillStyle = "#050506";
    g.fillRect(l / 2, atas, l / 2, tinggi);
    for (const c of [g, n]) {
      c.font = `700 ${23 * skala}px Arial, sans-serif`;
      c.fillStyle = "#ff8a1c";
      c.fillText(p.logo.led, (l * 3) / 4, tengah, l / 2 - 10 * skala);
    }
    return {
      map: tekstur(g, true),
      emissiveMap: tekstur(n, true),
      emissive: "#ffffff",
      emissiveIntensity: 2,
      metalness: 0,
      roughness: 0.42,
      clearcoat: 0.85,
      clearcoatRoughness: 0.09,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      ...rinci,
    };
  }, olah);

// ---- sisi badan: baris 0 = gerbong tengah, baris 1 = gerbong berkabin; di bawahnya atap tanpa dan dengan pantograf
const L_SISI = 1024;
const T_SISI = 128;
const T_ATAP = 64;
const T_SEMUA = 2 * T_SISI + 2 * T_ATAP;
export const uvSisi = (p: Profil, kabin: boolean, x: number, z: number): [number, number] => [
  (x + XE) / (2 * XE),
  1 - ((+kabin + 0.004 + 0.992 * ((p.sisiAtas - z) / (p.sisiAtas - p.bawah))) * T_SISI) / T_SEMUA,
];
export const uvAtap = (p: Profil, panto: boolean, x: number, y: number): [number, number] => [
  (x + XE) / (2 * XE),
  1 - (2 * T_SISI + (+panto + 0.5 - (0.96 * y) / p.lebar) * T_ATAP) / T_SEMUA,
];

// Tiga kanvas dengan letak yang sama: warna, sifat bahan (merah = lapis bening, hijau = kasar, biru = logam), dan
// tinggi permukaan (abu-abu 128 = rata) yang dijadikan peta normal.
type Lapisan = { g: Kanvas; o: Kanvas; t: Kanvas };
const SIFAT = { baja: "#2a55d6", cat: "#ff6a00", karet: "#00c800", atap: "#00b428" };
const sifatDari = ([jenis]: Cat) => (jenis === "baja" ? SIFAT.baja : SIFAT.cat);

const kuasSisi = ({ g, o }: Lapisan) => ({
  poli(warna: string, titik: Titik[]) {
    bidang(g, warna, titik);
    bidang(o, SIFAT.cat, titik);
  },
});
export type KuasSisi = ReturnType<typeof kuasSisi>;

// Satu baris atlas: koordinat x dalam meter di sepanjang gerbong, tegak dalam meter dari `asal` (naik), dibatasi ke barisnya.
const diBaris = (l: Lapisan, atas: number, tinggi: number, asal: number, sTegak: number, lukis: () => void) => {
  const semua = [l.g, l.o, l.t];
  for (const c of semua) {
    const s = c.canvas.width / L_SISI;
    c.save();
    c.setTransform(s, 0, 0, s, 0, 0);
    c.beginPath();
    c.rect(0, atas, L_SISI, tinggi);
    c.clip();
    c.transform(L_SISI / (2 * XE), 0, 0, -sTegak, L_SISI / 2, asal);
  }
  lukis();
  for (const c of semua) c.restore();
};

// Atap: sambungan pelat, alur, jelaga pantograf, dan teduh di sekeliling alat atap (letaknya dari geometri alat itu).
function lukisAtap(l: Lapisan, p: Profil, panto: boolean) {
  const { g, o, t } = l;
  const sy = (T_ATAP * 0.96) / p.lebar;
  const y0 = 2 * T_SISI + (+panto + 0.5) * T_ATAP;
  diBaris(l, y0 - T_ATAP / 2, T_ATAP, y0, sy, () => {
    const hw = p.lebar / 2;
    const penuh = (c: Kanvas, w: string | CanvasGradient) => {
      c.fillStyle = w;
      c.fillRect(-XE, -hw - 0.1, 2 * XE, 2 * hw + 0.2);
    };
    penuh(g, p.sisi(0, p.puncak - 0.01, Infinity)[1]);
    penuh(o, SIFAT.atap);
    const debu = g.createLinearGradient(0, -hw, 0, hw);
    debu.addColorStop(0, "rgba(255,255,255,0.16)");
    debu.addColorStop(0.5, "rgba(38,34,30,0.3)");
    debu.addColorStop(1, "rgba(255,255,255,0.16)");
    penuh(g, debu);
    for (let x = -XE + 1.25; x < XE; x += 1.25) {
      kotak(g, "rgba(12,14,18,0.4)", x, x + 0.03, -hw, hw);
      kotak(g, "rgba(255,255,255,0.25)", x + 0.03, x + 0.06, -hw, hw);
      kotak(t, "#4a4a4a", x, x + 0.04, -hw, hw);
    }
    for (const y of [-0.82, -0.58, -0.3, 0.3, 0.58, 0.82]) {
      kotak(g, "rgba(12,14,18,0.3)", -XE, XE, y * hw, y * hw + 0.045);
      kotak(g, "rgba(255,255,255,0.2)", -XE, XE, y * hw + 0.045, y * hw + 0.09);
      kotak(t, "#c0c0c0", -XE, XE, y * hw, y * hw + 0.06);
    }
    const alat = new Rakit();
    p.atas(alat, panto ? "panto" : "tengah", p);
    // bayangan kanvas saja yang dipakai (bentuk aslinya digambar jauh di luar kanvas): kabur tanpa filter
    const jauh = 2 * g.canvas.width;
    const sx = g.canvas.width / (2 * XE);
    g.shadowColor = "rgba(0,0,0,0.75)";
    g.shadowBlur = (9 * g.canvas.width) / L_SISI;
    g.shadowOffsetX = jauh;
    for (const geo of Object.values(alat.ekstra).flat()) {
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox!;
      if (min.z > p.puncak + 0.3) continue; // lengan pantograf tidak menempel di atap
      kotak(g, "#000", min.x - 0.06 - jauh / sx, max.x + 0.06 - jauh / sx, min.y - 0.06, max.y + 0.06);
    }
  });
}

function lukisSisi(l: Lapisan, p: Profil, kabin: boolean, panes: [number, number][]) {
  const { g, o, t } = l;
  const sz = T_SISI / (p.sisiAtas - p.bawah);
  const lukis = () => {
    const penuh = (c: Kanvas, w: string, z0: number, z1: number) => kotak(c, w, -XE, XE, z0, z1);
    const h = p.lebarPintu / 2;

    // cat dasar dari profil
    const zs = urut([p.bawah, ...p.zBatas.filter((z) => z > p.bawah && z < p.sisiAtas), p.sisiAtas]);
    const xs = urut([-XE, ...(kabin ? (p.xKabin ?? []).map((d) => XE - d) : []), XE]);
    for (let i = 1; i < zs.length; i++)
      for (let j = 1; j < xs.length; j++) {
        const x = (xs[j - 1] + xs[j]) / 2;
        const dasar = p.sisi(x, (zs[i - 1] + zs[i]) / 2, kabin ? XE - x : Infinity);
        kotak(g, dasar[1], xs[j - 1], xs[j] + 0.01, zs[i - 1] - 0.005, zs[i]);
        kotak(o, sifatDari(dasar), xs[j - 1], xs[j] + 0.01, zs[i - 1] - 0.005, zs[i]);
      }
    // serat baja nirkarat: goresan mendatar tipis yang mengubah kekasaran
    o.globalCompositeOperation = "source-atop";
    for (let k = 0; k < 160; k++) {
      const z = p.bawah + ((k * 0.6180339) % 1) * (p.sisiAtas - p.bawah);
      penuh(o, k % 2 ? "rgba(42,120,214,0.16)" : "rgba(42,46,214,0.16)", z, z + 0.008);
    }
    o.globalCompositeOperation = "source-over";
    // alur baja: garis gelap dengan pantulan terang tepat di bawahnya
    for (const z of p.alur ?? []) {
      penuh(g, "rgba(20,24,30,0.22)", z, z + 0.012);
      penuh(g, "rgba(255,255,255,0.3)", z - 0.014, z);
      penuh(t, "#b8b8b8", z - 0.018, z + 0.012);
    }
    p.hias?.(kuasSisi(l), kabin);

    // sambungan panel di tepi pintu dan ujung gerbong
    for (const c of p.pintu)
      for (const x of [c - h - 0.16, c + h + 0.16]) {
        kotak(g, "rgba(10,12,16,0.3)", x - 0.008, x + 0.006, p.bawah, p.sisiAtas);
        kotak(g, "rgba(255,255,255,0.22)", x + 0.006, x + 0.018, p.bawah, p.sisiAtas);
        kotak(t, "#4c4c4c", x - 0.014, x + 0.014, p.bawah, p.sisiAtas);
      }
    // kilap lengkung badan: terang di bawah atap, makin redup ke bawah
    const lengkung = g.createLinearGradient(0, p.sisiAtas, 0, p.bawah);
    lengkung.addColorStop(0, "rgba(255,255,255,0)");
    lengkung.addColorStop(0.16, "rgba(255,255,255,0.1)");
    lengkung.addColorStop(0.5, "rgba(255,255,255,0)");
    lengkung.addColorStop(1, "rgba(10,14,20,0.18)");
    g.fillStyle = lengkung;
    g.fillRect(-XE, p.bawah, 2 * XE, p.sisiAtas - p.bawah);
    // teduh di bawah talang, debu rel di bagian bawah (debu juga membuat permukaan kusam)
    for (let k = 0; k < 6; k++) {
      penuh(g, "rgba(10,14,20,0.07)", p.sisiAtas - 0.03 * (k + 1), p.sisiAtas);
      penuh(g, "rgba(74,58,42,0.055)", p.bawah, p.bawah + 0.075 * (k + 1));
      penuh(o, "rgba(0,190,0,0.1)", p.bawah, p.bawah + 0.075 * (k + 1));
    }
    // bekas air hujan di bawah jendela
    for (let k = 0; k < 90; k++) {
      const x = -XE + ((k * 7.919) % (2 * XE));
      const tinggi = 0.25 + ((k * 0.373) % 0.6);
      kotak(g, "rgba(60,55,48,0.07)", x, x + 0.012 + ((k * 0.0131) % 0.03), p.kaca[0] - 0.06 - tinggi, p.kaca[0] - 0.05);
    }

    const jendela = (x0: number, x1: number, z0: number, z1: number, palang?: number) => {
      kotak(g, "rgba(255,255,255,0.35)", x0 - 0.06, x1 + 0.06, z0 - 0.065, z1 + 0.05, 0.1);
      kotak(g, "#16191d", x0 - 0.045, x1 + 0.045, z0 - 0.045, z1 + 0.045, 0.09);
      kotak(o, SIFAT.karet, x0 - 0.045, x1 + 0.045, z0 - 0.045, z1 + 0.045, 0.09);
      kotak(t, "#d4d4d4", x0 - 0.05, x1 + 0.05, z0 - 0.05, z1 + 0.05, 0.1);
      kotak(t, "#707070", x0 - 0.01, x1 + 0.01, z0 - 0.01, z1 + 0.01, 0.07);
      lubangi(g, x0, x1, z0, z1, 0.06);
      // kaca sedikit masuk: bibir atas membayangi kaca
      kotak(g, "rgba(0,0,0,0.5)", x0, x1, z1 - 0.03, z1);
      kotak(g, "rgba(0,0,0,0.25)", x0, x1, z1 - 0.07, z1 - 0.03);
      if (palang) {
        kotak(g, "#1d2125", x0, x1, palang - 0.022, palang + 0.022);
        kotak(g, "rgba(255,255,255,0.25)", x0, x1, palang + 0.012, palang + 0.022);
      }
    };
    for (const [a, b] of panes) jendela(a, b, p.kaca[0], p.kaca[1], p.palangKaca);

    for (const c of p.pintu) {
      kotak(g, "rgba(10,12,16,0.5)", c - h - 0.05, c + h + 0.05, p.lantai - 0.05, p.pintuAtas + 0.05, 0.05);
      kotak(o, SIFAT.karet, c - h - 0.05, c + h + 0.05, p.lantai - 0.05, p.pintuAtas + 0.05, 0.05);
      kotak(t, "#505050", c - h - 0.06, c + h + 0.06, p.lantai - 0.05, p.pintuAtas + 0.06, 0.05);
      lubangi(g, c - h, c + h, p.lantai, p.pintuAtas);
      // lampu tanda pintu dan stiker peringatan
      kotak(g, "#ff8a1c", c - 0.05, c + 0.05, p.pintuAtas + 0.07, p.pintuAtas + 0.11, 0.02);
      for (const s of [-1, 1]) kotak(g, "#f2c230", c + s * (h + 0.1) - 0.035, c + s * (h + 0.1) + 0.035, 1.9, 1.99, 0.01);
      // tombol buka darurat, stiker kursi prioritas, dan tanda larangan
      kotak(g, "#c62828", c + h + 0.07, c + h + 0.14, 1.62, 1.74, 0.01);
      kotak(g, "#f4f5f6", c + h + 0.085, c + h + 0.125, 1.66, 1.7, 0.005);
      kotak(g, "#1565c0", c - h - 0.17, c - h - 0.06, 1.62, 1.74, 0.02);
      kotak(g, "#f4f5f6", c - h - 0.13, c - h - 0.1, 1.645, 1.715, 0.01);
    }

    const jk = kabin ? p.jendelaKabin : undefined;
    if (jk) {
      // pintu awak: garis pinggir, pegangan, lalu jendelanya
      const [a, b] = [XE - jk[1] - 0.09, XE - jk[0] + 0.09];
      for (const [x0, x1, z0, z1] of [[a, a + 0.016, p.lantai, 3.02], [b - 0.016, b, p.lantai, 3.02], [a, b, 3.004, 3.02], [a, b, p.lantai, p.lantai + 0.016]]) {
        kotak(g, "rgba(8,10,14,0.55)", x0, x1, z0, z1);
        kotak(t, "#484848", x0 - 0.006, x1 + 0.006, z0 - 0.006, z1 + 0.006);
      }
      kotak(g, "#d5d9dd", a + 0.06, a + 0.1, 1.5, 1.86, 0.02);
      jendela(XE - jk[1], XE - jk[0], jk[2], jk[3]);
    }
  };
  diBaris(l, +kabin * T_SISI, T_SISI, +kabin * T_SISI + p.sisiAtas * sz, sz, lukis);
}

// Peta normal dari kanvas tinggi; ditulis balik ke kanvas yang sama.
function jadikanNormal(t: Kanvas, kuat: number) {
  const { width: w, height: h } = t.canvas;
  const { data: d } = t.getImageData(0, 0, w, h);
  const hasil = t.createImageData(w, h);
  const n = hasil.data;
  for (let y = 0; y < h; y++) {
    const [atas, bawah] = [Math.max(0, y - 1) * w, Math.min(h - 1, y + 1) * w];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const nx = (d[(y * w + Math.max(0, x - 1)) * 4] - d[(y * w + Math.min(w - 1, x + 1)) * 4]) * kuat;
      const ny = (d[(bawah + x) * 4] - d[(atas + x) * 4]) * kuat; // baris kanvas dihitung ke bawah
      const s = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
      n[i] = nx * s + 127.5;
      n[i + 1] = ny * s + 127.5;
      n[i + 2] = s + 127.5;
      n[i + 3] = 255;
    }
  }
  t.putImageData(hasil, 0, 0);
}

export const bahanSisi = (p: Profil, tipe: string, skala: number, panes: (kabin: boolean) => [number, number][], olah = olahPeta) =>
  bahan(`sisi|${tipe}|${skala}`, () => {
    const [lebar, tinggi] = [L_SISI * skala, T_SEMUA * skala];
    // sifat bahan dan normal cukup setengah ukuran warnanya
    const l: Lapisan = { g: kanvas(lebar, tinggi), o: kanvas(lebar / 2, tinggi / 2), t: kanvas(lebar / 2, tinggi / 2, true) };
    l.t.fillStyle = "#808080";
    l.t.fillRect(0, 0, lebar / 2, tinggi / 2);
    for (const kabin of [false, true]) lukisSisi(l, p, kabin, panes(kabin));
    for (const panto of [false, true]) lukisAtap(l, p, panto);
    jadikanNormal(l.t, 0.006);
    const sifat = tekstur(l.o);
    return {
      map: tekstur(l.g, true),
      normalMap: tekstur(l.t),
      metalnessMap: sifat,
      roughnessMap: sifat,
      clearcoatMap: sifat,
      metalness: 1,
      roughness: 1,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    };
  }, olah);
