import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { JARAK_GERBONG, KRL, type JenisGerbong, type KunciGaya } from "@/lib/gerbong";
import { langitPada } from "@/lib/langit";
import { GPU_LEMAH } from "@/lib/peta/mutu";
import { bahanBayangan, bahanKereta, olahStiker, SERAGAM } from "./bahanPamer";
import { buatCahaya, langitPantul } from "./cahaya";
import { teksturDalam } from "./gambarDalam";
import { rakitPamer, stikerPamer } from "./gerbongPamer";
import { buatLatar } from "./latar";
import { buatPasca } from "./pasca";
import { siapkanPermukaan } from "./permukaan";
import { PROFIL } from "./profil";
import { DETIK } from "./properti";
import { type V3, XE } from "./rakit";
import { ukuranRuang } from "./ruang";
import { lepasBahan } from "./stiker";

// Penampil satu rangkaian kereta dari dekat: bentuk kereta yang sama dengan di peta, tetapi isinya sungguhan, bahannya
// berpeta normal dan kekasaran, dan cahayanya lewat pascaproses yang tidak mungkin dipasang di kanvas peta.
const LAYAR_BESAR = Math.max(window.innerWidth, window.innerHeight) > 1000;
const SKALA = !LAYAR_BESAR ? 2 : GPU_LEMAH ? 3 : 4; // ketajaman lukisan badan; selalu lebih besar dari SKALA_PETA
const SIANG = 8.25 * 60; // menit; matahari pagi menerangi muka dan sisi kereta
const MALAM = 19.5 * 60;
const MS_LAMBAT = 21; // rata-rata di atas ini berarti di bawah 48 gambar per detik
// Piksel yang dihitung saat ada yang bergerak, dan untuk satu gambar tajam begitu semuanya diam.
const PIKSEL_GERAK = GPU_LEMAH ? 900_000 : 2_600_000;
const PIKSEL_DIAM = GPU_LEMAH ? 1_900_000 : 4_000_000;
const TERANG_PANTUL = [1, 0.9]; // kekuatan pantulan siang dan malam
const JEDA_TAJAM = 8; // frame tanpa gerak sebelum gambar tajamnya dibuat

// [letak kamera, titik yang dilihat] dalam meter; gerbong depan berpusat di x = 0 dan menghadap +x. Sudut dari dalam
// gerbong dihitung dari ukuran ruangnya.
const SUDUT = {
  luar: () => [[17, -13, 5], [0, 0, 1.9]],
  muka: () => [[XE + 8, -1.8, 2.5], [XE - 1, 0, 2.15]],
  samping: () => [[0, -17, 2.8], [0, 0, 2]],
  jendela: ({ xb, zl }) => [[xb - 0.9, 0.12, zl + 1.6], [xb - 4.1, -0.1, zl + 1.36]],
  kabin: ({ xb, zl }) => [[xb + 0.34, -0.42, zl + 1.62], [xb + 1.7, 0.2, zl + 1.02]],
  atap: () => [[XE + 3, -8.5, 11], [-3, 0, 3]],
  roda: () => [[XE - 0.4, -4.4, 0.8], [XE - 3.1, 0, 0.7]],
} satisfies Record<string, (u: ReturnType<typeof ukuranRuang>) => [V3, V3]>;
export type SudutKamera = keyof typeof SUDUT;
const DI_DALAM: SudutKamera[] = ["jendela", "kabin"];

const jeda = () => new Promise((r) => setTimeout(r));
// Segitiga dengan semua atribut yang dipakai kereta, untuk mengompilasi shadernya sebelum bentuk aslinya selesai dirakit.
const CONTOH = new THREE.BufferGeometry();
for (const [nama, n] of [["position", 3], ["normal", 3], ["color", 3], ["uv", 2], ["geser", 1]] as const) CONTOH.setAttribute(nama, new THREE.BufferAttribute(new Float32Array(3 * n), n));

export function buatPamer(wadah: HTMLElement, onSentuh: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  // Peta bayangan dibaca mentah supaya lebar penumbranya bisa dihitung. Adegannya diam, jadi peta itu cukup digambar ulang
  // saat ada yang berubah, dan karena itu boleh sangat besar.
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.className = "block h-full w-full";
  wadah.append(renderer.domElement);

  const scene = new THREE.Scene();
  const kabut = new THREE.FogExp2("#ffffff", 0.0038);
  const KABUT = new THREE.Color(0.66, 0.77, 0.86); // sedikit lebih biru dan gelap dari cakrawala
  scene.fog = kabut;
  const cahaya = buatCahaya(scene, false);
  scene.remove(cahaya.tanah, cahaya.langit); // lantai adegan ini menerima bayangan sendiri; cahaya langitnya dari pantulan
  const { matahari } = cahaya;
  matahari.shadow.mapSize.setScalar(GPU_LEMAH || !LAYAR_BESAR ? 2048 : 4096);
  matahari.shadow.normalBias = 0.02;

  const kamera = new THREE.PerspectiveCamera(32, 1, 0.1, 900);
  kamera.up.set(0, 0, 1);
  const kendali = new OrbitControls(kamera, renderer.domElement);
  kendali.enableDamping = true;
  kendali.dampingFactor = 0.07;
  kendali.maxTargetRadius = 60;
  kendali.autoRotateSpeed = 0.7;
  let tuju: { dari: THREE.Vector3; ke: THREE.Vector3 } | null = null;
  kendali.addEventListener("start", () => {
    tuju = null;
    onSentuh();
  });
  const pasca = buatPasca(renderer, kamera, matahari);

  // ---- ukuran, mengikuti wadah; resolusi geraknya turun bertahap bila GPU tidak kuat
  const rasioUntuk = (piksel: number) => Math.min(window.devicePixelRatio, 2, Math.sqrt(piksel / Math.max(1, wadah.clientWidth * wadah.clientHeight)));
  let turun = 1; // pengali resolusi gerak
  let tajam = false; // yang tampil sekarang gambar tajamnya
  let basi = true; // gambar di layar harus dibuat ulang walau tidak ada yang bergerak
  let ruang = 0; // 0 di luar, 1 di dalam gerbong: sudut pandang melebar dan mata menyesuaikan terangnya
  const aturKamera = () => {
    const { clientWidth: w, clientHeight: h } = wadah;
    const tegak = kamera.aspect < 1;
    kamera.fov = THREE.MathUtils.lerp(tegak ? 42 : 32, tegak ? 78 : 58, ruang);
    kamera.near = ruang ? 0.08 : 0.5; // di luar bidang dekatnya jauh, supaya daun pintu gerbong belakang tidak berebut kedalaman
    // layar tegak: gambar dinaikkan sedikit karena tombol-tombol menutupi bagian bawah
    if (tegak) kamera.setViewOffset(w, h, 0, 0.08 * h, w, h);
    else kamera.clearViewOffset();
    kamera.updateProjectionMatrix();
  };
  const ubahUkuran = () => {
    const { clientWidth: w, clientHeight: h } = wadah;
    if (!w || !h) return;
    const r = tajam ? rasioUntuk(PIKSEL_DIAM) : turun * rasioUntuk(PIKSEL_GERAK);
    renderer.setDrawingBufferSize(w, h, r);
    pasca.aturUkuran(Math.floor(w * r), Math.floor(h * r));
    kamera.aspect = w / h;
    aturKamera();
    basi = true;
  };
  const pengamat = new ResizeObserver(ubahUkuran);
  pengamat.observe(wadah);
  ubahUkuran();

  // ---- lingkungan, disiapkan sekali saat tipe pertama dibuka
  const pm = new THREE.PMREMGenerator(renderer);
  const potret = (letak: V3) => pm.fromScene(scene, 0, 0.08, 500, { position: new THREE.Vector3(...letak) });
  let menit = SIANG;
  // Matahari, langit, lampu, dan semua yang ikut jam. Mengembalikan seberapa malam.
  const aturJam = () => {
    const { f, malam } = cahaya.atur(menit, 0, false, 0);
    // cahaya utama serong dari depan kiri: sisi kereta yang dilihat kamera ikut terang, dan sinarnya masuk lewat jendela
    cahaya.arahMatahari.set(0.6, -0.62, 0.52).normalize();
    matahari.intensity *= 1.35; // langitnya sudah tidak ditambah cahaya hemisfer, jadi mataharinya boleh lebih kuat
    const warna = langitPada(menit, false);
    const u = dunia!.latar.langit.material.uniforms;
    u.atas.value.set(warna["sky-color"]);
    u.ufuk.value.set(warna["horizon-color"]);
    u.arahSinar.value.copy(cahaya.arahMatahari);
    u.siang.value = f;
    kabut.color.copy(u.ufuk.value).multiply(KABUT);
    SERAGAM.langitDalam.value.copy(u.ufuk.value).lerp(u.atas.value, 0.12).multiplyScalar(0.02 + 1.25 * f);
    // lampu gerbong menyala sepanjang hari, tetapi baru berpendar saat gelap
    SERAGAM.lampuDalam.value.set("#fff1dc").multiplyScalar(2.1 + 2.6 * malam);
    dunia!.bahan.lampu.color.copy(SERAGAM.lampuDalam.value);
    dunia!.bahan.tutup.color.setScalar(0.03 + 0.5 * f); // tanpa cahaya sendiri, jadi terangnya ditiru dari jam
    return malam;
  };
  // Arah cahayanya tetap sepanjang hari, jadi bayangan hanya berubah saat keretanya berganti atau pintunya bergerak.
  const perbaruiBayangan = () => {
    cahaya.aturBayangan(-19, 0, 32, 1, 1); // seluruh rangkaian dan tanah di sekitar gerbong depan
    const { left, right, top, bottom, near, far } = matahari.shadow.camera;
    SERAGAM.ukurBayang.value.set(1 / (right - left), 1 / (top - bottom), far - near);
    const [mendatar, tegak, keMatahari] = SERAGAM.sumbuBayang.value;
    keMatahari.copy(cahaya.arahMatahari);
    mendatar.set(-keMatahari.y, keMatahari.x, 0).normalize();
    tegak.crossVectors(keMatahari, mendatar);
    pasca.bayangan(scene);
  };
  type Pantulan = [siang?: THREE.WebGLRenderTarget, malam?: THREE.WebGLRenderTarget];
  type Dunia = {
    permukaan: ReturnType<typeof siapkanPermukaan>;
    latar: ReturnType<typeof buatLatar>;
    bahan: ReturnType<typeof bahanKereta>;
    isi: THREE.MeshStandardMaterial[]; // bahan isi gerbong
    // kedalaman saja, dan daun pintunya ikut bergeser: untuk peta bayangan, dan untuk mengisi kedalaman isi gerbong
    geser: THREE.Material;
    isian: THREE.Material;
    kasar: THREE.WebGLRenderTarget; // langit sederhana yang menerangi potretan lingkungannya
    pantulan: Pantulan;
    siap: Promise<unknown>; // shader pascaproses
    terpanggang?: Promise<void>;
  };
  let dunia: Dunia | null = null;
  let menungguDunia: Promise<void> | null = null;
  const siapkanDunia = async () => {
    // Shader permukaan dan pascaproses tidak bergantung pada adegannya, jadi diminta paling awal: driver mengompilasinya di
    // latar belakang selagi yang lain dikerjakan.
    const permukaan = siapkanPermukaan(renderer);
    const siap = pasca.susun();
    await jeda();
    if (lepas) return permukaan.buang();
    const bahan = bahanKereta(permukaan.peta);
    const isi = Object.values(bahan).filter((m): m is THREE.MeshStandardMaterial => m instanceof THREE.MeshStandardMaterial && m.userData.dalam);
    const [geser, isian] = [bahanBayangan(), bahanBayangan()];
    Object.assign(isian, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    dunia = { permukaan, latar: buatLatar(scene, permukaan.peta), bahan, isi, geser, isian, kasar: pm.fromScene(langitPantul()), pantulan: [], siap };
    scene.environment = dunia.kasar.texture;
  };
  // Pantulan siang dan malam dipotret dari adegannya sendiri. Yang dibuat hanya untuk jam yang dituju; pasangannya menyusul
  // saat jamnya diganti, dan pertukarannya disamarkan dengan meredup sebentar.
  const lengkapiPantulan = () => {
    const { pantulan, kasar, isi } = dunia!;
    const k = +(menitTuju === MALAM);
    if (pantulan[k] && kereta!.pantulan[k]) return;
    const lama = menit;
    menit = menitTuju;
    aturJam();
    if (!pantulan[k]) {
      // lingkungannya saja, tanpa kereta dan bayangannya
      scene.environment = kasar.texture;
      kereta!.rangkaian.visible = false;
      perbaruiBayangan();
      pantulan[k] = potret([0, 0, 2.2]);
      kereta!.rangkaian.visible = true;
      perbaruiBayangan();
    }
    const { texture } = pantulan[k];
    scene.environment = texture;
    scene.environmentIntensity = TERANG_PANTUL[k];
    // selagi isi gerbong dipotret, langit luar yang diredupkan menggantikan pantulannya
    for (const m of isi) Object.assign(m, { envMap: texture, envMapIntensity: 0.3 });
    kereta!.pantulan[k] = potret([0, 0, SERAGAM.probe.value.z]);
    for (const m of isi) m.envMapIntensity = 1;
    menit = lama;
  };

  // ---- rangkaian yang sedang ditampilkan
  type Kereta = {
    gambar: THREE.Texture;
    rangkaian: THREE.Group;
    pengisi: THREE.Group; // isi gerbong depan tanpa warna, digambar lebih dulu saat kamera di dalamnya
    pantulan: Pantulan;
    rinci: { geo: THREE.BufferGeometry; batas: number[]; x: number }[];
    buang: { dispose(): void }[];
  };
  let kereta: Kereta | null = null;
  let giliran = 0; // naik tiap ganti tipe; perakitan yang tertinggal berhenti
  let lepas = false;
  let menyiapkan = true; // belum ada yang boleh digambar
  let saatTampil: (() => void) | null = null; // dipanggil sesudah tipe yang baru pertama kali tergambar
  let tipe: KunciGaya = "krl";
  let sudutKini: SudutKamera = "luar";
  let pintu = 0;
  let pintuTuju = 0;
  let menitTuju = SIANG;
  const bekas: THREE.Material[] = []; // bahan lukisan tipe sebelumnya, ditahan sampai shadernya dipakai tipe berikutnya
  const bongkar = () => {
    if (!kereta) return;
    scene.remove(kereta.rangkaian);
    for (const x of [...kereta.buang, ...kereta.pantulan, kereta.gambar]) x?.dispose();
    kereta = null;
    bekas.push(...lepasBahan(SKALA));
  };
  const buangBekas = () => bekas.splice(0).forEach((m) => m.dispose());
  const aturPantulan = (malam: number) => {
    const k = +(malam > 0.5);
    const pilih = (p: Pantulan) => (p[k] ?? p[1 - k])!.texture;
    scene.environment = pilih(dunia!.pantulan);
    // ditulis tiap frame, karena cahaya.atur() juga mengisinya untuk peta
    scene.environmentIntensity = TERANG_PANTUL[k] * Math.min(1, 0.25 + 3 * Math.abs(malam - 0.5));
    for (const m of dunia!.isi) m.envMap = pilih(kereta!.pantulan);
  };

  let lalu = performance.now();
  let id = 0;
  let diam = 0; // frame berturut-turut tanpa gerak
  let selang = false;
  let hitung = 0;
  let jumlahMs = 0;
  const pandang = new THREE.Vector3();
  const batasDalam = new THREE.Box3();
  const gambar = (kini: number) => {
    id = requestAnimationFrame(gambar);
    if (menyiapkan) return;
    const ms = kini - lalu;
    const dt = Math.max(0, Math.min(0.1, ms / 1000));
    lalu = kini;
    if (!diam && ms < 250) {
      jumlahMs += ms;
      if (++hitung === 50) {
        if (jumlahMs / hitung > MS_LAMBAT && turun > 0.55) {
          turun *= 0.85;
          ubahUkuran();
        }
        hitung = jumlahMs = 0;
      }
    }

    const dalam = DI_DALAM.includes(sudutKini);
    const bergerak = Boolean(tuju) || ruang !== +dalam || menit !== menitTuju || pintu !== pintuTuju;
    if (tuju) {
      const a = 1 - Math.exp(-4.5 * dt);
      kamera.position.lerp(tuju.dari, a);
      kendali.target.lerp(tuju.ke, a);
      if (kamera.position.distanceTo(tuju.dari) < 0.02) tuju = null;
    }
    // Tidak ada yang berubah: GPU dibiarkan diam, kecuali untuk satu gambar tajam sesudah sebentar.
    if (kendali.update(dt) || bergerak) diam = 0;
    else if (++diam !== JEDA_TAJAM && !basi) return;
    if (tajam !== (diam >= JEDA_TAJAM)) {
      tajam = !tajam;
      ubahUkuran();
    }
    basi = false;
    if (dalam && !tuju) {
      // di dalam gerbong kamera tidak menembus dinding, lantai, dan langit-langit
      const { xb, yw, zl, zp } = ukuranRuang(PROFIL[tipe], true);
      const [belakang, depan] = sudutKini === "kabin" ? [xb + 0.2, xb + 1.05] : [-XE + 0.4, xb - 0.25];
      batasDalam.min.set(belakang, 0.3 - yw, zl + 0.5);
      batasDalam.max.set(depan, yw - 0.3, zp - 0.28);
      batasDalam.clampPoint(kamera.position, kamera.position);
      kamera.lookAt(kendali.target);
    }
    const ruangLama = ruang;
    ruang += (+dalam - ruang) * (1 - Math.exp(-4.5 * dt));
    if (Math.abs(ruang - +dalam) < 0.002) ruang = +dalam;
    if (ruang !== ruangLama) aturKamera();

    menit += (menitTuju - menit) * (1 - Math.exp(-1.8 * dt));
    if (Math.abs(menit - menitTuju) < 0.4) menit = menitTuju;
    const pintuLama = pintu;
    pintu += (pintuTuju - pintu) * (1 - Math.exp(-5 * dt));
    if (Math.abs(pintu - pintuTuju) < 0.001) pintu = pintuTuju;
    SERAGAM.bukaPintu.value = pintu * (PROFIL[tipe].lebarPintu / 2 - 0.05);

    DETIK.value = (DETIK.value + dt) % 3600; // awan dan debu ikut berhenti selama tidak digambar
    const malam = aturJam();
    aturPantulan(malam);
    // bayangan daun pintu yang sedang bergerak cukup diperbarui selang satu frame
    if (pintu !== pintuLama && (pintu === pintuTuju || (selang = !selang))) perbaruiBayangan();
    pandang.copy(kendali.target).sub(kamera.position).setZ(0).normalize().setZ(0.55);
    SERAGAM.arahTepi.value.copy(pandang).normalize();
    kereta!.pengisi.visible = dalam;
    const { x: kx, y: ky, z: kz } = kamera.position;
    dunia!.latar.aturRinci(sudutKini === "jendela" ? Infinity : dalam ? 8 : Math.hypot(Math.max(0, Math.abs(kx - 6) - 24), Math.max(0, Math.abs(ky) - 3.4), kz));
    // Bingkai jendela, pegangan, dan pegas gerbong yang jauh lebih tipis dari satu piksel: digambar pun hanya jadi bintik.
    for (const { geo, batas, x } of kereta!.rinci) {
      const jauh = Math.hypot(Math.max(0, Math.abs(kx - x) - XE), ky, kz - 2);
      geo.setDrawRange(0, batas[jauh < 18 ? batas.length - 1 : 1]);
    }
    pasca.gambar(scene, ruang, malam, THREE.MathUtils.lerp(1.12 + 0.4 * malam, 1.32 - 0.35 * malam, ruang));
    saatTampil?.();
    saatTampil = null;
  };
  id = requestAnimationFrame(gambar);

  const sudut = (nama: SudutKamera, langsung = false) => {
    const [dari, ke] = SUDUT[nama](ukuranRuang(PROFIL[tipe], true)).map((x) => new THREE.Vector3(...(x as V3)));
    const dalam = DI_DALAM.includes(nama);
    sudutKini = nama;
    kendali.minDistance = dalam ? 0.25 : 2;
    kendali.maxDistance = dalam ? 9 : 62;
    kendali.maxPolarAngle = dalam ? 2.6 : 1.6;
    // layar tegak: kamera mundur supaya bagian yang sama tetap masuk
    if (!dalam) dari.sub(ke).multiplyScalar(Math.max(1, 1.15 / kamera.aspect)).add(ke);
    if (!langsung) tuju = { dari, ke };
    else {
      ruang = +dalam;
      aturKamera();
      kamera.position.copy(dari);
      kendali.target.copy(ke);
    }
  };
  sudut("luar", true);

  return {
    sudut,
    // Rakit satu tipe kereta. Pekerjaannya dipecah per gerbong dan per tekstur supaya layar persiapan sempat diperbarui, dan
    // shadernya dikompilasi driver di latar belakang selagi bentuknya dirakit. onMaju: 0..1, dan 1 baru sesudah keretanya
    // tergambar.
    async tampilkan(g: KunciGaya, onMaju: (maju: number) => void) {
      const ini = ++giliran;
      const usang = () => ini !== giliran;
      menyiapkan = true;
      bongkar();
      await (menungguDunia ??= siapkanDunia());
      if (usang() || !dunia) return;
      onMaju(0.1);
      await jeda();
      if (usang()) return;
      tipe = g;
      const p = PROFIL[g];
      const u = ukuranRuang(p, true);
      const { latar, bahan, isi, geser, isian, permukaan } = dunia;
      latar.listrik.visible = KRL.includes(g) || g === "mrt";
      SERAGAM.badan.value.set(p.lebar / 2, p.puncak, p.kaca[0], p.kaca[1]);
      SERAGAM.ruangMin.value.set(-XE + 0.12, -u.yw, u.zl);
      SERAGAM.ruangMaks.value.set(XE - 0.12, u.yw, u.zp - 0.02);
      SERAGAM.probe.value.set(0, 0, u.zl + 1.35);

      const baru: Kereta = (kereta = { gambar: teksturDalam(g), rangkaian: new THREE.Group(), pengisi: new THREE.Group(), pantulan: [], rinci: [], buang: [] });
      baru.pengisi.visible = false;
      bahan.gambar.map = bahan.layar.map = baru.gambar;
      for (const m of isi) m.envMap = scene.environment;
      const jenis: JenisGerbong[] = g === "lrtj" ? ["depan", "belakang"] : ["depan", "panto", "belakang"];
      const stiker = jenis.map((j) => stikerPamer(g, j === "belakang", SKALA, olahStiker(permukaan.peta)));
      const contoh = new THREE.Group().add(...[...Object.values(bahan), isian, ...stiker.flatMap(({ sisi, muka }) => [sisi, muka])].map((m) => new THREE.Mesh(CONTOH, m)));
      scene.add(contoh);
      renderer.setRenderTarget(pasca.sasaran); // varian shader yang sama dengan yang dipakai saat menggambar
      const siap = renderer.compileAsync(scene, kamera);
      scene.remove(contoh);
      buangBekas();
      onMaju(0.2);

      scene.add(baru.rangkaian);
      for (const [i, j] of jenis.entries()) {
        await jeda();
        if (usang()) return;
        const bentuk = rakitPamer(g, j !== "panto", j === "panto", bahan, i === 0);
        const gerbong = new THREE.Group();
        gerbong.position.x = -i * JARAK_GERBONG;
        if (j === "belakang") gerbong.rotation.z = Math.PI;
        // Pengisi kedalaman lebih dulu, supaya isi gerbong yang tersembunyi tidak ikut dihitung. Yang tembus pandang:
        // kaca dalam, lukisan sisi, lukisan muka, lalu kaca luar.
        const pasang = (geo: THREE.BufferGeometry, mat: THREE.Material, urut: number) => {
          const m = new THREE.Mesh(geo, mat);
          m.renderOrder = urut;
          m.receiveShadow = true;
          m.castShadow = !mat.transparent && mat instanceof THREE.MeshStandardMaterial;
          if (m.castShadow) m.customDepthMaterial = geser;
          gerbong.add(m);
          baru.buang.push(geo);
        };
        for (const { geo, batas } of bentuk.bagian) baru.rinci.push({ geo, batas, x: gerbong.position.x });
        for (const { geo, mat } of bentuk.bagian) pasang(geo, mat, mat === bahan.tutup ? -1 : mat.transparent ? 4 : 0);
        for (const { geo, mat } of bentuk.isi) {
          pasang(geo, mat, 1 + i / 10); // yang dekat kamera dalam lebih dulu
          if (i || mat.transparent) continue;
          const m = new THREE.Mesh(geo, isian);
          m.renderOrder = 0.9;
          baru.pengisi.add(m);
        }
        pasang(bentuk.sisi, stiker[i].sisi, 2);
        pasang(bentuk.stiker, stiker[i].muka, 3);
        if (i === 0) gerbong.add(baru.pengisi);
        baru.rangkaian.add(gerbong);
        onMaju(0.2 + (0.4 * (i + 1)) / jenis.length);
      }
      await (dunia.terpanggang ??= permukaan.panggang((m) => onMaju(0.6 + 0.15 * m)));
      const tekstur = new Set([baru.gambar, ...stiker.flatMap(({ sisi, muka }) => [sisi, muka]).flatMap((m) => [m.map, m.emissiveMap, m.normalMap, m.roughnessMap])]);
      for (const t of tekstur) {
        if (!t) continue;
        await jeda();
        if (usang()) return;
        renderer.initTexture(t);
        (t.image as HTMLCanvasElement).width = 0; // sudah tersalin ke GPU; kanvasnya sendiri memakan puluhan MB
      }
      onMaju(0.85);
      await Promise.all([siap, dunia.siap]);
      if (usang()) return;
      onMaju(0.92);
      await jeda();
      if (usang()) return;
      perbaruiBayangan();
      lengkapiPantulan();
      lalu = performance.now(); // persiapan yang lama tidak dihitung sebagai frame lambat
      saatTampil = () => onMaju(1);
      menyiapkan = false;
      basi = true;
    },
    aturPintu(terbuka: boolean) {
      pintuTuju = +terbuka;
    },
    aturMalam(malam: boolean) {
      menitTuju = malam ? MALAM : SIANG;
      if (!menyiapkan) lengkapiPantulan();
    },
    aturPutar(putar: boolean) {
      kendali.autoRotate = putar;
    },
    lepas() {
      lepas = true;
      giliran++;
      cancelAnimationFrame(id);
      pengamat.disconnect();
      kendali.dispose();
      bongkar();
      buangBekas();
      if (dunia) for (const x of [...Object.values(dunia.bahan), dunia.geser, dunia.isian, dunia.kasar, ...dunia.pantulan]) x?.dispose();
      dunia?.latar.buang();
      dunia?.permukaan.buang();
      cahaya.lepas();
      pm.dispose();
      pasca.buang();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
export type Pamer = ReturnType<typeof buatPamer>;
