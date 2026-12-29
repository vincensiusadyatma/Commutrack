import * as THREE from "three";
import { LAPIS_BAYANG } from "./cahaya";
import { KOLOM_RANGKA, type Raga, rangkai } from "./pose";
import { ANISOTROPI, MALAM, TEPI } from "./rakit";
import { rajutOrang, type Rupa, TINGKAT_ORANG } from "./tubuh";

const RUPA: Rupa[] = [
  { kepala: "pendek", lengan: "pendek", bawahan: "celana", tas: "ransel" },
  { kepala: "pendek", lengan: "pendek", bawahan: "celana" },
  { kepala: "samping", lengan: "panjang", bawahan: "celana", tas: "selempang" },
  { kepala: "topi", lengan: "panjang", bawahan: "celana", jaket: true, tas: "ransel" },
  { kepala: "peci", lengan: "panjang", bawahan: "celana", perut: 1 },
  { wanita: true, kepala: "hijab", lengan: "panjang", bawahan: "celana", tunik: true, tas: "selempang" },
  { wanita: true, kepala: "hijab", lengan: "panjang", bawahan: "rok" },
  { wanita: true, kepala: "panjang", lengan: "pendek", bawahan: "celana", tas: "selempang" },
];
const PEMAIN = 0;
export const TUGAS_ORANG = RUPA.length * TINGKAT_ORANG;

const TONE = ["#8a5f49", "#a3745a", "#b68768", "#c89d7f", "#d8b394", "#97694f"];
const BAJU = ["#e9ecef", "#aac4de", "#2b3d5c", "#7c858c", "#7a2b34", "#5b6b45", "#23262a", "#cdbb98", "#c4923a", "#2f6f73", "#b9828a", "#4a5f8a", "#9fb09a"];
const CELANA = ["#1d2024", "#26324a", "#50555b", "#8d7d62", "#3d5878", "#4a3a2e", "#2f3337"];
const KAIN = ["#e4d8c4", "#c99a9d", "#1f2124", "#2c3a57", "#93a58b", "#6d2f3a", "#8c8f94", "#9d7b62", "#d9c7d6"];
const TOPI = ["#22262c", "#2e4468", "#7d2a2f", "#c9c2b2"];
const kemas = (hex: string) => parseInt(hex.slice(1), 16);

export type Sosok = { model: number; tinggi: number; warna: [number, number, number, number]; ragam: [number, number, number, number]; langkahKecil?: boolean };
export const acakDari = (benih: number) => {
  let s = Math.imul(benih + 1, 0x9e3779b1) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const ambil = <T>(xs: readonly T[], a: () => number) => xs[Math.floor(a() * xs.length)];

export function sosokAcak(benih: number): Sosok {
  const a = acakDari(benih);
  const model = 1 + Math.floor(a() * (RUPA.length - 1));
  const { wanita, kepala } = RUPA[model];
  const batik = kepala === "peci" || a() < 0.14;
  const motif = batik ? 3 + Math.floor(a() * 2) : a() < 0.34 ? 1 + Math.floor(a() * 2) : 0;
  const w = (wanita ? 8 : 0) + Math.floor(a() * 8);
  return {
    model,
    tinggi: (wanita ? 0.925 : 0.985) + 0.075 * (a() - 0.4),
    warna: [
      ambil(TONE, a),
      batik ? ambil(["#6b3d1f", "#2b3550", "#5a1f24", "#2f4a3a"], a) : ambil(BAJU, a),
      ambil(CELANA, a),
      kepala === "peci" ? "#16171a" : ambil(kepala === "topi" ? TOPI : KAIN, a),
    ].map((x) => kemas(x)) as Sosok["warna"],
    ragam: [w, motif, a(), kepala === "peci" ? 1 : 0],
    langkahKecil: RUPA[model].bawahan === "rok",
  };
}
export const SOSOK_PEMAIN: Sosok = {
  model: PEMAIN,
  tinggi: 1,
  warna: ["#c08259", "#f07f0a", "#2a3a55", "#20242a"].map(kemas) as Sosok["warna"],
  ragam: [1, 0, 0.93, 0],
};

const KOTAK_WAJAH = { kolom: 8, baris: 4, l: 128, t: 192 };
function lukisWajah() {
  const { kolom, baris, l, t } = KOTAK_WAJAH;
  const c = document.createElement("canvas");
  c.width = kolom * l;
  c.height = baris * t;
  const g = c.getContext("2d")!;
  const [sx, sz] = [l / 0.16, t / 0.23];
  const a = acakDari(4021);
  for (let n = 0; n < kolom * 2; n++) {
    const wanita = n >= kolom;
    const sifat = {
      alis: 0.8 + 0.5 * a(),
      mata: 0.94 + 0.14 * a(),
      bibir: a(),
      masker: n % 8 === 3 || n % 8 === 6,
      kacamata: n % 8 === 2 || n % 8 === 5,
      kumis: !wanita && n % 8 === 4,
      umur: n % 8 === 7,
    };
    for (const tutup of [false, true]) {
      g.save();
      g.translate((n % kolom) * l, (Math.floor(n / kolom) + (tutup ? 2 : 0)) * t);
      g.beginPath();
      g.rect(0, 0, l, t);
      g.clip();
      g.transform(sx, 0, 0, -sz, l / 2, 1.7 * sz);
      const bulat = (w: string, y: number, z: number, ry: number, rz: number, miring = 0) => {
        g.fillStyle = w;
        g.beginPath();
        g.ellipse(y, z, ry, rz, miring, 0, 2 * Math.PI);
        g.fill();
      };
      const garis = (w: string, tebal: number, titik: number[], isi = false) => {
        g.strokeStyle = g.fillStyle = w;
        g.lineWidth = tebal;
        g.lineCap = g.lineJoin = "round";
        g.beginPath();
        g.moveTo(titik[0], titik[1]);
        for (let i = 2; i < titik.length; i += 4) g.quadraticCurveTo(titik[i], titik[i + 1], titik[i + 2], titik[i + 3]);
        if (isi) g.fill();
        else g.stroke();
      };
      const kabur = (w: [number, number, number], kuat: number, y: number, z: number, ry: number, rz: number) => {
        g.save();
        g.translate(y, z);
        g.scale(ry, rz);
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        r.addColorStop(0, `rgba(${w},${kuat})`);
        r.addColorStop(0.55, `rgba(${w},${kuat * 0.5})`);
        r.addColorStop(1, `rgba(${w},0)`);
        g.fillStyle = r;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      };
      kabur([92, 40, 26], 0.2, 0, 1.583, 0.022, 0.03);
      kabur([70, 30, 20], 0.26, 0, 1.546, 0.026, 0.009);
      kabur([80, 34, 24], 0.22, 0, 1.5165, 0.024, 0.008);
      for (const s of [-1, 1]) {
        kabur([74, 34, 24], 0.42, s * 0.031, 1.598, 0.027, 0.017);
        kabur([190, 70, 55], wanita ? 0.3 : 0.16, s * 0.04, 1.562, 0.02, 0.016);
        const m = sifat.mata;
        const [d, e] = [s * (0.0315 - 0.0148 * m), s * (0.0315 + 0.0152 * m)];
        if (tutup) {
          garis("rgba(38,20,14,0.95)", 0.0022, [d, 1.5915, s * 0.0315, 1.5862, e, 1.5925]);
          garis("rgba(70,34,24,0.45)", 0.0013, [d, 1.5975, s * 0.0315, 1.6005, e, 1.5975]);
        } else {
          g.save();
          g.beginPath();
          g.moveTo(d, 1.5918);
          g.quadraticCurveTo(s * 0.0305, 1.6032 + 0.0012 * (m - 1), e, 1.5938);
          g.quadraticCurveTo(s * 0.033, 1.5862, d, 1.5918);
          g.closePath();
          g.fillStyle = "#f1ebe4";
          g.fill();
          g.clip();
          bulat("#3a2115", s * 0.0312, 1.5942, 0.0061, 0.0063);
          bulat("#120a07", s * 0.0312, 1.5942, 0.0031, 0.0033);
          bulat("rgba(255,255,255,0.95)", s * 0.0312 + 0.0019, 1.5965, 0.0012, 0.0013);
          kabur([30, 14, 10], 0.5, s * 0.0315, 1.601, 0.019, 0.005);
          g.restore();
          garis("rgba(26,14,10,0.95)", wanita ? 0.0026 : 0.0018, [d, 1.5918, s * 0.0305, 1.6034, e + s * (wanita ? 0.0018 : 0), 1.594 + (wanita ? 0.0012 : 0)]);
          garis("rgba(70,34,24,0.5)", 0.0009, [d, 1.5914, s * 0.033, 1.5858, e, 1.5932]);
          garis("rgba(80,40,28,0.5)", 0.0011, [d, 1.5985, s * 0.0305, 1.6082, e, 1.6]);
        }
        const al = sifat.alis * (wanita ? 0.62 : 1);
        garis(
          `rgba(24,15,11,${wanita ? 0.8 : 0.88})`,
          0.001,
          [s * 0.0125, 1.6102, s * 0.031, 1.6202 + 0.001 * al, s * 0.0505, 1.6115, s * 0.031, 1.6162 - 0.0042 * al, s * 0.0125, 1.6102 - 0.004 * al],
          true,
        );
        bulat("rgba(48,18,12,0.62)", s * 0.0068, 1.5535, 0.0032, 0.0017, -s * 0.3);
        if (sifat.umur) {
          garis("rgba(80,42,30,0.4)", 0.0011, [s * 0.021, 1.553, s * 0.031, 1.543, s * 0.031, 1.53]);
          garis("rgba(80,42,30,0.35)", 0.001, [s * 0.019, 1.5835, s * 0.031, 1.5775, s * 0.043, 1.584]);
        }
      }
      const b = sifat.bibir;
      const bibir = wanita ? `rgba(${170 + 26 * b},${58 + 20 * b},${62 + 14 * b},0.82)` : `rgba(${142 + 20 * b},${78 + 10 * b},${66 + 8 * b},0.62)`;
      garis(bibir, 0.0006, [-0.0245, 1.5312, -0.012, 1.5395, 0, 1.5372, 0.012, 1.5395, 0.0245, 1.5312, 0, 1.5295, -0.0245, 1.5312], true);
      garis(bibir, 0.0006, [-0.0235, 1.531, 0, 1.5145, 0.0235, 1.531, 0, 1.529, -0.0235, 1.531], true);
      garis("rgba(58,20,16,0.85)", 0.0014, [-0.0245, 1.5314, -0.01, 1.5296, 0, 1.5306, 0.01, 1.5296, 0.0245, 1.5314]);
      kabur([255, 214, 200], 0.26, 0, 1.5232, 0.012, 0.003);
      if (sifat.kumis) {
        garis(
          "rgba(26,17,13,0.82)",
          0.001,
          [-0.029, 1.536, -0.015, 1.5505, 0, 1.5462, 0.015, 1.5505, 0.029, 1.536, 0.012, 1.5402, 0, 1.5405, -0.012, 1.5402, -0.029, 1.536],
          true,
        );
        kabur([26, 17, 13], 0.5, 0, 1.5, 0.02, 0.012);
      } else if (!wanita) {
        kabur([40, 30, 28], 0.2, 0, 1.505, 0.05, 0.03);
        kabur([40, 30, 28], 0.18, 0, 1.543, 0.03, 0.008);
      }
      if (sifat.masker) {
        const w = n % 2 ? "#eef2f4" : "#8fb9cf";
        garis(
          w,
          0.001,
          [-0.062, 1.561, -0.03, 1.575, 0, 1.5785, 0.03, 1.575, 0.062, 1.561, 0.064, 1.52, 0.04, 1.497, 0, 1.474, -0.04, 1.497, -0.064, 1.52, -0.062, 1.561],
          true,
        );
        for (const z of [1.553, 1.537, 1.521]) garis("rgba(50,70,84,0.3)", 0.0016, [-0.06, z, 0, z - 0.008, 0.06, z]);
        for (const s of [-1, 1]) for (const z of [1.558, 1.516]) garis("rgba(235,240,243,0.95)", 0.0016, [s * 0.061, z, s * 0.07, z + 0.006, s * 0.08, 1.58]);
      }
      if (sifat.kacamata)
        for (const s of [-1, 1]) {
          g.strokeStyle = "rgba(22,24,28,0.95)";
          g.lineWidth = 0.0022;
          g.beginPath();
          g.roundRect(s * 0.0325 - 0.0205, 1.58, 0.041, 0.0275, 0.009);
          g.stroke();
          g.fillStyle = "rgba(210,228,240,0.13)";
          g.fill();
          garis("rgba(22,24,28,0.95)", 0.0024, [s * 0.053, 1.6, s * 0.066, 1.601, s * 0.08, 1.601]);
          if (s > 0) garis("rgba(22,24,28,0.95)", 0.0022, [-0.012, 1.598, 0, 1.602, 0.012, 1.598]);
        }
      g.restore();
    }
  }
  const x = new THREE.CanvasTexture(c);
  x.premultiplyAlpha = true;
  x.anisotropy = Math.min(4, ANISOTROPI);
  return x;
}

const KOLOM = KOLOM_RANGKA + 3;
const MUATAN = 112;
const RANGKA = `
attribute vec4 sendi;
attribute float bagian;
uniform sampler2D papan;
vec4 papanKe(int k) { return texelFetch(papan, ivec2(k, int(modelMatrix[3].x + 0.5) + gl_InstanceID), 0); }
mat3x4 rangka() {
  int a = int(sendi.x) * 3;
  mat3x4 m = mat3x4(papanKe(a), papanKe(a + 1), papanKe(a + 2));
  if (sendi.z > 0.004) {
    int b = int(sendi.y) * 3;
    m = m * (1.0 - sendi.z) + mat3x4(papanKe(b), papanKe(b + 1), papanKe(b + 2)) * sendi.z;
  }
  return m;
}
vec3 tapak(float bendera) {
  bool rebah = bendera > 1.5 && bagian > 1.5 && bagian < 2.5;
  return rebah ? vec3(position.xy, mix(position.z, max(position.z, 0.84), smoothstep(0.06, -0.03, position.x))) : position;
}
bool lenyap(float bendera) {
  if (bagian > 5.5 && bagian < 6.5) return bendera > 1.5;
  return bagian > 6.5 && bagian < 8.5 && mod(bendera, 2.0) < 0.5;
}
`;

const POLA = `
float kotakHalus(float x, float lebar, float e) { return smoothstep(-e, e, lebar - abs(fract(x) - 0.5)); }
vec3 bermotif(vec3 w, float motif, vec2 q, float s, vec3 samar) {
  if (motif < 0.5) return w;
  if (motif < 1.5) return mix(w, samar, 0.5 * kotakHalus(q.y / 0.034, 0.13, s / 0.034) * (1.0 - smoothstep(0.012, 0.03, s)));
  if (motif < 2.5) {
    float a = kotakHalus(q.x / 0.05, 0.16, s / 0.05) + kotakHalus(q.y / 0.05, 0.16, s / 0.05);
    return mix(w, samar, 0.38 * a * (1.0 - smoothstep(0.02, 0.05, s)));
  }
  float pudar = 1.0 - smoothstep(0.012, 0.03, s);
  float pola;
  if (motif < 3.5) {
    vec2 k = fract(q / 0.056) - 0.5;
    vec2 a = abs(k);
    float kelopak = length((a - 0.25) * mat2(0.7071, -0.7071, 0.7071, 0.7071) * vec2(1.0, 2.1));
    pola = smoothstep(0.2, 0.17, kelopak) - 0.8 * smoothstep(0.1, 0.07, kelopak) + smoothstep(0.07, 0.05, length(k));
  } else {
    float d = (q.x + q.y) / 0.052;
    float l = (q.x - q.y) / 0.034;
    pola = smoothstep(0.1, 0.16, abs(fract(d + 0.13 * sin(6.2832 * l)) - 0.5)) * (0.55 + 0.45 * step(0.5, fract(l)));
  }
  return mix(w, vec3(0.72, 0.52, 0.28), mix(0.38, 0.86 * clamp(pola, 0.0, 1.0), pudar));
}
`;

const lengkapi = (sh: Parameters<THREE.Material["onBeforeCompile"]>[0], seragam: Record<string, THREE.IUniform>, bayang: boolean) => {
  Object.assign(sh.uniforms, seragam);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${RANGKA}`).replace(
    "#include <begin_vertex>",
    `${bayang ? `vec4 sifat = papanKe(${KOLOM_RANGKA});\nmat3x4 kerangka = rangka();\n` : ""}vec3 transformed = lenyap(sifat.w) ? vec3(0.0) : vec4(tapak(sifat.w), 1.0) * kerangka;
transformed.x -= modelMatrix[3].x;`,
  );
};

function bahanOrang(seragam: Record<string, THREE.IUniform>) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    lengkapi(sh, seragam, false);
    sh.vertexShader = sh.vertexShader
      .replace(
        "attribute float bagian;",
        `attribute float bagian;
flat varying vec3 vWarna;
flat varying float vBagian;
flat varying vec4 vRagam;
flat varying vec3 vTerang;
varying vec3 vRest;
varying vec3 vHadap;
varying float vOklusi;
vec3 buka(float w) { return pow(vec3(floor(w / 65536.0), mod(floor(w / 256.0), 256.0), mod(w, 256.0)) / 255.0, vec3(2.2)); }
vec3 pilih(float t, vec3 a, vec3 b, vec3 c, vec3 d) { return t < 0.25 ? a : t < 0.5 ? b : t < 0.75 ? c : d; }`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `vec4 sifat = papanKe(${KOLOM_RANGKA});
vec4 warna = papanKe(${KOLOM_RANGKA + 1});
vec4 ragam = papanKe(${KOLOM_RANGKA + 2});
mat3x4 kerangka = rangka();
vec3 objectNormal = normalize(normal * mat3(kerangka));
vRest = position;
vHadap = normal;
vRagam = ragam;
vTerang = sifat.xyz;
vBagian = bagian;
vOklusi = sendi.w;
float benih = ragam.z;
vec3 rambut = mix(pilih(fract(benih * 7.3), vec3(0.012, 0.009, 0.008), vec3(0.02, 0.013, 0.01), vec3(0.03, 0.017, 0.011), vec3(0.009, 0.009, 0.01)), vec3(0.32, 0.31, 0.3), ragam.w);
vWarna = bagian < 1.5 ? buka(warna.x)
  : bagian < 2.5 ? buka(warna.y)
  : bagian < 3.5 ? buka(warna.z)
  : bagian < 4.5 ? rambut
  : bagian < 5.5 ? pilih(fract(benih * 13.7), vec3(0.02), vec3(0.6), vec3(0.09, 0.045, 0.025), vec3(0.09, 0.1, 0.12))
  : bagian < 6.5 ? pilih(fract(benih * 5.1), vec3(0.022, 0.024, 0.028), vec3(0.03, 0.05, 0.1), vec3(0.16, 0.075, 0.035), vec3(0.09, 0.1, 0.075))
  : bagian < 7.5 ? vec3(0.012)
  : bagian < 8.5 ? vec3(0.32, 0.5, 0.72)
  : buka(warna.w);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
flat varying vec3 vWarna;
flat varying float vBagian;
flat varying vec4 vRagam;
flat varying vec3 vTerang;
varying vec3 vRest;
varying vec3 vHadap;
varying float vOklusi;
uniform sampler2D wajah;
uniform float malam;
uniform vec3 tepi;
${POLA}`,
      )
      .replace(
        "#include <color_fragment>",
        `vec3 hadapRest = normalize(vHadap);
vec2 letakWajah = clamp(vec2(vRest.y / 0.16 + 0.5, (vRest.z - 1.47) / 0.23), 0.004, 0.996);
vec4 raut = texture2D(wajah, vec2(mod(vRagam.x, ${KOTAK_WAJAH.kolom}.0) + letakWajah.x, ${KOTAK_WAJAH.baris}.0 - 1.0 - floor(vRagam.x / ${KOTAK_WAJAH.kolom}.0) + letakWajah.y) / vec2(${KOTAK_WAJAH.kolom}.0, ${KOTAK_WAJAH.baris}.0));
vec2 bidang = abs(hadapRest.x) > 0.62 ? vRest.yz : vRest.xz;
vec3 renggang = fwidth(vRest);
float rapat = max(renggang.x, max(renggang.y, renggang.z));
diffuseColor.rgb = vWarna;
if (vBagian < 1.5) {
  if (vBagian > 0.5) diffuseColor.rgb = mix(vWarna, pow(raut.rgb / max(raut.a, 0.004), vec3(2.2)), raut.a * smoothstep(0.02, 0.3, hadapRest.x));
} else if (vBagian < 2.5) diffuseColor.rgb = bermotif(vWarna, vRagam.y, bidang, rapat, mix(vec3(0.75), vWarna * 0.35, step(0.18, dot(vWarna, vec3(0.333)))));
else if (vBagian > 3.5 && vBagian < 4.5) {
  float helai = atan(vRest.y, vRest.x + 0.02);
  diffuseColor.rgb *= 0.9 + 0.3 * sin(helai * 61.0 + 5.0 * sin(vRest.z * 37.0)) * sin(helai * 23.0 + vRest.z * 50.0) + 0.2 * sin(helai * 131.0);
} else if (vBagian > 4.5 && vBagian < 5.5 && vRest.z < 0.021) diffuseColor.rgb = mix(vec3(0.62), vec3(0.03), step(0.5, fract(vRagam.z * 13.7)) * step(fract(vRagam.z * 13.7), 0.75));`,
      )
      .replace(
        "#include <aomap_fragment>",
        `reflectedLight.directDiffuse *= vTerang.x * mix(1.0, vOklusi, 0.3);
reflectedLight.indirectDiffuse *= vTerang.y * vOklusi;
vec3 normalDunia = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix);
float serong = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
totalEmissiveRadiance += tepi * ((vBagian > 3.5 && vBagian < 4.5 || vBagian > 8.5 ? 0.25 : 0.8) * vTerang.y * vOklusi * serong * serong * serong * (0.35 + 0.65 * saturate(normalDunia.z + 0.5)));
totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * (vTerang.z * vOklusi * (0.34 + 0.4 * saturate(normalDunia.z) + 0.12 * abs(normalDunia.x)));
if (vBagian > 3.5 && vBagian < 6.5)
  totalEmissiveRadiance += directLight.color * vTerang.x * (0.014 * pow(saturate(dot(geometryNormal, normalize(directLight.direction + geometryViewDir))), 14.0));
if (vBagian < 1.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(0.9, 0.25, 0.12) * directLight.color * vTerang.x * (0.05 * saturate(0.35 - dot(geometryNormal, directLight.direction)));
if (vBagian > 7.5 && vBagian < 8.5) totalEmissiveRadiance += vec3(0.55, 0.75, 1.0) * (0.5 + 0.6 * malam);`,
      );
  };
  m.customProgramCacheKey = () => "orang";
  return m;
}

const PIKSEL = [210, 62, 9];
type Badan = THREE.Mesh<THREE.InstancedBufferGeometry>;
type Antrean = { m: Float64Array; kunci: number; sosok: Sosok; raga: Raga; sifat: [number, number, number, number]; pejam: boolean };

export function buatOrang(scene: THREE.Scene) {
  const data = new Float32Array(MUATAN * KOLOM * 4);
  const papan = new THREE.DataTexture(data, KOLOM, MUATAN, THREE.RGBAFormat, THREE.FloatType);
  const seragam = { papan: { value: papan }, wajah: { value: lukisWajah() }, malam: MALAM, tepi: TEPI };
  const bahan = bahanOrang(seragam);
  const dalam = new THREE.MeshDepthMaterial();
  dalam.onBeforeCompile = (sh) => lengkapi(sh, seragam, true);
  dalam.customProgramCacheKey = () => "orang-bayang";
  const badan: (Badan | undefined)[] = [];
  const bayangan: (Badan | undefined)[] = [];
  const bola = new THREE.Sphere(new THREE.Vector3(), 1.1);
  const antrean: Antrean[] = [];
  let n = 0;

  const pasang = (asal: THREE.BufferGeometry, bayang: boolean): Badan => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(asal.index);
    for (const [nama, x] of Object.entries(asal.attributes)) geo.setAttribute(nama, x);
    const mesh: Badan = new THREE.Mesh(geo, bahan);
    Object.assign(mesh, { frustumCulled: false, matrixAutoUpdate: false, castShadow: bayang, receiveShadow: true, customDepthMaterial: dalam, visible: false });
    if (bayang) mesh.layers.set(LAPIS_BAYANG);
    scene.add(mesh);
    return mesh;
  };
  const rakit = (i: number) => {
    const [model, tingkat] = [Math.floor(i / TINGKAT_ORANG), i % TINGKAT_ORANG];
    const asal = rajutOrang(RUPA[model], tingkat);
    badan[i] = pasang(asal, false);
    if (tingkat === TINGKAT_ORANG - 1) bayangan[model] = pasang(asal, true);
  };
  const tampilkan = (mesh: Badan | undefined, awal: number, jumlah: number) => {
    if (!mesh) return;
    mesh.visible = jumlah > 0;
    mesh.geometry.instanceCount = jumlah;
    mesh.matrix.elements[12] = awal;
    mesh.matrixWorldNeedsUpdate = true;
  };

  return {
    rakit,
    mulai() {
      n = 0;
    },
    tingkat(m: THREE.Matrix4, mata: THREE.Vector3, pandang: THREE.Frustum, fokus: number) {
      const e = m.elements;
      bola.center.set(e[12], e[13], e[14] + 0.9);
      if (n >= MUATAN || !pandang.intersectsSphere(bola)) return -1;
      const piksel = (1.7 * fokus) / Math.max(0.1, bola.center.distanceTo(mata));
      return PIKSEL.findIndex((p) => piksel >= p);
    },
    tambah(m: THREE.Matrix4, sosok: Sosok, raga: Raga, tingkat: number, sinar: number, langit: number, lampu: number, bendera: number, pejam: boolean) {
      const x = (antrean[n] ??= { m: new Float64Array(16), kunci: 0, sosok, raga, sifat: [0, 0, 0, 0], pejam });
      n++;
      x.m.set(m.elements);
      Object.assign(x, { kunci: sosok.model * TINGKAT_ORANG + tingkat, sosok, raga, pejam });
      [x.sifat[0], x.sifat[1], x.sifat[2], x.sifat[3]] = [sinar, langit, lampu, bendera];
    },
    selesai() {
      const urut = antrean.slice(0, n).sort((a, b) => a.kunci - b.kunci);
      urut.forEach(({ m, raga, sosok: { warna, ragam }, sifat, pejam }, i) => {
        const o = i * KOLOM * 4;
        rangkai(raga, m, data, o);
        const p = o + KOLOM_RANGKA * 4;
        data.set(sifat, p);
        data.set(warna, p + 4);
        data.set(ragam, p + 8);
        if (pejam) data[p + 8] += 2 * KOTAK_WAJAH.kolom;
      });
      papan.needsUpdate = true;
      let awal = 0;
      for (let model = 0; model < RUPA.length; model++) {
        const awalModel = awal;
        for (let t = 0; t < TINGKAT_ORANG; t++) {
          const i = model * TINGKAT_ORANG + t;
          let akhir = awal;
          while (akhir < n && urut[akhir].kunci === i) akhir++;
          if (akhir > awal && !badan[i]) rakit(i);
          tampilkan(badan[i], awal, akhir - awal);
          awal = akhir;
        }
        tampilkan(bayangan[model], awalModel, awal - awalModel);
      }
    },
  };
}
