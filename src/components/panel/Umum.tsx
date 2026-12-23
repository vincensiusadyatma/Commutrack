import { tx } from "@/lib/bahasa";
import { Search } from "lucide-react";

export const BARIS =
  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks";

// pesan saat pencarian tidak menemukan apa pun
export function KosongCari({ teks }: { teks: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-kartu px-4 py-8 text-center">
      <span className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-latar text-teks-redup ring-1 ring-garis">
        <Search className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-[15px] font-medium text-teks">{tx("Tidak ada hasil untuk “")}{teks}”</p>
      <p className="mt-1 text-[13px] text-teks-redup">{tx("Coba nama stasiun, nomor kereta, atau jam.")}</p>
    </div>
  );
}
