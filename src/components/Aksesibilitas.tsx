"use client";
import { useAkses, type Akses } from "@/lib/akses";
import { tx, useBahasa } from "@/lib/bahasa";

const PILIHAN: [Akses, string, string][] = [
  ["huruf", "Huruf besar", "Perbesar tulisan"],
  ["kontras", "Kontras tinggi", "Warna teks dan garis lebih tegas"],
  ["ringan", "Mode ringan", "Matikan 3D dan animasi untuk ponsel lama"],
];

function Sakelar({ nama, judul, keterangan }: { nama: Akses; judul: string; keterangan: string }) {
  const [nyala, atur] = useAkses(nama);
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-1">
      <span className="min-w-0">
        <span className="block text-isi font-medium text-teks">{tx(judul)}</span>
        <span className="block text-kecil text-teks-redup">{tx(keterangan)}</span>
      </span>
      <input type="checkbox" checked={nyala} onChange={(e) => atur(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--aksen)]" />
    </label>
  );
}

export default function Aksesibilitas({ className = "" }: { className?: string }) {
  useBahasa();
  return (
    <div role="group" aria-label={tx("Aksesibilitas")} className={`rounded-xl bg-kartu px-3 py-1 ${className}`}>
      {PILIHAN.map(([nama, judul, keterangan]) => (
        <Sakelar key={nama} nama={nama} judul={judul} keterangan={keterangan} />
      ))}
    </div>
  );
}
