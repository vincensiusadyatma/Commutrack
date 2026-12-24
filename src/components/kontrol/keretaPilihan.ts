import type { Pilihan } from "@/components/Peta";
import { useMemo } from "react";
import type { Data } from "@/lib/data";
import { keberangkatan, posisi, sisaMenit, urutan, type Stasiun } from "@/lib/posisi";

const TANPA_STASIUN: Stasiun[] = [];

// Semua angka tentang kereta yang sedang dipilih, untuk kartu, garis jalur atas, dan penanda.
export function useKeretaPilihan(d: Data, pilihan: Pilihan | null, fokus: unknown, kini: number) {
  const tripKepala = d.TRIPS.find((x) => x.no === pilihan?.no);
  const kepala = fokus && tripKepala ? posisi(tripKepala, d.stasiunRute(tripKepala.rute), kini, d.relRute(tripKepala.rute)) : null;
  const stasiunKepala = tripKepala ? d.stasiunRute(tripKepala.rute) : [];
  const urutKepala = tripKepala && stasiunKepala.length ? urutan(tripKepala, stasiunKepala) : TANPA_STASIUN;
  const asal = urutKepala[0]?.nama ?? "";
  const sisaKepala = tripKepala ? sisaMenit(tripKepala, kini) : null;
  const warnaKepala = pilihan ? d.warnaRute(pilihan.rute) : "";
  const layananKepala = pilihan ? d.RUTE.find((r) => r.id === pilihan.rute)?.layanan : undefined;
  const mulaiBerikut = kepala ? (kepala.berhenti ? kepala.ke + 1 : kepala.ke) : 0;
  const berjalan = Boolean(kepala);
  const stasiunBerikut = useMemo(
    () => (berjalan && tripKepala ? urutKepala.slice(mulaiBerikut, mulaiBerikut + 3).map((s, i) => ({ ...s, jam: tripKepala.jam[mulaiBerikut + i] })) : []),
    [berjalan, tripKepala, urutKepala, mulaiBerikut],
  );
  const searah = useMemo(
    () => (tripKepala ? d.tripRute(tripKepala.rute).filter((t) => t.tujuan === tripKepala.tujuan && t.no !== tripKepala.no) : []),
    [d, tripKepala],
  );
  const sisaStasiun = kepala ? urutKepala.length - mulaiBerikut : 0;
  const tigaStasiun =
    kepala && tripKepala
      ? [kepala.ke - 1, kepala.ke, kepala.ke + 1]
          .filter((i) => i >= 0 && i < urutKepala.length)
          .map((i) => ({ nama: urutKepala[i].nama, jam: tripKepala.jam[i], posisi: Math.sign(i - kepala.ke) }))
      : [];
  const tibaAkhir = tripKepala?.jam.at(-1);
  const susulan =
    tripKepala && stasiunBerikut[0]
      ? keberangkatan(
          searah,
          d.stasiunRute,
          stasiunBerikut[0].kode,
          kini,
          1,
        )[0]
      : undefined;
  const progres =
    kepala && stasiunKepala.length > 1
      ? Math.min(1, Math.max(0, (kepala.berhenti ? kepala.ke : kepala.ke - 1 + kepala.maju) / (stasiunKepala.length - 1)))
      : 0;
  return { tripKepala, kepala, urutKepala, asal, sisaKepala, warnaKepala, layananKepala, mulaiBerikut, stasiunBerikut, sisaStasiun, tigaStasiun, tibaAkhir, susulan, progres };
}

export type InfoKereta = ReturnType<typeof useKeretaPilihan>;
