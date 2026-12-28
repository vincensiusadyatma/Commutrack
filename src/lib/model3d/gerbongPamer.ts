import type { KunciGaya } from "@/lib/gerbong";
import { kabinMasinis } from "./kabin";
import { type BahanGerbong, geser, panelSisi, susunBadan } from "./kereta";
import { PROFIL } from "./profil";
import { panggangAO, susun } from "./rakit";
import { daunDalam, ruangGerbong } from "./ruang";
import { bahanSisi, bahanStiker, type Olah } from "./stiker";

// Gerbong untuk penampil model: badan dengan ujung dan pintu yang tembus, ditambah isinya. Tidak disimpan, karena hanya
// satu rangkaian yang dibuka pada satu waktu. dekat: gerbong depan, yang dimasuki kamera; isi gerbong lain lebih kasar.
export function rakitPamer(g: KunciGaya, kabin: boolean, panto: boolean, bahan: BahanGerbong, dekat: boolean) {
  const p = PROFIL[g];
  const badanLuar = susunBadan(p, kabin, panto && Boolean(p.panto), bahan, true, dekat);
  const isi = susun([
    [...geser(ruangGerbong(p, kabin, panelSisi(p, kabin), dekat).bagian(bahan), 0), ...geser(daunDalam(p, -1, dekat).bagian(bahan), -1), ...geser(daunDalam(p, 1, dekat).bagian(bahan), 1)],
    kabin && dekat ? geser(kabinMasinis(p).bagian(bahan), 0) : [],
  ]);
  panggangAO(isi, [], 0.1);
  return { ...badanLuar, isi };
}
export const stikerPamer = (g: KunciGaya, ekor: boolean, skala: number, olah: Olah) => ({
  sisi: bahanSisi(PROFIL[g], g, skala, (k) => panelSisi(PROFIL[g], k), olah),
  muka: bahanStiker(PROFIL[g], ekor, g, skala, olah),
});
