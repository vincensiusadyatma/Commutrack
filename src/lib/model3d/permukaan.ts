import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { ANISOTROPI } from "./rakit";

// Peta permukaan berulang untuk penampil model, dihitung sekali di GPU dari rumus tinggi: tanpa berkas gambar dan tanpa
// melukis kanvas. Satu petak RGBA memuat semuanya: RG peta normal, B peta kekasaran, A terang-gelap warna.
const DASAR = `varying vec2 vUv;
vec3 acak(vec2 p, vec2 per) {
  // +0,5: pembagian yang meleset sedikit tidak boleh menggeser petak ke nomor sebelahnya
  uvec3 v = uvec3(uvec2(ivec2(mod(p + 0.5, per))), 17u) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.0;
}
float derau(vec2 p, vec2 per) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acak(i, per).x, acak(i + vec2(1.0, 0.0), per).x, f.x), mix(acak(i + vec2(0.0, 1.0), per).x, acak(i + 1.0, per).x, f.x), f.y);
}
// jumlahan derau, 0..1; n = banyaknya gelombang terbesar per petak
float awan(vec2 u, vec2 n) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * derau(u * n, n);
    n *= 2.0;
    a *= 0.5;
  }
  return s;
}
float awan(vec2 u, float n) { return awan(u, vec2(n)); }
mat2 putar(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
// Pecahan batu bersudut yang saling menindih: x = tinggi, y = nomor acak batunya
vec2 batu(vec2 u, float n, float lapis) {
  vec2 p = u * n;
  vec2 c0 = floor(p);
  vec2 h = vec2(0.0);
  for (int k = 0; k < 9; k++) {
    vec2 c = c0 + vec2(float(k % 3), float(k / 3)) - 1.0;
    vec3 r = acak(c + lapis, vec2(n));
    vec3 s = acak(c + lapis + 31.0, vec2(n));
    vec2 q = putar(6.28 * r.z) * (p - c - 0.2 - 0.6 * r.xy);
    // segi lima tak beraturan dengan puncak miring dan tiga sisi pecahan
    float d = max(max(abs(q.x) * (0.9 + 0.5 * s.x), 0.8 * q.y + 0.35 * abs(q.x)), max(-q.y, 0.7 * abs(q.x) - 0.75 * q.y)) / (0.42 + 0.26 * s.y);
    if (d > 1.0) continue;
    float t = min(0.72 + 0.28 * s.z + 0.7 * dot(q, r.xy - 0.5), min(2.6 * (1.0 - d), 0.95 - 1.1 * q.x * (s.x - 0.35))) * (0.55 + 0.45 * r.y);
    if (t > h.x) h = vec2(t, s.z);
  }
  return h;
}
`;

// [ukuran petak (piksel), rumus]: permukaan(u) mengembalikan (tinggi dalam satuan lebar petak, kekasaran, terang)
const RESEP = {
  // cat logam tebal: kulit jeruk halus, debu, dan goresan
  cat: [512, `float debu = awan(u + 0.31, 3.0); float gores = smoothstep(0.985, 1.0, derau(u * vec2(7.0, 230.0), vec2(7.0, 230.0)));
  return vec3(0.0016 * awan(u, 48.0) + 0.004 * debu - 0.0012 * gores, 0.36 + 0.42 * debu, 0.42 + 0.16 * debu + 0.1 * gores);`],
  // baja sikat: goresan rapat searah u
  sikat: [512, `float s = awan(u, vec2(3.0, 150.0)); float noda = awan(u + 0.17, 4.0);
  return vec3(0.0011 * s, 0.34 + 0.3 * s + 0.16 * noda, 0.43 + 0.1 * s + 0.05 * noda);`],
  // kain beludru kursi: anyaman benang dengan motif kecil
  kain: [512, `vec2 b = u * 64.0; vec2 f = abs(fract(b) - 0.5); float benang = mix(1.0 - 2.0 * f.x, 1.0 - 2.0 * f.y, mod(floor(b.x) + floor(b.y), 2.0)); float bulu = awan(u, 40.0);
  vec2 m = abs(fract(u * 8.0 + vec2(0.5 * mod(floor(u.y * 8.0), 2.0), 0.0)) - 0.5); float motif = smoothstep(0.2, 0.17, m.x + m.y) - smoothstep(0.1, 0.07, m.x + m.y);
  return vec3(0.0035 * benang + 0.004 * bulu, 0.82 + 0.15 * bulu, 0.36 + 0.09 * benang + 0.1 * bulu + 0.1 * motif);`],
  // vinil lantai: butir halus dan bekas dipel
  vinil: [512, `float pel = awan(u, vec2(2.0, 9.0)); vec2 butir = batu(u, 110.0, 3.0); float bintik = smoothstep(0.35, 0.4, butir.x);
  return vec3(0.0009 * awan(u, 70.0) + 0.0006 * pel, 0.3 + 0.34 * pel, 0.4 + 0.1 * pel + bintik * 0.32 * (butir.y - 0.42));`],
  // laminasi dinding: kulit jeruk sangat halus
  plastik: [256, `float k = awan(u, 40.0); return vec3(0.0022 * k, 0.42 + 0.14 * k, 0.49 + 0.02 * k);`],
  // beton: pori dan noda
  beton: [512, `float n = awan(u, 6.0); vec2 pori = batu(u, 60.0, 7.0); float lubang = step(0.86, pori.y) * smoothstep(0.1, 0.4, pori.x); float noda = awan(u + 0.4, 2.0);
  return vec3(0.01 * n + 0.004 * awan(u, 60.0) - 0.005 * lubang, 0.72 + 0.24 * n, 0.3 + 0.3 * n + 0.16 * noda - 0.18 * lubang);`],
  // besi berkarat
  karat: [512, `float n = awan(u, 14.0); float k = awan(u + 0.23, 60.0); return vec3(0.007 * n + 0.004 * k, 0.6 + 0.36 * n, 0.24 + 0.36 * n + 0.14 * k);`],
  // balas: batu pecah bertumpuk tiga lapis
  balas: [1024, `vec2 a = batu(u, 15.0, 0.0); vec2 b = batu(u, 21.0, 5.0); vec2 c = batu(u, 34.0, 9.0); a.x *= 0.05; b.x *= 0.037; c.x *= 0.02;
  vec2 h = a.x > b.x ? a : b; h = h.x > c.x ? h : c; float kasar = awan(u, 100.0);
  return vec3(h.x + 0.0022 * kasar, 0.74 + 0.2 * kasar, (0.1 + 0.42 * smoothstep(0.003, 0.03, h.x)) * (0.66 + 0.6 * h.y) + 0.1 * (kasar - 0.5));`],
  // rumput pendek: helai acak bertumpuk di atas tanah; kekasarannya diganti noda besar untuk bercak kering dan gundul
  rumput: [1024, `float h = 0.0; float w = 0.0;
  for (int i = 0; i < 12; i++) {
    float g = float(i); vec2 q = u * 46.0 + vec2(g * 7.0, g * 3.0) + 0.37 * g; vec2 c = floor(q); vec3 r = acak(c + g * 13.0, vec2(46.0));
    vec2 f = putar(6.28 * r.z) * (fract(q) - 0.5 - 0.4 * (r.xy - 0.5)); float helai = smoothstep(0.08, 0.0, abs(f.x + 0.5 * f.y * f.y)) * smoothstep(0.5, 0.3, abs(f.y));
    float t = helai * (0.35 + 0.65 * r.x) * (0.55 + 0.04 * g); if (t > h) { h = t; w = r.y; }
  }
  float tanah = awan(u, 9.0); return vec3(0.011 * h + 0.004 * tanah, smoothstep(0.25, 0.72, awan(u + 0.6, 4.0)), 0.2 + 0.34 * h + 0.14 * w * step(0.01, h) + 0.1 * tanah);`],
  // kulit kayu: alur tegak yang pecah
  kayu: [512, `float r = abs(2.0 * awan(u, vec2(22.0, 5.0)) - 1.0); return vec3(0.03 * r, 0.85, 0.2 + 0.6 * r);`],
} satisfies Record<string, [number, string]>;
export type Permukaan = keyof typeof RESEP;

// Satu petak per jeda, supaya layar persiapan sempat diperbarui. onMaju: 0..1.
export async function panggangPermukaan(renderer: THREE.WebGLRenderer, onMaju: (maju: number) => void) {
  const layar = new FullScreenQuad();
  const bahan = (fragmentShader: string) =>
    new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: "varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}", fragmentShader, depthTest: false, depthWrite: false });
  // Tingginya disimpan dulu, lalu normalnya dihitung dari selisih tetangga: tiap rumus cukup dihitung sekali per piksel.
  const normal = bahan(`uniform sampler2D t;
void main() {
  ivec2 n = textureSize(t, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
#define T(x, y) texelFetch(t, (p + ivec2(x, y) + n) % n, 0).r
  vec2 lereng = vec2(T(-1, 0) - T(1, 0), T(0, -1) - T(0, 1)) * 0.5 * float(n.x);
  gl_FragColor = vec4(0.5 + 0.5 * normalize(vec3(lereng, 1.0)).xy, texelFetch(t, p, 0).gb);
}`);
  const daftar = (Object.entries(RESEP) as [Permukaan, [number, string]][]).map(([nama, [ukuran, rumus]]) => ({
    nama,
    ukuran,
    rumus: bahan(`${DASAR}\nvec3 permukaan(vec2 u) {\n  ${rumus}\n}\nvoid main() {\n  gl_FragColor = vec4(permukaan(vUv), 1.0);\n}`),
  }));
  const adegan = new THREE.Scene();
  const segi = new THREE.PlaneGeometry(2, 2);
  adegan.add(...[normal, ...daftar.map((d) => d.rumus)].map((m) => new THREE.Mesh(segi, m)));
  const type = renderer.extensions.has("EXT_color_buffer_float") ? THREE.FloatType : THREE.HalfFloatType;
  const tinggi = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  renderer.setRenderTarget(tinggi);
  await renderer.compileAsync(adegan, new THREE.Camera()); // semua rumus dikompilasi driver bersamaan di latar belakang

  const lukis = (m: THREE.ShaderMaterial, ke: THREE.WebGLRenderTarget) => {
    layar.material = m;
    renderer.setRenderTarget(ke);
    layar.render(renderer);
  };
  const sasaran: THREE.WebGLRenderTarget[] = [];
  for (const { ukuran, rumus } of daftar) {
    const hasil = new THREE.WebGLRenderTarget(ukuran, ukuran, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: ANISOTROPI });
    tinggi.setSize(ukuran, ukuran);
    lukis(rumus, tinggi);
    normal.uniforms.t.value = tinggi.texture;
    lukis(normal, hasil);
    rumus.dispose();
    onMaju(sasaran.push(hasil) / daftar.length);
    await new Promise((r) => setTimeout(r));
  }
  renderer.setRenderTarget(null);
  for (const x of [normal, tinggi, segi, layar]) x.dispose();
  return {
    peta: Object.fromEntries(daftar.map(({ nama }, i) => [nama, sasaran[i].texture])) as Record<Permukaan, THREE.Texture>,
    buang: () => sasaran.forEach((t) => t.dispose()),
  };
}
