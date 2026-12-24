import { XE, BAHAN, type Cetak, instans, selesai } from "./rakit";
import { PROFIL } from "./profil";
import { DIESEL, gerbong, kunciGerbong } from "./kereta";
import { papanStasiun, VARIAN_PERON, peronBagian, LAMPU_PERON, LAMPU_PERON_GEO, SINAR, GEDUNG } from "./stasiun";
import { BAYANGAN, SOROT, TIANG, JARAK_TIANG, TIANG_MAKS, TINGGI_KAWAT, PALANG, KILAU, BAYANG_BULAT, BAHAN_POHON, POHON } from "./properti";
import { buatCahaya } from "./cahaya";
import { HEMAT } from "./interior";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MercatorCoordinate, type CustomLayerInterface, type Map as MaplibreMap } from "maplibre-gl";
import { waktu } from "@/lib/jam";
import { menitDari } from "@/lib/posisi";
import { PANJANG, type Pose, type Skala } from "@/lib/gerbong";
import { ZOOM_3D } from "@/lib/peta/konstanta";
import { JANGKAU_POHON, mercX, mercY, ZOOM_POHON } from "@/lib/langit";

// Custom layer three.js di atas peta: kereta, stasiun, palang, dan pohon.
export type Peron = { lng: number; lat: number; arah: number; nama: string; besar: boolean };
export type Perlintasan = { lng: number; lat: number; jalan: number; rel: number };
export type Pohon = { mx: number; my: number; jenis: number; besar: number; putar: number; rona: number };
type Tiang = { mx: number; my: number; arah: number; garis: number; urut: number };
type DataPalang = Perlintasan & { mx: number; my: number; asli: Perlintasan };
const PALANG_MAKS = 48;
const JANGKAU_PALANG = 1500;
const DEKAT_PALANG = 170;
const KILAU_MAKS = 512;
const ASAP_MAKS = 400;
// Di bawah zoom ini roda, atap, dan sambungan terlalu kecil untuk terlihat.
const ZOOM_RINCI = 16.3;
const SOROT_MAKS = 64;
const UMUR_ASAP = 2.4;
const PERON_MAKS = 40;
const JANGKAU_PERON = 1500;
const PAPAN_JANGKAU = 1200;
const PAPAN_BUANG = 4000;
const POHON_MAKS = 700; // semua jenis; ±100 segitiga per pohon
// Makin dekat kamera, makin sempit sebaran pohon yang mungkin terlihat.
const jangkauPohon = (zoom: number) => Math.min(JANGKAU_POHON, Math.max(500, 500 * 2 ** (17 - zoom)));
// Benda diam baru dihitung ulang bila pusat peta bergeser sejauh ini (m), atau skala/zoom/data/menit berubah.
const GESER_STATIS = 200;
// Titik nol adegan dipindah bila pusat menjauh sejauh ini (m), supaya koordinat float tetap kecil.
const GESER_JANGKAR = 1500;

export function lapisanKereta3d(id: string, gelap: boolean) {
  let map: MaplibreMap | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.matrixWorldAutoUpdate = false;
  const cahaya = buatCahaya(scene, gelap);
  const { arahMatahari } = cahaya;
  let mendung = 0;
  let hemat = false;
  const tambah = <T extends THREE.Object3D>(o: T) => {
    scene.add(o);
    return o;
  };
  const imDari = (c: Cetak, n: number) => c.map((b) => tambah(instans(b.geo, b.mat, n)));

  // Benda diam: matriksnya hanya ditulis di bangunStatis.
  const tiang = tambah(instans(TIANG(), new THREE.MeshStandardMaterial({ color: "#6f767e", metalness: 0.5, roughness: 0.45 }), TIANG_MAKS));
  const kawatPos = new Float32Array(TIANG_MAKS * TINGGI_KAWAT.length * 6);
  const kawatGeo = new THREE.BufferGeometry();
  kawatGeo.setAttribute("position", new THREE.BufferAttribute(kawatPos, 3));
  const kawat = tambah(new THREE.LineSegments(kawatGeo, new THREE.LineBasicMaterial({ color: "#2f3338" })));
  kawat.frustumCulled = false;
  const peronIm = Array.from({ length: VARIAN_PERON }, (_, k) => imDari(peronBagian(k), PERON_MAKS));
  const gedungIm = imDari(GEDUNG(), PERON_MAKS);
  const lampuPeronIm = tambah(instans(LAMPU_PERON_GEO(), LAMPU_PERON, PERON_MAKS * VARIAN_PERON));
  const sinarIm = tambah(instans(SINAR().geo, SINAR().mat, PERON_MAKS * VARIAN_PERON));
  const tiangPalang = imDari(PALANG().tiang, PALANG_MAKS * 2);
  const garduPalang = imDari(PALANG().gardu, PALANG_MAKS);
  const pohonIm = POHON().map((g) => tambah(instans(g, BAHAN_POHON, POHON_MAKS)));
  const bayangPohon = tambah(instans(BAYANG_BULAT().geo, BAYANG_BULAT().mat, POHON_MAKS));
  bayangPohon.renderOrder = -1;
  // Benda bergerak: ditulis tiap frame.
  const lenganPalang = imDari(PALANG().lengan, PALANG_MAKS * 2);
  const lampuPalang = tambah(instans(new THREE.BoxGeometry(0.03, 0.2, 0.2), new THREE.MeshBasicMaterial({ toneMapped: false }), PALANG_MAKS * 4));
  const buatBayangan = (n: number) => {
    const im = tambah(instans(BAYANGAN().geo, BAYANGAN().mat, n));
    im.renderOrder = -1;
    return im;
  };
  let bayanganIm = buatBayangan(64);
  const sorotIm = tambah(instans(SOROT().geo, SOROT().mat, SOROT_MAKS));
  const asap = tambah(
    instans(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: "#8e9197", roughness: 1, transparent: true, opacity: 0.3, depthWrite: false }),
      ASAP_MAKS,
    ),
  );
  const kilauIm = tambah(instans(KILAU().geo, KILAU().mat, KILAU_MAKS));
  kilauIm.renderOrder = 1; // sesudah stiker muka kereta, yang juga transparan
  // instanceColor dibuat dari awal supaya shader yang dikompilasi di muka sudah varian yang benar.
  for (const im of [lampuPalang, kilauIm, ...pohonIm]) im.setColorAt(0, new THREE.Color());
  const instansGerbong = new Map<string, { ims: THREE.InstancedMesh[]; buka: (THREE.InstancedBufferAttribute | undefined)[] }>();

  let peronData: (Peron & { mx: number; my: number })[] = [];
  const papanObj: (ReturnType<typeof papanStasiun> | undefined)[] = [];
  let tiangData: Tiang[] = [];
  let palangData: DataPalang[] = [];
  let pohonData: Pohon[] = [];
  let pose: Pose[] = [];
  let skala: Skala = { panjang: 1, lebar: 1 };
  let envSiap = false;
  let perluKompil = false;
  let antre: Pose[] = [];
  const tekstur: THREE.Texture[] = []; // belum dikirim ke GPU
  let siap: (() => void) | null = null;
  let versiData = 0;
  const bukaPalang = new WeakMap<Perlintasan, number>();
  const palangDekat: { p: DataPalang; dasar: [THREE.Matrix4, THREE.Matrix4] }[] = [];
  let nPalangDekat = 0;
  const kepul: { mx: number; my: number; z: number; umur: number; sl: number }[] = [];
  const kelompok = new Map<string, Pose[]>();
  const matGerbong: THREE.Matrix4[] = [];
  const titikKereta: number[] = [];
  let waktuLalu = 0;
  let bingkai = 0;
  let kunciStatis = "";
  const pusatStatis = { x: Infinity, y: Infinity };

  const bantu = new THREE.Matrix4();
  const L = new THREE.Matrix4();
  const T = new THREE.Matrix4();
  const R = new THREE.Matrix4();
  const PUTAR_BALIK = new THREE.Matrix4().makeRotationZ(Math.PI);
  const tanpaPutar = new THREE.Quaternion();
  const putar = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "ZYX");
  const sumbuZ = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const ukuran = new THREE.Vector3();
  const mata = new THREE.Vector4();
  const mataV = new THREE.Vector3();
  const warna = new THREE.Color();
  const KILAU_PUTIH = new THREE.Color(1, 0.9, 0.7);
  const KILAU_MERAH = new THREE.Color(1, 0.1, 0.05);
  const LAMPU_MERAH = new THREE.Color(1, 0.12, 0.08);
  const LAMPU_REDUP = new THREE.Color(0.22, 0.05, 0.05);
  const pandang = new THREE.Frustum();
  const bola = new THREE.Sphere();
  const mKilau = new THREE.Matrix4();
  const besarKilau = new THREE.Vector3();
  let nKilau = 0;
  // Pendar lampu sebagai papan yang selalu menghadap kamera.
  const tambahKilau = (p: THREE.Vector3, besar: number, w: THREE.Color, kuat: number) => {
    if (nKilau >= KILAU_MAKS) return;
    mKilau.lookAt(mataV, p, sumbuZ).scale(besarKilau.setScalar(besar)).setPosition(p);
    kilauIm.setMatrixAt(nKilau, mKilau);
    kilauIm.setColorAt(nKilau++, warna.copy(w).multiplyScalar(kuat));
  };

  // Titik nol adegan (merkator) dan skala meter→merkator di sana.
  const jangkar = { x: 0, y: 0, s: 1, versi: 0 };
  const ke = (mx: number, my: number, z = 0) => v.set((mx - jangkar.x) / jangkar.s, -(my - jangkar.y) / jangkar.s, z);

  const bangunStatis = (px: number, py: number, s: number, zoom: number) => {
    const lebar = skala.lebar;

    let nTiang = 0;
    let nKawat = 0;
    if (zoom >= 16.5) {
      const r = 1800 * s;
      let lalu: Tiang | null = null;
      let lx = 0;
      let ly = 0;
      for (const t of tiangData) {
        if (nTiang >= TIANG_MAKS) break;
        if (Math.abs(t.mx - px) > r || Math.abs(t.my - py) > r) {
          lalu = null;
          continue;
        }
        ke(t.mx, t.my);
        const x = v.x;
        const y = v.y;
        tiang.setMatrixAt(nTiang++, bantu.compose(v, putar.setFromAxisAngle(sumbuZ, t.arah), ukuran.set(1, lebar, lebar)));
        if (lalu && lalu.garis === t.garis && t.urut === lalu.urut + 1)
          for (const h of TINGGI_KAWAT) kawatPos.set([lx, ly, h * lebar, x, y, h * lebar], nKawat++ * 6);
        lalu = t;
        lx = x;
        ly = y;
      }
    }
    selesai(tiang, nTiang);
    kawatGeo.setDrawRange(0, nKawat * 2);
    kawatGeo.attributes.position.needsUpdate = true;
    kawat.visible = nKawat > 0;

    const nPeron = [0, 0, 0];
    let nGedung = 0;
    let nLampu = 0;
    let papanBaru = false;
    let tunda = false;
    for (let i = 0; i < peronData.length; i++) {
      const p = peronData[i];
      const jauh = Math.max(Math.abs(p.mx - px), Math.abs(p.my - py)) / s;
      let papan = papanObj[i];
      if (papan && jauh > PAPAN_BUANG) {
        scene.remove(papan.mesh);
        papan.buang();
        papan = papanObj[i] = undefined;
      }
      const k = i % VARIAN_PERON;
      if (zoom < 16 || jauh > JANGKAU_PERON || nPeron[k] >= PERON_MAKS) {
        if (papan) papan.mesh.visible = false;
        continue;
      }
      bantu.compose(ke(p.mx, p.my), putar.setFromAxisAngle(sumbuZ, p.arah), ukuran.set(1, lebar, lebar));
      for (const im of peronIm[k]) im.setMatrixAt(nPeron[k], bantu);
      nPeron[k]++;
      lampuPeronIm.setMatrixAt(nLampu, bantu);
      sinarIm.setMatrixAt(nLampu++, bantu);
      if (p.besar && nGedung < PERON_MAKS) {
        for (const im of gedungIm) im.setMatrixAt(nGedung, bantu);
        nGedung++;
      }
      if (jauh > PAPAN_JANGKAU) {
        if (papan) papan.mesh.visible = false;
        continue;
      }
      // Satu papan baru (kanvas + tekstur) per frame, supaya tidak menumpuk di satu frame.
      if (!papan) {
        if (papanBaru) {
          tunda = true;
          continue;
        }
        papanBaru = true;
        scene.add((papan = papanObj[i] = papanStasiun(p.nama)).mesh);
      }
      papan.letak(bantu, lebar);
    }
    peronIm.forEach((ims, k) => ims.forEach((im) => selesai(im, nPeron[k])));
    gedungIm.forEach((im) => selesai(im, nGedung));
    selesai(lampuPeronIm, nLampu);
    selesai(sinarIm, nLampu);
    if (tunda) {
      kunciStatis = "";
      map?.triggerRepaint();
    }

    let nSisi = 0;
    nPalangDekat = 0;
    if (zoom >= 16)
      for (const p of palangData) {
        if (nPalangDekat >= PALANG_MAKS) break;
        if (Math.abs(p.mx - px) > JANGKAU_PALANG * s || Math.abs(p.my - py) > JANGKAU_PALANG * s) continue;
        const slot = (palangDekat[nPalangDekat] ??= { p, dasar: [new THREE.Matrix4(), new THREE.Matrix4()] });
        slot.p = p;
        ke(p.mx, p.my);
        const x = v.x;
        const y = v.y;
        const d = (5.5 * lebar) / Math.max(0.4, Math.abs(Math.sin(p.jalan - p.rel)));
        slot.dasar.forEach((D, sisi) => {
          const th = p.jalan + sisi * Math.PI;
          D.compose(v.set(x + Math.cos(th) * d, y + Math.sin(th) * d, 0), putar.setFromAxisAngle(sumbuZ, th), ukuran.setScalar(lebar));
          for (const im of tiangPalang) im.setMatrixAt(nSisi, D);
          nSisi++;
        });
        for (const im of garduPalang) im.setMatrixAt(nPalangDekat, slot.dasar[0]);
        nPalangDekat++;
      }
    tiangPalang.forEach((im) => selesai(im, nSisi));
    garduPalang.forEach((im) => selesai(im, nPalangDekat));

    const nPohon = [0, 0];
    let nBayang = 0;
    if (zoom >= ZOOM_POHON && !hemat) {
      const r = jangkauPohon(zoom) * s;
      const dekat = pohonData.filter((t) => Math.abs(t.mx - px) <= r && Math.abs(t.my - py) <= r);
      // Terlalu banyak: dijarangkan merata menurut nilai acak tiap pohon, bukan dipotong di urutan tertentu.
      const sisakan = (POHON_MAKS / dekat.length) * 2 * Math.PI;
      const sl = Math.sqrt(lebar);
      const datar = Math.hypot(arahMatahari.x, arahMatahari.y) || 1;
      const ux = -arahMatahari.x / datar;
      const uy = -arahMatahari.y / datar;
      const kot = Math.min(1.6, datar / Math.max(0.3, arahMatahari.z));
      const sudut = Math.atan2(uy, ux);
      for (const t of dekat) {
        const k = t.jenis;
        if (t.putar > sisakan || nBayang >= POHON_MAKS) continue;
        const sk = t.besar * sl;
        ke(t.mx, t.my);
        const x = v.x;
        const y = v.y;
        pohonIm[k].setMatrixAt(nPohon[k], bantu.compose(v, putar.setFromAxisAngle(sumbuZ, t.putar), ukuran.setScalar(sk)));
        pohonIm[k].setColorAt(nPohon[k]++, warna.setRGB(0.82 + 0.3 * t.rona, 1.02 - 0.1 * t.rona, 0.85 - 0.08 * t.rona));
        // Bayangan tajuk jatuh sejauh tinggi × kotangen elevasi matahari.
        const jari = (k ? 2.4 : 3) * sk;
        const geser = (k ? 7 : 4.6) * sk * kot;
        bayangPohon.setMatrixAt(
          nBayang++,
          bantu.compose(v.set(x + ux * geser, y + uy * geser, 0.04), putar.setFromAxisAngle(sumbuZ, sudut), ukuran.set(2 * jari + 0.6 * geser, 2 * jari, 1)),
        );
      }
    }
    pohonIm.forEach((im, k) => selesai(im, nPohon[k]));
    selesai(bayangPohon, nBayang);
  };

  // Instans satu tipe gerbong; dibangun saat pertama disiapkan/dipakai atau kapasitasnya kurang.
  const setGerbong = (k: string, ps: Pose, perlu: number) => {
    let set = instansGerbong.get(k);
    if (set && set.ims[0].instanceMatrix.count >= perlu) return set;
    for (const im of set?.ims ?? []) {
      scene.remove(im);
      im.dispose();
    }
    const bagian = gerbong(ps.gaya, ps.jenis, ps.warna, k);
    const n = Math.max(8, perlu * 2);
    set = {
      ims: bagian.map((b) => tambah(instans(b.geo, b.mat, n))),
      buka: bagian.map((b) => {
        if (b.mat === BAHAN().nyala) return undefined;
        const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
        b.geo.setAttribute("buka", a);
        return a;
      }),
    };
    instansGerbong.set(k, set);
    return set;
  };
  // Dicicil ±8 ms per jeda, hanya saat peta diam.
  const cicilGerbong = () =>
    setTimeout(() => {
      if (!map) return;
      const batas = performance.now() + 8;
      while (antre.length && !map.isMoving() && performance.now() < batas) {
        const ps = antre.pop()!;
        if (!instansGerbong.size) perluKompil = true;
        for (const im of setGerbong(kunciGerbong(ps), ps, 1).ims) {
          const m = im.material as THREE.MeshStandardMaterial;
          for (const t of [m.map, m.emissiveMap]) if (t) tekstur.push(t);
        }
      }
      if (antre.length) cicilGerbong();
      map.triggerRepaint();
    }, 16);

  // Benda bergerak, ditulis ulang tiap frame.
  const gambarKereta = (kini: number, dt: number, f: number, zoom: number) => {
      const malam = 1 - f;
      titikKereta.length = 0;
      const geserBay = f > 0.05 ? Math.min(3.5, 1.6 / Math.tan(Math.max(0.2, Math.asin(arahMatahari.z)))) * skala.lebar : 0;
      const datar = Math.hypot(arahMatahari.x, arahMatahari.y) || 1;
      const bx = (-arahMatahari.x / datar) * geserBay;
      const by = (-arahMatahari.y / datar) * geserBay;
      for (const daftar of kelompok.values()) daftar.length = 0;
      pandang.setFromProjectionMatrix(L);
      for (const ps of pose) {
        const mx = mercX(ps.lng);
        const my = mercY(ps.lat);
        titikKereta.push(mx, my); // palang tetap menutup untuk kereta di luar layar
        // Gerbong di luar layar tidak digambar; yang depan diberi jarak lebih untuk sorot lampunya.
        bola.center.copy(ke(mx, my, 2));
        bola.radius = (ps.jenis === "depan" ? 58 : 13) * skala.panjang + 5 * skala.lebar;
        if (!pandang.intersectsSphere(bola)) continue;
        const k = kunciGerbong(ps);
        let daftar = kelompok.get(k);
        if (!daftar) kelompok.set(k, (daftar = []));
        daftar.push(ps);
      }
      while (matGerbong.length < pose.length) matGerbong.push(new THREE.Matrix4());
      if (bayanganIm.instanceMatrix.count < pose.length) {
        scene.remove(bayanganIm);
        bayanganIm.dispose();
        bayanganIm = buatBayangan(pose.length * 2);
      }
      let nBay = 0;
      let nSorot = 0;
      let baru = false;
      bingkai++;
      for (const [k, daftar] of kelompok) {
        if (!daftar.length) continue;
        // Paling banyak satu tipe gerbong dibangun per frame; sisanya muncul di frame berikutnya.
        if (!instansGerbong.has(k)) {
          if (baru) continue;
          baru = true;
        }
        const bagian = gerbong(daftar[0].gaya, daftar[0].jenis, daftar[0].warna, k);
        const set = setGerbong(k, daftar[0], daftar.length);
        const lebarBuka = PROFIL[daftar[0].gaya].lebarPintu / 2 - 0.05;
        for (let i = 0; i < daftar.length; i++) {
          const ps = daftar[i];
          const mx = mercX(ps.lng);
          const my = mercY(ps.lat);
          ke(mx, my);
          const x = v.x;
          const y = v.y;
          const goyang = 0.006 * Math.sin(kini / 160 + ps.urut * 1.7) * Math.min(1, ps.laju / 60);
          euler.set(ps.miring + goyang, 0, ps.arah);
          const M = matGerbong[i].compose(v.set(x, y, 0), putar.setFromEuler(euler), ukuran.set(skala.panjang, skala.lebar, skala.lebar));
          const c = Math.cos(ps.arah);
          const sn = Math.sin(ps.arah);
          const lx = (bx * c + by * sn) / skala.panjang;
          const ly = (-bx * sn + by * c) / skala.lebar;
          bantu
            .compose(v.set(x, y, 0), putar.setFromAxisAngle(sumbuZ, ps.arah), ukuran.set(skala.panjang, skala.lebar, skala.lebar))
            .multiply(T.compose(v.set(lx / 2, ly / 2, 0.03), tanpaPutar, ukuran.set(1 + Math.abs(lx) / (PANJANG + 2.5), 1 + Math.abs(ly) / 4.6, 1)));
          bayanganIm.setMatrixAt(nBay++, bantu);
          if (ps.jenis === "depan" && nSorot < SOROT_MAKS) sorotIm.setMatrixAt(nSorot++, bantu.copy(M).multiply(T.makeTranslation(XE + 23, 0, 0.06)));
          if (DIESEL[ps.gaya] && kepul.length < ASAP_MAKS && Math.random() < (0.8 + 6 * ps.gas) * dt)
            kepul.push({ mx, my, z: (PROFIL[ps.gaya].puncak + 0.3) * skala.lebar, umur: 0, sl: skala.lebar });
          if (ps.jenis === "depan" || ps.jenis === "belakang") {
            const depan = ps.jenis === "depan";
            for (let sy = -1; sy <= 1; sy += 2)
              tambahKilau(
                v.set(depan ? XE + 0.5 : -XE - 0.5, sy * (depan ? 0.8 : 1), 1.55).applyMatrix4(M),
                (depan ? 1.8 : 1.1) * skala.lebar,
                depan ? KILAU_PUTIH : KILAU_MERAH,
                0.3 + 0.7 * malam,
              );
          }
          bantu.copy(M);
          if (bagian[0].putar) bantu.multiply(PUTAR_BALIK);
          for (let j = 0; j < set.ims.length; j++) {
            set.ims[j].setMatrixAt(i, bantu);
            set.buka[j]?.setXY(i, ps.pintu * lebarBuka, ps.urut);
          }
        }
        set.ims.forEach((im, j) => {
          selesai(im, daftar.length);
          im.userData.bingkai = bingkai;
          im.geometry.setDrawRange(0, zoom < (hemat ? 17.5 : ZOOM_RINCI) ? bagian[j].inti : Infinity);
        });
        for (const a of set.buka) if (a) a.needsUpdate = true;
      }
      for (const { ims } of instansGerbong.values()) if (ims[0].userData.bingkai !== bingkai) for (const im of ims) im.visible = false;
      selesai(bayanganIm, nBay);
      selesai(sorotIm, nSorot);
  };

  const gambarAsap = (dt: number, s: number) => {
      let nAsap = 0;
      for (const k of kepul) {
        k.umur += dt;
        if (k.umur > UMUR_ASAP) continue;
        k.z += 1.8 * k.sl * dt;
        k.mx += 0.6 * dt * s;
        const t = k.umur / UMUR_ASAP;
        const r = k.sl * (0.5 + 2.2 * t) * (t > 0.75 ? (1 - t) / 0.25 : 1);
        asap.setMatrixAt(nAsap, bantu.compose(ke(k.mx, k.my, k.z), tanpaPutar, ukuran.setScalar(Math.max(0.01, r))));
        kepul[nAsap++] = k;
      }
      kepul.length = nAsap;
      selesai(asap, nAsap);
  };

  const gambarPalang = (kini: number, dt: number, s: number, malam: number) => {
      let nLengan = 0;
      let nLampu = 0;
      const kedip = Math.floor(kini / 450) % 2;
      const dekat2 = (DEKAT_PALANG * s) ** 2;
      for (let i = 0; i < nPalangDekat; i++) {
        const { p, dasar } = palangDekat[i];
        let tutup = false;
        for (let j = 0; j < titikKereta.length && !tutup; j += 2) {
          const dx = titikKereta[j] - p.mx;
          const dy = titikKereta[j + 1] - p.my;
          tutup = dx * dx + dy * dy < dekat2;
        }
        const buka = Math.min(1, Math.max(0, (bukaPalang.get(p.asli) ?? 1) + ((tutup ? -1 : 1) * dt) / 3));
        bukaPalang.set(p.asli, buka);
        const nyala = tutup || buka < 1;
        for (const D of dasar) {
          bantu.copy(D).multiply(T.makeTranslation(-0.3, -4.2, 1)).multiply(R.makeRotationX(buka * 1.45));
          for (const im of lenganPalang) im.setMatrixAt(nLengan, bantu);
          nLengan++;
          for (let k = 0; k < 2; k++) {
            const dy = k ? 0.32 : -0.32;
            const hidup = nyala && k === kedip;
            lampuPalang.setMatrixAt(nLampu, bantu.copy(D).multiply(T.makeTranslation(0.31, -4.2 + dy, 2.45)));
            lampuPalang.setColorAt(nLampu++, hidup ? LAMPU_MERAH : LAMPU_REDUP);
            if (hidup) tambahKilau(v.set(0.6, -4.2 + dy, 2.45).applyMatrix4(D), 1.6 * skala.lebar, KILAU_MERAH, 0.5 + 0.5 * malam);
          }
        }
      }
      lenganPalang.forEach((im) => selesai(im, nLengan));
      selesai(lampuPalang, nLampu);
  };

  const layer: CustomLayerInterface = {
    id,
    type: "custom",
    renderingMode: "3d",
    onAdd(m, gl) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl });
      renderer.autoClear = false;
      renderer.toneMapping = THREE.NeutralToneMapping;
      envSiap = false;
      if (antre.length) cicilGerbong();
    },
    onRemove() {
      renderer?.dispose();
      renderer = null;
      map = null;
    },
    render(gl, args) {
      if (!renderer || !map) return;
      if (!envSiap) {
        const pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
        pm.dispose();
        envSiap = true;
        perluKompil = true;
      }
      // Shader dan tekstur dikirim ke driver di muka, bukan saat benda pertama kali muncul di tengah zoom.
      if (perluKompil || tekstur.length) {
        renderer.resetState();
        if (perluKompil) renderer.compile(scene, camera);
        perluKompil = false;
        for (let i = 0; i < 4 && tekstur.length; i++) renderer.initTexture(tekstur.pop()!);
        map.triggerRepaint();
      } else if (siap && !antre.length) {
        siap();
        siap = null;
      }
      const zoom = map.getZoom();
      if (zoom < ZOOM_3D) return; // dari sejauh ini tidak ada benda 3D yang tampak
      const pusat = MercatorCoordinate.fromLngLat(map.getCenter(), 0);
      const s = pusat.meterInMercatorCoordinateUnits();
      if (Math.abs(pusat.x - jangkar.x) > GESER_JANGKAR * s || Math.abs(pusat.y - jangkar.y) > GESER_JANGKAR * s) {
        jangkar.x = pusat.x;
        jangkar.y = pusat.y;
        jangkar.s = s;
        jangkar.versi++;
      }
      L.fromArray(args.defaultProjectionData.mainMatrix).multiply(T.makeTranslation(jangkar.x, jangkar.y, 0).scale(ukuran.set(jangkar.s, -jangkar.s, jangkar.s)));
      mata.set(0, 0, 1, 0).applyMatrix4(T.copy(L).invert());
      if (Math.abs(mata.w) > 1e-12) mataV.set(mata.x / mata.w, mata.y / mata.w, mata.z / mata.w);
      camera.projectionMatrix.copy(L).multiply(T.makeTranslation(mataV.x, mataV.y, mataV.z));
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.matrixWorld.makeTranslation(mataV.x, mataV.y, mataV.z);
      camera.matrixWorldInverse.makeTranslation(-mataV.x, -mataV.y, -mataV.z);

      const menit = menitDari(waktu());
      const f = cahaya.atur(menit, mendung);
      const kini = performance.now();
      const dt = waktuLalu ? Math.min(0.1, (kini - waktuLalu) / 1000) : 0;
      waktuLalu = kini;

      // Lebar dikuantisasi per 1/4 oktaf (≈19%): zoom hanya membangun ulang statis beberapa kali, bukan tiap frame.
      const kunci = `${jangkar.versi}|${Math.round(Math.log2(skala.lebar) * 4)}|${+(zoom >= ZOOM_POHON)}${+(zoom >= 16)}${+(zoom >= 16.5)}|${Math.round(zoom * 2)}|${versiData}|${Math.floor(menit / 10)}`;
      if (kunci !== kunciStatis || Math.abs(pusat.x - pusatStatis.x) > GESER_STATIS * s || Math.abs(pusat.y - pusatStatis.y) > GESER_STATIS * s) {
        kunciStatis = kunci;
        pusatStatis.x = pusat.x;
        pusatStatis.y = pusat.y;
        bangunStatis(pusat.x, pusat.y, s, zoom);
      }

      nKilau = 0;
      gambarKereta(kini, dt, f, zoom);
      gambarAsap(dt, s);
      gambarPalang(kini, dt, s, 1 - f);
      selesai(kilauIm, nKilau);

      renderer.resetState();
      renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      renderer.render(scene, camera);
    },
  };

  return {
    layer,
    siapkan(p: Pose[], selesai: () => void) {
      siap = selesai;
      // Gerbong depan diambil lebih dulu (pop): ia memuat semua bahan, jadi semua shader dikompilasi sekali di awal.
      antre = [...new Map(p.map((x) => [kunciGerbong(x), x])).values()].sort((a, b) => +(a.jenis === "depan") - +(b.jenis === "depan"));
      if (map) cicilGerbong();
    },
    atur(p: Pose[], s: Skala) {
      pose = p;
      skala = s;
      map?.triggerRepaint();
    },
    aturPeron(p: Peron[]) {
      for (const x of papanObj.splice(0)) {
        if (!x) continue;
        scene.remove(x.mesh);
        x.buang();
      }
      peronData = p.map((x) => ({ ...x, mx: mercX(x.lng), my: mercY(x.lat) }));
      versiData++;
      map?.triggerRepaint();
    },
    aturKawat(garis: [number, number][][]) {
      tiangData = [];
      const ada = new Set<string>();
      garis.forEach((g, gi) => {
        let urut = 0;
        let mulai = 0;
        for (let i = 1; i < g.length; i++) {
          const [a, b] = [g[i - 1], g[i]];
          const kx = Math.cos((a[1] * Math.PI) / 180);
          const dx = (b[0] - a[0]) * kx * 111_320;
          const dy = (b[1] - a[1]) * 111_320;
          const l = Math.hypot(dx, dy);
          if (!l) continue;
          const arah = Math.atan2(dy, dx);
          let d = mulai;
          for (; d < l; d += JARAK_TIANG) {
            const lng = a[0] + ((b[0] - a[0]) * d) / l;
            const lat = a[1] + ((b[1] - a[1]) * d) / l;
            const kunci = `${Math.round(lng * 2e4)},${Math.round(lat * 2e4)}`;
            urut++;
            if (ada.has(kunci)) continue;
            ada.add(kunci);
            tiangData.push({ mx: mercX(lng), my: mercY(lat), arah, garis: gi, urut });
          }
          mulai = d - l;
        }
      });
      versiData++;
      map?.triggerRepaint();
    },
    aturPalang(p: Perlintasan[]) {
      palangData = p.map((x) => ({ ...x, mx: mercX(x.lng), my: mercY(x.lat), asli: x }));
      versiData++;
      map?.triggerRepaint();
    },
    aturPohon(p: Pohon[]) {
      pohonData = p;
      versiData++;
      map?.triggerRepaint();
    },
    aturTema: cahaya.aturTema,
    aturRingan(x: boolean) {
      if (x === hemat) return;
      hemat = x;
      HEMAT.value = +x;
      versiData++;
    },
    aturMendung(m: number) {
      mendung = m;
    },
  };
}
