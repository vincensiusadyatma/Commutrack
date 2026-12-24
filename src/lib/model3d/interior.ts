import * as THREE from "three";
import { BAHAN } from "./rakit";

// Isi gerbong di balik kaca: bukan geometri, tapi dihitung per piksel dengan menembakkan sinar pandang ke ruang kotak
// (interior mapping). Terlihat berparalaks, tanpa tambahan segitiga.
export const MALAM = { value: 0 };
export const HEMAT = { value: 0 }; // 1: isi gerbong diganti warna rata-rata

const UMUM = `
varying vec3 vObj;
varying vec3 vArah;
flat varying float vUrut;
uniform float malam;
float acak(float n) { return fract(sin(n * 127.1) * 43758.5453); }
// arah nol membuat pembagian tak hingga
vec3 aman(vec3 d) { return d + (1.0 - step(vec3(1e-4), abs(d))) * 2e-4; }
`;

const GERBONG = `
${UMUM}
uniform float hemat;
// Orang di satu baris: 0 = kosong, 1 = badan, 2 = kepala.
float orang(vec2 q, float jarak, float bahu, float benih, float peluang) {
  float f = (fract(q.x / jarak) - 0.5) * jarak;
  if (acak(floor(q.x / jarak) + benih) > peluang) return 0.0;
  if (length(vec2(f, q.y - bahu - 0.17)) < 0.115) return 2.0;
  return (abs(f) < 0.2 - 0.25 * max(0.0, q.y - bahu + 0.12) && q.y < bahu) ? 1.0 : 0.0;
}
vec3 baju(float x) { return 0.25 + 0.6 * vec3(acak(x), acak(x + 3.1), acak(x + 7.7)); }
vec3 isiGerbong(vec3 p, vec3 d) {
  float s = sign(p.y);
  float ty = max(0.0, (sign(d.y) * 1.32 - p.y) / d.y);
  float tz = max(0.0, ((d.z > 0.0 ? 3.12 : 1.15) - p.z) / d.z);
  float t = min(ty, tz);
  float benih = vUrut * 17.0;
  // dari yang terdekat: bangku sisi ini, tiang dan penumpang berdiri di tengah, bangku seberang
  for (int i = 0; i < 3; i++) {
    float y = i == 0 ? s * 0.95 : i == 1 ? 0.0 : -s * 0.95;
    float tb = (y - p.y) / d.y;
    if (tb < 0.0 || tb > t) continue;
    vec2 q = (p + d * tb).xz;
    if (i == 1) {
      if (abs(fract(q.x / 1.8) - 0.5) * 1.8 < 0.022) return vec3(1.1);
      float o = orang(q, 0.95, 2.45, benih + 50.0, 0.35);
      if (o > 0.0) return o > 1.5 ? vec3(0.3, 0.2, 0.15) : baju(floor(q.x / 0.95) + benih);
    } else {
      if (q.y < 1.62) return vec3(0.12, 0.22, 0.46);
      float o = orang(q, 0.52, 2.06, benih + float(i) * 31.0, 0.55);
      if (o > 0.0) return o > 1.5 ? (i == 0 ? vec3(0.07, 0.05, 0.05) : vec3(0.5, 0.34, 0.25)) : baju(floor(q.x / 0.52) + benih + float(i));
    }
  }
  vec3 h = p + d * t;
  if (tz < ty) {
    if (d.z < 0.0) return vec3(0.3, 0.31, 0.33);
    return abs(abs(h.y) - 0.5) < 0.1 ? vec3(2.6, 2.5, 2.3) : vec3(0.62);
  }
  float jendela = step(0.1, fract(h.x / 1.72)) * step(1.95, h.z) * step(h.z, 2.82);
  return mix(vec3(0.6, 0.58, 0.54), mix(vec3(1.6, 1.8, 2.0), vec3(0.03, 0.04, 0.07), malam), jendela);
}
vec3 isiRuang() {
  // dari jauh satu piksel memuat banyak orang: pudar ke warna rata-rata supaya tidak berkedip
  float kasar = max(hemat, smoothstep(0.06, 0.25, fwidth(vObj.x) + fwidth(vObj.z)));
  vec3 rata = vec3(0.55, 0.54, 0.52);
  return kasar >= 1.0 ? rata : mix(isiGerbong(vObj, aman(vArah)), rata, kasar);
}
`;

const KOKPIT = `
${UMUM}
vec3 isiKokpit(vec3 p, vec3 d) {
  vec3 tepi = vec3(d.x > 0.0 ? 10.0 : 7.4, sign(d.y) * 1.36, d.z > 0.0 ? 3.2 : 1.15);
  vec3 u = max((tepi - p) / d, 0.0);
  float t = min(u.x, min(u.y, u.z));
  // meja masinis dengan layar kecil
  float tm = (2.02 - p.z) / d.z;
  vec3 m = p + d * tm;
  if (tm > 0.0 && tm < t && m.x > 8.7) {
    vec2 q = fract(vec2(m.y * 2.2, m.x * 3.0));
    return (q.x > 0.25 && q.x < 0.75 && q.y > 0.35 && q.y < 0.75) ? vec3(0.25, 0.9, 0.6) : vec3(0.06);
  }
  float to = (8.2 - p.x) / d.x;
  vec3 o = p + d * to;
  if (to > 0.0 && to < t) {
    vec2 q = vec2(o.y + 0.5, o.z);
    if (length(q - vec2(0.0, 2.5)) < 0.13) return q.y > 2.55 ? vec3(0.04, 0.05, 0.12) : vec3(0.5, 0.34, 0.25);
    if (abs(q.x) < 0.26 - 0.3 * max(0.0, q.y - 2.2) && q.y < 2.34) return vec3(0.55, 0.6, 0.7);
  }
  vec3 h = p + d * t;
  if (t == u.x) {
    if (abs(h.y) < 0.24 && h.z > 2.05 && h.z < 2.8) return vec3(1.3, 1.2, 1.0);
    return abs(h.y) < 0.38 ? vec3(0.2) : vec3(0.32, 0.33, 0.34);
  }
  if (t == u.z) return d.z > 0.0 ? vec3(0.4) : vec3(0.1);
  return vec3(0.28);
}
vec3 isiRuang() { return 0.6 * isiKokpit(vObj, aman(vArah)); }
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
      sh.uniforms.malam = MALAM;
      sh.uniforms.hemat = HEMAT;
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
attribute float geser;
attribute vec2 buka; // x: bukaan pintu, y: nomor gerbong
${isi && "varying vec3 vObj;\nvarying vec3 vArah;\nflat varying float vUrut;"}`,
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
  vObj = transformed;
  vArah = vec3(
    dot(pandang, putarInstans[0]) / dot(putarInstans[0], putarInstans[0]),
    dot(pandang, putarInstans[1]) / dot(putarInstans[1], putarInstans[1]),
    dot(pandang, putarInstans[2]) / dot(putarInstans[2], putarInstans[2])
  );
  vUrut = buka.y;
#endif`
}`,
        );
      if (isi)
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", `#include <common>\n${isi}`)
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= isiRuang();");
    };
    x.customProgramCacheKey = () => (isi === KOKPIT ? "kokpit" : isi ? "interior" : "pintu");
    bahan.set(m, x);
  }
  return x;
};
