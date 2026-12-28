import * as THREE from "three";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { JARAK_GERBONG } from "@/lib/gerbong";
import { GPU_LEMAH } from "@/lib/peta/mutu";
import { SERAGAM } from "./bahanPamer";
import { buatLulusan, type Lulusan } from "./lulusan";
import { DETIK } from "./properti";
import { XE } from "./rakit";

// Pascaproses penampil model: oklusi ambien layar dan cahaya volumetrik (resolusi rendah), pendar bertingkat dari bagian
// yang menyala, lalu tone mapping ACES dan gradasi warna di lulusan akhir.
const f = (v: number) => v.toFixed(3);
const TINGKAT = 6; // pendar: tiap tingkat separuh dari sebelumnya
const PIKSEL_PENDAR = 57_600; // tingkat pertamanya tetap sebesar ini, supaya lebar pendarnya sama di resolusi apa pun
const BAGI_UDARA = GPU_LEMAH ? 3 : 2; // oklusi dan cahaya volumetrik dihitung sekian kali lebih kasar
const BLOK_BAYANG = 256; // ukuran ringkasan peta bayangan; harus membagi habis ukuran petanya
const LAPIS_SINAR = 2;

export function buatPasca(renderer: THREE.WebGLRenderer, kamera: THREE.PerspectiveCamera, matahari: THREE.DirectionalLight) {
  const { lulusan, jalankan: lulus, susun, buang } = buatLulusan(renderer);
  const sasaran = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: GPU_LEMAH ? 0 : 4, depthTexture: new THREE.DepthTexture(1, 1) });
  const [udara, rata] = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  const pendar = Array.from({ length: TINGKAT }, () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  const ukuranUdara = new THREE.Vector2();

  // R oklusi, G cahaya matahari yang dihamburkan debu, B cahaya lampu depan, A jarak. Titik sampelnya digeser menurut pola
  // 4×4 yang diratakan lagi di bahanRata.
  const bahanUdara = lulusan(
    {
      tDalam: { value: sasaran.depthTexture },
      tBayang: { value: null },
      matBayang: { value: matahari.shadow.matrix },
      proyeksi: { value: kamera.projectionMatrix },
      duniaKamera: { value: kamera.matrixWorld },
      ukuran: { value: ukuranUdara },
      arahSinar: { value: new THREE.Vector3() },
      jari: { value: 1 },
      detik: DETIK,
      malam: SERAGAM.malam,
      badan: SERAGAM.badan,
    },
    `uniform sampler2D tDalam;
uniform sampler2D tBayang;
uniform mat4 matBayang;
uniform mat4 proyeksi;
uniform mat4 duniaKamera;
uniform vec2 ukuran;
uniform vec3 arahSinar;
uniform float jari;
uniform float detik;
uniform float malam;
uniform vec4 badan;
const int LANGKAH = ${GPU_LEMAH ? 8 : 32};
const int HALANG = ${GPU_LEMAH ? 7 : 16};
// titik di ruang kamera dari kedalaman layar, tanpa perkalian matriks penuh
vec3 titik(vec2 uv) {
  float z = proyeksi[3][2] / (textureLod(tDalam, uv, 0.0).x * 2.0 - 1.0 + proyeksi[2][2]);
  return vec3((uv * 2.0 - 1.0 + proyeksi[2].xy) / vec2(proyeksi[0][0], proyeksi[1][1]) * z, -z);
}
float oklusi(vec3 P, float acak) {
  vec2 e = 1.0 / ukuran;
  // normal dari tetangga yang kedalamannya lebih dekat, supaya tepi benda tidak bergaris
  vec3 kanan = titik(vUv + vec2(e.x, 0.0)) - P;
  vec3 kiri = P - titik(vUv - vec2(e.x, 0.0));
  vec3 atas = titik(vUv + vec2(0.0, e.y)) - P;
  vec3 bawah = P - titik(vUv - vec2(0.0, e.y));
  vec3 N = normalize(cross(abs(kanan.z) < abs(kiri.z) ? kanan : kiri, abs(atas.z) < abs(bawah.z) ? atas : bawah) + vec3(0.0, 0.0, 1e-9));
  float r = min(0.5 * jari * proyeksi[1][1] / -P.z, 0.2);
  float halang = 0.0;
  // sampelnya spiral: tiap langkah memutar arah yang sama besar
  float a = 6.2831853 * acak;
  vec2 ke = vec2(cos(a), sin(a));
  for (int i = 0; i < HALANG; i++) {
    ke = mat2(-0.7373688, 0.6754902, -0.6754902, -0.7373688) * ke;
    vec3 v = titik(vUv + ke * vec2(ukuran.y / ukuran.x, 1.0) * r * (float(i) + 0.5) / float(HALANG)) - P;
    float jauh = dot(v, v);
    halang += max(0.0, dot(v, N) / sqrt(jauh + 1e-4) - 0.08) * max(0.0, 1.0 - jauh / (jari * jari));
  }
  return clamp(1.0 - 2.2 * (1.0 - smoothstep(35.0, 90.0, -P.z)) * halang / float(HALANG), 0.0, 1.0);
}
// Debu: tipis di luar dan lebih pekat dekat tanah; di dalam gerbong cukup pekat supaya berkas dari jendela terlihat.
float debu(vec3 p) {
  bool dalam = abs(p.y) < badan.x - 0.08 && p.z > 1.15 && p.z < badan.y - 0.2 && p.x < ${f(XE - 1)} && p.x > ${f(-2 * JARAK_GERBONG - XE + 1)};
  float t = max(p.z + 0.7, 0.0);
  return dalam ? 0.018 + 0.003 * sin(p.x * 2.3 + p.z * 4.0 + detik * 0.5) : 0.0004 + 0.0014 / (1.0 + 0.35 * t * t);
}
// Berkas kedua lampu depan. Sampelnya dirapatkan di sekitar titik terdekat ke lampu (sama sudut, bukan sama jarak),
// jadi pangkal berkas yang terang sekali tidak berbintik.
float berkasLampu(vec3 asal, vec3 arah, float jauh, float acak) {
  float w = 0.0;
  for (int i = -1; i <= 1; i += 2) {
    vec3 k = vec3(${f(XE + 0.2)}, float(i) * 0.85, 1.6) - asal;
    float t0 = dot(k, arah);
    float d = max(length(k - arah * t0), 0.12);
    float a = atan(-t0 / d);
    float b = atan((jauh - t0) / d);
    for (int j = 0; j < 7; j++) {
      vec3 p = arah * (t0 + d * tan(mix(a, b, (float(j) + acak) / 7.0))) - k;
      w += smoothstep(0.965, 0.9995, dot(p, vec3(0.99875, 0.0, -0.05)) * inversesqrt(dot(p, p))) * (b - a) / d;
    }
  }
  return w / 7.0;
}
void main() {
  float dalam = textureLod(tDalam, vUv, 0.0).x;
  vec3 P = titik(vUv);
  ivec2 petak = ivec2(gl_FragCoord.xy) & 3;
  // urutan Bayer 4×4
  int b = ((petak.x ^ petak.y) & 1) * 8 + (petak.y & 1) * 4 + (((petak.x ^ petak.y) >> 1) & 1) * 2 + ((petak.y >> 1) & 1);
  float acak = (float(b) + 0.5) / 16.0;
  vec3 asal = duniaKamera[3].xyz;
  vec3 arah = mat3(duniaKamera) * P;
  float jauh = min(length(arah), 60.0);
  arah = normalize(arah);
  float c = dot(arah, arahSinar);
  float fase = 0.35 + 0.5 / pow(1.3 - 1.1 * c, 1.5); // Henyey-Greenstein, condong ke depan
  float sinar = 0.0;
  float lampu = 0.0;
  // cahayanya sejajar, jadi di peta bayangan sinar pandang ini tetap garis lurus
  vec3 b0 = (matBayang * vec4(asal, 1.0)).xyz;
  vec3 b1 = mat3(matBayang) * arah * jauh;
  for (int i = 0; i < LANGKAH; i++) {
    // langkahnya merenggang menjauhi kamera
    float u = (float(i) + acak) / float(LANGKAH);
    vec3 p = asal + arah * jauh * u * u;
    vec3 s = b0 + b1 * u * u;
    float kena = clamp(s.x, 0.0, 1.0) == s.x && clamp(s.y, 0.0, 1.0) == s.y ? step(s.z, textureLod(tBayang, s.xy, 0.0).r) : 1.0;
    sinar += debu(p) * 2.0 * u * kena;
  }
  if (malam > 0.02) lampu = berkasLampu(asal, arah, jauh, acak);
  gl_FragColor = vec4(dalam > 0.99999 ? 1.0 : oklusi(P, acak), sinar * fase * jauh / float(LANGKAH), lampu, -P.z);
}`,
  );
  // Rata-rata 4×4 yang menghapus pola geserannya tanpa menyeberangi tepi benda.
  const bahanRata = lulusan(
    { tUdara: { value: udara.texture } },
    `uniform sampler2D tUdara;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 maks = textureSize(tUdara, 0) - 1;
  float z = texelFetch(tUdara, p, 0).a;
  vec4 u = vec4(0.0);
  for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) {
    vec4 s = texelFetch(tUdara, clamp(p + ivec2(x, y), ivec2(0), maks), 0);
    u += vec4(s.rgb, 1.0) / (0.02 + abs(s.a - z) / z);
  }
  gl_FragColor = vec4(u.rgb / u.a, z);
}`,
  );
  const bahanTerang = lulusan(
    { tWarna: { value: sasaran.texture }, piksel: { value: new THREE.Vector2() }, ambang: { value: 1 } },
    `uniform sampler2D tWarna;
uniform vec2 piksel;
uniform float ambang;
void main() {
  // bobot menurut kecerahan (Karis): satu piksel yang sangat terang tidak membuat pendarnya berkedip
  vec4 s = vec4(0.0);
  for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) {
    vec3 w = min(texture2D(tWarna, vUv + vec2(float(x), float(y)) * piksel).rgb, vec3(40.0));
    float t = max(w.r, max(w.g, w.b));
    float lebih = clamp(t - 0.6 * ambang, 0.0, 0.8 * ambang);
    w *= max(t - ambang, lebih * lebih / (1.6 * ambang)) / max(t, 1e-4);
    s += vec4(w, 1.0) / (1.0 + t);
  }
  gl_FragColor = vec4(s.rgb / s.a, 1.0);
}`,
  );
  const UKUR = { tWarna: { value: null as THREE.Texture | null }, piksel: { value: new THREE.Vector2() } };
  const bahanTurun = lulusan(
    UKUR,
    `uniform sampler2D tWarna;
uniform vec2 piksel;
void main() {
  vec3 w = 4.0 * texture2D(tWarna, vUv).rgb;
  for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) w += texture2D(tWarna, vUv + vec2(float(x), float(y)) * piksel).rgb;
  gl_FragColor = vec4(w / 8.0, 1.0);
}`,
  );
  const bahanNaik = lulusan(
    UKUR,
    `uniform sampler2D tWarna;
uniform vec2 piksel;
void main() {
  vec3 w = vec3(0.0);
  for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) w += 2.0 * texture2D(tWarna, vUv + 0.5 * vec2(float(x), float(y)) * piksel).rgb;
  for (int i = -1; i <= 1; i += 2) w += texture2D(tWarna, vUv + vec2(float(i) * piksel.x, 0.0)).rgb + texture2D(tWarna, vUv + vec2(0.0, float(i) * piksel.y)).rgb;
  gl_FragColor = vec4(w / 12.0, 1.0);
}`,
    true,
  );
  const bahanAkhir = lulusan(
    {
      tWarna: { value: sasaran.texture },
      tDalam: { value: sasaran.depthTexture },
      tUdara: { value: rata.texture },
      tPendar: { value: pendar[0].texture },
      ukuran: { value: ukuranUdara },
      proyeksi: { value: kamera.projectionMatrix },
      warnaSinar: { value: new THREE.Color() },
      toneMappingExposure: { value: 1 },
      malam: SERAGAM.malam,
    },
    `uniform sampler2D tWarna;
uniform sampler2D tDalam;
uniform sampler2D tUdara;
uniform sampler2D tPendar;
uniform vec2 ukuran;
uniform mat4 proyeksi;
uniform vec3 warnaSinar;
uniform float malam;
#include <tonemapping_pars_fragment>
void main() {
  // Perbesar dari resolusi rendah. Di permukaan yang menerus cukup satu bacaan halus; di tepi benda empat tetangganya
  // ditimbang, dan yang sejarak dengan piksel ini lebih berbobot.
  float z = proyeksi[3][2] / (textureLod(tDalam, vUv, 0.0).x * 2.0 - 1.0 + proyeksi[2][2]);
  vec4 halus = textureLod(tUdara, vUv, 0.0);
  vec3 u = halus.rgb;
  if (abs(halus.a - z) > 0.02 * z) {
    vec2 q = vUv * ukuran - 0.5;
    vec2 f = fract(q);
    vec4 t = vec4(0.0);
    for (int i = 0; i < 4; i++) {
      ivec2 k = ivec2(i & 1, i >> 1);
      vec4 s = texelFetch(tUdara, clamp(ivec2(floor(q)) + k, ivec2(0), ivec2(ukuran) - 1), 0);
      t += vec4(s.rgb, 1.0) * (0.05 + (k.x == 0 ? 1.0 - f.x : f.x) * (k.y == 0 ? 1.0 - f.y : f.y)) / (0.01 + abs(s.a - z) / z);
    }
    u = t.rgb / t.a;
  }
  vec3 w = texture2D(tWarna, vUv).rgb;
  // permukaan yang menyala sendiri tidak ikut diteduhkan
  w *= mix(u.r, 1.0, smoothstep(1.1, 2.6, max(w.r, max(w.g, w.b))));
  w += u.g * warnaSinar + u.b * malam * vec3(0.52, 0.46, 0.37);
  w += (0.09 + 0.05 * malam) * texture2D(tPendar, vUv).rgb;
  // dipanggil langsung: three.js hanya memasang tone mapping sendiri bila keluarannya layar
  vec3 c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(w), 1.0)).rgb;
  // bayangan sejuk dan sorotan hangat; malam hari lebih sejuk
  float terang = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(terang), c, 1.12);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
  c *= mix(mix(vec3(0.97, 0.995, 1.04), vec3(0.93, 0.98, 1.09), malam), vec3(1.02, 1.005, 0.975), smoothstep(0.05, 0.75, terang));
  vec2 e = vUv - 0.5;
  c *= 1.0 - 0.42 * dot(e, e);
  // kecerahannya dititipkan di alfa untuk penghalus tepi
  gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0, dot(c, vec3(0.3, 0.59, 0.11)));
}`,
  );
  // Ringkasan peta bayangan untuk bayangLembut: kedalaman terkecil dan terbesar tiap blok, lalu dilebarkan satu blok ke
  // semua arah supaya jangkauan sampelnya (14 cm) selalu tercakup. Dihitung hanya saat peta bayangannya berubah.
  const type = renderer.extensions.has("EXT_color_buffer_float") ? THREE.FloatType : THREE.HalfFloatType;
  const LONGGAR = type === THREE.FloatType ? "0.0" : "0.0005"; // pembulatan setengah presisi tidak boleh menyempitkan batasnya
  const [blok, batas] = [0, 1].map(() => new THREE.WebGLRenderTarget(BLOK_BAYANG, BLOK_BAYANG, { type, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  SERAGAM.batasBayang.value = batas.texture;
  const ringkas = (n: number, dari: string) =>
    lulusan(
      { t: { value: null } },
      `uniform highp sampler2D t;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  const int n = ${n};
  vec2 b = vec2(1.0, 0.0);
  for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
    vec2 d = ${dari};
    b = vec2(min(b.x, d.x), max(b.y, d.y));
  }
  gl_FragColor = vec4(b.x - ${LONGGAR}, b.y + ${LONGGAR}, 0.0, 1.0);
}`,
    );
  const bahanBlok = ringkas(matahari.shadow.mapSize.x / BLOK_BAYANG, "texelFetch(t, p * n + ivec2(x, y), 0).rr");
  const bahanLebar = ringkas(3, `texelFetch(t, clamp(p + ivec2(x, y) - 1, ivec2(0), ivec2(${BLOK_BAYANG - 1})), 0).rg`);
  bahanLebar.material.uniforms.t.value = blok.texture;
  // kamera yang hanya melihat mataharinya: merender lewat kamera ini cuma memperbarui peta bayangan
  const hanyaBayangan = new THREE.Camera();
  hanyaBayangan.layers.set(LAPIS_SINAR);
  matahari.layers.enable(LAPIS_SINAR);

  // Tepi dihaluskan sesudah tone mapping (FXAA): jauh lebih murah dari sampel ganda, dan tepi daun ikut halus.
  const jadi = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  // FXAA bawaan three.js membaca sembilan titik di setiap piksel; empat pojoknya baru perlu bila pikselnya memang di tepi.
  // Ambangnya dinaikkan supaya tekstur yang ramai tidak ikut dihaluskan.
  const POJOK = /l\.ne = [\s\S]*?l\.sw = .*?;/;
  const bahanTepi = lulusan(
    { tDiffuse: { value: jadi.texture }, resolution: { value: new THREE.Vector2() } },
    FXAAShader.fragmentShader
      .replace("varying vec2 vUv;", "")
      .replace(POJOK, "")
      .replace("float pixelBlend =", `${FXAAShader.fragmentShader.match(POJOK)?.[0].replaceAll("l.", "luminance.") ?? ""}\nfloat pixelBlend =`)
      .replace("dot( Sample( tex2D, uv ).rgb, vec3( 0.3, 0.59, 0.11 ) )", "Sample( tex2D, uv ).a")
      .replace("_ContrastThreshold = 0.0312", "_ContrastThreshold = 0.05")
      .replace("_RelativeThreshold = 0.063", "_RelativeThreshold = 0.125")
      .replace("EDGE_STEP_COUNT 6", `EDGE_STEP_COUNT ${GPU_LEMAH ? 4 : 6}`)
      .replace("1.0, 1.5, 2.0, 2.0, 2.0, 4.0", GPU_LEMAH ? "1.0, 1.5, 2.0, 4.0" : "1.0, 1.5, 2.0, 2.0, 2.0, 4.0"),
  );

  return {
    sasaran,
    // minta driver mengompilasi semua shadernya di latar belakang
    susun: () => susun(udara, bahanTepi),
    aturUkuran(l: number, t: number) {
      sasaran.setSize(l, t);
      ukuranUdara.set(Math.ceil(l / BAGI_UDARA), Math.ceil(t / BAGI_UDARA));
      udara.setSize(ukuranUdara.x, ukuranUdara.y);
      rata.setSize(ukuranUdara.x, ukuranUdara.y);
      const skala = Math.sqrt(PIKSEL_PENDAR / (l * t));
      pendar.forEach((p, i) => p.setSize(Math.max(1, (l * skala) >> i), Math.max(1, (t * skala) >> i)));
      bahanTerang.material.uniforms.piksel.value.set(0.25 / pendar[0].width, 0.25 / pendar[0].height);
      jadi.setSize(l, t);
      bahanTepi.material.uniforms.resolution.value.set(1 / l, 1 / t);
    },
    // Gambar ulang peta bayangan beserta ringkasannya; dipanggil saat kereta berganti atau pintunya bergerak.
    bayangan(scene: THREE.Scene) {
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(blok);
      renderer.render(scene, hanyaBayangan);
      bahanBlok.material.uniforms.t.value = matahari.shadow.map!.depthTexture;
      lulus(bahanBlok, blok);
      lulus(bahanLebar, batas);
    },
    // dalam: 0 di luar, 1 di dalam gerbong; paparan: seterang apa gambarnya sebelum tone mapping ACES
    gambar(scene: THREE.Scene, dalam: number, malam: number, paparan: number) {
      renderer.setRenderTarget(sasaran);
      renderer.render(scene, kamera);

      const u = bahanUdara.material.uniforms;
      u.tBayang.value = matahari.shadow.map?.depthTexture;
      u.arahSinar.value.copy(matahari.position).sub(matahari.target.position).normalize();
      u.jari.value = 1.1 - 0.5 * dalam;
      lulus(bahanUdara, udara);
      lulus(bahanRata, rata);

      bahanTerang.material.uniforms.ambang.value = 1.5 - 0.5 * malam;
      lulus(bahanTerang, pendar[0]);
      renderer.autoClear = false;
      const saring = (mat: Lulusan, dari: THREE.WebGLRenderTarget, ke: THREE.WebGLRenderTarget) => {
        UKUR.tWarna.value = dari.texture;
        UKUR.piksel.value.set(1 / dari.width, 1 / dari.height);
        lulus(mat, ke);
      };
      for (let i = 1; i < TINGKAT; i++) saring(bahanTurun, pendar[i - 1], pendar[i]);
      for (let i = TINGKAT - 1; i > 0; i--) saring(bahanNaik, pendar[i], pendar[i - 1]);
      renderer.autoClear = true;

      bahanAkhir.material.uniforms.toneMappingExposure.value = paparan;
      bahanAkhir.material.uniforms.warnaSinar.value.copy(matahari.color).multiplyScalar(matahari.intensity);
      lulus(bahanAkhir, jadi);
      lulus(bahanTepi, null);
    },
    buang() {
      for (const x of [sasaran, sasaran.depthTexture!, udara, rata, blok, batas, ...pendar, jadi]) x.dispose();
      buang();
    },
  };
}
