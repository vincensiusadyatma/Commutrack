import { tx } from "@/lib/bahasa";
import { useState } from "react";
import { ChevronUp } from "lucide-react";

// Legenda warna jalur, bisa dilipat; ketuk satu jalur untuk menampilkan jalur itu saja.
// Di HP awalnya tertutup supaya peta tidak tertutupi.
type Props = {
  isi: { kunci: string; warna: string; label: string }[];
  pilih: string | null;
  onPilih: (kunci: string | null) => void;
};

export default function Legenda({ isi, pilih, onPilih }: Props) {
  const [awalTerbuka] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  return (
    <details
      open={awalTerbuka}
      className="group absolute bottom-3 left-3 max-w-[60%] rounded-2xl bg-latar/95 text-[12px] leading-snug text-teks shadow-md md:bottom-4 md:left-4"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-2xl px-3 font-medium focus-visible:outline-2 focus-visible:outline-teks md:min-h-9 [&::-webkit-details-marker]:hidden">
        {tx("Legenda")}
        <ChevronUp className="h-4 w-4 text-teks-redup group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="flex max-h-[30dvh] flex-col overflow-y-auto px-2 pb-2">
        {isi.map(({ kunci, warna, label }) => (
          <button
            key={kunci}
            type="button"
            onClick={() => onPilih(pilih === kunci ? null : kunci)}
            aria-pressed={pilih === kunci}
            className={`flex min-h-9 items-center gap-2 rounded-lg px-1 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:min-h-7 ${
              pilih === kunci ? "font-semibold" : pilih ? "text-teks-redup" : ""
            }`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: warna }} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
