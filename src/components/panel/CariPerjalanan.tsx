import { tx } from "@/lib/bahasa";
import { useMemo, useState } from "react";
import { ArrowDownUp, Check, Footprints, Share2, Star } from "lucide-react";
import { bagikanTautan } from "@/lib/bagikan";
import { useData } from "@/lib/konteks";
import { cariPerjalanan } from "@/lib/perjalanan";
import { jamDari } from "@/lib/posisi";
import { tulisTarif } from "@/lib/tarif";
import type { Rencana } from "./useRencana";

type Props = {
  now: number | null;
  asalBawaan: string;
  rencana: Rencana;
  onKereta: (no: string) => void;
};

const PILIHAN =
  "min-h-11 w-full min-w-0 rounded-lg bg-latar px-2.5 py-2 text-base text-teks ring-1 ring-garis focus-visible:outline-2 focus-visible:outline-aksen md:text-[14px]";
const TOMBOL =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-latar px-3.5 text-[13px] font-medium text-teks ring-1 ring-garis hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:min-h-9";

export default function CariPerjalanan({ now, asalBawaan, rencana, onKereta }: Props) {
  const { SEMUA_STASIUN, TRIPS, stasiunRute, pindah, layananDi, warnaRute, tarifPerjalanan, tarifDariJarak } = useData();
  const { wilayah, nilai, ubah, favorit, gantiFavorit } = rencana;
  const dari = nilai.dari || asalBawaan;
  const { ke, jam } = nilai;
  const [disalin, setDisalin] = useState(false);

  // nama yang dipakai dua stasiun (mis. Dukuh Atas MRT dan LRT) diberi keterangan layanannya
  const label = useMemo(() => {
    const jumlah = new Map<string, number>();
    for (const s of SEMUA_STASIUN) jumlah.set(s.nama, (jumlah.get(s.nama) ?? 0) + 1);
    return new Map(SEMUA_STASIUN.map((s) => [s.kode, jumlah.get(s.nama)! > 1 ? `${s.nama} (${layananDi(s.kode)[0]})` : s.nama]));
  }, [SEMUA_STASIUN, layananDi]);
  const opsi = useMemo(() => [...label].sort((a, b) => a[1].localeCompare(b[1])), [label]);
  const nama = (kode: string) => label.get(kode) ?? kode;

  const [j, m] = jam.split(":").map(Number);
  const mulai = jam ? j * 60 + m : now;
  const hasil = useMemo(
    () => (mulai === null || !ke || dari === ke ? [] : cariPerjalanan(TRIPS, stasiunRute, pindah, dari, ke, mulai)),
    [TRIPS, stasiunRute, pindah, dari, ke, mulai],
  );
  const tersimpan = favorit.some((p) => p.dari === dari && p.ke === ke);

  // tautan memuat jam kereta pertama, supaya penerima melihat pilihan yang sama
  const bagikan = async () => {
    const p = new URLSearchParams({ wilayah, dari, ke, jam: jam || jamDari(hasil[0].pergi) });
    if (await bagikanTautan(`${window.location.origin}/?${p}`, `${nama(dari)} → ${nama(ke)}`)) {
      setDisalin(true);
      setTimeout(() => setDisalin(false), 2000);
    }
  };

  return (
    <section aria-label={tx("Cari perjalanan")} className="mb-4 rounded-2xl bg-kartu p-3 md:p-4">
      <h2 className="text-[15px] font-semibold text-teks">{tx("Cari perjalanan")}</h2>

      {favorit.length > 0 && (
        <div role="group" aria-label={tx("Rute favorit")} className="mt-2 flex flex-wrap gap-2">
          {favorit.map((p) => (
            <button
              key={`${p.dari}-${p.ke}`}
              type="button"
              onClick={() => ubah({ ...p, jam: "" })}
              aria-pressed={p.dari === dari && p.ke === ke}
              className={`${TOMBOL} aria-pressed:bg-teks aria-pressed:text-latar`}
            >
              {nama(p.dari)} → {nama(p.ke)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2 flex items-center gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <select aria-label={tx("Stasiun asal")} value={dari} onChange={(e) => ubah({ ...nilai, dari: e.target.value })} className={PILIHAN}>
            {opsi.map(([kode, teks]) => (
              <option key={kode} value={kode}>
                {tx("Dari")} {teks}
              </option>
            ))}
          </select>
          <select aria-label={tx("Stasiun tujuan")} value={ke} onChange={(e) => ubah({ ...nilai, dari, ke: e.target.value })} className={PILIHAN}>
            <option value="">{tx("Pilih tujuan")}</option>
            {opsi.map(([kode, teks]) => (
              <option key={kode} value={kode}>
                {tx("Ke")} {teks}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => ubah({ ...nilai, dari: ke, ke: dari })}
          disabled={!ke}
          aria-label={tx("Tukar asal dan tujuan")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-latar text-teks ring-1 ring-garis hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks disabled:opacity-40"
        >
          <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[13px] text-teks-redup">
          {tx("Berangkat")}
          <input
            type="time"
            value={jam || (now === null ? "" : jamDari(now))}
            onChange={(e) => ubah({ ...nilai, jam: e.target.value })}
            className="min-h-11 rounded-lg bg-latar px-2 text-base text-teks ring-1 ring-garis focus-visible:outline-2 focus-visible:outline-aksen md:min-h-9 md:text-[14px]"
          />
        </label>
        {jam && (
          <button type="button" onClick={() => ubah({ ...nilai, jam: "" })} className={TOMBOL}>
            {tx("Sekarang")}
          </button>
        )}
        {ke && dari !== ke && (
          <button type="button" onClick={() => gantiFavorit({ dari, ke })} aria-pressed={tersimpan} className={TOMBOL}>
            <Star className={`h-4 w-4 ${tersimpan ? "fill-current text-aksen" : ""}`} aria-hidden="true" />
            {tersimpan ? tx("Tersimpan") : tx("Simpan rute")}
          </button>
        )}
        {hasil.length > 0 && (
          <button type="button" onClick={bagikan} className={TOMBOL}>
            {disalin ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
            {disalin ? tx("Tautan disalin") : tx("Bagikan")}
          </button>
        )}
      </div>

      {ke && dari === ke && <p className="mt-3 text-[14px] text-teks-redup">{tx("Asal dan tujuan sama.")}</p>}
      {ke && dari !== ke && mulai !== null && hasil.length === 0 && (
        <p className="mt-3 text-[14px] text-teks-redup">{tx("Tidak ada perjalanan yang menghubungkan kedua stasiun.")}</p>
      )}

      <ul className="mt-3 space-y-2 empty:hidden" aria-live="polite">
        {hasil.map((p, n) => {
          const harga = tarifPerjalanan(p.langkah);
          const ganti = p.langkah.filter((l) => l.jenis === "naik").length - 1;
          return (
            <li key={n} className="rounded-xl bg-latar p-3">
              <p className="text-[16px] font-semibold tabular-nums text-teks">
                {jamDari(p.pergi)} → {jamDari(p.tiba)}
                <span className="ml-2 text-[13px] font-medium text-teks-redup">{p.tiba - p.pergi} {tx("mnt")}</span>
              </p>
              <p className="text-[13px] text-teks-redup">
                {ganti > 0 ? tx("{0}× ganti kereta", { 0: ganti }) : tx("Tanpa ganti")} ·{" "}
                {harga ? `${tarifDariJarak ? "±" : ""}${tulisTarif(harga)}` : tx("tarif belum diketahui")}
              </p>
              <ol className="mt-2 space-y-1">
                {p.langkah.map((l, i) =>
                  l.jenis === "jalan" ? (
                    <li key={i} className="flex items-center gap-2 py-1 text-[13px] text-teks-redup">
                      <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {tx("Jalan kaki ke")} {nama(l.ke)} ±{l.meter} m ({l.menit} {tx("mnt)")}
                    </li>
                  ) : (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => onKereta(l.trip.no)}
                        className="flex w-full items-start gap-2 rounded-lg py-1.5 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
                      >
                        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: warnaRute(l.trip.rute) }} aria-hidden="true" />
                        <span className="min-w-0 text-[13px] text-teks">
                          <span className="block font-medium tabular-nums">
                            {jamDari(l.pergi)} {nama(l.dari)} → {jamDari(l.tiba)} {nama(l.ke)}
                          </span>
                          <span className="block text-teks-redup">
                            {l.trip.no} {tx("ke")} {l.trip.tujuan} · {l.henti} {tx("stasiun")}
                          </span>
                        </span>
                      </button>
                    </li>
                  ),
                )}
              </ol>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
