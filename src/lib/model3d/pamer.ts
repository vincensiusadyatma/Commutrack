import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { KRL, PANJANG, type JenisGerbong, type KunciGaya } from "@/lib/gerbong";
import { langitPada } from "@/lib/langit";
import { GPU_LEMAH } from "@/lib/peta/mutu";
import { buatCahaya, langitPantul, LAPIS_BAYANG } from "./cahaya";
import { HEMAT } from "./interior";
import { BAHAN_BAYANG, rakitGerbong } from "./kereta";
import { PROFIL } from "./profil";
import { BAHAN_BERKAS, BAHAN_POHON, BERKAS_KERETA, DETIK, POHON, SOROT, TIANG, TINGGI_KAWAT } from "./properti";
import { ANISOTROPI, instans, Rakit, type V3, XE } from "./rakit";
import { buangBahan, SKALA_PETA } from "./stiker";

// Penampil satu rangkaian kereta dari dekat: model yang sama dengan di peta, tetapi dengan tekstur lebih tajam, kamera
// orbit, dan pascaproses (oklusi ambien layar, pendar lampu, gradasi warna) yang tidak mungkin dipasang di kanvas peta.
const SKALA = SKALA_PETA * 2;
const JARAK_GERBONG = PANJANG + 1.2;
const SIANG = 8.25 * 60; // menit; matahari pagi menerangi muka dan sisi kereta
const MALAM = 19.5 * 60;
const MS_LAMBAT = 26;
const PIKSEL_MAKS = GPU_LEMAH ? 1_100_000 : 2_600_000; // lebih dari ini sampel ganda dan pascaprosesnya terlalu berat

// [letak kamera, titik yang dilihat] dalam meter; gerbong depan berpusat di x = 0 dan menghadap +x.
const SUDUT = {
  luar: [[17, -13, 5], [0, 0, 1.9]],
  muka: [[XE + 8, -1.8, 2.5], [XE - 1, 0, 2.15]],
  samping: [[0, -17, 2.8], [0, 0, 2]],
  jendela: [[1.7, -4.3, 2.5], [-0.7, 0.8, 2.1]],
  kabin: [[XE + 2.7, -1.2, 2.8], [XE - 2, 0.35, 2.3]],
  atap: [[XE + 3, -8.5, 11], [-3, 0, 3]],
  roda: [[XE - 0.4, -4.4, 0.8], [XE - 3.1, 0, 0.7]],
} satisfies Record<string, [V3, V3]>;
export type SudutKamera = keyof typeof SUDUT;

const LAYAR = "varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}";
const lulusan = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: LAYAR, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, depthTest: false, depthWrite: false });

// Tekstur butiran (rumput, kerikil) yang diulang.
function butiran(dasar: string, warna: string[], banyak: number, besar: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = dasar;
  g.fillRect(0, 0, 512, 512);
  let a = 7;
  const acak = () => (a = (a * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < banyak; i++) {
    const r = besar * (0.4 + acak());
    g.fillStyle = warna[Math.floor(acak() * warna.length)];
    g.beginPath();
    g.ellipse(acak() * 512, acak() * 512, r, r * (0.45 + 0.5 * acak()), acak() * Math.PI, 0, 2 * Math.PI);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISOTROPI;
  return t;
}

// Rel, bantalan, balas, tanah, pohon, dan tiang listrik di sekitar kereta.
function buatLatar(scene: THREE.Scene) {
  const buang: { dispose(): void }[] = [];
  const pasang = <T extends THREE.Object3D>(o: T, jatuh = true) => {
    o.castShadow = jatuh;
    o.receiveShadow = true;
    scene.add(o);
    return o;
  };
  const [X0, X1] = [-90, 60];
  const rumput = butiran("#7f8f57", ["#6d7f49", "#93a266", "#a7a874", "#5f7241", "#b3a97c"], 9000, 3);
  rumput.repeat.set(46, 46);
  const tanah = pasang(new THREE.Mesh(new THREE.CircleGeometry(170, 64), new THREE.MeshStandardMaterial({ map: rumput, roughness: 1 })), false);
  tanah.position.z = -0.75;

  const kerikil = butiran("#857d74", ["#a39b91", "#6f675f", "#bdb5aa", "#5a534d", "#938574"], 5200, 9);
  const bahanBalas = new THREE.MeshStandardMaterial({ map: kerikil, bumpMap: kerikil, bumpScale: 2.4, roughness: 0.95 });
  const pos: number[] = [];
  const uv: number[] = [];
  for (const [[y0, z0], [y1, z1]] of [[[-3.1, -0.74], [-1.75, -0.2]], [[-1.75, -0.2], [1.75, -0.2]], [[1.75, -0.2], [3.1, -0.74]]])
    for (const [x, y, z] of [[X0, y0, z0], [X1, y0, z0], [X1, y1, z1], [X0, y0, z0], [X1, y1, z1], [X0, y1, z1]]) {
      pos.push(x, y, z);
      uv.push(x / 2.2, y / 2.2);
    }
  const balas = new THREE.BufferGeometry();
  balas.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  balas.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  balas.computeVertexNormals();
  pasang(new THREE.Mesh(balas, bahanBalas), false);

  const n = Math.floor((X1 - X0) / 0.6);
  const bantalan = pasang(instans(new THREE.BoxGeometry(0.24, 2.1, 0.2), new THREE.MeshStandardMaterial({ color: "#a8a297", roughness: 0.9 }), n));
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) bantalan.setMatrixAt(i, m.makeTranslation(X0 + i * 0.6, 0, -0.27));
  bantalan.count = n;
  bantalan.visible = true;

  const rel = new Rakit();
  for (const s of [-1, 1]) {
    const y = s * 0.735;
    rel.prisma(["cat", "#6e4c39"], X0, X1, [[y - 0.065, -0.17], [y + 0.065, -0.17], [y + 0.065, -0.15], [y - 0.065, -0.15]]);
    rel.prisma(["cat", "#7a5642"], X0, X1, [[y - 0.012, -0.15], [y + 0.012, -0.15], [y + 0.012, -0.04], [y - 0.012, -0.04]]);
    rel.prisma(["baja", "#c9ced3"], X0, X1, [[y - 0.034, -0.045], [y + 0.034, -0.045], [y + 0.034, -0.004], [y - 0.034, -0.004]]);
  }
  for (const { geo, mat } of rel.bagian()) {
    pasang(new THREE.Mesh(geo, mat));
    buang.push(geo);
  }

  // tiang dan kawat hanya untuk kereta listrik beratap pantograf
  const listrik = new THREE.Group();
  const tiang = instans(TIANG(), new THREE.MeshStandardMaterial({ color: "#8b9299", metalness: 0.6, roughness: 0.42 }), 6);
  for (let i = 0; i < 6; i++) tiang.setMatrixAt(i, m.makeTranslation(-82 + i * 26, 0, -0.7));
  tiang.count = 6;
  tiang.visible = tiang.castShadow = true;
  const kawat = new THREE.BufferGeometry();
  kawat.setAttribute("position", new THREE.Float32BufferAttribute(TINGGI_KAWAT.flatMap((z) => [X0, 0, z, X1, 0, z]), 3));
  listrik.add(tiang, new THREE.LineSegments(kawat, new THREE.LineBasicMaterial({ color: "#23272c" })));
  scene.add(listrik);

  let a = 11;
  const acak = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const q = new THREE.Quaternion();
  const z = new THREE.Vector3(0, 0, 1);
  POHON().forEach((geo, jenis) => {
    const banyak = jenis ? 22 : 58;
    const im = pasang(instans(geo, BAHAN_POHON, banyak));
    for (let i = 0; i < banyak; i++) {
      const y = acak() < 0.7 ? 13 + acak() * 60 : -34 - acak() * 60;
      const s = 0.75 + 0.8 * acak();
      im.setMatrixAt(i, m.compose(new THREE.Vector3(-110 + acak() * 200, y, -0.8), q.setFromAxisAngle(z, acak() * 6.28), new THREE.Vector3(s, s, s)));
      im.setColorAt(i, new THREE.Color(0.8 + 0.3 * acak(), 0.95 + 0.1 * acak(), 0.8));
    }
    im.count = banyak;
    im.visible = true;
  });
  // geometri TIANG dan POHON milik bersama dengan peta, jadi tidak ikut dibuang
  buang.push(rumput, kerikil, tanah.geometry, tanah.material, balas, bahanBalas, bantalan.geometry, bantalan.material as THREE.Material, kawat);
  return { listrik, buang: () => buang.forEach((x) => x.dispose()) };
}

// Kubah langit: gradasi menurut jam, matahari, dan awan yang bergerak pelan.
const buatLangit = () =>
  new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { atas: { value: new THREE.Color() }, ufuk: { value: new THREE.Color() }, arahSinar: { value: new THREE.Vector3() }, siang: { value: 1 }, detik: DETIK },
      vertexShader: "varying vec3 arah;\nvoid main() {\n  arah = position;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}",
      fragmentShader: `uniform vec3 atas;
uniform vec3 ufuk;
uniform vec3 arahSinar;
uniform float siang;
uniform float detik;
varying vec3 arah;
float acak(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float derau(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acak(i), acak(i + vec2(1.0, 0.0)), f.x), mix(acak(i + vec2(0.0, 1.0)), acak(i + vec2(1.0, 1.0)), f.x), f.y);
}
float gumpal(vec2 p) {
  float n = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    n += a * derau(p);
    p = p * 2.03 + 17.0;
    a *= 0.5;
  }
  return n;
}
void main() {
  vec3 d = normalize(arah);
  float tinggi = max(d.z, 0.0);
  vec3 w = mix(ufuk, atas, smoothstep(0.0, 0.5, tinggi));
  float s = max(dot(d, arahSinar), 0.0);
  float awan = smoothstep(0.46, 0.8, gumpal(d.xy / (tinggi + 0.16) * 1.5 + detik * 0.012)) * smoothstep(0.02, 0.24, tinggi);
  w = mix(w, mix(ufuk * 1.3, vec3(1.25), siang * 0.75), awan * (0.25 + 0.55 * siang));
  w += mix(vec3(0.5, 0.6, 0.9), vec3(1.0, 0.86, 0.62), siang) * (0.3 * pow(s, 18.0) + 9.0 * smoothstep(0.9994, 0.9998, s) * (1.0 - 0.8 * awan));
  if (siang < 0.5) w += (1.0 - 2.0 * siang) * step(0.9972, acak(floor(d.xy / (tinggi + 0.3) * 240.0))) * smoothstep(0.1, 0.4, tinggi) * 0.8;
  gl_FragColor = vec4(w, 1.0);
}`,
    }),
  );

export function buatPamer(wadah: HTMLElement, onSentuh: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.domElement.className = "block h-full w-full";
  wadah.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#ffffff", 40, 165);
  const cahaya = buatCahaya(scene, false);
  scene.remove(cahaya.tanah); // lantai adegan ini menerima bayangan sendiri
  const latar = buatLatar(scene);
  const langit = buatLangit();
  scene.add(langit);
  const pm = new THREE.PMREMGenerator(renderer);
  const pantulan = pm.fromScene(langitPantul());
  scene.environment = pantulan.texture;
  pm.dispose();

  const satu = (geo: THREE.BufferGeometry, mat: THREE.Material, letak: THREE.Matrix4) => {
    const im = instans(geo, mat, 1);
    im.setMatrixAt(0, letak);
    im.count = 1;
    im.visible = true;
    scene.add(im);
    return im;
  };
  satu(BERKAS_KERETA(), BAHAN_BERKAS, new THREE.Matrix4()).renderOrder = 1; // sesudah stiker muka kereta
  satu(SOROT().geo, SOROT().mat, new THREE.Matrix4().makeTranslation(XE + 23, 0, -0.14));

  const kamera = new THREE.PerspectiveCamera(32, 1, 0.12, 900);
  kamera.up.set(0, 0, 1);
  kamera.position.set(...SUDUT.luar[0]);
  const kendali = new OrbitControls(kamera, renderer.domElement);
  kendali.target.set(...SUDUT.luar[1]);
  kendali.enableDamping = true;
  kendali.dampingFactor = 0.07;
  kendali.minDistance = 2;
  kendali.maxDistance = 62;
  kendali.maxPolarAngle = 1.6;
  kendali.maxTargetRadius = 45;
  kendali.autoRotateSpeed = 0.7;
  let tuju: { dari: THREE.Vector3; ke: THREE.Vector3 } | null = null;
  kendali.addEventListener("start", () => {
    tuju = null;
    onSentuh();
  });

  // ---- pascaproses
  const sasaran = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: GPU_LEMAH ? 2 : 4, depthTexture: new THREE.DepthTexture(1, 1) });
  const teduh = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const pendar = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  const ukuranTeduh = new THREE.Vector2();
  const ukuranPendar = new THREE.Vector2();
  // Oklusi ambien layar: 12 sampel spiral di sekitar titik, diputar menurut pola 4×4 yang diratakan lagi di lulusan akhir.
  const bahanTeduh = lulusan(
    { tDalam: { value: sasaran.depthTexture }, proyeksi: { value: kamera.projectionMatrix }, balik: { value: kamera.projectionMatrixInverse }, ukuran: { value: ukuranTeduh } },
    `uniform sampler2D tDalam;
uniform mat4 proyeksi;
uniform mat4 balik;
uniform vec2 ukuran;
vec3 titik(vec2 uv) {
  vec4 p = balik * vec4(vec3(uv, textureLod(tDalam, uv, 0.0).x) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
void main() {
  if (textureLod(tDalam, vUv, 0.0).x > 0.99999) {
    gl_FragColor = vec4(1.0);
    return;
  }
  vec3 P = titik(vUv);
  vec2 e = 1.0 / ukuran;
  // normal dari tetangga yang kedalamannya lebih dekat, supaya tepi benda tidak bergaris
  vec3 kanan = titik(vUv + vec2(e.x, 0.0)) - P;
  vec3 kiri = P - titik(vUv - vec2(e.x, 0.0));
  vec3 atas = titik(vUv + vec2(0.0, e.y)) - P;
  vec3 bawah = P - titik(vUv - vec2(0.0, e.y));
  vec3 N = normalize(cross(abs(kanan.z) < abs(kiri.z) ? kanan : kiri, abs(atas.z) < abs(bawah.z) ? atas : bawah));
  const float R = 1.1;
  float jari = min(0.5 * R * proyeksi[1][1] / -P.z, 0.2);
  vec2 petak = floor(mod(gl_FragCoord.xy, 4.0));
  float putar = (petak.x * 4.0 + petak.y) * 0.3926991;
  float halang = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = putar + float(i) * 2.3999632;
    vec3 v = titik(vUv + vec2(cos(a) * ukuran.y / ukuran.x, sin(a)) * jari * (float(i) + 0.5) / 12.0) - P;
    float jauh = dot(v, v);
    halang += max(0.0, dot(v, N) / sqrt(jauh + 1e-4) - 0.08) * max(0.0, 1.0 - jauh / (R * R));
  }
  float kuat = 2.2 * (1.0 - smoothstep(35.0, 90.0, -P.z));
  gl_FragColor = vec4(vec3(clamp(1.0 - kuat * halang / 12.0, 0.0, 1.0)), 1.0);
}`,
  );
  const bahanTerang = lulusan(
    { tWarna: { value: sasaran.texture }, ukuran: { value: ukuranPendar }, ambang: { value: 1 } },
    `uniform sampler2D tWarna;
uniform vec2 ukuran;
uniform float ambang;
void main() {
  vec2 e = 0.25 / ukuran;
  vec3 w = 0.25 * (texture2D(tWarna, vUv + e).rgb + texture2D(tWarna, vUv - e).rgb + texture2D(tWarna, vUv + vec2(e.x, -e.y)).rgb + texture2D(tWarna, vUv + vec2(-e.x, e.y)).rgb);
  w = min(w, vec3(10.0));
  gl_FragColor = vec4(w * smoothstep(ambang, 1.7 * ambang, max(w.r, max(w.g, w.b))), 1.0);
}`,
  );
  const bahanKabur = lulusan(
    { tWarna: { value: null }, langkah: { value: new THREE.Vector2() } },
    `uniform sampler2D tWarna;
uniform vec2 langkah;
void main() {
  vec3 w = 0.227027 * texture2D(tWarna, vUv).rgb;
  w += 0.316216 * (texture2D(tWarna, vUv + 1.384615 * langkah).rgb + texture2D(tWarna, vUv - 1.384615 * langkah).rgb);
  w += 0.070270 * (texture2D(tWarna, vUv + 3.230769 * langkah).rgb + texture2D(tWarna, vUv - 3.230769 * langkah).rgb);
  gl_FragColor = vec4(w, 1.0);
}`,
  );
  // Lulusan akhir: oklusi, pendar, tone mapping, lalu gradasi warna di ruang tampilan.
  const bahanAkhir = lulusan(
    { tWarna: { value: sasaran.texture }, tTeduh: { value: teduh.texture }, tPendar: { value: pendar[0].texture }, ukuran: { value: ukuranTeduh }, malam: { value: 0 } },
    `uniform sampler2D tWarna;
uniform sampler2D tTeduh;
uniform sampler2D tPendar;
uniform vec2 ukuran;
uniform float malam;
void main() {
  float ao = 0.0;
  for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) ao += texture2D(tTeduh, vUv + (vec2(float(x), float(y)) - 1.5) / ukuran).r;
  vec3 w = texture2D(tWarna, vUv).rgb * mix(1.0, ao / 16.0, 0.9);
  gl_FragColor = vec4(w + (0.35 + 0.5 * malam) * texture2D(tPendar, vUv).rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0);
  float terang = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(terang), c, 1.12);
  // bayangan sejuk dan sorotan hangat; malam hari lebih sejuk
  c *= mix(mix(vec3(0.95, 0.99, 1.06), vec3(0.91, 0.97, 1.12), malam), vec3(1.04, 1.01, 0.96), smoothstep(0.05, 0.75, terang));
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.5 * dot(q, q);
  gl_FragColor.rgb = c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}`,
  );
  const layar = new FullScreenQuad();
  const lulus = (mat: THREE.ShaderMaterial, ke: THREE.WebGLRenderTarget | null) => {
    layar.material = mat;
    renderer.setRenderTarget(ke);
    layar.render(renderer);
  };

  // ---- ukuran, mengikuti wadah; resolusi turun bertahap bila GPU tidak kuat
  let rasio = Math.min(window.devicePixelRatio, 2, Math.sqrt(PIKSEL_MAKS / Math.max(1, wadah.clientWidth * wadah.clientHeight)));
  const ubahUkuran = () => {
    const { clientWidth: w, clientHeight: h } = wadah;
    if (!w || !h) return;
    renderer.setPixelRatio(rasio);
    renderer.setSize(w, h, false);
    const [lw, lh] = [Math.round(w * rasio), Math.round(h * rasio)];
    sasaran.setSize(lw, lh);
    ukuranTeduh.set(Math.ceil(lw / 2), Math.ceil(lh / 2));
    teduh.setSize(ukuranTeduh.x, ukuranTeduh.y);
    ukuranPendar.set(Math.ceil(lw / 4), Math.ceil(lh / 4));
    for (const t of pendar) t.setSize(ukuranPendar.x, ukuranPendar.y);
    kamera.aspect = w / h;
    kamera.fov = kamera.aspect < 1 ? 42 : 32;
    // layar tegak: gambar dinaikkan sedikit karena tombol-tombol menutupi bagian bawah
    if (kamera.aspect < 1) kamera.setViewOffset(w, h, 0, 0.08 * h, w, h);
    else kamera.clearViewOffset();
    kamera.updateProjectionMatrix();
  };
  const pengamat = new ResizeObserver(ubahUkuran);
  pengamat.observe(wadah);
  ubahUkuran();

  // ---- rangkaian yang sedang ditampilkan
  let kereta: THREE.InstancedMesh[] = [];
  let giliran = 0; // naik tiap ganti tipe; perakitan yang tertinggal berhenti
  let menyiapkan = true; // belum ada yang boleh digambar
  let saatTampil: (() => void) | null = null; // dipanggil sesudah tipe yang baru pertama kali tergambar
  let buka: THREE.InstancedBufferAttribute[] = [];
  let tipe: KunciGaya = "krl";
  let pintu = 0;
  let pintuTuju = 0;
  let menit = SIANG;
  let menitTuju = SIANG;
  const bongkar = () => {
    for (const im of kereta) {
      scene.remove(im);
      im.geometry.dispose(); // salinan milik penampil; titik aslinya tetap dipakai peta
      im.dispose();
    }
    kereta = [];
    buka = [];
    buangBahan(SKALA);
  };

  let lalu = performance.now();
  let id = 0;
  let hitung = 0;
  let jumlahMs = 0;
  const gambar = (kini: number) => {
    id = requestAnimationFrame(gambar);
    if (menyiapkan) return;
    const ms = kini - lalu;
    const dt = Math.min(0.1, ms / 1000);
    lalu = kini;
    if (ms < 250) {
      jumlahMs += ms;
      if (++hitung === 50) {
        if (jumlahMs / hitung > MS_LAMBAT && rasio > 0.6) {
          rasio = Math.max(0.6, rasio * 0.8);
          ubahUkuran();
        }
        hitung = jumlahMs = 0;
      }
    }

    if (tuju) {
      const a = 1 - Math.exp(-4.5 * dt);
      kamera.position.lerp(tuju.dari, a);
      kendali.target.lerp(tuju.ke, a);
      if (kamera.position.distanceTo(tuju.dari) < 0.02) tuju = null;
    }
    kendali.update(dt);
    menit += (menitTuju - menit) * (1 - Math.exp(-1.8 * dt));
    pintu += (pintuTuju - pintu) * (1 - Math.exp(-5 * dt));
    const p = PROFIL[tipe];
    buka.forEach((b, i) => {
      b.setXYZW(0, pintu * (p.lebarPintu / 2 - 0.05), i, (p.pintu[1] - p.pintu[0]) * (p.pintu.length % 2 ? -1 : 1), Object.keys(PROFIL).indexOf(tipe));
      b.needsUpdate = true;
    });

    DETIK.value = (kini / 1000) % 3600;
    const { f, malam } = cahaya.atur(menit, 0, false, 0);
    cahaya.aturBayangan(-6, 0, 30, 1, 1);
    const warna = langitPada(menit, false);
    const u = langit.material.uniforms;
    u.atas.value.set(warna["sky-color"]);
    u.ufuk.value.set(warna["horizon-color"]);
    u.arahSinar.value.copy(cahaya.arahMatahari);
    u.siang.value = f;
    (scene.fog as THREE.Fog).color.copy(u.ufuk.value);
    bahanTerang.uniforms.ambang.value = 2.1 - 1.2 * malam;
    bahanAkhir.uniforms.malam.value = malam;

    const hemat = HEMAT.value; // milik peta; penampil selalu menggambar isi gerbong
    HEMAT.value = 0;
    renderer.setRenderTarget(sasaran);
    renderer.render(scene, kamera);
    HEMAT.value = hemat;
    lulus(bahanTeduh, teduh);
    lulus(bahanTerang, pendar[0]);
    for (const lebar of [1, 2.6])
      for (const [i, x, y] of [[0, 1, 0], [1, 0, 1]]) {
        bahanKabur.uniforms.tWarna.value = pendar[i].texture;
        bahanKabur.uniforms.langkah.value.set((x * lebar) / ukuranPendar.x, (y * lebar) / ukuranPendar.y);
        lulus(bahanKabur, pendar[1 - i]);
      }
    lulus(bahanAkhir, null);
    saatTampil?.();
    saatTampil = null;
  };
  id = requestAnimationFrame(gambar);

  return {
    // Rakit satu tipe kereta. Pekerjaannya dipecah per gerbong dan per tekstur, dan shadernya dikompilasi driver di latar
    // belakang, supaya layar persiapan sempat diperbarui. onMaju: 0..1, dan 1 baru sesudah keretanya tergambar.
    async tampilkan(g: KunciGaya, onMaju: (maju: number) => void) {
      const ini = ++giliran;
      const jeda = () => new Promise((r) => setTimeout(r));
      menyiapkan = true;
      bongkar();
      tipe = g;
      latar.listrik.visible = KRL.includes(g) || g === "mrt";
      const jenis: JenisGerbong[] = g === "lrtj" ? ["depan", "belakang"] : ["depan", "panto", "belakang"];
      for (const [i, j] of jenis.entries()) {
        await jeda();
        if (ini !== giliran) return;
        const b = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
        buka.push(b);
        const letak = new THREE.Matrix4().makeTranslation(-i * JARAK_GERBONG, 0, 0);
        for (const { geo, mat, putar } of rakitGerbong(g, j, SKALA)) {
          geo.setAttribute("buka", b);
          const im = satu(geo, mat, putar ? letak.clone().multiply(new THREE.Matrix4().makeRotationZ(Math.PI)) : letak);
          im.receiveShadow = true;
          im.castShadow = mat === BAHAN_BAYANG;
          if (im.castShadow) im.layers.set(LAPIS_BAYANG);
          kereta.push(im);
        }
        onMaju((0.7 * (i + 1)) / jenis.length);
      }
      const tekstur = new Set(kereta.flatMap((im) => Object.values(im.material).filter((x): x is THREE.Texture => x instanceof THREE.Texture)));
      for (const t of tekstur) {
        await jeda();
        if (ini !== giliran) return;
        renderer.initTexture(t);
      }
      onMaju(0.8);
      renderer.setRenderTarget(sasaran); // varian shader yang sama dengan yang dipakai saat menggambar
      await renderer.compileAsync(scene, kamera);
      if (ini !== giliran) return;
      lalu = performance.now(); // persiapan yang lama tidak dihitung sebagai frame lambat
      saatTampil = () => onMaju(1);
      menyiapkan = false;
    },
    sudut(nama: SudutKamera, langsung = false) {
      const [dari, ke] = SUDUT[nama].map((x) => new THREE.Vector3(...x));
      const { pintu: letakPintu } = PROFIL[tipe];
      if (nama === "jendela" && letakPintu.length % 2) for (const v of [dari, ke]) v.x += (letakPintu[1] + letakPintu[2]) / 2;
      // layar tegak: kamera mundur supaya bagian yang sama tetap masuk
      dari.sub(ke).multiplyScalar(Math.max(1, 1.15 / kamera.aspect)).add(ke);
      if (!langsung) tuju = { dari, ke };
      else {
        kamera.position.copy(dari);
        kendali.target.copy(ke);
      }
    },
    aturPintu(terbuka: boolean) {
      pintuTuju = +terbuka;
    },
    aturMalam(malam: boolean) {
      menitTuju = malam ? MALAM : SIANG;
    },
    aturPutar(putar: boolean) {
      kendali.autoRotate = putar;
    },
    lepas() {
      giliran++;
      cancelAnimationFrame(id);
      pengamat.disconnect();
      kendali.dispose();
      bongkar();
      latar.buang();
      cahaya.lepas();
      pantulan.dispose();
      for (const x of [sasaran, teduh, ...pendar, bahanTeduh, bahanTerang, bahanKabur, bahanAkhir, langit.geometry, langit.material]) x.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
export type Pamer = ReturnType<typeof buatPamer>;
