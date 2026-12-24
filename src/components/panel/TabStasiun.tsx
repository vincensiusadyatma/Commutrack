import { BARIS, KosongCari } from "./Umum";
import { useData } from "@/lib/konteks";

export default function TabStasiun({ q, onStasiun }: { q: string; onStasiun: (kode: string) => void }) {
  const { SEMUA_STASIUN } = useData();
  const cari = q.trim().toLowerCase();
  const cocok = (s: string) => s.toLowerCase().includes(cari);
  const daftarStasiun = SEMUA_STASIUN.filter((s) => cocok(s.nama) || cocok(s.kode));
  return (
    <>
      <ul className="divide-y divide-garis overflow-hidden rounded-2xl bg-kartu">
        {daftarStasiun.map((s) => (
          <li key={s.kode} className="[contain-intrinsic-size:auto_3rem] [content-visibility:auto]">
            <button type="button" className={BARIS} onClick={() => onStasiun(s.kode)}>
              <span className="w-10 shrink-0 text-[13px] font-semibold text-teks-redup">{s.kode}</span>
              <span className="text-[16px] font-medium text-teks">{s.nama}</span>
            </button>
          </li>
        ))}
      </ul>
      {daftarStasiun.length === 0 && <KosongCari teks={q} />}
    </>
  );
}
