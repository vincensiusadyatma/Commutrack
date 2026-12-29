import type { AsetOrang, NamaKlip } from "./asetOrang";
import type { Raga } from "./pose";

export type Kebiasaan = "santai" | "ponsel" | "obrol" | "pegang" | "jalan" | "duduk" | "dudukPonsel" | "tidur" | "masinis";
export type Tingkah = Raga & {
  kebiasaan: Kebiasaan;
  wanita: boolean;
  tempo: number;
  laju: number;
  lamaAlih: number;
  sisa: number;
  vToleh: number;
  vAngguk: number;
  tujuToleh: number;
  tujuAngguk: number;
  lihatLagi: number;
  mengamati: boolean;
};
export type Sorotan = { x: number; y: number; jauh: number } | null;

const SELINGAN: Record<"P" | "W", NamaKlip[]> = { P: ["tengokP", "lirikP"], W: ["tengokW", "rambutW", "pindahW"] };
const UTAMA: Record<Kebiasaan, NamaKlip> = {
  santai: "diamP",
  ponsel: "ponselP",
  obrol: "bicaraP",
  pegang: "pegangP",
  jalan: "diamP",
  duduk: "dudukP",
  dudukPonsel: "dudukPonselP",
  tidur: "dudukP",
  masinis: "dudukP",
};
const LEHER = 1.05;
const acak = (a: number, b: number) => a + (b - a) * Math.random();
const beda = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const milik = (nama: NamaKlip, wanita: boolean) => (wanita ? nama.replace(/P$/, "W") : nama) as NamaKlip;

export function buatTingkah(kebiasaan: Kebiasaan, wanita: boolean, a: () => number, naik = 0): Tingkah {
  const klip = milik(UTAMA[kebiasaan], wanita);
  const berponsel = kebiasaan === "jalan" && a() < 0.22;
  return {
    kebiasaan,
    wanita,
    tempo: 0.92 + 0.16 * a(),
    klip,
    lama: klip,
    waktu: 40 * a(),
    waktuLama: 0,
    alih: 1,
    lamaAlih: 1,
    sisa: 2 + 10 * a(),
    langkah: milik("jalanP", wanita),
    jalan: 0,
    lari: 0,
    fase: a(),
    laju: 0,
    atas: +berponsel,
    ponsel: berponsel || /^(ponsel|dudukPonsel)/.test(klip),
    toleh: 0,
    angguk: 0,
    condong: 0,
    goyang: 0,
    naik,
    vToleh: 0,
    vAngguk: 0,
    tujuToleh: 0,
    tujuAngguk: 0,
    lihatLagi: 3 * a(),
    mengamati: false,
  };
}

function gantiKlip(r: Tingkah, klip: NamaKlip, lamaAlih: number, mulai = 0) {
  if (klip === r.klip && r.alih === 1) return;
  Object.assign(r, { lama: r.klip, waktuLama: r.waktu, klip, waktu: mulai, alih: 0, lamaAlih });
  r.ponsel = r.atas > 0.5 || /^(ponsel|dudukPonsel)/.test(klip);
}
function lanjut(r: Tingkah, klip: AsetOrang["klip"]) {
  const pilih = (nama: NamaKlip) => milik(nama, r.wanita);
  const utama = pilih(UTAMA[r.kebiasaan]);
  const sekali = (nama: NamaKlip) => {
    gantiKlip(r, nama, 0.45);
    r.sisa = klip[nama].n / klip[nama].fps - 0.45;
  };
  const tahan = (nama: NamaKlip, a: number, b: number) => {
    gantiKlip(r, nama, 0.7, nama === r.klip ? r.waktu : acak(0, 6));
    r.sisa = acak(a, b);
  };
  if (r.kebiasaan === "santai" || r.kebiasaan === "jalan") {
    if (r.klip === utama && !r.jalan) sekali(SELINGAN[r.wanita ? "W" : "P"][Math.floor(Math.random() * (r.wanita ? 3 : 2))]);
    else tahan(utama, 4, 12);
  } else if (r.kebiasaan === "ponsel")
    tahan(r.klip === utama && Math.random() < 0.4 ? pilih("diamP") : utama, r.klip === utama ? 4 : 10, r.klip === utama ? 8 : 24);
  else if (r.kebiasaan === "obrol") tahan(pilih(r.klip === utama ? "dengarP" : "bicaraP"), 3.5, 8);
  else if (r.kebiasaan === "duduk") {
    if (r.klip === utama) sekali(pilih("dudukTengokP"));
    else tahan(utama, 6, 16);
  } else if (r.kebiasaan === "dudukPonsel") tahan(r.klip === utama ? pilih("dudukP") : utama, r.klip === utama ? 3 : 12, r.klip === utama ? 7 : 28);
  else r.sisa = 60;
}

export function putarKlip(r: Tingkah, dt: number, klip: AsetOrang["klip"]) {
  r.waktu += dt * r.tempo;
  r.waktuLama += dt * r.tempo;
  r.alih = Math.min(1, r.alih + dt / r.lamaAlih);
  if ((r.sisa -= dt * r.tempo) < 0) lanjut(r, klip);
}
export function hidupkan(r: Tingkah, dt: number, klip: AsetOrang["klip"], x: number, y: number, hadap: number, sorotan: Sorotan) {
  putarKlip(r, dt, klip);
  if ((r.lihatLagi -= dt) < 0) {
    r.lihatLagi = acak(1.6, 4);
    r.mengamati = Boolean(sorotan) && r.kebiasaan !== "tidur" && r.kebiasaan !== "masinis" && Math.random() < (sorotan!.jauh < 4 ? 0.4 : 0.65);
    r.tujuToleh = 0;
    r.tujuAngguk = r.kebiasaan === "tidur" ? (Math.random() < 0.12 ? 0.25 : 0.72) : 0;
  }
  if (r.mengamati && sorotan) {
    const arah = beda(Math.atan2(sorotan.y - y, sorotan.x - x), hadap);
    if (Math.abs(arah) > 1.7) r.mengamati = false;
    else r.tujuToleh = Math.max(-LEHER, Math.min(LEHER, arah));
    r.tujuAngguk = r.ponsel ? -0.3 : 0;
  }
  redam(r, dt);
}
export function redam(r: Tingkah, dt: number) {
  const w = r.kebiasaan === "tidur" ? 2.6 : 6.5;
  r.vToleh += (w * w * (r.tujuToleh - r.toleh) - 2 * w * r.vToleh) * dt;
  r.toleh += r.vToleh * dt;
  r.vAngguk += (w * w * (r.tujuAngguk - r.angguk) - 2 * w * r.vAngguk) * dt;
  r.angguk += r.vAngguk * dt;
}
