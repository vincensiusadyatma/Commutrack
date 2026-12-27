import { tx } from "@/lib/bahasa";
import { Search } from "lucide-react";

export const BARIS =
  "flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks";
// baris papan keberangkatan (latar gelap di kedua tema)
export const BARIS_PAPAN =
  "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-papan-garis/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-papan-lampu";
export const PAPAN = "overflow-hidden rounded-3xl bg-papan text-white shadow-[0_10px_30px_-12px_rgb(60_36_8/0.55)] ring-1 ring-papan-garis";

// pesan saat pencarian tidak menemukan apa pun
export function KosongCari({ teks }: { teks: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-kartu text-teks-redup">
        <Search className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-[15px] font-medium text-teks">{tx("Tidak ada hasil untuk “")}{teks}”</p>
      <p className="mt-1 text-[13px] text-teks-redup">{tx("Coba nama stasiun, nomor kereta, atau jam.")}</p>
    </div>
  );
}
