import { tx } from "@/lib/bahasa";
import { useState } from "react";
import { ChevronUp } from "lucide-react";

// Legenda warna jalur, bisa dilipat; ketuk satu jalur untuk menampilkan jalur itu saja.
// Di HP awalnya tertutup supaya peta tidak tertutupi.
type Props = {
  isi: { kunci: string; warna: string; label: string }[];
  pilih: string | null;
  onPilih: (kunci: string | null) => void;
  minggir: boolean; // HP: beri tempat untuk tombol "Lihat semua kereta"
};

export default function Legenda({ isi, pilih, onPilih, minggir }: Props) {
  const [awalTerbuka] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  return (
    <details
      open={awalTerbuka}
      className={`group absolute bottom-9 left-3 max-w-[60%] rounded-2xl bg-latar text-kecil leading-snug text-teks shadow-[0_4px_16px_-4px_rgb(0_0_0/0.35)] md:bottom-4 md:left-4 ${minggir ? "max-md:hidden" : ""}`}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-2xl px-4 md:min-h-8 md:px-3 text-isi font-medium focus-visible:outline-2 focus-visible:outline-teks [&::-webkit-details-marker]:hidden">
        {tx("Legenda")}
        <ChevronUp className="h-4 w-4 text-teks-redup group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="panel-scroll flex max-h-[34dvh] flex-col overflow-y-auto px-2 pb-2">
        {isi.map(({ kunci, warna, label }) => (
          <button
            key={kunci}
            type="button"
            onClick={() => onPilih(pilih === kunci ? null : kunci)}
            aria-pressed={pilih === kunci}
            className={`flex min-h-10 items-center gap-2.5 rounded-xl px-2 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks aria-pressed:bg-kartu aria-pressed:font-semibold md:min-h-6 ${pilih && pilih !== kunci ? "text-teks-redup" : ""}`}
          >
            <span className="h-1.5 w-5 shrink-0 rounded-full" style={{ background: warna }} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
