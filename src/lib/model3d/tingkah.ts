import type { NamaSikap, Raga } from "./pose";

export type Kebiasaan = "santai" | "ponsel" | "obrol" | "pegang" | "jalan" | "duduk" | "dudukPonsel" | "tidur" | "masinis";
export type Tingkah = Raga & {
  kebiasaan: Kebiasaan;
  vToleh: number;
  vAngguk: number;
  vBeban: number;
  tujuToleh: number;
  tujuAngguk: number;
  tujuBeban: number;
  lamaAlih: number;
  sikapLagi: number;
  bebanLagi: number;
  lihatLagi: number;
  mengamati: boolean;
};
export type Sorotan = { x: number; y: number; jauh: number } | null;

const PILIHAN: Record<Kebiasaan, [number, NamaSikap][]> = {
  santai: [
    [0.32, "bebas"],
    [0.2, "saku"],
    [0.16, "silang"],
    [0.16, "tali"],
    [0.08, "jam"],
    [0.08, "ponsel"],
  ],
  ponsel: [
    [0.82, "ponsel"],
    [0.18, "bebas"],
  ],
  obrol: [
    [0.3, "bebas"],
    [0.38, "bicara"],
    [0.32, "tunjuk"],
  ],
  pegang: [[1, "pegang"]],
  jalan: [
    [0.66, "bebas"],
    [0.16, "ponsel"],
    [0.18, "tali"],
  ],
  duduk: [
    [0.6, "pangku"],
    [0.22, "dekap"],
    [0.18, "pangkuPonsel"],
  ],
  dudukPonsel: [
    [0.86, "pangkuPonsel"],
    [0.14, "pangku"],
  ],
  tidur: [[1, "dekap"]],
  masinis: [[1, "pangku"]],
};
const DUDUK = new Set<Kebiasaan>(["duduk", "dudukPonsel", "tidur", "masinis"]);
const BERPONSEL = new Set<NamaSikap>(["ponsel", "pangkuPonsel"]);
const undi = (daftar: [number, NamaSikap][], a: () => number) => {
  let t = a();
  for (const [bobot, x] of daftar) if ((t -= bobot) < 0) return x;
  return daftar[0][1];
};
const acak = (a: number, b: number) => a + (b - a) * Math.random();
const beda = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const berponsel = (r: Raga) => BERPONSEL.has(r.alih > 0.45 ? r.ke : r.dari);

export function buatTingkah(kebiasaan: Kebiasaan, a: () => number, kursi = 0, langkah = 1): Tingkah {
  const sikap = undi(PILIHAN[kebiasaan], a);
  const beban = (a() < 0.5 ? -1 : 1) * (0.4 + 0.6 * a());
  return {
    kebiasaan,
    waktu: 100 * a(),
    laju: 0,
    fase: a(),
    langkah,
    beban,
    kuda: [0.05 * a() - 0.02, 0.05 * a() - 0.02, 0.045 * a()],
    toleh: 0,
    angguk: 0.06,
    telengk: 0.08 * (a() - 0.5),
    condong: 0,
    goyang: 0,
    dari: sikap,
    ke: sikap,
    alih: 1,
    duduk: +DUDUK.has(kebiasaan),
    kursi,
    vToleh: 0,
    vAngguk: 0,
    vBeban: 0,
    tujuToleh: 0,
    tujuAngguk: 0.06,
    tujuBeban: beban,
    lamaAlih: 1,
    sikapLagi: 8 * a(),
    bebanLagi: 6 * a(),
    lihatLagi: 2 * a(),
    mengamati: false,
  };
}

export function gantiSikap(r: Tingkah, sikap: NamaSikap, lama: number) {
  if (sikap === r.ke) return;
  r.dari = r.alih > 0.5 ? r.ke : r.dari;
  r.ke = sikap;
  r.alih = 0;
  r.lamaAlih = lama;
}
function lihat(r: Tingkah) {
  const ponsel = berponsel(r);
  r.lihatLagi = acak(1.1, 4.5);
  if (r.kebiasaan === "tidur") {
    const tersentak = r.tujuAngguk > 0.5 && Math.random() < 0.35;
    r.tujuAngguk = tersentak ? 0.3 : 0.62;
    r.tujuToleh = tersentak ? 0 : acak(-0.2, 0.2);
    r.lihatLagi = tersentak ? 0.7 : acak(4, 11);
  } else if (ponsel && Math.random() < 0.8) {
    r.tujuToleh = -0.05;
    r.tujuAngguk = 0.46;
    r.lihatLagi = acak(4, 10);
  } else if (r.kebiasaan === "obrol") {
    r.tujuToleh = acak(-0.16, 0.16);
    r.tujuAngguk = acak(-0.03, 0.13);
    r.lihatLagi = acak(0.5, 1.6);
  } else {
    const lebar = r.kebiasaan === "jalan" ? 0.45 : r.kebiasaan === "masinis" ? 0.2 : 0.85;
    r.tujuToleh = acak(-lebar, lebar);
    r.tujuAngguk = acak(-0.06, 0.14);
  }
}

export function hidupkan(r: Tingkah, dt: number, x: number, y: number, hadap: number, sorotan: Sorotan) {
  r.waktu += dt;
  if ((r.sikapLagi -= dt) < 0) {
    r.sikapLagi = r.kebiasaan === "obrol" ? acak(0.9, 2.4) : r.ke === "jam" ? 2.4 : acak(6, 17);
    gantiSikap(r, undi(PILIHAN[r.kebiasaan], Math.random), r.kebiasaan === "obrol" ? 0.55 : 0.95);
  }
  r.alih = Math.min(1, r.alih + dt / r.lamaAlih);
  if ((r.bebanLagi -= dt) < 0) {
    r.bebanLagi = acak(3, 9);
    r.tujuBeban = (r.tujuBeban > 0 ? -1 : 1) * acak(0.35, 1);
  }
  if ((r.lihatLagi -= dt) < 0) {
    lihat(r);
    r.mengamati = Boolean(sorotan) && r.kebiasaan !== "tidur" && r.kebiasaan !== "masinis" && Math.random() < (sorotan!.jauh < 4 ? 0.45 : 0.7);
    if (r.mengamati) r.lihatLagi = acak(1.4, 3.2);
  }
  if (r.mengamati && sorotan) {
    const arah = beda(Math.atan2(sorotan.y - y, sorotan.x - x), hadap);
    if (Math.abs(arah) < 1.75) {
      r.tujuToleh = Math.max(-1.15, Math.min(1.15, arah));
      r.tujuAngguk = 0.03;
    } else r.mengamati = false;
  }
  redam(r, dt);
}
export function redam(r: Tingkah, dt: number) {
  const w = r.kebiasaan === "tidur" ? 3 : 7.5;
  r.vToleh += (w * w * (r.tujuToleh - r.toleh) - 2 * w * r.vToleh) * dt;
  r.toleh += r.vToleh * dt;
  r.vAngguk += (w * w * (r.tujuAngguk - r.angguk) - 2 * w * r.vAngguk) * dt;
  r.angguk += r.vAngguk * dt;
  r.vBeban += (7.3 * (r.tujuBeban - r.beban) - 5.4 * r.vBeban) * dt;
  r.beban += r.vBeban * dt;
}
