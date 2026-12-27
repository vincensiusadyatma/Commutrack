import * as THREE from "three";
import { BAHAN, keWarna, kilap } from "./rakit";
import { PROFIL } from "./profil";

// Isi gerbong di balik kaca: bukan geometri, tapi dihitung per piksel dengan menembakkan sinar pandang ke ruang kotak
// (interior mapping). Bangku, tiang, gantungan tangan, layar, dan penumpang (elipsoid) punya kedalaman dan bayangan
// sendiri tanpa tambahan segitiga; biayanya hanya di piksel kaca.
export const HEMAT = { value: 0 }; // 1: isi gerbong diganti warna rata-rata
// Bangku tiap tipe kereta, urut sesuai PROFIL: warna kain, dan 1 bila menghadap ke depan.
const KURSI = {
  value: Object.values(PROFIL).map(({ kursi: [warna, lintang] }) => {
    const { r, g, b } = keWarna(warna);
    return new THREE.Vector4(r, g, b, +lintang);
  }),
};

// Bagian bawah badan lebih teduh: langit tertutup badan sendiri dan tanah.
export const OKLUSI_KERETA = "mix(0.62, 1.0, smoothstep(0.6, 2.1, vObj.z))";

const UMUM = `
varying vec3 vArah;
flat varying vec3 vGerbong; // nomor gerbong, jarak antarpintu (negatif: ada pintu di tengah), kode tipe
uniform float hemat;
uniform vec4 kursi[${KURSI.value.length}];
// benda terdekat sejauh ini: jarak, normal, warna, dan seberapa ia menyala sendiri
float tH;
vec3 nH;
vec3 wH;
float gH;
float acak(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 acak3(float n) { return vec3(acak(n), acak(n + 3.1), acak(n + 7.7)); }
// arah nol membuat pembagian tak hingga
vec3 aman(vec3 d) { return d + (1.0 - step(vec3(1e-4), abs(d))) * 2e-4; }
bool kena(float t) { return t > 0.0 && t < tH; }
void bidang(float t, vec3 n, vec3 w, float g) {
  tH = t;
  nH = n;
  wH = w;
  gH = g;
}
void elips(vec3 o, vec3 d, vec3 c, vec3 r, vec3 w) {
  vec3 a = (o - c) / r;
  vec3 b = d / r;
  float k = dot(b, b);
  float m = dot(a, b);
  float q = m * m - k * (dot(a, a) - 1.0);
  if (q < 0.0) return;
  float t = (-m - sqrt(q)) / k;
  if (kena(t)) bidang(t, normalize((a + b * t) / r), w, 0.0);
}
// dasar: telapak kaki (berdiri) atau dudukan (duduk); hadap: arah muka
void orang(vec3 o, vec3 d, vec3 dasar, vec3 hadap, bool duduk, vec3 baju, vec3 rambut, vec3 kulit, vec3 celana) {
  float badan = duduk ? 0.3 : 1.06;
  elips(o, d, dasar + vec3(0.0, 0.0, badan), vec3(0.2, 0.2, 0.33) - 0.06 * abs(hadap), baju);
  vec3 kepala = dasar + vec3(0.0, 0.0, badan + 0.43) + 0.03 * hadap;
  float lama = tH;
  elips(o, d, kepala, vec3(0.1, 0.1, 0.125), rambut);
  if (tH < lama && dot(nH, hadap) > 0.25 && nH.z < 0.5) wH = kulit;
  if (duduk) elips(o, d, dasar + vec3(0.0, 0.0, 0.06) + 0.24 * hadap, vec3(0.16, 0.16, 0.085) + 0.12 * abs(hadap), celana);
  else elips(o, d, dasar + vec3(0.0, 0.0, 0.42), vec3(0.14, 0.14, 0.46), celana);
}
vec3 terangi(vec3 z) {
  float terang = (0.42 + 0.42 * max(nH.z, 0.0) + 0.18 * abs(nH.y)) * (0.74 + 0.2 * (z.z - 1.15));
  return wH * mix(terang, 1.0, gH);
}
`;

const GERBONG = `
${UMUM}
// jarak (bertanda) ke tengah pintu terdekat
float kePintu(float x) {
  float j = abs(vGerbong.y);
  return (fract(x / j + (vGerbong.y < 0.0 ? 0.5 : 0.0)) - 0.5) * j;
}
float benih(float c, int baris) { return c * 3.7 + vGerbong.x * 17.0 + float(baris) * 31.0; }
vec3 luar(vec3 d) {
  return mix(mix(vec3(0.5, 0.48, 0.42), vec3(1.5, 1.75, 2.0), smoothstep(-0.12, 0.12, d.z)), vec3(0.03, 0.035, 0.06), malam);
}
vec3 isiGerbong(vec3 o, vec3 d, float px) {
  float s = sign(o.y);
  vec4 bangku = kursi[int(vGerbong.z + 0.5)];
  bool lintang = bangku.a > 0.5;
  vec3 kain = bangku.rgb;
  vec3 logam = vec3(0.66, 0.68, 0.7);

  // kotak ruangan: dinding seberang, lantai/langit-langit, ujung gerbong
  float tx = max(0.0, (sign(d.x) * 9.8 - o.x) / d.x);
  float ty = max(0.0, (sign(d.y) * 1.32 - o.y) / d.y);
  float tz = max(0.0, ((d.z > 0.0 ? 3.3 : 1.15) - o.z) / d.z);
  tH = min(tx, min(ty, tz));
  vec3 h = o + d * tH;
  float dp = abs(kePintu(h.x));
  if (tH == tz && d.z < 0.0) {
    vec3 w = abs(h.y) < 0.3 ? vec3(0.22, 0.23, 0.24) : vec3(0.36, 0.37, 0.38);
    if (abs(abs(h.y) - 0.3) < 0.012) w = vec3(0.12);
    if (dp < 0.66 && abs(h.y) > 0.98) w = fract((h.x + h.y) / 0.09) < 0.5 || px > 0.04 ? vec3(0.74, 0.5, 0.05) : vec3(0.6, 0.4, 0.04);
    if (!lintang) {
      // teduh di kolong bangku dan di kaki penumpang yang berdiri
      w *= 1.0 - 0.6 * smoothstep(0.62, 1.1, abs(h.y)) * step(0.88, dp);
      float c = floor(h.x / 0.8);
      float b = benih(c, 1);
      if (acak(b) < 0.42) w *= 0.45 + 0.55 * smoothstep(0.05, 0.34, length(h.xy - vec2((c + 0.5) * 0.8, (acak(b + 2.0) - 0.5) * 0.8)));
    }
    bidang(tH, vec3(0.0, 0.0, 1.0), w, 0.0);
  } else if (tH == tz) {
    bool lampu = abs(abs(h.y) - 0.52) < 0.07;
    bidang(tH, vec3(0.0, 0.0, -1.0), lampu ? mix(vec3(0.92), vec3(2.6, 2.5, 2.3), malam) : abs(h.y) < 0.2 ? vec3(0.4) : vec3(0.76), float(lampu));
  } else if (tH == ty) {
    // dinding seberang: daun pintu, jendela di antaranya, layar di atas pintu, poster di atas jendela
    float u = dp - 0.95;
    float panjang = abs(vGerbong.y) - 1.9;
    float lebar = panjang / max(1.0, ceil(panjang / 1.65));
    float v = fract(u / lebar) * lebar;
    bool tinggi = h.z > 1.95 && h.z < 2.82;
    vec3 w = vec3(0.78, 0.77, 0.73);
    float g = 0.0;
    if (dp < 0.65 && h.z < 3.0) w = logam * (dp < 0.015 ? 0.15 : h.z < 1.4 ? 0.8 : 1.0);
    else if (dp < 0.71 && h.z < 3.04) w = vec3(0.16);
    if (tinggi && ((dp > 0.1 && dp < 0.53) || (u > 0.0 && v > 0.07 && v < lebar - 0.07))) {
      w = luar(d);
      g = 1.0;
    } else if (dp > 0.03 && dp < 0.44 && h.z > 3.07 && h.z < 3.25) {
      w = kePintu(h.x) > 0.0 ? (abs(h.z - 3.15) < 0.012 ? vec3(1.4) : vec3(0.08, 0.3, 0.95)) : 0.3 + acak3(floor(h.x) + vGerbong.x);
      g = 1.0;
    } else if (u > 0.05 && h.z > 2.95 && h.z < 3.22 && fract(u / 0.62) > 0.08) w = h.z < 3.02 ? vec3(0.9) : 0.15 + 0.7 * acak3(floor(u / 0.62) + floor(h.x / 3.0));
    bidang(tH, vec3(0.0, s, 0.0), w, g);
  } else {
    // ujung: sambungan terbuka memperlihatkan gerbong sebelah
    bool lorong = abs(h.y) < 0.62 && h.z < 3.02;
    bidang(tH, vec3(-sign(d.x), 0.0, 0.0), lorong ? vec3(0.2 + 0.2 * smoothstep(1.2, 3.0, h.z)) : abs(h.y) < 0.7 && h.z < 3.1 ? vec3(0.15) : vec3(0.74), lorong ? 1.0 : 0.0);
  }

  // dudukan bangku: satu bidang mendatar untuk semua bangku
  float t = (1.6 - o.z) / d.z;
  vec3 q = o + d * t;
  float a = abs(q.y);
  if (lintang) {
    if (kena(t) && a > 0.32 && a < 1.28 && fract(q.x / 0.95) < 0.52 && abs(kePintu(q.x)) > 1.0) bidang(t, vec3(0.0, 0.0, 1.0), kain * (abs(a - 0.8) < 0.015 ? 0.4 : 1.0), 0.0);
    t = (2.42 - o.z) / d.z;
    q = o + d * t;
    a = abs(q.y);
    if (kena(t) && a > 0.32 && a < 1.28 && fract(q.x / 0.95) > 0.9 && abs(kePintu(q.x)) > 1.0) bidang(t, vec3(0.0, 0.0, 1.0), vec3(0.8, 0.8, 0.77), 0.0);
    // sandaran: bidang tegak tiap 0,95 m, dilihat dari depan atau dari belakang
    for (int i = 0; i < 3; i++) {
      float x = d.x > 0.0 ? (floor(o.x / 0.95 + 0.1) + 1.0 + float(i)) * 0.95 - 0.095 : (floor(o.x / 0.95) - float(i)) * 0.95;
      t = (x - o.x) / d.x;
      q = o + d * t;
      a = abs(q.y);
      if (kena(t) && a > 0.32 && a < 1.28 && q.z > 1.4 && q.z < 2.42 && abs(kePintu(x)) > 1.0)
        bidang(t, normalize(vec3(-sign(d.x), 0.0, 0.3)), q.z > 2.24 ? vec3(0.8, 0.8, 0.77) : kain * (abs(a - 0.8) < 0.015 ? 0.4 : 0.9), 0.0);
    }
  } else {
    if (kena(t) && a > 0.78 && a < 1.3 && abs(kePintu(q.x)) > 0.9) bidang(t, vec3(0.0, 0.0, 1.0), kain * (abs(fract(q.x / 0.5) - 0.5) > 0.47 ? 0.45 : 1.0) * (a > 1.18 ? 0.6 : 1.0), 0.0);
    // muka dudukan dan sandaran bangku seberang
    t = (-s * 0.78 - o.y) / d.y;
    q = o + d * t;
    if (kena(t) && q.z > 1.24 && q.z < 1.6 && abs(kePintu(q.x)) > 0.9) bidang(t, vec3(0.0, s, 0.0), q.z > 1.49 ? kain * 0.8 : logam * (fract(q.z / 0.05) < 0.4 && px < 0.03 ? 0.4 : 0.7), 0.0);
    t = (-s * 1.2 - o.y) / d.y;
    q = o + d * t;
    if (kena(t) && q.z > 1.6 && q.z < 2.1 && abs(kePintu(q.x)) > 0.9) bidang(t, normalize(vec3(0.0, s, 0.35)), kain * (abs(fract(q.x / 0.5) - 0.5) > 0.47 ? 0.5 : q.z > 2.04 ? 1.3 : 1.0), 0.0);
    // sekat dan tiang di ujung bangku, kedua sisi
    for (int i = 0; i < 2; i++) {
      float y = (i == 0 ? -s : s) * 0.8;
      float x = o.x + d.x * (y - o.y) / d.y;
      float k = kePintu(x);
      x += (k < 0.0 ? -0.87 : 0.87) - k;
      t = (x - o.x) / d.x;
      q = o + d * t;
      a = q.y * sign(y);
      if (kena(t) && a > 0.8 && a < 1.3 && q.z > 1.3 && q.z < 2.3) bidang(t, vec3(-sign(d.x), 0.0, 0.0), q.z > 2.24 || a < 0.84 ? logam : vec3(0.5, 0.56, 0.58), 0.0);
      if (px < 0.08) elips(o, d, vec3(x, y, 2.2), vec3(0.02, 0.02, 30.0), logam * 1.4);
    }
    // batang dan gantungan tangan
    if (px < 0.05)
      for (int i = 0; i < 2; i++) {
        t = ((i == 0 ? s : -s) * 0.6 - o.y) / d.y;
        q = o + d * t;
        if (!kena(t)) continue;
        float g = (fract(q.x / 0.34) - 0.5) * 0.34;
        if (abs(q.z - 2.98) < 0.016) bidang(t, vec3(0.0, s, 0.0), logam * 1.3, 0.0);
        else if ((abs(g) < 0.011 && q.z > 2.74 && q.z < 2.98) || abs(length(vec2(g, q.z - 2.69)) - 0.048) < 0.011) bidang(t, vec3(0.0, s, 0.0), vec3(1.0, 0.98, 0.9), 0.0);
      }
  }

  // penumpang: tiga baris (sisi ini, tengah, seberang), dua orang terdekat dari titik potong sinar di tiap baris
  for (int i = 0; i < 3; i++) {
    bool duduk = lintang || i != 1;
    float y = lintang ? (i == 0 ? s * 1.02 : i == 1 ? s * 0.56 : -s * 0.8) : i == 1 ? 0.0 : (i == 0 ? s : -s) * 1.02;
    t = (y - o.y) / d.y;
    if (t < 0.0 || t > tH + 0.5) continue;
    float l = lintang ? 0.95 : duduk ? 0.5 : 0.8;
    float pusat = lintang ? 0.28 : 0.5;
    float u = (o.x + d.x * t) / l - pusat + 0.5;
    for (int j = 0; j < 2; j++) {
      float c = floor(u) + (j == 0 ? 0.0 : fract(u) > 0.5 ? 1.0 : -1.0);
      float b = benih(c, i);
      float x = (c + pusat) * l;
      if (acak(b) > (duduk ? 0.66 : 0.42) || abs(x) > 9.1 || (duduk && abs(kePintu(x)) < 1.1)) continue;
      vec3 dasar = vec3(x, duduk ? y : (acak(b + 2.0) - 0.5) * 0.8, duduk ? 1.6 : 1.15);
      vec3 hadap = lintang ? vec3(1.0, 0.0, 0.0) : vec3(0.0, duduk ? -sign(y) : acak(b + 3.0) < 0.5 ? -1.0 : 1.0, 0.0);
      vec3 baju = acak3(b + 1.3);
      vec3 rambut = acak(b + 6.1) < 0.35 ? 0.2 + 0.6 * acak3(b + 8.3) : vec3(0.025, 0.02, 0.018);
      orang(o, d, dasar, hadap, duduk, 0.05 + 0.7 * baju * baju, rambut, mix(vec3(0.6, 0.38, 0.25), vec3(0.3, 0.17, 0.1), acak(b + 5.2)), vec3(0.04, 0.05, 0.08) + 0.12 * acak(b + 4.4));
      if (duduk && acak(b + 7.1) < 0.45) {
        // ponsel yang menyala di tangan
        float lama = tH;
        elips(o, d, dasar + 0.27 * hadap + vec3(0.0, 0.0, 0.36), vec3(0.045, 0.045, 0.07) - 0.03 * abs(hadap), vec3(0.55, 0.8, 1.3));
        if (tH < lama) gH = 1.0;
      }
    }
  }
  return terangi(o + d * tH);
}
vec3 isiRuang() {
  // dari jauh satu piksel memuat banyak orang: pudar ke warna rata-rata supaya tidak berkedip
  float px = fwidth(vObj.x) + fwidth(vObj.z);
  float kasar = max(hemat, smoothstep(0.08, 0.3, px));
  vec3 rata = vec3(0.34, 0.34, 0.35);
  return kasar >= 1.0 ? rata : mix(isiGerbong(vObj, normalize(aman(vArah)), px), rata, kasar);
}
`;

const KOKPIT = `
${UMUM}
vec3 isiKokpit(vec3 o, vec3 d) {
  float tx = max(0.0, ((d.x > 0.0 ? 10.2 : 7.75) - o.x) / d.x);
  float ty = max(0.0, (sign(d.y) * 1.34 - o.y) / d.y);
  float tz = max(0.0, ((d.z > 0.0 ? 3.5 : 1.15) - o.z) / d.z);
  tH = min(tx, min(ty, tz));
  vec3 h = o + d * tH;
  if (tH == tx && d.x < 0.0) {
    // dinding belakang: pintu dengan jendela ke ruang penumpang, tabung pemadam, lemari alat
    bool jendela = abs(h.y + 0.1) < 0.22 && h.z > 2.05 && h.z < 2.8;
    vec3 w = abs(h.y + 0.1) < 0.36 ? vec3(0.3, 0.32, 0.34) : vec3(0.5, 0.51, 0.5);
    if (abs(abs(h.y + 0.1) - 0.36) < 0.012) w = vec3(0.08);
    if (abs(h.y + 0.75) < 0.07 && h.z > 1.4 && h.z < 1.85) w = vec3(0.75, 0.05, 0.04);
    if (h.y > 0.6 && h.z > 1.9 && fract(h.z / 0.3) > 0.1) w = vec3(0.24, 0.26, 0.28);
    bidang(tH, vec3(1.0, 0.0, 0.0), jendela ? vec3(1.2, 1.15, 1.0) : w, float(jendela));
  } else bidang(tH, vec3(0.0, d.z < 0.0 && tH == tz ? 0.0 : -sign(d.y), d.z < 0.0 && tH == tz ? 1.0 : 0.0), tH == tz ? vec3(0.18) : vec3(0.42, 0.43, 0.43), 0.0);

  // meja masinis miring: deretan layar, tombol, dan tuas kendali
  float t = (2.0 + 0.3 * (o.x - 8.95) - o.z) / (d.z - 0.3 * d.x);
  vec3 q = o + d * t;
  if (kena(t) && q.x > 8.72) {
    vec3 w = vec3(0.1, 0.11, 0.12);
    float g = 0.0;
    float y = q.y - 0.45;
    float k = fract((y + 0.75) / 0.3) - 0.5;
    if (q.x > 8.98 && q.x < 9.2 && y > -0.75 && y < 0.45 && abs(k) < 0.42) {
      float layar = floor((y + 0.75) / 0.3);
      float r = length(vec2(k * 0.3, q.x - 9.08));
      w = layar == 2.0 ? (abs(r - 0.075) < 0.008 ? vec3(0.3, 1.3, 0.8) : vec3(0.02, 0.05, 0.06)) : fract(q.x / 0.045) < 0.35 ? vec3(0.35, 0.8, 1.2) : vec3(0.02, 0.09, 0.2);
      g = 1.0;
    } else if (q.x > 8.78 && q.x < 8.94 && length(fract(q.yx / 0.055) - 0.5) < 0.3) {
      w = 0.2 + 0.9 * acak3(floor(q.y / 0.055) + 9.0 * floor(q.x / 0.055));
      g = 0.6;
    }
    bidang(t, vec3(-0.287, 0.0, 0.958), w, g);
  }
  t = (8.72 - o.x) / d.x;
  q = o + d * t;
  if (kena(t) && q.z < 1.93) bidang(t, vec3(-1.0, 0.0, 0.0), vec3(0.2, 0.21, 0.22), 0.0);
  elips(o, d, vec3(8.86, 0.16, 2.02), vec3(0.03, 0.03, 0.1), vec3(0.65, 0.07, 0.05));
  // kursi dan masinis berseragam
  t = (8.1 - o.x) / d.x;
  q = o + d * t;
  if (kena(t) && abs(q.y - 0.45) < 0.24 && q.z > 1.55 && q.z < 2.5) bidang(t, normalize(vec3(sign(-d.x), 0.0, 0.3)), vec3(0.06, 0.08, 0.13), 0.0);
  orang(o, d, vec3(8.32, 0.45, 1.6), vec3(1.0, 0.0, 0.0), true, vec3(0.62, 0.66, 0.72), vec3(0.03, 0.04, 0.12), vec3(0.5, 0.31, 0.2), vec3(0.04, 0.05, 0.1));
  return terangi(o + d * tH);
}
vec3 isiRuang() { return 0.8 * isiKokpit(vObj, normalize(aman(vArah))); }
`;

const bahan = new Map<THREE.Material, THREE.Material>();
// Bahan kereta: daun pintu digeser di shader (atribut `geser` per titik × `buka` per instans), jadi pintu ikut satu
// draw call dengan badan; kaca dan lubang pintu menampilkan interior lewat emissive.
export const PINTU = (m: THREE.Material) => {
  const B = BAHAN();
  if (m === B.nyala) return m;
  let x = bahan.get(m);
  if (!x) {
    x = m.clone();
    const isi = m === B.kabin ? KOKPIT : m === B.kaca || m === B.ruang ? GERBONG : "";
    x.onBeforeCompile = (sh) => {
      sh.uniforms.hemat = HEMAT;
      sh.uniforms.kursi = KURSI;
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
attribute float geser;
attribute vec4 buka; // bukaan pintu, lalu isi vGerbong
${isi && "varying vec3 vArah;\nflat varying vec3 vGerbong;"}`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
transformed.x += geser * buka.x;
${
  isi &&
  `#ifdef USE_INSTANCING
  vec3 pandang = (instanceMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
  mat3 putarInstans = mat3(instanceMatrix);
  vArah = vec3(
    dot(pandang, putarInstans[0]) / dot(putarInstans[0], putarInstans[0]),
    dot(pandang, putarInstans[1]) / dot(putarInstans[1], putarInstans[1]),
    dot(pandang, putarInstans[2]) / dot(putarInstans[2], putarInstans[2])
  );
  vGerbong = buka.yzw;
#endif`
}`,
        );
      if (isi)
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", `#include <common>\n${isi}`)
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= isiRuang();");
      kilap(sh, OKLUSI_KERETA); // sesudah isi: deklarasi vObj dan malam harus berada di atasnya
    };
    x.customProgramCacheKey = () => (isi === KOKPIT ? "kokpit" : isi ? "interior" : "pintu");
    bahan.set(m, x);
  }
  return x;
};
