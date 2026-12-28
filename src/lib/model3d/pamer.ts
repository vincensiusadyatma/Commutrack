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
import { panggangPermukaan } from "./permukaan";
import { PROFIL } from "./profil";
import { DETIK } from "./properti";
import { type V3, XE } from "./rakit";
import { ukuranRuang } from "./ruang";
import { buangBahan } from "./stiker";

// Penampil satu rangkaian kereta dari dekat: bentuk kereta yang sama dengan di peta, tetapi isinya sungguhan, bahannya
// berpeta normal dan kekasaran, dan cahayanya lewat pascaproses yang tidak mungkin dipasang di kanvas peta.
const LAYAR_BESAR = Math.max(window.innerWidth, window.innerHeight) > 1000;
const SKALA = LAYAR_BESAR ? 4 : 2; // ketajaman lukisan badan; selalu lebih besar dari SKALA_PETA
const SIANG = 8.25 * 60; // menit; matahari pagi menerangi muka dan sisi kereta
const MALAM = 19.5 * 60;
const MS_LAMBAT = 26;
const PIKSEL_MAKS = GPU_LEMAH ? 1_000_000 : 2_600_000; // lebih dari ini bahan dan pascaprosesnya terlalu berat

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
  matahari.shadow.mapSize.setScalar(!LAYAR_BESAR ? 2048 : GPU_LEMAH ? 3072 : 4096);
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

  // ---- ukuran, mengikuti wadah; resolusi turun bertahap bila GPU tidak kuat
  let rasio = Math.min(window.devicePixelRatio, 2, Math.sqrt(PIKSEL_MAKS / Math.max(1, wadah.clientWidth * wadah.clientHeight)));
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
    renderer.setPixelRatio(rasio);
    renderer.setSize(w, h, false);
    pasca.aturUkuran(Math.round(w * rasio), Math.round(h * rasio));
    kamera.aspect = w / h;
    aturKamera();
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
    kereta?.bahan.lampu.color.copy(SERAGAM.lampuDalam.value);
    kereta?.bahan.tutup.color.setScalar(0.03 + 0.5 * f); // tanpa cahaya sendiri, jadi terangnya ditiru dari jam
    return malam;
  };
  // Arah cahayanya tetap sepanjang hari, jadi bayangan hanya berubah saat keretanya berganti atau pintunya bergerak.
  const perbaruiBayangan = () => {
    cahaya.aturBayangan(-19, 0, 32, 1, 1); // seluruh rangkaian dan tanah di sekitar gerbong depan
    const { left, right, top, bottom, near, far } = matahari.shadow.camera;
    SERAGAM.ukurBayang.value.set(1 / (right - left), 1 / (top - bottom), far - near);
    renderer.shadowMap.needsUpdate = true;
  };
  // Dua set pantulan, siang dan malam, dipotret dari adegannya sendiri; pertukarannya disamarkan dengan meredup sebentar.
  const potretDua = (letak: V3) => {
    const lama = menit;
    aturJam();
    perbaruiBayangan();
    const hasil = [SIANG, MALAM].map((m) => {
      menit = m;
      aturJam();
      return potret(letak);
    });
    menit = lama;
    return hasil;
  };
  type Dunia = { permukaan: Awaited<ReturnType<typeof panggangPermukaan>>; latar: ReturnType<typeof buatLatar>; pantulan: THREE.WebGLRenderTarget[] };
  let dunia: Dunia | null = null;
  let menungguDunia: Promise<void> | null = null;
  let lapor: (maju: number) => void = () => {};
  const siapkanDunia = async () => {
    const permukaan = await panggangPermukaan(renderer, (m) => lapor(0.16 * m));
    if (lepas) return permukaan.buang();
    dunia = { permukaan, latar: buatLatar(scene, permukaan.peta), pantulan: [] };
    // langit sederhana menerangi potretan pertama; sesudah itu pantulannya diambil dari adegan ini sendiri
    const kasar = pm.fromScene(langitPantul());
    scene.environment = kasar.texture;
    renderer.setRenderTarget(pasca.sasaran);
    await renderer.compileAsync(scene, kamera);
    if (lepas) return;
    lapor(0.2);
    dunia.pantulan = potretDua([0, 0, 2.2]);
    kasar.dispose();
  };

  // ---- rangkaian yang sedang ditampilkan
  type Kereta = { bahan: ReturnType<typeof bahanKereta>; gambar: THREE.Texture; rangkaian: THREE.Group; pantulan: THREE.WebGLRenderTarget[]; geser: THREE.Material; rinci: { geo: THREE.BufferGeometry; batas: number[]; x: number }[]; buang: { dispose(): void }[] };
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
  const bongkar = () => {
    if (!kereta) return;
    scene.remove(kereta.rangkaian);
    for (const x of [...kereta.buang, ...kereta.pantulan, ...Object.values(kereta.bahan), kereta.gambar, kereta.geser]) x.dispose();
    kereta = null;
    buangBahan(SKALA);
  };
  const aturPantulan = (malam: number) => {
    const k = +(malam > 0.5);
    scene.environment = dunia!.pantulan[k].texture;
    // ditulis tiap frame, karena cahaya.atur() juga mengisinya untuk peta
    scene.environmentIntensity = (k ? 0.9 : 1) * Math.min(1, 0.25 + 3 * Math.abs(malam - 0.5));
    if (!kereta?.pantulan.length) return;
    for (const m of Object.values(kereta.bahan)) if (m instanceof THREE.MeshStandardMaterial && m.userData.dalam) m.envMap = kereta.pantulan[k].texture;
  };

  let lalu = performance.now();
  let id = 0;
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
    const dalam = DI_DALAM.includes(sudutKini);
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

    DETIK.value = (kini / 1000) % 3600;
    const malam = aturJam();
    aturPantulan(malam);
    if (pintu !== pintuLama) perbaruiBayangan();
    pandang.copy(kendali.target).sub(kamera.position).setZ(0).normalize().setZ(0.55);
    SERAGAM.arahTepi.value.copy(pandang).normalize();
    // Bingkai jendela, pegangan, dan pegas gerbong yang jauh lebih tipis dari satu piksel: digambar pun hanya jadi bintik.
    for (const { geo, batas, x } of kereta!.rinci) {
      const jauh = Math.hypot(Math.max(0, Math.abs(kamera.position.x - x) - XE), kamera.position.y, kamera.position.z - 2);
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
    // Rakit satu tipe kereta. Pekerjaannya dipecah per gerbong dan per tekstur, dan shadernya dikompilasi driver di latar
    // belakang, supaya layar persiapan sempat diperbarui. onMaju: 0..1, dan 1 baru sesudah keretanya tergambar.
    async tampilkan(g: KunciGaya, onMaju: (maju: number) => void) {
      const ini = ++giliran;
      const jeda = () => new Promise((r) => setTimeout(r));
      const usang = () => ini !== giliran;
      menyiapkan = true;
      lapor = onMaju;
      bongkar();
      await (menungguDunia ??= siapkanDunia());
      if (usang() || !dunia) return;
      onMaju(0.25);
      await jeda();
      tipe = g;
      const p = PROFIL[g];
      const u = ukuranRuang(p, true);
      dunia.latar.listrik.visible = KRL.includes(g) || g === "mrt";
      SERAGAM.badan.value.set(p.lebar / 2, p.puncak, p.kaca[0], p.kaca[1]);
      SERAGAM.ruangMin.value.set(-XE + 0.12, -u.yw, u.zl);
      SERAGAM.ruangMaks.value.set(XE - 0.12, u.yw, u.zp - 0.02);
      SERAGAM.probe.value.set(0, 0, u.zl + 1.35);

      const { peta } = dunia.permukaan;
      const gambarDalam = teksturDalam(g);
      const bahan = bahanKereta(peta, gambarDalam);
      const baru: Kereta = (kereta = { bahan, gambar: gambarDalam, rangkaian: new THREE.Group(), pantulan: [], geser: bahanBayangan(), rinci: [], buang: [] });
      scene.add(baru.rangkaian);
      const isi = Object.values(bahan).filter((m): m is THREE.MeshStandardMaterial => m instanceof THREE.MeshStandardMaterial && m.userData.dalam);
      // sebelum pantulan isi gerbong ada, langit luar yang diredupkan menggantikannya
      for (const m of isi) Object.assign(m, { envMap: dunia.pantulan[0].texture, envMapIntensity: 0.3 });
      const jenis: JenisGerbong[] = g === "lrtj" ? ["depan", "belakang"] : ["depan", "panto", "belakang"];
      for (const [i, j] of jenis.entries()) {
        await jeda();
        if (usang()) return;
        const kabin = j !== "panto";
        const bentuk = rakitPamer(g, kabin, j === "panto", bahan, i === 0);
        const stiker = stikerPamer(g, j === "belakang", SKALA, olahStiker(peta));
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
          if (m.castShadow) m.customDepthMaterial = baru.geser;
          gerbong.add(m);
          baru.buang.push(geo);
        };
        for (const { geo, batas } of bentuk.bagian) baru.rinci.push({ geo, batas, x: gerbong.position.x });
        for (const { geo, mat } of bentuk.bagian) pasang(geo, mat, mat === bahan.tutup ? -1 : mat.transparent ? 4 : 0);
        for (const { geo, mat } of bentuk.isi) pasang(geo, mat, 1 + i / 10); // yang dekat kamera dalam lebih dulu
        pasang(bentuk.sisi, stiker.sisi, 2);
        pasang(bentuk.stiker, stiker.muka, 3);
        baru.rangkaian.add(gerbong);
        onMaju(0.25 + (0.45 * (i + 1)) / jenis.length);
      }
      const tekstur = new Set<THREE.Texture>();
      baru.rangkaian.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const x of Object.values(o.material)) if (x instanceof THREE.Texture && !x.isRenderTargetTexture) tekstur.add(x);
      });
      for (const t of tekstur) {
        await jeda();
        if (usang()) return;
        renderer.initTexture(t);
      }
      onMaju(0.8);
      renderer.setRenderTarget(pasca.sasaran); // varian shader yang sama dengan yang dipakai saat menggambar
      await renderer.compileAsync(scene, kamera);
      if (usang()) return;
      onMaju(0.9);
      await jeda();
      if (usang()) return;
      baru.pantulan = potretDua([0, 0, u.zl + 1.35]);
      for (const m of isi) m.envMapIntensity = 1;
      lalu = performance.now(); // persiapan yang lama tidak dihitung sebagai frame lambat
      saatTampil = () => onMaju(1);
      menyiapkan = false;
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
      lepas = true;
      giliran++;
      cancelAnimationFrame(id);
      pengamat.disconnect();
      kendali.dispose();
      bongkar();
      dunia?.latar.buang();
      dunia?.permukaan.buang();
      dunia?.pantulan.forEach((x) => x.dispose());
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
