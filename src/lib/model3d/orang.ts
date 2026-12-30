import * as THREE from "three";
import { type AsetOrang } from "./asetOrang";
import { LAPIS_BAYANG } from "./cahaya";
import { KOLOM_RANGKA, type Raga, rangkai } from "./pose";
import { MALAM, TEPI } from "./rakit";

const CERAH = ["#e9ecef", "#c3d3e6", "#e6d3d0", "#d9dfd0", "#d8d2c4", "#aab9c9"];
const RAGAM = ["#e4e6e8", "#9fbbd8", "#2b3d5c", "#7c858c", "#86303a", "#5b6b45", "#26292e", "#c9b48c", "#c08a34", "#2f6f73", "#b9828a", "#4a5f8a", "#8fa58b"];
const RESMI = ["#23262c", "#2a344a", "#4b4f56", "#5a4a40", "#6b7078"];
const GELAP = ["#16171b", "#1e2538", "#3a2029", "#213029", "#2c2a33"];
const KERUDUNG = ["#e8dcc9", "#d2a3a6", "#23262b", "#2f3d5c", "#97a98e", "#7a3440", "#9a9da2", "#b08c6e", "#ded0dc", "#c7b299"];
const CELANA = ["#33506f", "#1f2227", "#2a3650", "#54585e", "#8b7a5e", "#46382d", "#5f7890"];
type Rupa = { wanita: boolean; bobot: number; baju: string[]; bawah: string[] };
const RUPA: Rupa[] = [
  { wanita: false, bobot: 9, baju: RAGAM, bawah: CELANA },
  { wanita: true, bobot: 24, baju: RAGAM, bawah: KERUDUNG },
  { wanita: true, bobot: 6, baju: GELAP, bawah: GELAP },
  { wanita: true, bobot: 8, baju: RAGAM, bawah: CELANA },
  { wanita: true, bobot: 7, baju: RAGAM, bawah: CELANA },
  { wanita: true, bobot: 6, baju: RESMI, bawah: RESMI },
  { wanita: false, bobot: 6, baju: CERAH, bawah: CERAH },
  { wanita: false, bobot: 9, baju: RAGAM, bawah: CELANA },
  { wanita: false, bobot: 8, baju: RAGAM, bawah: CELANA },
  { wanita: false, bobot: 9, baju: CERAH, bawah: ["#1f2227", "#2a3650", "#54585e", "#8b7a5e"] },
  { wanita: false, bobot: 6, baju: RESMI, bawah: CELANA },
  { wanita: false, bobot: 5, baju: RAGAM, bawah: CELANA },
];
const JUMLAH_BOBOT = RUPA.reduce((a, x) => a + x.bobot, 0);
const PETUGAS = 9;
const kemas = (hex: string) => parseInt(hex.slice(1), 16);

export type Sosok = { model: number; wanita: boolean; tinggi: number; baju: number; bawah: number; kulit: number };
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
  let undian = a() * JUMLAH_BOBOT;
  const model = RUPA.findIndex((x) => (undian -= x.bobot) < 0);
  const { wanita, baju, bawah } = RUPA[model];
  return {
    model,
    wanita,
    tinggi: (wanita ? 0.92 : 0.935) + 0.07 * (a() - 0.5),
    baju: kemas(ambil(baju, a)),
    bawah: kemas(ambil(bawah, a)),
    kulit: 0.82 + 0.26 * a(),
  };
}
export const SOSOK_PEMAIN: Sosok = { model: 0, wanita: false, tinggi: 0.945, baju: 0xf07f0a, bawah: 0x232c3d, kulit: 1 };
export const sosokPetugas = (benih: number): Sosok => ({ ...sosokAcak(benih), model: PETUGAS, wanita: false, baju: 0xe8ecef, bawah: 0x1d2430 });

const KOLOM = KOLOM_RANGKA + 2;
const MUATAN = 192;
const ACUAN_KAIN = 0.318;
const RANGKA = `
attribute vec4 sendi;
attribute vec4 bobot;
uniform sampler2D papan;
vec4 papanKe(int k) { return texelFetch(papan, ivec2(k, int(modelMatrix[3].x + 0.5) + gl_InstanceID), 0); }
mat3x4 tulang(float b) {
  int k = int(b) * 3;
  return mat3x4(papanKe(k), papanKe(k + 1), papanKe(k + 2));
}
mat3x4 rangka() {
  mat3x4 m = tulang(sendi.x) * bobot.x;
  if (bobot.y > 0.0) m += tulang(sendi.y) * bobot.y;
  if (bobot.z > 0.0) m += tulang(sendi.z) * bobot.z;
  if (bobot.w > 0.0) m += tulang(sendi.w) * bobot.w;
  return m;
}
`;
const lengkapi = (sh: Parameters<THREE.Material["onBeforeCompile"]>[0], seragam: Record<string, THREE.IUniform>, bayang: boolean) => {
  Object.assign(sh.uniforms, seragam);
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", `#include <common>\n${RANGKA}`)
    .replace(
      "#include <begin_vertex>",
      `${bayang ? "mat3x4 kerangka = rangka();\n" : ""}vec3 transformed = vec4(position, 1.0) * kerangka;\ntransformed.x -= modelMatrix[3].x;`,
    );
};

function bahanOrang(seragam: Record<string, THREE.IUniform>) {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (sh) => {
    lengkapi(sh, seragam, false);
    sh.vertexShader = sh.vertexShader
      .replace(
        "attribute vec4 bobot;",
        `attribute vec4 bobot;
flat varying vec3 vBaju;
flat varying vec3 vBawah;
flat varying vec4 vTerang;
flat varying float vPonsel;
varying vec2 vLetak;
vec3 buka(float w) { return pow(vec3(floor(w / 65536.0), mod(floor(w / 256.0), 256.0), mod(w, 256.0)) / 255.0, vec3(2.2)); }`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `mat3x4 kerangka = rangka();
vec3 objectNormal = normalize(normal * mat3(kerangka));
vTerang = papanKe(${KOLOM_RANGKA});
vec4 warna = papanKe(${KOLOM_RANGKA + 1});
vBaju = buka(warna.x);
vBawah = buka(warna.y);
vPonsel = step(23.5, sendi.x);
vLetak = uv;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
flat varying vec3 vBaju;
flat varying vec3 vBawah;
flat varying vec4 vTerang;
flat varying float vPonsel;
varying vec2 vLetak;
uniform sampler2D rupa;
uniform sampler2D topeng;
uniform float malam;
uniform vec3 tepi;`,
      )
      .replace(
        "#include <color_fragment>",
        `vec3 kain = texture2D(topeng, vLetak).rgb;
diffuseColor.rgb = texture2D(rupa, vLetak).rgb;
float lipat = diffuseColor.r / ${ACUAN_KAIN};
diffuseColor.rgb *= mix(1.0, vTerang.w, kain.b);
diffuseColor.rgb = mix(diffuseColor.rgb, vBaju * lipat, kain.r);
diffuseColor.rgb = mix(diffuseColor.rgb, vBawah * lipat, kain.g);
float layar = vPonsel * step(0.00006, vLetak.x);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.012), vec3(0.3, 0.48, 0.7), layar), vPonsel);`,
      )
      .replace(
        "#include <aomap_fragment>",
        `reflectedLight.directDiffuse *= vTerang.x;
reflectedLight.indirectDiffuse *= vTerang.y;
vec3 normalDunia = transformNormalByInverseViewMatrix(geometryNormal, viewMatrix);
float serong = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
totalEmissiveRadiance += tepi * (0.6 * vTerang.y * serong * serong * serong * (0.35 + 0.65 * saturate(normalDunia.z + 0.5)));
totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * (vTerang.z * (0.34 + 0.4 * saturate(normalDunia.z) + 0.12 * abs(normalDunia.x)));
totalEmissiveRadiance += vec3(0.55, 0.75, 1.0) * layar * (0.3 + 0.6 * malam);
float polos = 1.0 - max(kain.r, max(kain.g, kain.b));
totalEmissiveRadiance += directLight.color * vTerang.x * (0.02 * polos * pow(saturate(dot(geometryNormal, normalize(directLight.direction + geometryViewDir))), 12.0));`,
      );
  };
  m.customProgramCacheKey = () => "orang";
  return m;
}

const PIKSEL = [230, 70, 5];
type Badan = THREE.Mesh<THREE.InstancedBufferGeometry>;
type Antrean = { m: Float64Array; jauh: number; kunci: number; sosok: Sosok; raga: Raga; terang: [number, number, number] };

export function buatOrang(scene: THREE.Scene, { badan: bentuk, klip, rupa, topeng }: AsetOrang) {
  const tingkatan = bentuk[0].tingkat.length;
  const data = new Float32Array(MUATAN * KOLOM * 4);
  const papan = new THREE.DataTexture(data, KOLOM, MUATAN, THREE.RGBAFormat, THREE.FloatType);
  const seragam = { papan: { value: papan }, rupa: { value: rupa }, topeng: { value: topeng }, malam: MALAM, tepi: TEPI };
  const bahan = bahanOrang(seragam);
  const dalam = new THREE.MeshDepthMaterial();
  dalam.onBeforeCompile = (sh) => lengkapi(sh, seragam, true);
  dalam.customProgramCacheKey = () => "orang-bayang";
  const bola = new THREE.Sphere(new THREE.Vector3(), 1.1);
  const antrean: Antrean[] = [];
  let n = 0;
  let jauh = 0;

  const pasang = (geo: THREE.InstancedBufferGeometry, bayang: boolean): Badan => {
    const mesh: Badan = new THREE.Mesh(geo, bahan);
    Object.assign(mesh, { frustumCulled: false, matrixAutoUpdate: false, castShadow: bayang, receiveShadow: true, customDepthMaterial: dalam, visible: false });
    if (bayang) mesh.layers.set(LAPIS_BAYANG);
    scene.add(mesh);
    return mesh;
  };
  const badan = bentuk.flatMap(({ tingkat }) => tingkat.map((g) => pasang(g as THREE.InstancedBufferGeometry, false)));
  const bayangan = bentuk.map(({ tingkat }) => {
    const [asal, geo] = [tingkat[tingkatan - 1], new THREE.InstancedBufferGeometry()];
    for (const [nama, x] of Object.entries(asal.attributes)) geo.setAttribute(nama, x);
    geo.setIndex(asal.index);
    return pasang(geo, true);
  });
  const tampilkan = (mesh: Badan, awal: number, jumlah: number) => {
    mesh.visible = jumlah > 0;
    mesh.geometry.instanceCount = jumlah;
    mesh.matrix.elements[12] = awal;
    mesh.matrixWorldNeedsUpdate = true;
  };

  return {
    klip,
    mulai() {
      n = 0;
    },
    tingkat(m: THREE.Matrix4, mata: THREE.Vector3, pandang: THREE.Frustum, fokus: number) {
      const e = m.elements;
      bola.center.set(e[12], e[13], e[14] + 0.9);
      if (!pandang.intersectsSphere(bola)) return -1;
      jauh = bola.center.distanceTo(mata);
      const piksel = (1.7 * fokus) / Math.max(0.1, jauh);
      return PIKSEL.findIndex((p) => piksel >= p);
    },
    tambah(m: THREE.Matrix4, sosok: Sosok, raga: Raga, tingkat: number, sinar: number, langit: number, lampu: number) {
      const x = (antrean[n] ??= { m: new Float64Array(16), jauh, kunci: 0, sosok, raga, terang: [0, 0, 0] });
      n++;
      x.m.set(m.elements);
      Object.assign(x, { jauh, kunci: sosok.model * tingkatan + tingkat, sosok, raga });
      [x.terang[0], x.terang[1], x.terang[2]] = [sinar, langit, lampu];
    },
    selesai(maks = MUATAN) {
      const urut = antrean.slice(0, n);
      if (n > maks) {
        n = maks;
        urut.sort((a, b) => a.jauh - b.jauh).splice(n);
      }
      urut.sort((a, b) => a.kunci - b.kunci);
      urut.forEach(({ m, raga, sosok, terang }, i) => {
        const o = i * KOLOM * 4;
        rangkai(raga, bentuk[sosok.model].ikat, klip, m, data, o);
        const p = o + KOLOM_RANGKA * 4;
        data.set(terang, p);
        data[p + 3] = sosok.kulit;
        data[p + 4] = sosok.baju;
        data[p + 5] = sosok.bawah;
      });
      papan.needsUpdate = true;
      let awal = 0;
      for (let model = 0; model < bentuk.length; model++) {
        const awalModel = awal;
        for (let t = 0; t < tingkatan; t++) {
          const i = model * tingkatan + t;
          let akhir = awal;
          while (akhir < n && urut[akhir].kunci === i) akhir++;
          tampilkan(badan[i], awal, akhir - awal);
          awal = akhir;
        }
        tampilkan(bayangan[model], awalModel, awal - awalModel);
      }
    },
  };
}
