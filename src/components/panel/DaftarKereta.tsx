import { tx } from "@/lib/bahasa";
import { useDeferredValue, useMemo } from "react";
import { Skeleton } from "./Skeleton";
import { IkonRute } from "../Detail";
import { BARIS, KosongCari } from "./Umum";
import { useData } from "@/lib/konteks";
import type { GrupSistem } from "@/lib/data";
import { formatLagi, menitTrip, posisi, status, urutan, type Aktif } from "@/lib/posisi";

type Props = {
  now: number | null;
  kereta: Aktif[];
  q: string;
  sistem: GrupSistem;
  tujuan: string;
  setTujuan: (t: string) => void;
  batas: number;
  onTambah: () => void;
  onKereta: (no: string) => void;
};

// filter arah + jadwal hari ini: yang sedang berjalan di atas, lalu yang paling dekat berangkat
export default function DaftarKereta({ now, kereta, q, sistem, tujuan, setTujuan, batas, onTambah, onKereta }: Props) {
  const { RUTE, TRIPS: trips, stasiunRute, relRute, grupRute } = useData();
  const ruteDari = (id: string) => RUTE.find((r) => r.id === id)!;
  const cari = useDeferredValue(q).trim().toLowerCase(); // mengetik tidak menunggu ribuan baris disaring
  // pilihan arah mengikuti sistem yang dipilih; bila arah lama tidak ada lagi, kembali ke "semua"
  const tujuanList = useMemo(
    () => [...new Set(trips.filter((t) => sistem === "semua" || grupRute(t.rute) === sistem).map((t) => t.tujuan))].sort((a, b) => a.localeCompare(b)),
    [trips, sistem, grupRute],
  );
  const tujuanAktif = tujuanList.includes(tujuan) ? tujuan : "semua";
  const daftarKereta = useMemo(() => {
    const cocok = (s: string) => s.toLowerCase().includes(cari);
    // nama stasiun yang dilewati juga dicari (minimal 3 huruf, supaya tidak terlalu banyak yang cocok)
    const ruteLewat = new Set(cari.length < 3 ? [] : RUTE.filter((r) => stasiunRute(r.id).some((s) => cocok(s.nama))).map((r) => r.id));
    const hasil = trips.filter(
      (t) =>
        (sistem === "semua" || grupRute(t.rute) === sistem) &&
        (tujuanAktif === "semua" || t.tujuan === tujuanAktif) &&
        (ruteLewat.has(t.rute) || cocok(t.no) || cocok(t.rute) || cocok(t.tujuan) || cocok(RUTE.find((r) => r.id === t.rute)!.layanan) || t.jam.some(cocok)),
    );
    if (now === null) return hasil;
    return hasil
      .map((t) => ({ t, k: posisi(t, stasiunRute(t.rute), now, relRute(t.rute)) ? -1 : (menitTrip(t)[0] - now + 1440) % 1440 }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.t);
  }, [trips, cari, RUTE, sistem, tujuanAktif, grupRute, now, stasiunRute, relRute]);

  return (
    <>
      {tujuanList.length > 1 && (
        <label className="mb-4 flex items-center gap-3 text-[14px] text-teks-redup">
          <span className="shrink-0">{tx("Arah")}</span>
          <select
            value={tujuanAktif}
            onChange={(e) => setTujuan(e.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-xl bg-kartu px-3 text-base text-teks focus-visible:outline-2 focus-visible:outline-aksen-teks md:min-h-10 md:text-[14px]"
          >
            <option value="semua">{tx("Semua tujuan")}</option>
            {tujuanList.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="text-[18px] font-semibold text-teks">{tx("Jadwal hari ini")}</h2>
        <span className="text-[13px] tabular-nums text-teks-redup">
          {trips.length} {tx("kereta ·")} {kereta.length} {tx("berjalan")}
        </span>
      </div>
      <ul className="-mx-2">
        {now === null
          ? // jadwal belum siap (sebelum jam pertama terbaca): kerangka kosong
            Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="p-2" aria-hidden="true">
                <Skeleton />
              </li>
            ))
          : daftarKereta.slice(0, batas).map((t) => {
              const s = stasiunRute(t.rute);
              const k = kereta.find((x) => x.no === t.no);
              const st = status(t, s, now);
              const lagi = menitTrip(t)[0] - now;
              // bagian perjalanan yang sudah ditempuh, sama dengan garis jalur di atas peta
              const maju = k ? (k.berhenti ? k.ke : k.ke - 1 + k.maju) / Math.max(1, s.length - 1) : 0;
              return (
                <li key={t.no} className="[contain-intrinsic-size:auto_4.5rem] [content-visibility:auto]">
                  <button type="button" className={`${BARIS} ${st === "selesai" ? "opacity-60" : ""}`} onClick={() => onKereta(t.no)}>
                    <span className="w-11 shrink-0 tabular-nums">
                      <span className="block text-[16px] font-semibold leading-tight text-teks">{t.jam[0]}</span>
                      <span className="block text-[13px] text-teks-redup">{t.jam[t.jam.length - 1]}</span>
                    </span>
                    <IkonRute rute={ruteDari(t.rute)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-teks">{t.tujuan}</span>
                      <span className="block truncate text-[13px] text-teks-redup">
                        {k
                          ? k.berhenti
                            ? tx("Berhenti di {0}, berangkat {1}", { 0: k.berikutnya, 1: k.tiba })
                            : tx("Menuju {0}, tiba {1}", { 0: k.berikutnya, 1: k.tiba })
                          : tx("{0} dari {1}", { 0: t.no, 1: urutan(t, s)[0].nama })}
                      </span>
                      {k && (
                        <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-garis" aria-hidden="true">
                          <span className="block h-full rounded-full bg-aksen" style={{ width: `${maju * 100}%` }} />
                        </span>
                      )}
                    </span>
                    <span className={`shrink-0 text-[13px] font-semibold tabular-nums ${st === "berjalan" ? "text-aksen-teks" : st === "belum" ? "text-teks" : "text-teks-redup"}`}>
                      {st === "berjalan" ? tx("Berjalan") : st === "selesai" ? tx("Selesai") : lagi < 60 ? formatLagi(lagi) : tx("Belum berangkat")}
                    </span>
                  </button>
                </li>
              );
            })}
      </ul>
      {daftarKereta.length > batas && (
        <button
          type="button"
          onClick={onTambah}
          className="mt-3 min-h-12 w-full rounded-2xl bg-kartu px-4 text-[14px] font-medium text-teks transition-colors hover:bg-garis focus-visible:outline-2 focus-visible:outline-teks"
        >
          {tx("Tampilkan lebih banyak (")}{daftarKereta.length - batas} {tx("lagi)")}
        </button>
      )}
      {now !== null && daftarKereta.length === 0 && <KosongCari teks={q} />}
    </>
  );
}
