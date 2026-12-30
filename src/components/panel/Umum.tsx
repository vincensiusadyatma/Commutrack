import { tx } from "@/lib/bahasa";
import { Search } from "lucide-react";
import { useMemo } from "react";
import { useData } from "@/lib/konteks";

export function useLabelStasiun() {
  const { SEMUA_STASIUN, layananDi } = useData();
  return useMemo(() => {
    const jumlah = new Map<string, number>();
    for (const s of SEMUA_STASIUN) jumlah.set(s.nama, (jumlah.get(s.nama) ?? 0) + 1);
    return new Map(SEMUA_STASIUN.map((s) => [s.kode, jumlah.get(s.nama)! > 1 ? `${s.nama} (${layananDi(s.kode)[0]})` : s.nama]));
  }, [SEMUA_STASIUN, layananDi]);
}

export const BARIS =
  "flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks";
export const BARIS_PAPAN =
  "flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-papan-garis/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-papan-lampu";
export const PAPAN = "overflow-hidden rounded-2xl bg-papan text-white shadow-[0_10px_30px_-12px_rgb(0_0_0/0.55)] ring-1 ring-papan-garis";

export function KosongCari({ teks }: { teks: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-kartu text-teks-redup">
        <Search className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-isi font-medium text-teks">
        {tx("Tidak ada hasil untuk “")}
        {teks}”
      </p>
      <p className="mt-1 text-kecil text-teks-redup">{tx("Coba nama stasiun, nomor kereta, atau jam.")}</p>
    </div>
  );
}
