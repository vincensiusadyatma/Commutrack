import { useMemo } from "react";
import { BARIS, KosongCari } from "./Umum";
import { useData } from "@/lib/konteks";

export default function TabStasiun({ q, onStasiun }: { q: string; onStasiun: (kode: string) => void }) {
  const { SEMUA_STASIUN, JALUR } = useData();
  // warna jalur yang singgah di tiap stasiun
  const warna = useMemo(() => {
    const hasil = new Map<string, Set<string>>();
    for (const { rute, stasiun } of JALUR) for (const { kode } of stasiun) hasil.set(kode, (hasil.get(kode) ?? new Set()).add(rute.warna));
    return hasil;
  }, [JALUR]);
  const cari = q.trim().toLowerCase();
  const cocok = (s: string) => s.toLowerCase().includes(cari);
  const daftarStasiun = SEMUA_STASIUN.filter((s) => cocok(s.nama) || cocok(s.kode));
  return (
    <>
      <ul className="-mx-2">
        {daftarStasiun.map((s) => (
          <li key={s.kode} className="[contain-intrinsic-size:auto_3rem] [content-visibility:auto]">
            <button type="button" className={BARIS} onClick={() => onStasiun(s.kode)}>
              <span className="grid h-7 w-12 shrink-0 place-items-center rounded-lg bg-kartu text-kecil font-semibold text-teks" aria-hidden="true">
                {s.kode}
              </span>
              <span className="min-w-0 flex-1 truncate text-isi font-medium text-teks">{s.nama}</span>
              <span className="flex shrink-0 gap-1" aria-hidden="true">
                {[...(warna.get(s.kode) ?? [])].map((w) => (
                  <span key={w} className="h-2.5 w-2.5 rounded-full" style={{ background: w }} />
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {daftarStasiun.length === 0 && <KosongCari teks={q} />}
    </>
  );
}
