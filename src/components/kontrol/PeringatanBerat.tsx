import { tx } from "@/lib/bahasa";
import { mutuSaran, mutuTersimpan, type Mutu3d } from "@/lib/peta/mutu";
import { useEffect, useRef } from "react";
import { Gauge, Leaf, TriangleAlert } from "lucide-react";

const PILIHAN: [Mutu3d, string, string, typeof Leaf][] = [
  ["hemat", "Hemat", "Tanpa bayangan dan kilap. Paling lancar dan irit baterai.", Leaf],
  ["penuh", "Mutu penuh", "Bayangan, pantulan, dan rincian lengkap. Untuk perangkat kuat.", Gauge],
];

export default function PeringatanBerat({ onPilih, onBatal }: { onPilih: (m: Mutu3d) => void; onBatal: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const saran = mutuSaran();
  const awal = mutuTersimpan() ?? saran;
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="judul-berat"
      aria-describedby="isi-berat"
      onClose={onBatal}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
      className="m-auto w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-latar p-0 text-teks shadow-[0_16px_48px_-8px_rgb(0_0_0/0.6)] backdrop:bg-black/60"
    >
      <div className="p-5">
        <h2 id="judul-berat" className="flex items-center gap-2 text-[17px] font-semibold leading-tight">
          <TriangleAlert className="h-5 w-5 shrink-0 text-aksen" aria-hidden="true" />
          {tx("Mode 3D cukup berat")}
        </h2>
        <p id="isi-berat" className="mt-2 text-isi text-teks-redup">
          {tx("Mode ini lebih banyak memakai baterai, memori, dan kuota. Di perangkat lama, peta bisa tersendat dan perangkat terasa hangat.")}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {PILIHAN.map(([mutu, judul, keterangan, Ikon]) => (
            <button
              key={mutu}
              type="button"
              onClick={() => onPilih(mutu)}
              className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks ${mutu === awal ? "bg-aksen text-stone-950 hover:brightness-105" : "bg-kartu text-teks hover:bg-hover"}`}
            >
              <Ikon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-isi font-semibold">
                  {tx(judul)}
                  {mutu === saran && ` (${tx("disarankan")})`}
                </span>
                <span className={`block text-kecil ${mutu === awal ? "" : "text-teks-redup"}`}>{tx(keterangan)}</span>
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="mt-2 min-h-11 w-full rounded-xl text-isi font-medium text-teks-redup hover:text-teks focus-visible:outline-2 focus-visible:outline-teks"
        >
          {tx("Batal, tetap 2D")}
        </button>
      </div>
    </dialog>
  );
}
