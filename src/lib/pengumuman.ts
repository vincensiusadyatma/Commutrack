import type { Aktif } from "./posisi";
import type { Bel } from "./suara";

export type KeretaDiumumkan = { layanan: string; tujuan: string; jalur: number | null };
export type KeadaanPeron = {
  stasiun: { kode: string; nama: string };
  berikut: (KeretaDiumumkan & { no: string; lagi: number }) | null;
  dekat: (KeretaDiumumkan & { k: Aktif; jarak: number; singgah: boolean })[];
};
export type KeadaanKereta = KeretaDiumumkan & { k: Aktif; menit: number; akhir: boolean };
export type Pengumuman = { teks: string; bel: Bel };

const SINGGAH_MENIT = 1;
const MENIT_ULANG = [10, 5, 3];
const MENIT_TERJAUH = 45;
const SEGERA_MENIT = 0.75;
const DI_PERON_M = 130;
const LANGSUNG_M = 400;
const TUTUP_MENIT = 0.3;
export const JEDA_SINGGAH = SINGGAH_MENIT;
const SAMPAI_M = 900;

const ucap = (teks: string) =>
  teks
    .replace(/\bYIA\b/g, "Y I A")
    .replace(/\bMRT\b/g, "M R T")
    .replace(/\bLRT\b/g, "L R T");
const nama = ({ layanan, tujuan }: KeretaDiumumkan) => `${layanan} tujuan ${tujuan}`;
const di = (jalur: number | null) => (jalur ? ` di jalur ${jalur}` : "");
const letak = (jalur: number | null, stasiun: string) => (jalur ? `jalur ${jalur}, ` : "") + `Stasiun ${stasiun}`;

export const NASKAH = {
  menit: (x: KeretaDiumumkan, n: number) => `Perhatian. ${nama(x)} akan tiba${di(x.jalur)} dalam waktu ${n} menit.`,
  segera: (x: KeretaDiumumkan) =>
    `Perhatian. Sesaat lagi${di(x.jalur)} akan tiba ${nama(x)}. Demi keselamatan, harap berdiri di belakang garis kuning dan dahulukan penumpang yang turun.`,
  tiba: (x: KeretaDiumumkan, stasiun: string) =>
    `${nama(x)} telah tiba di ${letak(x.jalur, stasiun)}. Perhatikan celah antara peron dan kereta saat naik maupun turun.`,
  akhir: (x: KeretaDiumumkan, stasiun: string) =>
    `${x.layanan} telah tiba di ${letak(x.jalur, stasiun)} dan mengakhiri perjalanannya. Kereta ini tidak menerima penumpang.`,
  berangkat: (x: KeretaDiumumkan) => `${nama(x)}${di(x.jalur)} segera diberangkatkan.`,
  langsung: (x: KeretaDiumumkan) => `Perhatian${di(x.jalur)}. Kereta akan melintas langsung. Harap menjauh dari tepi peron.`,
  berikut: (stasiun: string, menit: number) => `Stasiun berikutnya, ${stasiun}, sekitar ${menit} menit lagi.`,
  sapa: (x: KeretaDiumumkan) => `Selamat datang di ${nama(x)}.`,
  sampai: (stasiun: string, sisi: string | null) =>
    `Sesaat lagi kereta akan tiba di Stasiun ${stasiun}. Periksa kembali barang bawaan Anda.${sisi ? ` Pintu sebelah ${sisi} akan dibuka.` : ""}`,
  sampaiAkhir: (x: KeretaDiumumkan, stasiun: string) =>
    `Sesaat lagi kereta akan tiba di stasiun akhir, ${stasiun}. Pastikan tidak ada barang yang tertinggal. Terima kasih telah menggunakan ${x.layanan}.`,
  tutup: () => "Hati-hati, pintu akan segera ditutup.",
};

export const sisiPintu = (jalur: number | null) => (jalur === null ? null : jalur === 4 ? "kiri" : "kanan");

export function buatPengumum() {
  const sudah = new Set<string>();
  const baru = (kunci: string) => !sudah.has(kunci) && Boolean(sudah.add(kunci));
  const jadi = (bel: Bel, ...kalimat: string[]): Pengumuman => ({ teks: ucap(kalimat.join(" ")), bel });
  return {
    diPeron({ stasiun, berikut, dekat }: KeadaanPeron): Pengumuman | null {
      const { kode } = stasiun;
      for (const x of dekat) {
        const { k } = x;
        if (!x.singgah) {
          if (!k.berhenti && x.jarak < LANGSUNG_M && baru(`langsung ${kode} ${k.no}`)) return jadi("pendek", NASKAH.langsung(x));
          continue;
        }
        if (!k.berhenti || x.jarak > DI_PERON_M) continue;
        if (k.pintu > 0.2 && baru(`tiba ${kode} ${k.no}`)) return jadi("kereta", k.akhir ? NASKAH.akhir(x, stasiun.nama) : NASKAH.tiba(x, stasiun.nama));
        if (!k.akhir && k.berangkat > 0 && k.berangkat < TUTUP_MENIT && baru(`berangkat ${kode} ${k.no}`)) return jadi("kereta", NASKAH.berangkat(x));
      }
      if (!berikut) return null;
      const lagi = berikut.lagi - SINGGAH_MENIT;
      const kunci = `${kode} ${berikut.no}`;
      if (lagi <= 0 || lagi > MENIT_TERJAUH) return null;
      if (lagi <= SEGERA_MENIT) return baru(`segera ${kunci}`) ? jadi("panjang", NASKAH.segera(berikut)) : null;
      const n = Math.max(1, Math.round(lagi));
      const pertama = n > 1 && baru(`menit ${kunci}`);
      const waktunya = MENIT_ULANG.includes(n) && baru(`menit ${kunci} ${n}`);
      return pertama || waktunya ? jadi("pendek", NASKAH.menit(berikut, n)) : null;
    },
    diKereta(x: KeadaanKereta): Pengumuman | null {
      const { k } = x;
      const kunci = `${k.no} ${k.ke}`;
      if (k.akhir) return null;
      if (k.berhenti) return k.pintu > 0.2 && k.berangkat > 0 && k.berangkat < TUTUP_MENIT && baru(`tutup ${kunci}`) ? jadi("kereta", NASKAH.tutup()) : null;
      if (k.sisaM < SAMPAI_M && k.maju > 0.5) {
        if (!baru(`sampai ${kunci}`)) return null;
        return jadi("kereta", x.akhir ? NASKAH.sampaiAkhir(x, k.berikutnya) : NASKAH.sampai(k.berikutnya, sisiPintu(x.jalur)));
      }
      if (k.kmj < 10 || k.maju > 0.5 || !baru(`berikut ${kunci}`)) return null;
      const lanjut = NASKAH.berikut(k.berikutnya, Math.max(1, Math.round(x.menit)));
      return baru(`sapa ${k.no}`) ? jadi("kereta", NASKAH.sapa(x), lanjut) : jadi("kereta", lanjut);
    },
  };
}
