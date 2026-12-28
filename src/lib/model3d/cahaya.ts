import { BAHAN, MALAM, TEPI } from "./rakit";
import { PINTU } from "./interior";
import { bahanStasiun, LAMPU_PERON } from "./stasiun";
import { BAHAN_BERKAS, BAYANGAN, KUAT_BERKAS, SOROT } from "./properti";
import * as THREE from "three";
import { arahCahaya, faktorSenja, faktorSiang, redup } from "@/lib/langit";
import { GPU_LEMAH } from "@/lib/peta/mutu";

// Peta bayangan: 4 sampel miring (masing-masing sudah disaring 2×2 oleh GPU) menggantikan pola acak bawaan three.js,
// jadi tepinya lembut tanpa bintik, dan bayangan memudar di batas jangkauan. Intensitas 0 = tidak disampel sama sekali.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /if \( frustumTest \) \{\s+vec2 texelSize[\s\S]*?\) \* 0\.2;/,
  `if ( frustumTest && shadowIntensity > 0.0 ) {
	vec2 jarakSampel = shadowRadius / shadowMapSize;
	shadow = 0.25 * (
		texture( shadowMap, vec3( shadowCoord.xy + vec2( -0.35, -0.85 ) * jarakSampel, shadowCoord.z ) ) +
		texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.85, -0.35 ) * jarakSampel, shadowCoord.z ) ) +
		texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.35, 0.85 ) * jarakSampel, shadowCoord.z ) ) +
		texture( shadowMap, vec3( shadowCoord.xy + vec2( -0.85, 0.35 ) * jarakSampel, shadowCoord.z ) )
	);
	vec2 keTepi = abs( shadowCoord.xy * 2.0 - 1.0 );
	shadow = mix( shadow, 1.0, smoothstep( 0.86, 1.0, max( keTepi.x, keTepi.y ) ) );`,
);

export const LAPIS_BAYANG = 1; // hanya terlihat oleh kamera bayangan

// Bayangan awan yang berarak di atas peta. Polanya jumlahan sinus dengan frekuensi bulat, jadi berulang tepat tiap
// PERIODE_AWAN meter dan gesernya boleh dibulatkan ke periode itu tanpa terlihat melompat.
const PERIODE_AWAN = 3000;
const AWAN = { value: new THREE.Vector3() }; // geser x, geser y (m), kekuatan
const BAYANG_AWAN = `
varying vec2 vDunia;
varying vec2 vPiring;
uniform vec3 awan;
float bayangAwan() {
  if (awan.z <= 0.0) return 0.0;
  vec2 p = (vDunia + awan.xy) * ${(2 * Math.PI) / PERIODE_AWAN};
  vec2 q = p + 0.35 * vec2(sin(2.0 * p.y + 1.3), sin(3.0 * p.x + 0.4)) + 0.12 * vec2(sin(7.0 * p.y), sin(6.0 * p.x + 2.0));
  float n = sin(2.0 * q.x + 1.0) * sin(3.0 * q.y) + 0.6 * sin(5.0 * q.x - 3.0 * q.y + 0.7) + 0.35 * sin(4.0 * q.x + 9.0 * q.y);
  return awan.z * smoothstep(0.35, 1.05, n) * (1.0 - smoothstep(0.75, 1.0, length(vPiring)));
}
`;

// Langit buatan untuk pantulan di badan kereta: biru di atas, cakrawala terang dengan awan tipis, tanah hangat di bawah.
export function langitPantul() {
  const s = new THREE.Scene();
  s.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: "varying vec3 arah;\nvoid main() {\n  arah = position;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}",
        fragmentShader: `varying vec3 arah;
void main() {
  vec3 d = normalize(arah);
  float awan = 0.5 + 0.5 * sin(d.x * 5.0 + 2.0 * d.y) * sin(d.y * 4.0 - d.x * 3.0 + 1.0);
  vec3 langit = mix(vec3(1.2, 1.25, 1.3), vec3(0.32, 0.56, 0.96), sqrt(max(d.z, 0.0))) + 0.4 * awan * smoothstep(0.04, 0.5, d.z);
  langit += vec3(7.0, 6.2, 5.0) * smoothstep(0.985, 0.998, dot(d, normalize(vec3(0.45, -0.4, 0.8)))); // matahari untuk kilap cat
  vec3 tanah = mix(vec3(0.34, 0.31, 0.28), vec3(0.62, 0.58, 0.52), smoothstep(-0.9, 0.0, d.z));
  gl_FragColor = vec4(mix(tanah, langit, smoothstep(-0.03, 0.03, d.z)), 1.0);
}`,
      }),
    ),
  );
  return s;
}

// Matahari/bulan, langit, bayangan, dan nyala lampu mengikuti jam jadwal.
export function buatCahaya(scene: THREE.Scene, gelap: boolean) {
  const langit = new THREE.HemisphereLight(0xffffff, 0x50555c, 1);
  const matahari = new THREE.DirectionalLight(0xffffff, 1);
  langit.position.set(0, 0, 1); // bawaannya menghadap ke +y, sedangkan atas di adegan ini +z
  scene.add(langit, matahari, matahari.target);
  let temaGelap = gelap;
  const C = (hex: string) => new THREE.Color(hex);
  const SIANG = C("#fff2dd");
  const SENJA = C("#ffab73");
  const BULAN = C("#a9c0ff");
  const LANGIT_SIANG = C("#cfe1ff");
  const LANGIT_SENJA = C("#ffcdb0");
  const LANGIT_MALAM = C("#2d3f62");
  const TANAH_SIANG = C("#8b8577");
  const TANAH_MALAM = C("#171a21");
  const KACA_SIANG = C("#10273d");
  const KACA_MALAM = C("#ffbf66");
  // warna pengali interior gerbong: redup di siang hari, lampu hangat di malam hari
  const DALAM_SIANG = C("#b4bac0");
  const DALAM_MALAM = C("#ffe6c2");
  const LAMPU_MATI = C("#9aa0a6");
  const LAMPU_NYALA = C("#ffe2a8");
  // cahaya tepi (fresnel): biru langit, keemasan saat senja, biru bulan di malam hari
  const TEPI_SIANG = C("#bdd7ff");
  const TEPI_SENJA = C("#ffa266");
  const TEPI_MALAM = C("#6d8fd0");
  const arahMatahari = new THREE.Vector3();

  const { shadow } = matahari;
  matahari.castShadow = true;
  shadow.mapSize.setScalar(!GPU_LEMAH && Math.max(window.innerWidth, window.innerHeight) > 1000 ? 1536 : 1024);
  shadow.camera.up.set(0, 0, 1);
  shadow.camera.layers.enable(LAPIS_BAYANG);
  // MapLibre menyempitkan gl.depthRange untuk layer 3D, jadi kedalaman yang tersimpan di peta bayangan ikut menyempit.
  // Pembandingnya harus diskalakan sama; kalau tidak, semua permukaan membayangi dirinya sendiri.
  const skalaDalam = new THREE.Matrix4();
  const perbarui = shadow.updateMatrices.bind(shadow);
  shadow.updateMatrices = (l) => {
    perbarui(l);
    shadow.matrix.premultiply(skalaDalam);
  };
  // penerima bayangan di atas peta
  const tanah = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.ShadowMaterial({ color: "#101d36", depthWrite: false }));
  tanah.receiveShadow = true;
  tanah.frustumCulled = false;
  tanah.matrixAutoUpdate = false;
  tanah.renderOrder = -1;
  tanah.material.onBeforeCompile = (sh) => {
    sh.uniforms.awan = AWAN;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vDunia;\nvarying vec2 vPiring;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPiring = position.xy;\nvDunia = (modelMatrix * vec4(position, 1.0)).xy;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${BAYANG_AWAN}`)
      .replace("1.0 - getShadowMask()", "max(1.0 - getShadowMask(), bayangAwan())");
  };
  scene.add(tanah);
  const awan = { x: 0, y: 0 };
  // Titik nol adegan pindah sejauh (dx, dy) meter: pola awan ikut digeser supaya tetap di tempatnya.
  const geserAwan = (dx: number, dy: number) => {
    awan.x += dx;
    awan.y += dy;
  };

  // Arahkan peta bayangan ke sekitar (x, y) meter dengan jari-jari pandang tertentu. Pusatnya dibulatkan per teksel dan
  // jari-jarinya per ¼ oktaf, supaya tepi bayangan tidak bergetar saat kamera mengikuti kereta.
  const aturBayangan = (x: number, y: number, jari: number, lebar: number, rentang: number) => {
    const r = 2 ** (Math.ceil(Math.log2(Math.min(1200, jari)) * 4) / 4);
    const tinggi = 14 * lebar; // penghalang tertinggi
    const { x: lx, y: ly, z: lz } = arahMatahari;
    const h = Math.hypot(lx, ly) || 1e-3;
    const { camera: kam, mapSize } = shadow;
    const atas = r * lz + tinggi * h;
    const jauh = r * h + tinggi / lz + 5;
    const teksel = (2 * r) / mapSize.x;
    const sisa = (v: number, t: number) => Math.round(v / t) * t - v;
    // sumbu mendatar kamera bayangan (-ly, lx, 0)/h dan sumbu tegaknya (-lz·lx, -lz·ly, h²)/h
    const ds = sisa((lx * y - ly * x) / h, teksel);
    const du = sisa((-lz * (lx * x + ly * y)) / h, (atas + r * lz) / mapSize.y);
    matahari.target.position.set(x - (ly * ds + lz * lx * du) / h, y + (lx * ds - lz * ly * du) / h, h * du);
    matahari.position.copy(matahari.target.position).addScaledVector(arahMatahari, jauh);
    kam.left = -r;
    kam.right = r;
    kam.bottom = -r * lz;
    kam.top = atas;
    kam.near = 0;
    kam.far = jauh + r * h + 5;
    kam.updateProjectionMatrix();
    shadow.radius = Math.min(2.2, Math.max(1, (0.14 * lebar) / teksel));
    shadow.bias = -0.04 / kam.far;
    skalaDalam.makeScale(1, 1, rentang);
    tanah.matrix.makeScale(r, r, 1).setPosition(x, y, 0.025);
    tanah.matrixWorldNeedsUpdate = true;
  };

  // Mengembalikan f = terangnya siang (mendung ikut meredupkan) dan malam = seberapa lampu menyala. Lampu hanya menyala
  // saat malam atau tema gelap: tema gelap diperlakukan sebagai malam, dan mendung tidak menyalakan apa pun.
  const atur = (menit: number, mendung: number, hemat: boolean, detik: number) => {
    const siang = faktorSiang(menit) * (temaGelap ? 0.08 : 1);
    const malam = 1 - siang;
    const f = siang * redup(mendung);
    const senja = faktorSenja(menit) * (1 - mendung) * (temaGelap ? 0.25 : 1);
    const tema = temaGelap ? 0.85 : 1;
    langit.intensity = 0.55 * tema * (0.4 + 0.6 * f);
    langit.color.copy(LANGIT_MALAM).lerp(LANGIT_SIANG, f).lerp(LANGIT_SENJA, 0.5 * senja);
    langit.groundColor.copy(TANAH_MALAM).lerp(TANAH_SIANG, f);
    matahari.intensity = 3.6 * tema * (0.12 + 0.88 * f) * (1 - 0.45 * mendung);
    matahari.color.copy(BULAN).lerp(SIANG, f).lerp(SENJA, 0.8 * senja);
    arahMatahari.copy(arahCahaya(Math.round(menit * 2) / 2));
    scene.environmentIntensity = tema * (0.22 + 0.78 * f);
    TEPI.value.copy(TEPI_MALAM).lerp(TEPI_SIANG, f).lerp(TEPI_SENJA, 0.75 * senja).multiplyScalar(tema * (0.4 + 0.15 * f + 0.5 * senja));
    const { kaca, ruang, kabin } = BAHAN();
    for (const k of [kaca, bahanStasiun(kaca)] as THREE.MeshStandardMaterial[]) {
      k.emissive.copy(KACA_SIANG).lerp(KACA_MALAM, malam);
      k.emissiveIntensity = 1 - 0.45 * malam;
    }
    MALAM.value = malam;
    for (const k of [kaca, ruang, kabin].map(PINTU) as THREE.MeshStandardMaterial[]) {
      k.emissive.copy(DALAM_SIANG).lerp(DALAM_MALAM, malam);
      k.emissiveIntensity = 1;
    }
    SOROT().mat.opacity = 0.6 * malam;
    SOROT().mat.visible = malam > 0.05;
    KUAT_BERKAS.value = (0.15 + 0.12 * mendung) * malam;
    BAHAN_BERKAS.visible = malam > 0.05 && !hemat;
    // awan cerah berarak; langit yang mendung rata tidak punya bayangan awan
    const lipat = (v: number) => ((v % PERIODE_AWAN) + PERIODE_AWAN) % PERIODE_AWAN;
    AWAN.value.set(lipat(awan.x - 8 * detik), lipat(awan.y - 3.5 * detik), siang * Math.max(0, 0.5 + mendung - 2.2 * mendung * mendung));
    LAMPU_PERON.color.copy(LAMPU_MATI).lerp(LAMPU_NYALA, malam);
    shadow.intensity = hemat ? 0 : 1 - 0.55 * mendung;
    tanah.visible = !hemat;
    tanah.material.opacity = 0.16 + 0.3 * f;
    // teduh di kolong kereta; mode hemat tidak memakai peta bayangan, jadi noda ini juga mewakili bayangan matahari
    BAYANGAN().mat.opacity = hemat ? 0.18 + 0.32 * f : 0.42;
    return { f, malam };
  };
  const aturTema = (g: boolean) => {
    temaGelap = g;
  };
  // peta bayangan milik satu renderer: dibuat ulang bila layer dipasang lagi (ganti gaya peta)
  const lepas = () => {
    shadow.dispose();
    shadow.map = null;
  };
  return { arahMatahari, atur, aturBayangan, aturTema, geserAwan, langit, lepas, matahari, tanah };
}
