import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { JenisGerbong, KunciGaya } from "@/lib/gerbong";
import { Y_LAMPU } from "./bahanPamer";
import { ukuranRuang } from "./denah";
import { teksturDalam } from "./gambarDalam";
import { rakitPamer } from "./gerbongPamer";
import { PINTU } from "./interior";
import { BAHAN_BAYANG, gerbong, type BahanGerbong, panelSisi } from "./kereta";
import { type Profil, PROFIL } from "./profil";
import { BAHAN, MALAM, type Mat, XE } from "./rakit";
import { bahanSisi, bahanStiker, SKALA_PETA } from "./stiker";

const LANGIT = { value: new THREE.Color() };
const LAMPU = { value: new THREE.Color() };
const SURYA = { value: new THREE.Color() };
const ARAH_SURYA = { value: new THREE.Vector3() };
export const aturDalam = (siang: number, malam: number, matahari: THREE.DirectionalLight, arah: THREE.Vector3) => {
  LANGIT.value.set("#e3edf7").multiplyScalar(0.03 + 1.45 * siang);
  LAMPU.value.set("#fff3e2").multiplyScalar(1.4 + 1.5 * malam);
  SURYA.value.copy(matahari.color).multiplyScalar(matahari.intensity * 0.3 * siang);
  ARAH_SURYA.value.copy(arah);
};

const f = (v: number) => v.toFixed(4);
const UMUM = `
uniform vec4 ruang;
uniform vec3 kaca;
uniform vec3 langit;
uniform vec3 lampu;
uniform sampler2D jendela;
float pita(vec2 p, vec2 n, vec2 a, vec2 b) {
  vec2 u = normalize(a - p);
  vec2 v = normalize(b - p);
  float cu = dot(u, n);
  float cv = dot(v, n);
  if (max(cu, cv) <= 0.0) return 0.0;
  float su = n.x * u.y - n.y * u.x;
  float sv = n.x * v.y - n.y * v.x;
  float l = length(n) * (u.x * v.y - u.y * v.x > 0.0 ? 1.0 : -1.0);
  if (cu < 0.0) su = -l;
  if (cv < 0.0) sv = l;
  return 0.5 * abs(sv - su);
}
float terbuka(float x) { return texture2D(jendela, vec2(x / ${f(2 * XE)} + 0.5, 0.5)).r; }
vec3 pantul(vec3 p, vec3 r, float kabur) {
  float ty = ((r.y > 0.0 ? ruang.x : -ruang.x) - p.y) / (abs(r.y) < 1e-4 ? 1e-4 : r.y);
  float tz = ((r.z > 0.0 ? ruang.z : ruang.y) - p.z) / (abs(r.z) < 1e-4 ? 1e-4 : r.z);
  vec3 redup = langit * 0.13 + lampu * 0.1;
  if (tz < ty) {
    if (r.z < 0.0) return redup * 0.5;
    float d = abs(abs(p.y + r.y * tz) - ${f((Y_LAMPU[0] + Y_LAMPU[1]) / 2)});
    return redup + lampu * mix(1.2, 0.35, smoothstep(0.0, 0.2, kabur)) * (1.0 - smoothstep(0.04, 0.09 + kabur, d));
  }
  vec3 q = p + r * ty;
  float e = 0.02 + kabur;
  float buka = smoothstep(kaca.x - e, kaca.x + e, q.z) * (1.0 - smoothstep(kaca.y - e, kaca.y + e, q.z)) * terbuka(q.x);
  return redup + langit * buka;
}
`;
const PUNCAK = `
attribute float geser;
attribute vec4 buka;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMata;
flat varying vec3 vSurya;
uniform vec3 arahSurya;
void letak() {
  vP = position;
  vP.x += geser * buka.x;
  vN = normal;
  mat3 m = mat3(instanceMatrix);
  vMata = (cameraPosition - instanceMatrix[3].xyz) * m;
  vSurya = arahSurya * m;
  gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(vP, 1.0);
}
`;

const bahanIsi = (seragam: Record<string, THREE.IUniform>, gambar: boolean) =>
  new THREE.ShaderMaterial({
    uniforms: seragam,
    defines: gambar ? { GAMBAR: 1 } : {},
    vertexShader: `${UMUM}${PUNCAK}
uniform float malam;
attribute vec3 warna;
attribute float sifat;
varying vec3 vW;
varying vec3 vC;
flat varying float vSifat;
varying vec2 vUv;
void main() {
  letak();
  vW = warna;
  vSifat = sifat;
  #ifdef GAMBAR
  vUv = uv;
  #endif
  vec2 p = vP.yz;
  vec2 n = vN.yz;
  float k = kaca.z;
  float siang = pita(p, n, vec2(k, kaca.x), vec2(k, kaca.y)) + pita(p, n, vec2(-k, kaca.x), vec2(-k, kaca.y));
  float nyala = p.y < ruang.z - 0.03 ? pita(p, n, vec2(${f(Y_LAMPU[0])}, ruang.z), vec2(${f(Y_LAMPU[1])}, ruang.z)) + pita(p, n, vec2(${f(-Y_LAMPU[1])}, ruang.z), vec2(${f(-Y_LAMPU[0])}, ruang.z)) : 0.0;
  vC = langit * (0.9 * siang + 0.3) + lampu * (1.3 * nyala + 0.08 + 0.11 * malam);
}`,
    fragmentShader: `${UMUM}
uniform vec3 surya;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMata;
flat varying vec3 vSurya;
varying vec3 vW;
varying vec3 vC;
flat varying float vSifat;
varying vec2 vUv;
#ifdef GAMBAR
uniform sampler2D gambar;
#endif
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(vMata - vP);
  vec3 cahaya = vC;
  float hadap = dot(n, vSurya);
  if (hadap > 0.0 && surya.r > 0.01 && vSurya.z > 0.0) {
    float t = ((vSurya.y > 0.0 ? kaca.z : -kaca.z) - vP.y) / vSurya.y;
    vec3 q = vP + vSurya * t;
    float e = 0.008 + 0.02 * min(t, 3.0);
    cahaya += surya * hadap * smoothstep(kaca.x - e, kaca.x + e, q.z) * (1.0 - smoothstep(kaca.y - e, kaca.y + e, q.z)) * terbuka(q.x) * step(abs(q.x), ${f(XE - 0.1)});
  }
  #ifdef GAMBAR
  vec3 w = texture2D(gambar, vUv).rgb;
  vec3 hasil = vSifat > 0.5 ? w * 1.35 : w * cahaya;
  #else
  vec3 hasil = vW * cahaya;
  float serong = 1.0 - max(dot(n, v), 0.0);
  float s2 = serong * serong;
  float fresnel = 0.04 + 0.96 * s2 * s2 * serong;
  if (vSifat > 3.5) hasil = lampu * 1.25;
  else if (vSifat > 2.5) {
    vec3 r = reflect(-v, n);
    hasil = sqrt(vW) * (0.42 * cahaya + 0.62 * pantul(vP, r, 0.07));
  } else if (vSifat > 0.5) hasil += pantul(vP, reflect(-v, n), vSifat > 1.5 ? 0.3 : 0.05) * fresnel * (vSifat > 1.5 ? 0.5 : 1.0);
  #endif
  gl_FragColor = vec4(hasil, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });

const bahanKaca = (seragam: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({
    uniforms: seragam,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${UMUM}${PUNCAK}
varying vec3 vArah;
flat varying float vDalam;
void main() {
  letak();
  vArah = mat3(instanceMatrix) * reflect(vP - vMata, vN);
  vDalam = step(abs(vMata.y), kaca.z) * step(abs(vMata.x), ${f(XE + 0.7)});
}`,
    fragmentShader: `${UMUM}
uniform float malam;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMata;
varying vec3 vArah;
flat varying float vDalam;
void main() {
  vec3 v = normalize(vMata - vP);
  vec3 n = normalize(vN);
  if (dot(n, v) < 0.0) n = -n;
  float serong = 1.0 - dot(n, v);
  float s2 = serong * serong;
  float fresnel = 0.05 + 0.95 * s2 * s2 * serong;
  bool didalam = vDalam > 0.5;
  float dasar = didalam ? 0.03 : 0.2;
  if (didalam) fresnel *= mix(0.16, 0.55, malam);
  vec3 w = vec3(0.0);
  if (!didalam) {
    vec3 d = normalize(vArah);
    w = mix(vec3(0.42, 0.4, 0.37), mix(vec3(1.0, 1.04, 1.08), vec3(0.36, 0.58, 0.95), sqrt(max(d.z, 0.0))), smoothstep(-0.03, 0.03, d.z)) * langit;
  } else if (fresnel > 0.02) w = pantul(vP, reflect(-v, n), 0.02);
  gl_FragColor = vec4(w * fresnel + vec3(0.012, 0.018, 0.02) * dasar, min(1.0, dasar + fresnel));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });

function topeng(p: Profil, kabin: boolean) {
  const n = 512;
  const data = new Uint8Array(n);
  const petak = panelSisi(p, kabin);
  const h = p.lebarPintu / 2;
  for (const c of p.pintu) petak.push([c - h + 0.14, c - 0.104], [c + 0.104, c + h - 0.14]);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * 2 * XE;
    if (petak.some(([a, b]) => x > a && x < b)) data[i] = 255;
  }
  const t = new THREE.DataTexture(data, n, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

type Bagian = { geo: THREE.BufferGeometry; mat: THREE.Material; putar: boolean; batas: number[] };
const SIFAT: Partial<Record<Mat, number>> = { panel: 0, kain: 0, licin: 1, alas: 2, pipa: 3, lampu: 4 };
const tanda = new Map<Mat, THREE.Material>();
const bertanda = (m: Mat) => {
  let x = tanda.get(m);
  if (!x) tanda.set(m, (x = new THREE.MeshBasicMaterial({ name: m })));
  return x;
};
const ISI: Mat[] = ["panel", "licin", "kain", "pipa", "alas", "sekat", "lampu", "gambar", "layar"];

const poster = new Map<KunciGaya, THREE.Texture>();
const petaPoster = (g: KunciGaya) => {
  let t = poster.get(g);
  if (!t) poster.set(g, (t = teksturDalam(g, null)));
  return t;
};

const satukan = (daftar: { geo: THREE.BufferGeometry; sifat: number }[], uv: boolean) => {
  const rapi = daftar.map(({ geo, sifat }) => {
    const n = geo.getAttribute("position").count;
    const x = new THREE.BufferGeometry();
    x.setIndex(geo.index);
    for (const [nama, asal] of [
      ["position", "position"],
      ["normal", "normal"],
      ["geser", "geser"],
      ["warna", "color"],
    ])
      x.setAttribute(nama, geo.getAttribute(asal));
    x.setAttribute("sifat", new THREE.BufferAttribute(new Float32Array(n).fill(sifat), 1));
    if (uv) x.setAttribute("uv", geo.getAttribute("uv"));
    return x;
  });
  return mergeGeometries(rapi);
};

const bentuk = new Map<string, Bagian[]>();
function susun(g: KunciGaya, kabin: boolean, panto: boolean): Bagian[] {
  const p = PROFIL[g];
  const u = ukuranRuang(p, kabin);
  const { cat, baja, nyala } = BAHAN();
  const seragam = {
    ruang: { value: new THREE.Vector4(u.yw, u.zl, u.zp, 0) },
    kaca: { value: new THREE.Vector3(p.kaca[0], p.kaca[1], p.lebar / 2 - 0.015) },
    jendela: { value: topeng(p, kabin) },
    langit: LANGIT,
    lampu: LAMPU,
    surya: SURYA,
    arahSurya: ARAH_SURYA,
    malam: MALAM,
  };
  const kaca = bahanKaca(seragam);
  const bahan: BahanGerbong = { cat, baja, nyala, tutup: cat, kaca, kabin: kaca, ...Object.fromEntries(ISI.map((m) => [m, bertanda(m)])) };
  const { bagian, isi, sisi, stiker } = rakitPamer(g, kabin, panto, bahan, false, kabin);
  const semua = [...bagian, ...isi];
  const milik = (daftar: Mat[]) =>
    semua.flatMap(({ geo, mat }) => {
      const m = daftar.find((x) => tanda.get(x) === mat);
      return m ? [{ geo, sifat: m === "layar" ? 1 : (SIFAT[m] ?? 0) }] : [];
    });
  const satu = (geo: THREE.BufferGeometry, mat: THREE.Material): Bagian => ({ geo, mat, putar: false, batas: [Infinity] });
  const bening = [...semua.filter((b) => b.mat === kaca).map((b) => ({ geo: b.geo, sifat: 0 })), ...milik(["sekat"])];
  return [
    ...bagian.filter((b) => b.mat === cat || b.mat === baja || b.mat === nyala).map(({ geo, mat, batas }) => ({ geo, mat: PINTU(mat), putar: false, batas })),
    satu(satukan(milik(["panel", "licin", "kain", "pipa", "alas", "lampu"]), false), bahanIsi(seragam, false)),
    satu(satukan(milik(["gambar", "layar"]), true), bahanIsi({ ...seragam, gambar: { value: petaPoster(g) } }, true)),
    satu(
      sisi,
      bahanSisi(p, g, SKALA_PETA, (k) => panelSisi(p, k)),
    ),
    satu(stiker, bahanStiker(p, false, g, SKALA_PETA)),
    satu(satukan(bening, false), kaca),
  ];
}

const kunciNyata = (g: KunciGaya, jenis: JenisGerbong) => `${g}|${jenis === "depan" || jenis === "belakang" ? "kabin" : jenis}`;
export function gerbongNyata(g: KunciGaya, jenis: JenisGerbong): Bagian[] {
  const kabin = jenis === "depan" || jenis === "belakang";
  const kunci = kunciNyata(g, jenis);
  let dasar = bentuk.get(kunci);
  if (!dasar) bentuk.set(kunci, (dasar = susun(g, kabin, jenis === "panto" && Boolean(PROFIL[g].panto))));
  const putar = jenis === "belakang";
  const stikerEkor = putar ? bahanStiker(PROFIL[g], true, g, SKALA_PETA) : null;
  const bayang = gerbong(g, jenis).find((b) => b.mat === BAHAN_BAYANG)!;
  return [
    ...dasar.map((b, i) => {
      const geo = new THREE.BufferGeometry();
      geo.setIndex(b.geo.index);
      for (const [nama, a] of Object.entries(b.geo.attributes)) geo.setAttribute(nama, a);
      return { ...b, geo, putar, mat: stikerEkor && i === dasar!.length - 2 ? stikerEkor : b.mat };
    }),
    { ...bayang, putar },
  ];
}
export const nyataSiap = (g: KunciGaya, jenis: JenisGerbong) => bentuk.has(kunciNyata(g, jenis));
