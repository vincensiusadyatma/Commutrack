import * as THREE from "three";
import { JARAK_GERBONG } from "@/lib/gerbong";
import { GPU_LEMAH } from "@/lib/peta/mutu";
import type { Permukaan } from "./permukaan";
import { MALAM, type Mat, TEPI, XE } from "./rakit";

// Bahan penampil model. Semua bahan three.js di adegan itu lewat perkaya(), yang menambahkan peta normal dan kekasaran,
// bayangan matahari berpenumbra, cahaya tepi fresnel, dan cahaya lampu malam. Bahan peta tidak tersentuh.
export const SERAGAM = {
  malam: MALAM,
  tepi: TEPI,
  arahTepi: { value: new THREE.Vector3(0, 0, 1) }, // cahaya tepi datang dari belakang benda, relatif terhadap kamera
  ukurBayang: { value: new THREE.Vector3() }, // satuan peta bayangan per meter (x, y), lalu rentang kedalamannya (m)
  bukaPintu: { value: 0 }, // geseran tiap daun pintu (m)
  badan: { value: new THREE.Vector4(1.4, 3.6, 1.95, 2.85) }, // setengah lebar, puncak, jendela bawah, jendela atas
  langitDalam: { value: new THREE.Color() }, // cahaya siang yang masuk lewat jendela
  lampuDalam: { value: new THREE.Color() }, // lampu langit-langit gerbong
  ruangMin: { value: new THREE.Vector3(-9.9, -1.3, 1.15) },
  ruangMaks: { value: new THREE.Vector3(9.9, 1.3, 3.4) },
  probe: { value: new THREE.Vector3(0, 0, 2.5) }, // tempat pantulan isi gerbong diambil
};
export const Y_LAMPU = [0.5, 0.64]; // letak dua baris lampu langit-langit

const f = (v: number) => v.toFixed(4);
// Sampel bayangan: titik-titik cakram Vogel, diputar acak per piksel.
const [CARI, SARING] = GPU_LEMAH ? [6, 12] : [10, 24];
const cakram = (n: number) => Array.from({ length: n }, (_, i) => `vec2(${[Math.cos, Math.sin].map((g) => f(g(i * 2.3999632) * Math.sqrt((i + 0.5) / n)))})`).join(", ");
const UMUM = `
varying vec3 vDunia;
uniform float malam;
uniform vec3 tepi;
uniform vec3 arahTepi;
uniform vec3 ukurBayang;
uniform vec4 badan;
uniform sampler2D petaRinci;
uniform vec4 rinci; // petak per meter, lalu kekuatan normal, kekasaran, dan warnanya
uniform float kuatTepi;
// Petak permukaan diproyeksikan dari sumbu terdekat arah muka segitiganya, jadi geometri tidak perlu uv.
vec2 uvRinci() {
  vec3 n = abs(cross(dFdx(vDunia), dFdy(vDunia)));
  return rinci.x * (n.z > max(n.x, n.y) ? vDunia.xy : n.y > n.x ? vDunia.xz : vDunia.yz);
}
vec3 miringkan(vec3 n, vec2 lereng, vec2 uv) {
  vec3 q0 = dFdx(vViewPosition);
  vec3 q1 = dFdy(vViewPosition);
  vec2 a = dFdx(uv);
  vec2 b = dFdy(uv);
  vec3 p1 = cross(q1, n);
  vec3 p0 = cross(n, q0);
  vec3 T = p1 * a.x + p0 * b.x;
  vec3 B = p1 * a.y + p0 * b.y;
  float besar = max(dot(T, T), dot(B, B));
  return besar == 0.0 ? n : normalize(n - (T * lereng.x + B * lereng.y) * inversesqrt(besar));
}
// Bagian belahan langit yang tertutup pita tak hingga di sepanjang kereta (deretan jendela, lampu, badan kereta), sudah
// dikali kosinus. Rumusnya pasti, jadi halus tanpa sampel. Semua pada penampang (y, z); a dan b tepi pitanya.
float pita(vec2 p, vec2 n, vec2 a, vec2 b) {
  vec2 u = normalize(a - p);
  vec2 v = normalize(b - p);
  float cu = dot(u, n);
  float cv = dot(v, n);
  if (max(cu, cv) <= 0.0) return 0.0;
  float su = n.x * u.y - n.y * u.x;
  float sv = n.x * v.y - n.y * v.x;
  // ujung yang di balik cakrawala permukaan dipotong di sisi yang dilewati pitanya
  float l = length(n) * (u.x * v.y - u.y * v.x > 0.0 ? 1.0 : -1.0);
  if (cu < 0.0) su = -l;
  if (cv < 0.0) sv = l;
  return 0.5 * abs(sv - su);
}
const int CARI = ${CARI};
const int SARING = ${SARING};
const vec2 TITIK_CARI[CARI] = vec2[](${cakram(CARI)});
const vec2 TITIK_SARING[SARING] = vec2[](${cakram(SARING)});
// Bayangan matahari yang makin jauh dari penghalangnya makin kabur (PCSS). Tiap sampel disaring 2x2 supaya tidak berbintik.
float bayangLembut(sampler2D peta, vec2 ukuran, float kuat, float bias, float radius, vec4 c) {
  vec3 p = c.xyz / c.w;
  if (kuat <= 0.0 || any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
  p.z += bias;
  float acak = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  mat2 putar = mat2(cos(acak), sin(acak), -sin(acak), cos(acak));
  float jarak = 0.0;
  float n = 0.0;
  for (int i = 0; i < CARI; i++) {
    float d = textureLod(peta, p.xy + putar * TITIK_CARI[i] * 0.14 * ukurBayang.xy, 0.0).r;
    if (d < p.z) {
      jarak += d;
      n += 1.0;
    }
  }
  if (n < 0.5) return 1.0;
  if (n > float(CARI) - 0.5) return 1.0 - kuat; // teduh penuh
  float lebar = clamp((p.z - jarak / n) * ukurBayang.z * 0.024, 0.014, 0.14);
  float terang = 0.0;
  for (int i = 0; i < SARING; i++) {
    vec2 q = (p.xy + putar * TITIK_SARING[i] * lebar * ukurBayang.xy) * ukuran - 0.5;
    ivec2 k = ivec2(floor(q));
    vec2 s = fract(q);
    vec4 t = step(p.z, vec4(texelFetch(peta, k, 0).r, texelFetch(peta, k + ivec2(1, 0), 0).r, texelFetch(peta, k + ivec2(0, 1), 0).r, texelFetch(peta, k + ivec2(1, 1), 0).r));
    terang += mix(mix(t.x, t.y, s.x), mix(t.z, t.w, s.x), s.y);
  }
  vec2 e = abs(p.xy * 2.0 - 1.0);
  return mix(1.0, terang / float(SARING), kuat * (1.0 - smoothstep(0.88, 1.0, max(e.x, e.y))));
}
`;

const LUAR = `
// sepanjang rangkaian: 1 di samping gerbong, 0 di depan dan di belakangnya
float sepanjang(float x) { return smoothstep(${f(-2 * JARAK_GERBONG - XE - 1.5)}, ${f(-2 * JARAK_GERBONG - XE + 1)}, x) * smoothstep(${f(XE + 1.2)}, ${f(XE - 1.4)}, x); }
// langit yang tertutup badan kereta, untuk tanah dan rel di sekitarnya
float tertutupKereta(vec3 p, vec3 n) {
  if (p.z > 0.9) return 0.0;
  float s = p.y < 0.0 ? -1.0 : 1.0;
  float y = s * p.y;
  return sepanjang(p.x) * pita(vec2(y, p.z), vec2(s * n.y, n.z), vec2(-badan.x, 0.92), vec2(badan.x, y < badan.x ? 0.92 : badan.y));
}
// lampu depan dan cahaya hangat dari deretan jendela, dalam satuan pancaran permukaan putih
vec3 cahayaLampu(vec3 p, vec3 n) {
  float s = p.y < 0.0 ? -1.0 : 1.0;
  float y = s * p.y;
  vec3 w = vec3(0.0);
  if (y > badan.x + 0.02) {
    // pola jendela dan pilar masih terbaca di dekat kereta, lalu melebur
    float pola = mix(0.45 + 0.55 * smoothstep(0.1, 0.35, abs(fract(p.x / 1.62) - 0.5)), 0.85, smoothstep(1.6, 4.5, y));
    w += vec3(1.0, 0.8, 0.55) * 7.0 * pola * sepanjang(p.x) * pita(vec2(y, p.z), vec2(s * n.y, n.z), vec2(badan.x, badan.z), vec2(badan.x, badan.w));
  }
  for (int i = -1; i <= 1; i += 2) {
    vec3 d = vec3(${f(XE + 0.2)}, float(i) * 0.85, 1.6) - p;
    float r2 = dot(d, d);
    d *= inversesqrt(r2);
    w += vec3(1.0, 0.93, 0.8) * 170.0 * smoothstep(0.955, 0.998, dot(-d, vec3(0.99875, 0.0, -0.05))) * (0.07 + 0.55 * max(dot(n, d), 0.0)) / (r2 + 2.0);
  }
  return w;
}
`;
const DALAM = `
uniform vec3 langitDalam;
uniform vec3 lampuDalam;
uniform vec3 ruangMin;
uniform vec3 ruangMaks;
uniform vec3 probe;
vec3 diGerbong(vec3 p) { return vec3(p.x + ${f(JARAK_GERBONG)} * floor(0.5 - p.x / ${f(JARAK_GERBONG)}), p.yz); }
// jendela kedua sisi dan dua baris lampu, dalam satuan pancaran permukaan putih
vec3 cahayaGerbong(vec3 p, vec3 n) {
  // bidang kacanya di kulit luar, sedikit di belakang dinding, supaya dinding di antara jendela tidak ikut dianggap kaca
  float k = badan.x - 0.015;
  float siang = pita(p.yz, n.yz, vec2(k, badan.z), vec2(k, badan.w)) + pita(p.yz, n.yz, vec2(-k, badan.z), vec2(-k, badan.w));
  float l = p.z < ruangMaks.z - 0.03 ? pita(p.yz, n.yz, vec2(${f(Y_LAMPU[0])}, ruangMaks.z), vec2(${f(Y_LAMPU[1])}, ruangMaks.z)) + pita(p.yz, n.yz, vec2(${f(-Y_LAMPU[1])}, ruangMaks.z), vec2(${f(-Y_LAMPU[0])}, ruangMaks.z)) : 0.0;
  return langitDalam * siang + lampuDalam * l;
}
// pantulan isi gerbong diambil dari satu titik, jadi arahnya diluruskan ke dinding kotak ruangannya
vec3 sejajar(vec3 r) {
  vec3 p = clamp(diGerbong(vDunia), ruangMin + 0.02, ruangMaks - 0.02);
  vec3 t = max((ruangMaks - p) / r, (ruangMin - p) / r);
  return p + r * min(min(t.x, t.y), t.z) - probe;
}
`;

// Permukaan yang membelakangi matahari tidak perlu membaca peta bayangan.
const BAYANGAN = THREE.ShaderChunk.lights_fragment_begin.replace("getShadow( directionalShadowMap[ i ]", "dot(geometryNormal, directLight.direction) <= 0.0 ? 0.0 : bayangLembut( directionalShadowMap[ i ]");

type Opsi = {
  peta: THREE.Texture; // salah satu petak permukaan
  ulang: number; // petak per meter
  lekuk?: number; // kekuatan peta normal
  kasar?: number; // kekuatan peta kekasaran
  rona?: number; // kekuatan terang-gelap warna
  hanyaLogam?: boolean; // petak itu hanya di bagian yang berlogam; catnya tetap licin
  dalam?: boolean; // isi gerbong: diterangi jendela dan lampunya sendiri, bukan langit
  geser?: boolean; // ikut daun pintu
  teduh?: string; // GLSL: oklusi ambien di vDunia
  sesudahWarna?: string; // GLSL: mengubah diffuseColor, roughnessFactor, atau metalnessFactor
  menyala?: string; // GLSL: pengali emissiveMap
  kaca?: number; // kepekatan kaca tembus pandang; pantulannya tidak ikut tembus
  tepian?: number; // kekuatan cahaya tepi
};
export type PetaPermukaan = Record<Permukaan, THREE.Texture>;

export function perkaya<T extends THREE.MeshStandardMaterial>(m: T, o: Opsi): T {
  const { lekuk = 1, kasar = 1, rona = 1, dalam = false, geser = false, teduh = "1.0", sesudahWarna = "", menyala = "", kaca = 0, tepian = 1, hanyaLogam = false } = o;
  m.userData.dalam = dalam;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SERAGAM, { petaRinci: { value: o.peta }, rinci: { value: new THREE.Vector4(o.ulang, lekuk, kasar, rona) }, kuatTepi: { value: tepian } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vDunia;\n${geser ? "attribute float geser;\nuniform float bukaPintu;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${geser ? "transformed.x += geser * bukaPintu;" : ""}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
vec4 titikDunia = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  titikDunia = instanceMatrix * titikDunia;
#endif
vDunia = (modelMatrix * titikDunia).xyz;`,
      );
    let fs = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${UMUM}`)
      .replace("#include <fog_pars_fragment>", `#include <fog_pars_fragment>\n${dalam ? "" : LUAR}`)
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
vec2 uvR = uvRinci();
vec4 rinciW = texture2D(petaRinci, uvR);
${hanyaLogam ? "rinciW = mix(vec4(0.5), rinciW, metalnessFactor);" : ""}
roughnessFactor = clamp(roughnessFactor * mix(1.0, 2.0 * rinciW.b, rinci.z), 0.03, 1.0);
diffuseColor.rgb *= mix(1.0, 2.0 * rinciW.a, rinci.w);
${sesudahWarna}`,
      )
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${menyala ? `totalEmissiveRadiance *= ${menyala};` : ""}`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = miringkan(normal, (rinciW.rg * 2.0 - 1.0) * rinci.y, uvR);")
      .replace("#include <lights_fragment_begin>", BAYANGAN)
      .replace(
        "#include <lights_fragment_maps>",
        `#include <lights_fragment_maps>
vec3 normalDunia = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix);
${dalam ? "irradiance += PI * cahayaGerbong(vDunia, normalDunia);" : "if (malam > 0.01) irradiance += PI * malam * cahayaLampu(vDunia, normalDunia);"}`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
{
  float oklusi = ${teduh};
  reflectedLight.indirectDiffuse *= oklusi;
  reflectedLight.indirectSpecular *= oklusi;
  ${
    dalam
      ? ""
      : `// cahaya tepi fresnel
  float serong = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
  totalEmissiveRadiance += tepi * (kuatTepi * oklusi * serong * serong * serong * smoothstep(-0.35, 0.85, dot(normalDunia, arahTepi)));`
  }
}`,
      );
    if (dalam) fs = fs.replace("#include <envmap_physical_pars_fragment>", DALAM + THREE.ShaderChunk.envmap_physical_pars_fragment.replace("envMapRotation * reflectVec", "sejajar(reflectVec)"));
    if (kaca)
      fs = fs.replace(
        "#include <opaque_fragment>",
        `float pantul = F_Schlick(0.04, 1.0, saturate(dot(geometryNormal, geometryViewDir)));
gl_FragColor = vec4(outgoingLight, min(1.0, ${f(kaca)} + pantul));`,
      );
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => ["pamer", +dalam, +geser, +hanyaLogam, teduh, sesudahWarna, menyala, kaca].join("|");
  if (kaca) {
    // warna keluarannya sudah dikali kepekatan, jadi pantulan menumpuk penuh di atas pemandangan di baliknya
    Object.assign(m, { transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  }
  return m;
}

// Daun dan rumput: lembar tipis bertumpuk-tumpuk, jadi pencahayaannya semurah mungkin. Normalnya tidak dibalik di sisi
// belakang, dan matahari di baliknya menembus.
export function perkayaDaun(m: THREE.MeshLambertMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 1.1, 0.45) * directLight.color * (0.13 * saturate(0.35 - dot(geometryNormal, directLight.direction)));");
  };
  m.customProgramCacheKey = () => "daun";
  return m;
}

// Bahan peta bayangan rangkaian: daun pintunya ikut bergeser.
export const bahanBayangan = () => {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.bukaPintu = SERAGAM.bukaPintu;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float geser;\nuniform float bukaPintu;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += geser * bukaPintu;");
  };
  return m;
};

// Semua bahan rangkaian, dipasangkan dengan nama bahan di Rakit. gambar: lembar gambar isi gerbong tipe yang dibuka.
export function bahanKereta(peta: PetaPermukaan, gambar: THREE.Texture) {
  const buat = (p: THREE.MeshStandardMaterialParameters, o: Omit<Opsi, "geser">) => perkaya(new THREE.MeshStandardMaterial({ vertexColors: true, ...p }), { geser: true, ...o });
  const dalam = (p: THREE.MeshStandardMaterialParameters, o: Omit<Opsi, "geser">) => buat({ fog: false, ...p }, { dalam: true, ...o });
  const teduh = "mix(0.45, 1.0, smoothstep(0.3, 1.9, vDunia.z))";
  const kaca = buat({ vertexColors: false, color: "#0b1114", roughness: 0.03 }, { peta: peta.cat, ulang: 0.4, lekuk: 0.08, kasar: 0, rona: 0, kaca: 0.24, tepian: 0 });
  return {
    baja: buat({ metalness: 0.55, roughness: 0.46 }, { peta: peta.sikat, ulang: 1.5, lekuk: 0.7, teduh, tepian: 1.6 }),
    cat: buat({ roughness: 0.4 }, { peta: peta.cat, ulang: 1.4, lekuk: 0.55, teduh, tepian: 1.6 }),
    kaca,
    kabin: kaca,
    tutup: new THREE.MeshBasicMaterial({ vertexColors: true }),
    panel: dalam({ roughness: 0.44 }, { peta: peta.plastik, ulang: 3.4, lekuk: 0.45 }),
    licin: dalam({ roughness: 0.2 }, { peta: peta.plastik, ulang: 3, lekuk: 0.12 }),
    kain: dalam({ roughness: 0.95 }, { peta: peta.kain, ulang: 2.6, lekuk: 1.2 }),
    // logam memantulkan ruangan di depannya, jadi oklusi yang terpanggang di warnanya cukup separuh
    pipa: dalam({ metalness: 1, roughness: 0.19 }, { peta: peta.sikat, ulang: 2.2, lekuk: 0.35, rona: 0.3, sesudahWarna: "diffuseColor.rgb = sqrt(max(diffuseColor.rgb, 0.0));" }),
    alas: dalam({ roughness: 0.34 }, { peta: peta.vinil, ulang: 0.9, lekuk: 0.8 }),
    sekat: dalam({ vertexColors: false, color: "#0c1416", roughness: 0.04 }, { peta: peta.cat, ulang: 0.5, lekuk: 0.05, kasar: 0, rona: 0, kaca: 0.05 }),
    gambar: dalam({ map: gambar, roughness: 0.3 }, { peta: peta.plastik, ulang: 2, lekuk: 0.3, rona: 0 }),
    lampu: new THREE.MeshBasicMaterial({ fog: false }),
    layar: new THREE.MeshBasicMaterial({ map: gambar, fog: false, color: new THREE.Color(1.5, 1.5, 1.5) }),
  } satisfies Partial<Record<Mat, THREE.Material>>;
}
// Lukisan sisi dan muka kereta sudah punya peta normal dan kekasarannya sendiri; di sini ditambah serat baja sikat.
export const olahStiker = (peta: PetaPermukaan) => (m: THREE.MeshPhysicalMaterial) => {
  m.emissiveIntensity = 7;
  // muka kereta juga terlihat dari dalam kabin, sebagai pilar dan bingkai kaca yang gelap
  const muka = m.emissiveMap !== null;
  // satu lulusan supaya gl_FrontFacing tetap benar; kedalamannya ditulis supaya debu di luar tidak tampak menembusnya
  if (muka) Object.assign(m, { side: THREE.DoubleSide, forceSinglePass: true, depthWrite: true, alphaTest: 0.3 });
  perkaya(m, {
    peta: peta.sikat,
    ulang: 1.5,
    lekuk: 0.45,
    kasar: 0.7,
    rona: 0.55,
    hanyaLogam: true,
    teduh: "mix(0.55, 1.0, smoothstep(0.6, 2.1, vDunia.z))",
    tepian: 1.6,
    sesudahWarna: muka ? "if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.03);" : "",
    // papan LED tetap terbaca di siang hari; lampu depan dan belakang baru menyala saat gelap
    menyala: muka ? "(gl_FrontFacing ? 0.05 + 0.95 * malam : 0.0)" : "",
  });
};
