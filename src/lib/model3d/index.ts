import { XE, BAHAN, type Cetak, aturRinci, KACA, Rakit, instans, instansBersama, segarkan, selesai } from "./rakit";
import { PROFIL } from "./profil";
import { BAHAN_BAYANG, gerbong, kunciGerbong } from "./kereta";
import {
  bahanStasiun,
  papanStasiun,
  VARIAN_PERON,
  peronBagian,
  BERKAS_PERON,
  LAMPU_PERON,
  LAMPU_PERON_GEO,
  LANTAI,
  GANTRI,
  GEDUNG,
  GEDUNG_KECIL,
} from "./stasiun";
import { GANTRI_JAWA, mukaJawa, buangStasiun, papanJawa, PERON_JAWA, STASIUN, TAHAP_STASIUN } from "./stasiunJawa";
import { teksturLapis } from "./lapisan";
import {
  BAHAN_BERKAS,
  BAHAN_REL,
  BAYANGAN,
  BERKAS_KERETA,
  DETIK,
  SOROT,
  TIANG,
  JARAK_TIANG,
  TIANG_MAKS,
  TINGGI_KAWAT,
  PALANG,
  KILAU,
  BAHAN_POHON,
  POHON,
  SETENGAH_BALAS,
} from "./properti";
import { aturDalam, gerbongNyata, nyataSiap } from "./gerbongNyata";
import { muatOrang } from "./asetOrang";
import { LAJU_PENUH } from "./gambarDalam";
import { instrumenMasinis } from "./kabin";
import { angkaLed, sudutJarum } from "./lukis";
import { KURSI_MASINIS } from "./penumpang";
import { buatKeramaian, type GerbongRamai, type Keramaian, type Pemain, type PeronRamai } from "./keramaian";
import { buatCahaya, langitPantul, LAPIS_BAYANG } from "./cahaya";
import { HEMAT } from "./interior";
import { GPU_LEMAH } from "@/lib/peta/mutu";
import * as THREE from "three";
import { MercatorCoordinate, type CustomLayerInterface, type Map as MaplibreMap } from "maplibre-gl";
import { waktu } from "@/lib/jam";
import { menitDari } from "@/lib/posisi";
import { type JenisGerbong, type KunciGaya, PANJANG, type Pose, type Skala } from "@/lib/gerbong";
import { mpp, ZOOM_3D } from "@/lib/peta/konstanta";
import { BENTUK, type KodeGedung, KUNCI_TATA, type KunciTata, SEPUR, type StasiunJawa } from "@/lib/sepur";
import { JANGKAU_POHON, mercX, mercY, ZOOM_POHON } from "@/lib/langit";

export { denahGerbong } from "./denah";
export { mataMasinis } from "./kabin";
export { KURSI_MASINIS };
export type { Denah } from "./denah";
export type { Pemain } from "./keramaian";
export type Peron = { lng: number; lat: number; arah: number; nama: string; besar: boolean; modern: boolean; listrik: boolean; jawa?: StasiunJawa };
export type Perlintasan = { lng: number; lat: number; jalan: number; rel: number };
export type Pohon = { mx: number; my: number; jenis: number; besar: number; putar: number; rona: number };
type Tiang = { mx: number; my: number; arah: number; garis: number; urut: number };
type DataPalang = Perlintasan & { mx: number; my: number; asli: Perlintasan };
const PALANG_MAKS = 48;
const JANGKAU_PALANG = 1500;
const DEKAT_PALANG = 170;
const KILAU_MAKS = 512;
const ZOOM_RINCI = 16.3;
const ZOOM_HALUS = 18;
const ZOOM_RANGKA_STASIUN = 16.75;
const ZOOM_ISI_STASIUN = 17.25;
const SOROT_MAKS = 64;
const LAMPU_MATI = 0.05;
const PERON_MAKS = 40;
const SETENGAH_PERON = 84;
const TANPA_TIANG = { 2: 92, 4: 192 };
const JENIS_PERON_JAWA = ["dua", "empat", "bandara"] as const;
const KODE_GEDUNG = Object.keys(BENTUK) as KodeGedung[];
const N_VARIAN = VARIAN_PERON + 1 + JENIS_PERON_JAWA.length;
const varianPeron = ({ jawa, modern }: Peron, i: number) =>
  jawa
    ? VARIAN_PERON + 1 + JENIS_PERON_JAWA.indexOf(jawa.kode === "YIA" ? "bandara" : jawa.sepur === 4 ? "empat" : "dua")
    : modern
      ? VARIAN_PERON
      : i % VARIAN_PERON;
const lapisPeron = (varian: number) => Math.max(0, varian - VARIAN_PERON + 1);
const JANGKAU_PERON = 1500;
const PAPAN_JANGKAU = 1200;
const JANGKAU_WARGA = 520;
const JANGKAU_REL = 1500;
const JANGKAU_NYATA = 36;
const NYATA_MAKS = 5;
const NYATA_HEMAT = 2;
const JANGKAU_RAKIT = 3500;
const STASIUN_BUANG = 15000;
const JARI_BAYANG_JALAN = 26;
const LAJU_TANPA_BAYANG = [12, 35];
const LAJU_TERLIHAT = 4;
const JANGKAU_MELAJU = 140;
const PAPAN_BUANG = 4000;
const POHON_MAKS = 700;
const jangkauPohon = (zoom: number) => Math.min(JANGKAU_POHON, Math.max(500, 500 * 2 ** (17 - zoom)));
const GESER_STATIS = 200;
const GESER_JANGKAR = 1500;

export function lapisanKereta3d(id: string, gelap: boolean, ganda = false) {
  let map: MaplibreMap | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.matrixWorldAutoUpdate = false;
  const cahaya = buatCahaya(scene, gelap);
  const { arahMatahari } = cahaya;
  let mendung = 0;
  let hemat = false;
  let tampil = true;
  const tambah = <T extends THREE.Object3D>(o: T) => {
    scene.add(o);
    return o;
  };
  const { kaca, nyala } = BAHAN();
  const bening = new Set<THREE.Material>(KUNCI_TATA.map((t) => bahanStasiun(BAHAN().bening, t)));
  const TEMBUS = new Set<THREE.Material>([kaca, nyala, ...bening, ...KUNCI_TATA.map((t) => bahanStasiun(kaca, t)), LAMPU_PERON, BAHAN_BERKAS]);
  const susunan = (c: Omit<Cetak[number], "batas">[], n: number) => {
    const ims = instansBersama(c, n);
    for (const im of ims) {
      im.castShadow = !TEMBUS.has(im.material as THREE.Material);
      im.receiveShadow = true;
      if (bening.has(im.material as THREE.Material)) im.renderOrder = 1;
      tambah(im);
    }
    return ims;
  };

  const tiang = tambah(instans(TIANG(), new THREE.MeshStandardMaterial({ color: "#6f767e", metalness: 0.5, roughness: 0.45 }), TIANG_MAKS));
  const kawatPos = new Float32Array(TIANG_MAKS * TINGGI_KAWAT.length * 6);
  const kawatGeo = new THREE.BufferGeometry();
  kawatGeo.setAttribute("position", new THREE.BufferAttribute(kawatPos, 3));
  const kawat = tambah(new THREE.LineSegments(kawatGeo, new THREE.LineBasicMaterial({ color: "#2f3338" })));
  kawat.frustumCulled = false;
  const rel = tambah(new THREE.Mesh(new THREE.BufferGeometry(), BAHAN_REL));
  Object.assign(rel, { frustumCulled: false, matrixAutoUpdate: false, visible: false });
  type Susunan = { c: Cetak; ims: THREE.InstancedMesh[]; ringkas: boolean };
  const peronIm: Susunan[] = [];
  type Bangunan = "besar" | "kecil" | "gantri" | "gantri2" | "gantri4" | KodeGedung;
  const BANGUNAN: Bangunan[] = ["besar", "kecil", "gantri", "gantri2", "gantri4", ...KODE_GEDUNG];
  const bangunanIm: Partial<Record<Bangunan, Susunan>> = {};
  const lapisIm: THREE.InstancedMesh[][] = [];
  const tiangPalang = susunan(PALANG().tiang, PALANG_MAKS * 2);
  const garduPalang = susunan(PALANG().gardu, PALANG_MAKS);
  const pohonIm = POHON().map((g) => tambah(instans(g, BAHAN_POHON, POHON_MAKS)));
  for (const im of pohonIm) im.castShadow = true;
  const lenganPalang = susunan(PALANG().lengan, PALANG_MAKS * 2);
  const lampuPalang = tambah(instans(new THREE.BoxGeometry(0.03, 0.2, 0.2), new THREE.MeshBasicMaterial({ toneMapped: false }), PALANG_MAKS * 4));
  const buatBayangan = (n: number) => {
    const im = tambah(instans(BAYANGAN().geo, BAYANGAN().mat, n));
    im.renderOrder = -1;
    return im;
  };
  let bayanganIm = buatBayangan(64);
  const sorotIm = tambah(instans(SOROT().geo, SOROT().mat, SOROT_MAKS));
  const berkasIm = tambah(instans(BERKAS_KERETA(), BAHAN_BERKAS, SOROT_MAKS));
  berkasIm.renderOrder = 1;
  const kilauIm = tambah(instans(KILAU().geo, KILAU().mat, KILAU_MAKS));
  kilauIm.renderOrder = 1;
  const jarum = tambah(new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.005, 0.001).translate(0.021, 0, 0), new THREE.MeshBasicMaterial()));
  Object.assign(jarum, { frustumCulled: false, matrixAutoUpdate: false, visible: false });
  const papanHidup = (lebar: number, tinggi: number) => {
    const kanvas = Object.assign(document.createElement("canvas"), { width: lebar, height: tinggi });
    const peta = new THREE.CanvasTexture(kanvas);
    peta.colorSpace = THREE.SRGBColorSpace;
    const papan = tambah(new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ map: peta, toneMapped: false })));
    Object.assign(papan, { frustumCulled: false, matrixAutoUpdate: false, visible: false });
    return { kanvas, peta, papan };
  };
  const { kanvas: kanvasJam, peta: petaJam, papan: jam } = papanHidup(96, 26);
  const { kanvas: kanvasLaju, peta: petaLaju, papan: angkaLaju } = papanHidup(160, 64);
  let lajuTertulis = "";
  const tulisLaju = (laju: number, desimal: number, warna: string, latar: string) => {
    const s = laju.toFixed(desimal);
    const kunci = s + warna;
    if (kunci === lajuTertulis) return;
    lajuTertulis = kunci;
    const k = kanvasLaju.getContext("2d")!;
    k.fillStyle = latar;
    k.fillRect(0, 0, 160, 64);
    angkaLed(k, s, 150, 9, 46, warna);
    petaLaju.needsUpdate = true;
  };
  let detikJam = -1;
  const tulisJam = () => {
    const detik = Math.floor(menitDari(waktu()) * 60);
    if (detik === detikJam) return;
    detikJam = detik;
    const k = kanvasJam.getContext("2d")!;
    k.fillStyle = "#0d3a52";
    k.fillRect(0, 0, 96, 26);
    k.fillStyle = "#dff3ff";
    k.font = "700 17px system-ui, sans-serif";
    k.textAlign = "right";
    k.textBaseline = "middle";
    k.fillText([detik / 3600, (detik / 60) % 60, detik % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":"), 90, 13);
    petaJam.needsUpdate = true;
  };
  for (const im of [lampuPalang, kilauIm, ...pohonIm]) im.setColorAt(0, new THREE.Color());
  const NYATA = "|nyata";
  type SetGerbong = {
    bagian: ReturnType<typeof gerbong>;
    luar: boolean[];
    ims: THREE.InstancedMesh[];
    buka: THREE.InstancedBufferAttribute;
    jarak: number;
    kode: number;
  };
  const instansGerbong = new Map<string, SetGerbong>();

  let peronData: (Peron & { mx: number; my: number })[] = [];
  const papanObj: (ReturnType<typeof papanStasiun> | undefined)[] = [];
  let tiangData: Tiang[] = [];
  let relData: [number, number][][] = [];
  let palangData: DataPalang[] = [];
  let pohonData: Pohon[] = [];
  let pose: Pose[] = [];
  let skala: Skala = { panjang: 1, lebar: 1 };
  let pantulan: THREE.WebGLCubeRenderTarget | null = null;
  let perluKompil = false;
  let mengompilasi = 0;
  let antre: (() => void)[] = [];
  let nAntre = 0;
  const tekstur: THREE.Texture[] = [];
  let nTekstur = 0;
  let keramaian: Keramaian | null = null;
  let orangSelesai = false;
  let pemain: Pemain | null = null;
  let tugasNyata = 0;
  const gerbongRamai: GerbongRamai[] = [];
  const urutDekat: { ps: Pose; jarak: number }[] = [];
  const melaju = new THREE.Vector3();
  let jauhMelaju = Infinity;
  let siap: (() => void) | null = null;
  let versiData = 0;
  const bukaPalang = new WeakMap<Perlintasan, number>();
  const palangDekat: { p: DataPalang; dasar: [THREE.Matrix4, THREE.Matrix4] }[] = [];
  let nPalangDekat = 0;
  const kelompok = new Map<string, Pose[]>();
  const matGerbong: THREE.Matrix4[] = [];
  const titikKereta: number[] = [];
  let waktuLalu = 0;
  let bingkai = 0;
  let rentang = 0;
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
  const tambahKilau = (p: THREE.Vector3, besar: number, w: THREE.Color, kuat: number) => {
    if (nKilau >= KILAU_MAKS) return;
    mKilau.lookAt(mataV, p, sumbuZ).scale(besarKilau.setScalar(besar)).setPosition(p);
    kilauIm.setMatrixAt(nKilau, mKilau);
    kilauIm.setColorAt(nKilau++, warna.copy(w).multiplyScalar(kuat));
  };

  const jangkar = { x: 0, y: 0, s: 1, versi: 0 };
  const ke = (mx: number, my: number, z = 0) => v.set((mx - jangkar.x) / jangkar.s, -(my - jangkar.y) / jangkar.s, z);

  const BALAS = ganda ? SEPUR : SETENGAH_BALAS;
  const LAJUR_REL = [[-BALAS, BALAS, 0.012], ...(ganda ? [-1, 1].map((s) => [s * 0.5335 - 0.07, s * 0.5335 + 0.07, 0.026]) : [])];
  const bangunRel = (px: number, py: number, s: number) => {
    const r = JANGKAU_REL * s;
    const pos: number[] = [];
    const letak: number[] = [];
    const ix: number[] = [];
    relData.forEach((g, n) => {
      let jarak = 0;
      let lalu = -1;
      for (let i = 0; i < g.length; i++) {
        const [x, y] = g[i];
        const [a, b] = [g[Math.max(0, i - 1)], g[Math.min(g.length - 1, i + 1)]];
        jarak += Math.hypot(x - a[0], y - a[1]) / s;
        if (Math.abs(x - px) > r || Math.abs(y - py) > r) {
          lalu = -1;
          continue;
        }
        const panjang = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [nx, ny] = [(b[1] - a[1]) / panjang, (b[0] - a[0]) / panjang];
        const k = pos.length / 3;
        ke(x, y);
        for (const [a, b, z] of LAJUR_REL)
          for (const t of [a, b]) {
            pos.push(v.x + t * nx, v.y + t * ny, z + 0.004 * (n % 3));
            letak.push(jarak, t);
          }
        if (lalu >= 0) for (let j = 0; j < 2 * LAJUR_REL.length; j += 2) ix.push(lalu + j, k + j, k + j + 1, lalu + j, k + j + 1, lalu + j + 1);
        lalu = k;
      }
    });
    rel.geometry.dispose();
    rel.geometry = new THREE.BufferGeometry();
    rel.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    rel.geometry.setAttribute("letak", new THREE.Float32BufferAttribute(letak, 2));
    rel.geometry.setIndex(ix);
  };

  const bangunStatis = (px: number, py: number, s: number, zoom: number) => {
    const lebar = skala.lebar;
    rel.visible = Boolean(pemain);
    if (pemain) bangunRel(px, py, s);

    let nTiang = 0;
    let nKawat = 0;
    if (zoom >= 16.5) {
      const r = 1800 * s;
      const peronDekat = peronData.filter((p) => Math.abs(p.mx - px) < 1.1 * r && Math.abs(p.my - py) < 1.1 * r);
      let lalu: Tiang | null = null;
      const sisi = ganda ? [-1, 1] : [0];
      const ujung = sisi.map(() => [0, 0]);
      for (const t of tiangData) {
        if (nTiang >= TIANG_MAKS) break;
        if (Math.abs(t.mx - px) > r || Math.abs(t.my - py) > r) {
          lalu = null;
          continue;
        }
        ke(t.mx, t.my);
        const [cx, cy] = [v.x, v.y];
        const berdiri = !peronDekat.some((p) => Math.hypot(t.mx - p.mx, t.my - p.my) < (p.jawa ? TANPA_TIANG[p.jawa.sepur] : SETENGAH_PERON) * s);
        const sambung = lalu && lalu.garis === t.garis && t.urut === lalu.urut + 1;
        sisi.forEach((kanan, i) => {
          const g = kanan * SEPUR * lebar;
          const [x, y] = [cx + g * Math.sin(t.arah), cy - g * Math.cos(t.arah)];
          if (berdiri && nTiang < TIANG_MAKS)
            tiang.setMatrixAt(
              nTiang++,
              bantu.compose(v.set(x, y, 0), putar.setFromAxisAngle(sumbuZ, t.arah + (kanan > 0 ? Math.PI : 0)), ukuran.set(1, lebar, lebar)),
            );
          if (sambung && nKawat < TIANG_MAKS * TINGGI_KAWAT.length - 1)
            for (const h of TINGGI_KAWAT) kawatPos.set([ujung[i][0], ujung[i][1], h * lebar, x, y, h * lebar], nKawat++ * 6);
          ujung[i] = [x, y];
        });
        lalu = t;
      }
    }
    selesai(tiang, nTiang);
    kawatGeo.setDrawRange(0, nKawat * 2);
    kawatGeo.attributes.position.needsUpdate = true;
    kawat.visible = nKawat > 0;

    const nPeron = Array<number>(N_VARIAN).fill(0);
    const nBangunan = Object.fromEntries(BANGUNAN.map((b) => [b, 0])) as Record<Bangunan, number>;
    const nLapis = Array<number>(2 + JENIS_PERON_JAWA.length).fill(0);
    const ramai: PeronRamai[] = [];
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
      if (p.jawa && p.jawa.kode !== "YIA") {
        if (jauh < JANGKAU_RAKIT) mintaStasiun(p.jawa.kode);
        else if (jauh > STASIUN_BUANG && bangunanIm[p.jawa.kode]) lepasStasiun(p.jawa.kode);
      }
      const k = varianPeron(p, i);
      const lapis = lapisPeron(k);
      if (zoom < 16 || jauh > JANGKAU_PERON || nPeron[k] >= PERON_MAKS) {
        if (papan) papan.mesh.visible = false;
        continue;
      }
      bantu.compose(ke(p.mx, p.my), putar.setFromAxisAngle(sumbuZ, p.arah), ukuran.set(1, lebar, lebar));
      peronIm[k]?.ims[0].setMatrixAt(nPeron[k], bantu);
      nPeron[k]++;
      lapisIm[lapis]?.[0].setMatrixAt(nLapis[lapis], bantu);
      nLapis[lapis]++;
      const jenis = p.modern ? "modern" : p.besar ? "besar" : "kecil";
      const dirikan = (b: Bangunan) => {
        if (nBangunan[b] >= PERON_MAKS) return;
        bangunanIm[b]?.ims[0].setMatrixAt(nBangunan[b], bantu);
        nBangunan[b]++;
      };
      if (p.jawa) {
        if (p.jawa.kode !== "YIA") dirikan(p.jawa.kode);
      } else if (jenis !== "modern") dirikan(jenis);
      if (zoom >= ZOOM_ISI_STASIUN && jauh < JANGKAU_WARGA)
        ramai.push({ nama: p.nama, bangunan: jenis === "modern" ? null : jenis, jawa: p.jawa, m: bantu.clone() });
      if (p.listrik) dirikan(p.jawa ? `gantri${p.jawa.sepur}` : "gantri");
      if (jauh > PAPAN_JANGKAU) {
        if (papan) papan.mesh.visible = false;
        continue;
      }
      if (!papan) {
        if (papanBaru) {
          tunda = true;
          continue;
        }
        papanBaru = true;
        scene.add((papan = papanObj[i] = papanStasiun(p.nama, jenis, p.jawa && mukaJawa(p.jawa), p.jawa && papanJawa(p.jawa))).mesh);
      }
      papan.letak(bantu, lebar);
    }
    keramaian?.aturPeron(ramai);
    const isi = hemat && !pemain ? +(zoom >= ZOOM_ISI_STASIUN) : +(zoom >= ZOOM_RANGKA_STASIUN) + +(zoom >= ZOOM_ISI_STASIUN);
    const tampilkan = ({ c, ims, ringkas }: Susunan, n: number) =>
      ims.forEach((im, j) => {
        aturRinci(im, c[j].batas, isi);
        selesai(im, n);
        if (ringkas && n) im.computeBoundingSphere();
      });
    peronIm.forEach((x, k) => tampilkan(x, nPeron[k]));
    for (const b of BANGUNAN) {
      const x = bangunanIm[b];
      if (x) tampilkan(x, nBangunan[b]);
    }
    lapisIm.forEach((ims, k) => ims.forEach((im) => selesai(im, nLapis[k])));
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
        const d = ((ganda ? 5.5 + SEPUR : 5.5) * lebar) / Math.max(0.4, Math.abs(Math.sin(p.jalan - p.rel)));
        slot.dasar.forEach((D, sisi) => {
          const th = p.jalan + sisi * Math.PI;
          D.compose(v.set(x + Math.cos(th) * d, y + Math.sin(th) * d, 0), putar.setFromAxisAngle(sumbuZ, th), ukuran.setScalar(lebar));
          tiangPalang[0].setMatrixAt(nSisi++, D);
        });
        garduPalang[0].setMatrixAt(nPalangDekat, slot.dasar[0]);
        nPalangDekat++;
      }
    tiangPalang.forEach((im) => selesai(im, nSisi));
    garduPalang.forEach((im) => selesai(im, nPalangDekat));

    const nPohon = [0, 0];
    if (zoom >= ZOOM_POHON && (!hemat || pemain)) {
      const r = jangkauPohon(zoom) * s;
      const dekat = pohonData.filter((t) => Math.abs(t.mx - px) <= r && Math.abs(t.my - py) <= r);
      const sisakan = (POHON_MAKS / dekat.length) * 2 * Math.PI;
      const sl = Math.sqrt(lebar);
      for (const t of dekat) {
        const k = t.jenis;
        if (t.putar > sisakan || nPohon[0] + nPohon[1] >= POHON_MAKS) continue;
        pohonIm[k].setMatrixAt(nPohon[k], bantu.compose(ke(t.mx, t.my), putar.setFromAxisAngle(sumbuZ, t.putar), ukuran.setScalar(t.besar * sl)));
        pohonIm[k].setColorAt(nPohon[k]++, warna.setRGB(0.82 + 0.3 * t.rona, 1.02 - 0.1 * t.rona, 0.85 - 0.08 * t.rona));
      }
    }
    pohonIm.forEach((im, k) => selesai(im, nPohon[k]));
  };

  const setGerbong = (k: string, ps: Pose, perlu: number, nyata = false) => {
    let set = instansGerbong.get(k);
    if (set && set.ims[0].instanceMatrix.count >= perlu) return set;
    for (const im of set?.ims ?? []) {
      scene.remove(im);
      im.dispose();
    }
    const bagian = nyata ? gerbongNyata(ps.gaya, ps.jenis) : gerbong(ps.gaya, ps.jenis);
    const n = Math.max(nyata ? NYATA_MAKS : 8, perlu * 2);
    const buka = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const ims = susunan(bagian, n);
    bagian.forEach(({ geo, mat }, i) => {
      const pembayang = mat === BAHAN_BAYANG;
      ims[i].castShadow = pembayang;
      if (mat instanceof THREE.ShaderMaterial && mat.transparent) ims[i].renderOrder = 2;
      if (pembayang) ims[i].layers.set(LAPIS_BAYANG);
      else geo.setAttribute("buka", buka);
    });
    const { pintu } = PROFIL[ps.gaya];
    const luar = bagian.map(({ mat }) => nyata && mat !== BAHAN_BAYANG && !(mat instanceof THREE.ShaderMaterial));
    set = { bagian, luar, ims, buka, jarak: (pintu[1] - pintu[0]) * (pintu.length % 2 ? -1 : 1), kode: Object.keys(PROFIL).indexOf(ps.gaya) };
    instansGerbong.set(k, set);
    return set;
  };
  const daftarTekstur = (m: THREE.MeshStandardMaterial) => {
    for (const t of [m.map, m.emissiveMap, m.normalMap, m.roughnessMap])
      if (t) {
        tekstur.push(t);
        nTekstur++;
      }
  };
  const bila = (perlu: (p: Peron) => boolean, rakit: () => void) => () => {
    if (peronData.some(perlu)) rakit();
  };
  const jadikan = (c: Cetak, n = PERON_MAKS): Susunan => ({ c, ims: susunan(c, n), ringkas: false });
  const ringkaskan = (x: Susunan): Susunan => {
    x.ims.forEach((im, j) => {
      const { geometry } = im;
      let penuh = 0;
      im.frustumCulled = true;
      im.onBeforeShadow = () => {
        penuh = geometry.drawRange.count;
        geometry.setDrawRange(0, x.c[j].batas[0]);
      };
      im.onAfterShadow = () => geometry.setDrawRange(0, penuh);
    });
    return { ...x, ringkas: true };
  };
  const rakitLapis = (nomor: number, tata: KunciTata, beratap: boolean) => () => {
    const lantai = LANTAI(tata, beratap);
    const ims = susunan(
      [{ geo: LAMPU_PERON_GEO(tata), mat: LAMPU_PERON }, lantai, { geo: BERKAS_PERON(tata), mat: BAHAN_BERKAS }],
      PERON_MAKS * (nomor ? 1 : VARIAN_PERON),
    );
    ims[1].castShadow = false;
    lapisIm[nomor] = ims;
    daftarTekstur(lantai.mat);
    if (tata === "satu") return;
    const contoh = new Rakit();
    contoh.kotak(KACA, 0, 1, 0, 1, 0, 1);
    susunan([{ geo: contoh.bagian()[0].geo, mat: bahanStasiun(kaca, tata) }], 1);
  };
  const tugasStasiun = [
    bila(
      (p) => !p.jawa && !p.modern && p.besar,
      () => (bangunanIm.besar = jadikan(GEDUNG())),
    ),
    bila(
      (p) => !p.jawa && !p.modern && !p.besar,
      () => (bangunanIm.kecil = jadikan(GEDUNG_KECIL())),
    ),
    bila(
      (p) => p.listrik && !p.jawa,
      () => (bangunanIm.gantri = jadikan(GANTRI())),
    ),
    ...([2, 4] as const).map((n) =>
      bila(
        (p) => p.listrik && p.jawa?.sepur === n,
        () => (bangunanIm[`gantri${n}`] = ringkaskan(jadikan(GANTRI_JAWA(n)))),
      ),
    ),
    bila(
      (p) => p.jawa !== undefined,
      () => {
        tekstur.push(teksturLapis());
        nTekstur++;
      },
    ),
    ...JENIS_PERON_JAWA.flatMap((jenis, i) => {
      const k = VARIAN_PERON + 1 + i;
      const ada = (p: Peron) => Boolean(p.jawa) && varianPeron(p, 0) === k;
      return [
        bila(ada, () => (peronIm[k] = ringkaskan(jadikan(PERON_JAWA(jenis))))),
        bila(ada, rakitLapis(lapisPeron(k), jenis === "empat" ? "empat" : "dua", false)),
      ];
    }),
    ...Array.from({ length: VARIAN_PERON + 1 }, (_, k) =>
      bila(
        (p) => !p.jawa && p.modern === (k === VARIAN_PERON),
        () => (peronIm[k] = jadikan(peronBagian(k))),
      ),
    ),
    bila((p) => !p.jawa && p.modern, rakitLapis(1, "satu", false)),
    bila((p) => !p.jawa && !p.modern, rakitLapis(0, "satu", true)),
  ];
  let mencicil = false;
  const cicil = () => {
    if (mencicil) return;
    mencicil = true;
    setTimeout(() => {
      mencicil = false;
      if (!map || !tampil) return;
      antre.pop()?.();
      if (antre.length) cicil();
      map.triggerRepaint();
    });
  };

  const titip = (...tugas: (() => void)[]) => {
    antre.push(...tugas);
    if (siap) nAntre += tugas.length;
    if (map) cicil();
  };
  const diminta = new Set<KodeGedung>();
  const mintaStasiun = (kode: KodeGedung) => {
    if (diminta.has(kode)) return;
    diminta.add(kode);
    const pasang = () => {
      bangunanIm[kode] = ringkaskan(jadikan(STASIUN(kode), 1));
      kunciStatis = "";
    };
    titip(pasang, ...TAHAP_STASIUN(kode).reverse());
  };
  const lepasStasiun = (kode: KodeGedung) => {
    for (const im of bangunanIm[kode]?.ims ?? []) {
      scene.remove(im);
      im.dispose();
    }
    delete bangunanIm[kode];
    diminta.delete(kode);
    buangStasiun(kode);
  };
  const rakitSekitar = () => {
    if (!map) return;
    const c = map.getCenter();
    const [x, y] = [mercX(c.lng), mercY(c.lat)];
    const s = MercatorCoordinate.fromLngLat(c, 0).meterInMercatorCoordinateUnits();
    for (const p of peronData) if (p.jawa && p.jawa.kode !== "YIA" && Math.hypot(p.mx - x, p.my - y) < JANGKAU_RAKIT * s) mintaStasiun(p.jawa.kode);
  };

  const gambarKereta = (kini: number, f: number, malam: number, zoom: number) => {
    titikKereta.length = 0;
    const geserBay = hemat && f > 0.05 ? Math.min(3.5, 1.6 / Math.tan(Math.max(0.2, Math.asin(arahMatahari.z)))) * skala.lebar : 0;
    const datar = Math.hypot(arahMatahari.x, arahMatahari.y) || 1;
    const bx = (-arahMatahari.x / datar) * geserBay;
    const by = (-arahMatahari.y / datar) * geserBay;
    for (const daftar of kelompok.values()) daftar.length = 0;
    pandang.setFromProjectionMatrix(L);
    const naik = pemain?.kereta;
    const disopiri = naik?.kursi === KURSI_MASINIS ? naik.no : null;
    for (const x of [jarum, jam, angkaLaju]) x.visible = false;
    urutDekat.length = 0;
    jauhMelaju = Infinity;
    if (pemain)
      for (const ps of pose) {
        const { x, y } = ke(mercX(ps.lng), mercY(ps.lat));
        const jauh = Math.hypot(x - mataV.x, y - mataV.y);
        if (ps.laju > LAJU_TERLIHAT && jauh < jauhMelaju) {
          jauhMelaju = jauh;
          melaju.set(x, y, 0);
        }
        const jarak = naik ? (ps.no === naik.no ? Math.abs(ps.urut - naik.urut) : Infinity) : jauh - XE;
        if (jarak < (naik ? 1.5 : JANGKAU_NYATA) && nyataSiap(ps.gaya, ps.jenis)) urutDekat.push({ ps, jarak });
      }
    urutDekat.sort((a, b) => a.jarak - b.jarak);
    urutDekat.length = Math.min(urutDekat.length, hemat && !naik ? NYATA_HEMAT : NYATA_MAKS);
    gerbongRamai.length = 0;
    for (const ps of pose) {
      const mx = mercX(ps.lng);
      const my = mercY(ps.lat);
      titikKereta.push(mx, my);
      bola.center.copy(ke(mx, my, 2));
      bola.radius = (ps.jenis === "depan" ? 58 : 13) * skala.panjang + 5 * skala.lebar;
      if (!pandang.intersectsSphere(bola)) continue;
      const k = kunciGerbong(ps) + (urutDekat.some((x) => x.ps === ps) ? NYATA : "");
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
    const tingkat = hemat || zoom < ZOOM_RINCI ? 0 : zoom < ZOOM_HALUS ? 1 : 2;
    bingkai++;
    for (const [k, daftar] of kelompok) {
      if (!daftar.length) continue;
      if (!instansGerbong.has(k)) {
        if (baru) continue;
        baru = true;
      }
      const nyata = k.endsWith(NYATA);
      const set = setGerbong(k, daftar[0], daftar.length, nyata);
      const lebarBuka = PROFIL[daftar[0].gaya].lebarPintu / 2 - 0.05;
      for (let i = 0; i < daftar.length; i++) {
        const ps = daftar[i];
        const mx = mercX(ps.lng);
        const my = mercY(ps.lat);
        ke(mx, my);
        const x = v.x;
        const y = v.y;
        const goyang = 0.006 * Math.sin(kini / 160 + ps.urut * 1.7) * Math.min(1, ps.laju / 60);
        euler.set(ps.jenis === "depan" && ps.no === disopiri ? 0 : ps.miring + goyang, 0, ps.arah);
        const M = matGerbong[i].compose(v.set(x, y, 0), putar.setFromEuler(euler), ukuran.set(skala.panjang, skala.lebar, skala.lebar));
        const c = Math.cos(ps.arah);
        const sn = Math.sin(ps.arah);
        const lx = (bx * c + by * sn) / skala.panjang;
        const ly = (-bx * sn + by * c) / skala.lebar;
        bantu
          .compose(v.set(x, y, 0), putar.setFromAxisAngle(sumbuZ, ps.arah), ukuran.set(skala.panjang, skala.lebar, skala.lebar))
          .multiply(T.compose(v.set(lx / 2, ly / 2, 0.03), tanpaPutar, ukuran.set(1 + Math.abs(lx) / (PANJANG + 2.5), 1 + Math.abs(ly) / 4.6, 1)));
        bayanganIm.setMatrixAt(nBay++, bantu);
        const kemudi = ps.jenis === "depan" && ps.no === disopiri;
        const alat = kemudi && instrumenMasinis(ps.gaya);
        if (alat) {
          const pasang = (o: THREE.Mesh, m: THREE.Matrix4) => {
            o.visible = true;
            o.matrix.copy(M).multiply(m);
            o.matrixWorldNeedsUpdate = true;
          };
          if (alat.jarum) {
            pasang(jarum, alat.jarum.m);
            jarum.matrix.multiply(T.makeRotationZ(-sudutJarum(ps.laju / LAJU_PENUH)));
            jarum.material.color.set(alat.jarum.warna);
          }
          if (alat.jam) {
            tulisJam();
            pasang(jam, alat.jam);
          }
          if (alat.angka) {
            const { m, warna, latar, desimal } = alat.angka;
            tulisLaju(ps.laju, desimal, warna, latar);
            pasang(angkaLaju, m);
          }
        }
        if (ps.jenis === "depan" && nSorot < SOROT_MAKS) {
          berkasIm.setMatrixAt(nSorot, kemudi ? T.makeScale(0, 0, 0) : M);
          sorotIm.setMatrixAt(nSorot++, bantu.copy(M).multiply(T.makeTranslation(XE + 23, 0, 0.06)));
        }
        if (malam > LAMPU_MATI && !kemudi && (ps.jenis === "depan" || ps.jenis === "belakang")) {
          const depan = ps.jenis === "depan";
          for (let sy = -1; sy <= 1; sy += 2)
            tambahKilau(
              v.set(depan ? XE + 0.5 : -XE - 0.5, sy * (depan ? 0.8 : 1), 1.55).applyMatrix4(M),
              (depan ? 1.8 : 1.1) * skala.lebar,
              depan ? KILAU_PUTIH : KILAU_MERAH,
              malam,
            );
        }
        if (nyata) gerbongRamai.push({ m: M.clone(), pose: ps });
        bantu.copy(M);
        if (set.bagian[0].putar) bantu.multiply(PUTAR_BALIK);
        set.ims[0].setMatrixAt(i, bantu);
        set.buka.setXYZW(i, ps.pintu * lebarBuka, ps.urut, set.jarak, set.kode);
      }
      set.ims.forEach((im, j) => {
        selesai(im, daftar.length);
        if (naik && set.luar[j]) im.visible = false;
        im.userData.bingkai = bingkai;
        aturRinci(im, set.bagian[j].batas, tingkat);
      });
      segarkan(set.buka, daftar.length);
    }
    for (const { ims } of instansGerbong.values()) if (ims[0].userData.bingkai !== bingkai) for (const im of ims) im.visible = false;
    selesai(bayanganIm, nBay);
    selesai(sorotIm, nSorot);
    selesai(berkasIm, nSorot);
  };

  const sudahHangat = new WeakSet<SetGerbong>();
  const hangatkan = () => {
    let n = 0;
    for (const set of instansGerbong.values()) {
      if (sudahHangat.has(set)) continue;
      sudahHangat.add(set);
      if (set.ims[0].userData.bingkai === bingkai) continue;
      set.ims[0].setMatrixAt(0, bantu.makeScale(0, 0, 0));
      for (const im of set.ims) selesai(im, 1);
      if (++n === 2) break;
    }
    if (n) map?.triggerRepaint();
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
        bantu
          .copy(D)
          .multiply(T.makeTranslation(-0.3, -4.2, 1))
          .multiply(R.makeRotationX(buka * 1.45));
        lenganPalang[0].setMatrixAt(nLengan++, bantu);
        for (let k = 0; k < 2; k++) {
          const dy = k ? 0.32 : -0.32;
          const hidup = nyala && k === kedip;
          lampuPalang.setMatrixAt(nLampu, bantu.copy(D).multiply(T.makeTranslation(0.31, -4.2 + dy, 2.45)));
          lampuPalang.setColorAt(nLampu++, hidup ? LAMPU_MERAH : LAMPU_REDUP);
          if (hidup && malam > LAMPU_MATI) tambahKilau(v.set(0.6, -4.2 + dy, 2.45).applyMatrix4(D), 1.6 * skala.lebar, KILAU_MERAH, malam);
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
      renderer.shadowMap.enabled = true;
      rentang = 0;
      mengompilasi = 0;
      if (antre.length) cicil();
    },
    onRemove() {
      cahaya.lepas();
      pantulan?.dispose();
      pantulan = null;
      renderer?.dispose();
      renderer = null;
      map = null;
    },
    render(gl, args) {
      if (!renderer || !map || !tampil) return;
      if (!pantulan) {
        const pm = new THREE.PMREMGenerator(renderer);
        pantulan = pm.fromScene(langitPantul());
        scene.environment = pantulan.texture;
        pm.dispose();
        perluKompil = true;
      }
      if (perluKompil) {
        perluKompil = false;
        mengompilasi++;
        const r = renderer;
        r.resetState();
        void r.compileAsync(scene, camera).then(() => {
          if (renderer !== r) return;
          mengompilasi--;
          map?.triggerRepaint();
        });
      } else if (tekstur.length) {
        renderer.resetState();
        for (let i = 0; i < 4 && tekstur.length; i++) renderer.initTexture(tekstur.pop()!);
        map.triggerRepaint();
      } else if (siap && !antre.length && !mengompilasi) {
        siap();
        siap = null;
      }
      if (mengompilasi) return;
      const zoom = map.getZoom();
      if (zoom < ZOOM_3D) return;
      const pusat = MercatorCoordinate.fromLngLat(map.getCenter(), 0);
      const s = pusat.meterInMercatorCoordinateUnits();
      if (Math.abs(pusat.x - jangkar.x) > GESER_JANGKAR * s || Math.abs(pusat.y - jangkar.y) > GESER_JANGKAR * s) {
        if (jangkar.versi) cahaya.geserAwan((pusat.x - jangkar.x) / jangkar.s, (jangkar.y - pusat.y) / jangkar.s);
        jangkar.x = pusat.x;
        jangkar.y = pusat.y;
        jangkar.s = s;
        jangkar.versi++;
      }
      L.fromArray(args.defaultProjectionData.mainMatrix).multiply(
        T.makeTranslation(jangkar.x, jangkar.y, 0).scale(ukuran.set(jangkar.s, -jangkar.s, jangkar.s)),
      );
      mata.set(0, 0, 1, 0).applyMatrix4(T.copy(L).invert());
      if (Math.abs(mata.w) > 1e-12) mataV.set(mata.x / mata.w, mata.y / mata.w, mata.z / mata.w);
      camera.projectionMatrix.copy(L).multiply(T.makeTranslation(mataV.x, mataV.y, mataV.z));
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.matrixWorld.makeTranslation(mataV.x, mataV.y, mataV.z);
      camera.matrixWorldInverse.makeTranslation(-mataV.x, -mataV.y, -mataV.z);

      const kini = performance.now();
      DETIK.value = (kini / 1000) % 3600;
      const menit = menitDari(waktu());
      const naik = pemain?.kereta;
      const laju = naik ? (pose.find((x) => x.no === naik.no)?.laju ?? 0) : 0;
      const [pelan, cepat] = LAJU_TANPA_BAYANG;
      const teduh = Math.min(1, Math.max(0, (cepat - laju) / (cepat - pelan)));
      const { f, malam } = cahaya.atur(menit, mendung, hemat, kini / 1000, teduh);
      aturDalam(f, malam, cahaya.matahari, arahMatahari);
      renderer.shadowMap.autoUpdate = !hemat && teduh > 0 && (!GPU_LEMAH || bingkai % (naik ? 4 : 2) === 0);
      if (!hemat) {
        if (!rentang || bingkai % 60 === 0) rentang = gl.getParameter(gl.DEPTH_RANGE)[1];
        const cx = (pusat.x - jangkar.x) / jangkar.s;
        const cy = -(pusat.y - jangkar.y) / jangkar.s;
        if (pemain) {
          const d = JARI_BAYANG_JALAN / 2 / (Math.hypot(cx - mataV.x, cy - mataV.y) || 1);
          cahaya.aturBayangan(mataV.x + (cx - mataV.x) * d, mataV.y + (cy - mataV.y) * d, JARI_BAYANG_JALAN, 1, rentang);
        }
        const geser = 0.4 - mataV.z / Math.hypot(mataV.x - cx, mataV.y - cy, mataV.z);
        const jari = ((0.55 * Math.max(gl.drawingBufferWidth, gl.drawingBufferHeight)) / map.getPixelRatio()) * mpp(zoom, map.getCenter().lat);
        if (!pemain) cahaya.aturBayangan(cx + (mataV.x - cx) * geser, cy + (mataV.y - cy) * geser, jari, skala.lebar, rentang);
      }
      const dt = waktuLalu ? Math.min(0.1, (kini - waktuLalu) / 1000) : 0;
      waktuLalu = kini;

      const kunci = `${jangkar.versi}|${Math.round(Math.log2(skala.lebar) * 4)}|${+(zoom >= ZOOM_POHON)}${+(zoom >= 16)}${+(zoom >= 16.5)}${+(zoom >= ZOOM_ISI_STASIUN)}${+!pemain}|${Math.round(zoom * 2)}|${versiData}`;
      if (kunci !== kunciStatis || Math.abs(pusat.x - pusatStatis.x) > GESER_STATIS * s || Math.abs(pusat.y - pusatStatis.y) > GESER_STATIS * s) {
        kunciStatis = kunci;
        pusatStatis.x = pusat.x;
        pusatStatis.y = pusat.y;
        bangunStatis(pusat.x, pusat.y, s, zoom);
      }

      nKilau = 0;
      gambarKereta(kini, f, malam, zoom);
      gambarPalang(kini, dt, s, malam);
      keramaian?.gambar({
        kini,
        dt,
        menit,
        siang: f,
        malam,
        mata: mataV,
        pandang,
        fokus: map.getContainer().clientHeight / (2 * Math.tan((map.getVerticalFieldOfView() * Math.PI) / 360)),
        gerbong: gerbongRamai,
        hemat,
        melaju: jauhMelaju < JANGKAU_MELAJU ? melaju : null,
        pemain: pemain && { ...pemain, x: ke(mercX(pemain.lng), mercY(pemain.lat)).x, y: v.y },
      });
      selesai(kilauIm, nKilau);
      if (pemain) hangatkan();

      renderer.resetState();
      renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      renderer.render(scene, camera);
    },
  };

  return {
    layer,
    siapkan(p: Pose[], selesai: () => void) {
      siap = selesai;
      const tipe = [...new Map(p.map((x) => [kunciGerbong(x), x])).values()].sort((a, b) => +(a.jenis === "depan") - +(b.jenis === "depan"));
      antre = [
        rakitSekitar,
        ...tugasStasiun.map((rakit) => () => {
          rakit();
          perluKompil = true;
          kunciStatis = "";
        }),
        ...tipe.map((ps) => () => {
          if (!instansGerbong.size) perluKompil = true;
          for (const { mat } of setGerbong(kunciGerbong(ps), ps, 1).bagian) daftarTekstur(mat as THREE.MeshStandardMaterial);
        }),
      ];
      nAntre = antre.length;
      if (map) cicil();
      muatOrang().then(
        (aset) => {
          tekstur.push(aset.rupa, aset.topeng);
          titip(() => {
            keramaian = buatKeramaian(scene, aset);
            orangSelesai = perluKompil = true;
            kunciStatis = "";
          });
        },
        () => (orangSelesai = true),
      );
    },
    progres: () => (nAntre ? 0.8 * (1 - antre.length / nAntre) + (antre.length ? 0 : 0.18 * (1 - tekstur.length / Math.max(1, nTekstur))) : 0),
    atur(p: Pose[], s: Skala) {
      pose = p;
      skala = s;
      map?.triggerRepaint();
    },
    aturPemain(p: Pemain | null) {
      pemain = p;
    },
    wargaPeron: (nama: string) => keramaian?.wargaPeron(nama) ?? [],
    penumpangDi: (p: Pose) => keramaian?.penumpangDi(p) ?? [],
    siapkanNyata(gaya: KunciGaya[]) {
      const jenis: JenisGerbong[] = ["depan", "tengah", "panto"];
      const perlu = gaya.flatMap((g) => jenis.filter((j) => !nyataSiap(g, j) && (j !== "panto" || PROFIL[g].panto)).map((j) => [g, j] as const));
      if (perlu.length && !antre.length) {
        tugasNyata = perlu.length;
        titip(
          ...perlu.map(([gaya, jenis]) => () => {
            if (![...instansGerbong.keys()].some((k) => k.endsWith(NYATA))) perluKompil = true;
            setGerbong(kunciGerbong({ gaya, jenis }) + NYATA, { gaya, jenis } as Pose, 1, true);
          }),
        );
      }
      return perlu.length || antre.length || mengompilasi || perluKompil || !orangSelesai
        ? 0.95 * (1 - perlu.length / Math.max(1, tugasNyata, perlu.length))
        : 1;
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
    aturRel(garis: [number, number][][]) {
      relData = garis.map((g) => g.map(([lng, lat]): [number, number] => [mercX(lng), mercY(lat)]));
      versiData++;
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
    aturTampil(x: boolean) {
      if (x === tampil) return;
      tampil = x;
      if (x && antre.length) cicil();
      map?.triggerRepaint();
    },
    aturMendung(m: number) {
      mendung = m;
    },
  };
}
