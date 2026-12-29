import * as THREE from "three";
import type { Pose } from "@/lib/gerbong";
import { buatOrang, type Laku, SOSOK_PEMAIN } from "./orang";
import { type Penumpang, penumpangGerbong, penumpangPeron, ramaiPada } from "./penumpang";
import { barisKlip, type NamaKlip } from "./pose";

type Gaya = { a: NamaKlip; faseA: number; b: NamaKlip; faseB: number; campur: number };
export type Pemain = Gaya & {
  lng: number;
  lat: number;
  z: number;
  hadap: number;
  tampak: boolean;
  tanpaKepala: boolean;
  kereta: { no: string; urut: number; kursi: number | null } | null;
};
export type PeronRamai = { nama: string; bangunan: "besar" | "kecil" | null; m: THREE.Matrix4 };
export type GerbongRamai = { m: THREE.Matrix4; pose: Pose };
type Keadaan = {
  kini: number;
  dt: number;
  menit: number;
  siang: number;
  malam: number;
  mata: THREE.Vector3;
  pandang: THREE.Frustum;
  fokus: number;
  gerbong: GerbongRamai[];
  pemain: (Pemain & { x: number; y: number }) | null;
};

const SIKLUS_MS = 5600;
const LANGKAH_M = 1.36;
const UJUNG = 79;
const JANGKAU = 170;
const TERLALU_DEKAT = 0.6;
const BERSANDAR = new Set<NamaKlip>(["duduk", "dudukPonsel", "tidur", "toleh"]);
const berponsel = (k: NamaKlip) => k === "ponsel" || k === "dudukPonsel";

export function buatKeramaian(scene: THREE.Scene) {
  const orang = buatOrang(scene);
  const warga = new Map<string, Penumpang[]>();
  const ramaiKereta = new Map<string, number>();
  let menitKini = 0;
  let peron: PeronRamai[] = [];
  const m = new THREE.Matrix4();
  const n = new THREE.Matrix4();
  const balik = new THREE.Matrix4();
  const titik = new THREE.Vector3();
  const laku: Laku = { a: 0, b: 0, campur: 0, bendera: 0, sinar: 1, langit: 1, lampu: 0, tutupMata: false };

  const wargaDi = (p: Pick<PeronRamai, "nama" | "bangunan">) => {
    let w = warga.get(p.nama);
    if (!w) warga.set(p.nama, (w = penumpangPeron(p.nama, p.bangunan)));
    return w;
  };
  const penumpangDi = ({ no = "", urut, gaya, jenis }: Pose) => {
    let ramai = ramaiKereta.get(no);
    if (ramai === undefined) ramaiKereta.set(no, (ramai = ramaiPada(menitKini)));
    return penumpangGerbong(no, urut, gaya, jenis, ramai);
  };
  const letak = (dasar: THREE.Matrix4, o: Penumpang) =>
    m.copy(dasar).multiply(n.makeRotationZ(o.hadap).scale(titik.setScalar(o.sosok.tinggi)).setPosition(o.x, o.y, o.z));
  const langkahkan = (o: Penumpang, dt: number, px: number, py: number) => {
    const l = o.langkah!;
    const dihalangi = (px - o.x) * l.arah > -0.2 && (px - o.x) * l.arah < 1 && Math.abs(py - o.y) < 0.55;
    l.jeda = Math.max(0, l.jeda - dt);
    l.gerak += (+(!dihalangi && l.jeda === 0) - l.gerak) * Math.min(1, dt * 5);
    o.x += l.arah * l.laju * l.gerak * dt;
    l.tempuh += l.laju * l.gerak * dt;
    const batas = l.bolak ?? UJUNG;
    if (o.x * l.arah > batas) {
      if (l.bolak) {
        l.arah = -l.arah as 1 | -1;
        l.jeda = 2.5 + 3 * o.fase;
      } else o.x = -batas * l.arah;
    }
    const tuju = l.arah > 0 ? 0 : Math.PI;
    o.hadap += Math.atan2(Math.sin(tuju - o.hadap), Math.cos(tuju - o.hadap)) * Math.min(1, dt * 4);
  };
  const dandani = (o: Penumpang, kini: number) => {
    const fase = o.fase + kini / SIKLUS_MS;
    if (o.langkah) {
      laku.a = barisKlip("santai", fase);
      laku.b = barisKlip("jalan", o.fase + o.langkah.tempuh / (LANGKAH_M * o.sosok.tinggi));
      laku.campur = o.langkah.gerak * (o.sosok.langkahKecil ? 0.62 : 1);
    } else {
      laku.a = barisKlip(o.klip, fase);
      laku.campur = 0;
    }
    laku.bendera = +berponsel(o.klip) + 4 * +BERSANDAR.has(o.klip);
    laku.tutupMata = o.klip === "tidur" || (kini / 1000) * 0.24 + o.fase * 9 - Math.floor((kini / 1000) * 0.24 + o.fase * 9) < 0.035;
  };

  return {
    rakit: (i: number) => void orang.rakit(i),
    aturPeron(p: PeronRamai[]) {
      peron = p;
    },
    penumpangDi,
    wargaPeron: (nama: string) => warga.get(nama) ?? [],
    gambar({ kini, dt, menit, siang, malam, mata, pandang, fokus, gerbong, pemain }: Keadaan) {
      menitKini = menit;
      orang.mulai();
      for (const p of peron) {
        const e = p.m.elements;
        if (Math.hypot(e[12] - mata.x, e[13] - mata.y) > JANGKAU + 90) continue;
        balik.copy(p.m).invert();
        let [px, py] = [Infinity, Infinity];
        if (pemain && !pemain.kereta) ({ x: px, y: py } = titik.set(pemain.x, pemain.y, 0).applyMatrix4(balik));
        for (const o of wargaDi(p)) {
          if (o.langkah) langkahkan(o, dt, px, py);
          dandani(o, kini);
          const teduh = Math.abs(o.x) < 57 && Math.abs(o.y) < 5.8;
          laku.sinar = 1;
          laku.langit = teduh ? 0.68 : 1;
          laku.lampu = malam * (teduh ? 0.6 : 0.12);
          orang.tambah(letak(p.m, o), o.sosok, laku, mata, pandang, fokus);
        }
      }
      laku.sinar = 0;
      laku.langit = 0.62 * (0.1 + 0.9 * siang);
      laku.lampu = 0.55 + 0.45 * malam;
      for (const { m: M, pose } of gerbong)
        for (const o of penumpangDi(pose)) {
          if (o.kursi !== undefined && pemain?.kereta && pemain.kereta.no === pose.no && pemain.kereta.urut === pose.urut && pemain.kereta.kursi === o.kursi)
            continue;
          letak(M, o);
          titik.set(m.elements[12], m.elements[13], m.elements[14] + (o.kursi === undefined ? 1.45 : 0.6));
          if (pemain && titik.distanceTo(mata) < TERLALU_DEKAT) continue;
          dandani(o, kini);
          orang.tambah(m, o.sosok, laku, mata, pandang, fokus);
        }
      if (pemain?.tampak) {
        const t = SOSOK_PEMAIN.tinggi;
        m.makeRotationZ(pemain.hadap).scale(titik.setScalar(t)).setPosition(pemain.x, pemain.y, pemain.z);
        laku.a = barisKlip(pemain.a, pemain.faseA);
        laku.b = barisKlip(pemain.b, pemain.faseB);
        laku.campur = pemain.campur;
        laku.bendera = 2 * +pemain.tanpaKepala + 4 * +(pemain.campur > 0.35 && BERSANDAR.has(pemain.b));
        laku.tutupMata = (kini / 1000) * 0.23 - Math.floor((kini / 1000) * 0.23) < 0.035;
        laku.sinar = pemain.kereta ? 0 : 1;
        laku.langit = pemain.kereta ? 0.62 * (0.1 + 0.9 * siang) : 0.9;
        laku.lampu = pemain.kereta ? 0.55 + 0.45 * malam : malam * 0.45;
        orang.tambah(m, SOSOK_PEMAIN, laku, mata, pandang, fokus);
      }
      orang.selesai();
    },
  };
}
export type Keramaian = ReturnType<typeof buatKeramaian>;
