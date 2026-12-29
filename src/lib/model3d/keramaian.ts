import * as THREE from "three";
import type { Pose } from "@/lib/gerbong";
import { panjangSiklus } from "@/lib/peta/jalan";
import { acakDari, buatOrang, SOSOK_PEMAIN } from "./orang";
import { type Penumpang, penumpangGerbong, penumpangPeron, ramaiPada } from "./penumpang";
import { berponsel, buatTingkah, gantiSikap, hidupkan, redam, type Sorotan, type Tingkah } from "./tingkah";

export type Pemain = {
  lng: number;
  lat: number;
  z: number;
  hadap: number;
  tampak: boolean;
  laju: number;
  fase: number;
  toleh: number;
  angguk: number;
  diam: number;
  duduk: number;
  kursi: number;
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
  melaju: THREE.Vector3 | null;
  pemain: (Pemain & { x: number; y: number }) | null;
};

const UJUNG = 79;
const JANGKAU = 170;
const TERLALU_DEKAT = 0.6;
const LIHAT_KERETA = 45;
const LIHAT_ORANG = 3.6;
const jepit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const beda = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const berkedip = (detik: number, geser: number) => (detik * 0.24 + geser) % 1 < 0.035;
const pejam = (r: Tingkah, detik: number) => r.kebiasaan === "tidur" || berkedip(detik, r.telengk * 9 + 1);
const bendera = (r: Tingkah) => +berponsel(r) + 2 * +(r.duduk > 0.4);

export function buatKeramaian(scene: THREE.Scene) {
  const orang = buatOrang(scene);
  const warga = new Map<string, Penumpang[]>();
  const ramaiKereta = new Map<string, number>();
  const guncangan = new Map<string, { laju: number; tarik: number; kini: number }>();
  const ragaPemain = buatTingkah("santai", acakDari(7));
  const lalu = { laju: 0, hadap: 0, condong: 0, goyang: 0 };
  let menitKini = 0;
  let peron: PeronRamai[] = [];
  const m = new THREE.Matrix4();
  const n = new THREE.Matrix4();
  const balik = new THREE.Matrix4();
  const titik = new THREE.Vector3();
  const kereta = new THREE.Vector3();
  const pejalan = new THREE.Vector3();
  const sorotan = { x: 0, y: 0, jauh: 0 };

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
    const [l, r, t] = [o.langkah!, o.tingkah, o.sosok.tinggi];
    const [c, s] = [Math.cos(o.hadap), Math.sin(o.hadap)];
    const [depan, samping] = [(px - o.x) * c + (py - o.y) * s, (py - o.y) * c - (px - o.x) * s];
    const dihalangi = depan > -0.2 && depan < 1.1 && Math.abs(samping) < 0.55;
    l.jeda = Math.max(0, l.jeda - dt);
    const sisa = beda(Math.atan2(jepit((l.y - o.y) * 0.7, -0.7, 0.7), l.arah), o.hadap);
    const tuju = dihalangi || l.jeda ? 0 : l.laju * (Math.abs(sisa) > 0.7 ? 0.55 : 1);
    r.laju += (tuju / t - r.laju) * Math.min(1, dt * 3.2);
    if (r.laju < 0.03) r.laju = 0;
    if (!l.jeda) o.hadap += jepit(sisa * 3, -1.9, 1.9) * dt;
    o.x += Math.cos(o.hadap) * r.laju * t * dt;
    o.y += Math.sin(o.hadap) * r.laju * t * dt;
    r.fase += (r.laju * dt) / (panjangSiklus(r.laju) * r.langkah);
    const batas = l.bolak ?? UJUNG;
    if (o.x * l.arah <= batas) return;
    if (l.bolak) {
      l.arah = -l.arah as 1 | -1;
      l.jeda = 1.5 + 4 * Math.random();
    } else o.x = -batas * l.arah;
  };
  const perhatian = (o: Penumpang, adaKereta: boolean, adaPejalan: boolean): Sorotan => {
    const jauhPejalan = adaPejalan ? Math.hypot(pejalan.x - o.x, pejalan.y - o.y) : Infinity;
    if (jauhPejalan < LIHAT_ORANG) return Object.assign(sorotan, { x: pejalan.x, y: pejalan.y, jauh: jauhPejalan });
    const jauhKereta = adaKereta ? Math.hypot(kereta.x - o.x, kereta.y - o.y) : Infinity;
    return jauhKereta < LIHAT_KERETA ? Object.assign(sorotan, { x: kereta.x, y: kereta.y, jauh: jauhKereta }) : null;
  };
  const tarikan = ({ no = "", laju }: Pose, dt: number, kini: number) => {
    let g = guncangan.get(no);
    if (!g) guncangan.set(no, (g = { laju, tarik: 0, kini }));
    if (g.kini !== kini && dt > 0) g.tarik += (jepit((laju - g.laju) / 3.6 / dt, -1.6, 1.6) - g.tarik) * Math.min(1, dt * 2.4);
    Object.assign(g, { laju, kini });
    return g.tarik;
  };
  const ayunkan = (r: Tingkah, tarik: number, oleng: number, hadap: number, kuat: number, condong = 0, goyang = 0) => {
    const [c, s] = [Math.cos(hadap), Math.sin(hadap)];
    const maju = -0.085 * tarik;
    r.condong = condong + kuat * (maju * c + oleng * s);
    r.goyang = goyang + kuat * (maju * s - oleng * c);
  };
  const gerakkanPemain = (p: Pemain, dt: number) => {
    const r = ragaPemain;
    if (dt > 0) {
      const [tarik, belok] = [(p.laju - lalu.laju) / dt, beda(p.hadap, lalu.hadap) / dt];
      const a = Math.min(1, dt * 7);
      lalu.condong += (jepit(0.035 * tarik, -0.12, 0.13) - lalu.condong) * a;
      lalu.goyang += (jepit(-0.035 * belok * p.laju, -0.13, 0.13) - lalu.goyang) * a;
    }
    Object.assign(lalu, { laju: p.laju, hadap: p.hadap });
    Object.assign(r, { laju: p.laju, fase: p.fase, duduk: p.duduk, kursi: p.kursi, tujuToleh: p.toleh, tujuAngguk: p.angguk });
    r.waktu += dt;
    r.alih = Math.min(1, r.alih + dt / r.lamaAlih);
    if ((r.bebanLagi -= dt) < 0) {
      r.bebanLagi = 3 + 5 * Math.random();
      r.tujuBeban = (r.tujuBeban > 0 ? -1 : 1) * (0.4 + 0.6 * Math.random());
    }
    gantiSikap(r, p.duduk > 0.4 ? "pangku" : p.diam > 14 ? "saku" : p.diam > 5 ? "tali" : "bebas", p.laju ? 0.35 : 0.8);
    redam(r, dt);
  };

  return {
    rakit: orang.rakit,
    aturPeron(p: PeronRamai[]) {
      peron = p;
    },
    penumpangDi,
    wargaPeron: (nama: string) => warga.get(nama) ?? [],
    gambar({ kini, dt, menit, siang, malam, mata, pandang, fokus, gerbong, melaju, pemain }: Keadaan) {
      menitKini = menit;
      const detik = kini / 1000;
      const naik = pemain?.kereta;
      const [langitDalam, lampuDalam] = [0.62 * (0.1 + 0.9 * siang), 0.55 + 0.45 * malam];
      orang.mulai();
      if (pemain?.tampak) {
        gerakkanPemain(pemain, dt);
        const di = naik && gerbong.find((x) => x.pose.no === naik.no && x.pose.urut === naik.urut)?.pose;
        ayunkan(ragaPemain, di ? tarikan(di, dt, kini) : 0, 0, pemain.hadap - (di?.arah ?? 0), 1 - 0.5 * pemain.duduk, lalu.condong, lalu.goyang);
        m.makeRotationZ(pemain.hadap).setPosition(pemain.x, pemain.y, pemain.z);
        const tingkat = orang.tingkat(m, mata, pandang, fokus);
        const [langit, lampu] = naik ? [langitDalam, lampuDalam] : [0.9, malam * 0.45];
        if (tingkat >= 0) orang.tambah(m, SOSOK_PEMAIN, ragaPemain, tingkat, +!naik, langit, lampu, 2 * +(pemain.duduk > 0.4), berkedip(detik, 0));
      }
      for (const { m: M, pose } of gerbong) {
        const tarik = tarikan(pose, dt, kini);
        const oleng = 0.014 * Math.sin(detik * 1.7 + pose.urut) * Math.min(1, pose.laju / 45);
        const kursiPemain = naik && naik.no === pose.no && naik.urut === pose.urut ? naik.kursi : null;
        for (const o of penumpangDi(pose)) {
          if (o.kursi !== undefined && o.kursi === kursiPemain) continue;
          letak(M, o);
          titik.set(m.elements[12], m.elements[13], m.elements[14] + (o.kursi === undefined ? 1.45 : 1.05));
          if (pemain && titik.distanceTo(mata) < TERLALU_DEKAT) continue;
          const tingkat = orang.tingkat(m, mata, pandang, fokus);
          if (tingkat < 0) continue;
          hidupkan(o.tingkah, dt, o.x, o.y, o.hadap, null);
          ayunkan(o.tingkah, tarik, oleng, o.hadap, o.tingkah.duduk ? 0.45 : 1);
          orang.tambah(m, o.sosok, o.tingkah, tingkat, 0, langitDalam, lampuDalam, bendera(o.tingkah), pejam(o.tingkah, detik));
        }
      }
      for (const p of peron) {
        const e = p.m.elements;
        if (Math.hypot(e[12] - mata.x, e[13] - mata.y) > JANGKAU + 90) continue;
        balik.copy(p.m).invert();
        const adaPejalan = Boolean(pemain && !naik);
        if (pemain) pejalan.set(pemain.x, pemain.y, 0).applyMatrix4(balik);
        if (melaju) kereta.copy(melaju).applyMatrix4(balik);
        for (const o of wargaDi(p)) {
          if (o.langkah) langkahkan(o, dt, adaPejalan ? pejalan.x : Infinity, adaPejalan ? pejalan.y : 0);
          const tingkat = orang.tingkat(letak(p.m, o), mata, pandang, fokus);
          if (tingkat < 0) continue;
          hidupkan(o.tingkah, dt, o.x, o.y, o.hadap, perhatian(o, Boolean(melaju), adaPejalan));
          const teduh = Math.abs(o.x) < 57 && Math.abs(o.y) < 5.8;
          orang.tambah(m, o.sosok, o.tingkah, tingkat, 1, teduh ? 0.68 : 1, malam * (teduh ? 0.6 : 0.12), bendera(o.tingkah), pejam(o.tingkah, detik));
        }
      }
      orang.selesai();
    },
  };
}
export type Keramaian = ReturnType<typeof buatKeramaian>;
