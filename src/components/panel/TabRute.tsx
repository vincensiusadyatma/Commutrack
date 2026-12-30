import { tx } from "@/lib/bahasa";
import { FotoThumb, IkonRute } from "../Detail";
import { BARIS, KosongCari } from "./Umum";
import { useData } from "@/lib/konteks";
import type { GrupSistem } from "@/lib/data";
import type { Rute } from "@/data/rute";
import ChipSistem from "./ChipSistem";
import type { ReactNode } from "react";

type Props = {
  q: string;
  sistem: GrupSistem;
  setSistem: (g: GrupSistem) => void;
  infoRute: (r: Rute) => string;
  onRute: (id: string) => void;
  perencana: ReactNode;
};

export default function TabRute({ q, sistem, setSistem, infoRute, onRute, perencana }: Props) {
  const { RUTE, grupRute, lewatRute } = useData();
  const cari = q.trim().toLowerCase();
  const cocok = (s: string) => s.toLowerCase().includes(cari);
  const daftarRute = RUTE.filter((r) => (sistem === "semua" || grupRute(r.id) === sistem) && (cocok(r.dari) || cocok(r.ke) || cocok(r.layanan)));
  return (
    <>
      {!cari && perencana}
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-judul font-semibold text-teks">{tx("Semua rute")}</h2>
        <span className="text-kecil text-teks-redup">
          {daftarRute.length} {tx("rute")}
        </span>
      </div>
      <ChipSistem sistem={sistem} setSistem={setSistem} />
      <ul className="-mx-2">
        {daftarRute.map((r) => (
          <li key={r.id} className="[contain-intrinsic-size:auto_6rem] [content-visibility:auto]">
            <button type="button" className={BARIS} onClick={() => onRute(r.id)}>
              <IkonRute rute={r} />
              <span className="min-w-0 flex-1">
                <span className="block text-isi font-medium leading-snug text-teks">
                  {r.dari} → {r.ke}
                </span>
                <span className="block text-kecil text-teks-redup">
                  {r.layanan}
                  {lewatRute(r.id) && ` · ${tx("lewat {0}", { 0: lewatRute(r.id) })}`}
                </span>
                <span className="block text-kecil tabular-nums text-teks-redup">{infoRute(r)}</span>
              </span>
              <FotoThumb kunci={r.foto} />
            </button>
          </li>
        ))}
      </ul>
      {daftarRute.length === 0 && <KosongCari teks={q} />}
    </>
  );
}
