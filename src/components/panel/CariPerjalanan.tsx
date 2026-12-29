import { tx } from "@/lib/bahasa";
import { useMemo, useState } from "react";
import { ArrowDownUp, Check, Footprints, Share2, Star } from "lucide-react";
import { bagikanTautan } from "@/lib/bagikan";
import { useData } from "@/lib/konteks";
import { cariPerjalanan, jumlahNaik } from "@/lib/perjalanan";
import { jamDari, SEHARI } from "@/lib/posisi";
import { tulisTarif } from "@/lib/tarif";
import PilihTanggal, { hariIni, useTanggal } from "../PilihTanggal";
import type { Rencana } from "./useRencana";

type Props = {
  now: number | null;
  asalBawaan: string;
  rencana: Rencana;
  onKereta: (no: string, besok: boolean) => void;
};

const PILIHAN =
  "min-h-11 w-full min-w-0 rounded-lg bg-latar px-3 text-base text-teks focus-visible:outline-2 focus-visible:outline-aksen-teks md:min-h-8 md:text-isi";
const TOMBOL =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-latar px-3 text-kecil font-medium text-teks transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks md:min-h-7";

export default function CariPerjalanan({ now, asalBawaan, rencana, onKereta }: Props) {
  const { SEMUA_STASIUN, JADWAL, stasiunRute, pindah, layananDi, warnaRute, tarifPerjalanan, tarifPerkiraan } = useData();
  const { wilayah, nilai, ubah, favorit, gantiFavorit } = rencana;
  const dari = nilai.dari || asalBawaan;
  const { ke, jam, tiba, sedikit } = nilai;
  const tanggal = useTanggal();
  const [disalin, setDisalin] = useState(false);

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
    () => (mulai === null || !ke || dari === ke ? [] : cariPerjalanan(JADWAL, stasiunRute, pindah, dari, ke, mulai, { tiba, sedikit })),
    [JADWAL, stasiunRute, pindah, dari, ke, mulai, tiba, sedikit],
  );
  const tersimpan = favorit.some((p) => p.dari === dari && p.ke === ke);

  const bagikan = async () => {
    const p = new URLSearchParams({ wilayah, dari, ke, jam: jam || jamDari(hasil[0].pergi) });
    if (tiba) p.set("tiba", "1");
    if (sedikit) p.set("sedikit", "1");
    if (tanggal !== hariIni()) p.set("tanggal", tanggal);
    if (await bagikanTautan(`${window.location.origin}/?${p}`, `${nama(dari)} → ${nama(ke)}`)) {
      setDisalin(true);
      setTimeout(() => setDisalin(false), 2000);
    }
  };

  return (
    <section aria-label={tx("Cari perjalanan")} className="mb-5 rounded-2xl bg-kartu p-3">
      <h2 className="text-judul font-semibold text-teks">{tx("Cari perjalanan")}</h2>

      {favorit.length > 0 && (
        <div role="group" aria-label={tx("Rute favorit")} className="mt-2 flex flex-wrap gap-2">
          {favorit.map((p) => (
            <button
              key={`${p.dari}-${p.ke}`}
              type="button"
              onClick={() => ubah({ ...nilai, ...p, jam: "", tiba: false })}
              aria-pressed={p.dari === dari && p.ke === ke}
              className={`${TOMBOL} aria-pressed:bg-aksen aria-pressed:text-stone-950`}
            >
              {nama(p.dari)} → {nama(p.ke)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2 flex items-center gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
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
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-latar md:h-8 md:w-8 text-teks transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks disabled:opacity-40"
        >
          <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <select
            aria-label={tx("Patokan jam")}
            value={tiba ? "tiba" : "berangkat"}
            onChange={(e) => ubah({ ...nilai, tiba: e.target.value === "tiba", jam: jam || (now === null ? "" : jamDari(Math.min(now + 60, SEHARI - 1))) })}
            className="min-h-11 rounded-lg bg-latar px-2 text-base text-teks focus-visible:outline-2 focus-visible:outline-aksen-teks md:min-h-8 md:text-isi"
          >
            <option value="berangkat">{tx("Berangkat")}</option>
            <option value="tiba">{tx("Tiba sebelum")}</option>
          </select>
          <input
            type="time"
            aria-label={tiba ? tx("Tiba sebelum") : tx("Berangkat")}
            value={jam || (now === null ? "" : jamDari(now))}
            onChange={(e) => ubah({ ...nilai, jam: e.target.value, tiba: tiba && e.target.value !== "" })}
            className="min-h-11 rounded-lg bg-latar px-2.5 text-base text-teks focus-visible:outline-2 focus-visible:outline-aksen-teks md:min-h-8 md:text-isi"
          />
        </div>
        <PilihTanggal className="bg-latar" />
        {jam && (
          <button type="button" onClick={() => ubah({ ...nilai, jam: "", tiba: false })} className={TOMBOL}>
            {tx("Sekarang")}
          </button>
        )}
        <button
          type="button"
          onClick={() => ubah({ ...nilai, sedikit: !sedikit })}
          aria-pressed={sedikit}
          className={`${TOMBOL} aria-pressed:bg-aksen aria-pressed:text-stone-950`}
        >
          {tx("Paling sedikit ganti")}
        </button>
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

      {ke && dari === ke && <p className="mt-3 text-isi text-teks-redup">{tx("Asal dan tujuan sama.")}</p>}
      {ke && dari !== ke && mulai !== null && hasil.length === 0 && (
        <p className="mt-3 text-isi text-teks-redup">
          {tiba ? tx("Tidak ada kereta yang tiba sebelum jam itu.") : tx("Tidak ada perjalanan yang menghubungkan kedua stasiun.")}
        </p>
      )}

      <ul className="mt-3 space-y-2 empty:hidden" aria-live="polite">
        {hasil.map((p, n) => {
          const harga = tarifPerjalanan(p.langkah);
          const ganti = jumlahNaik(p) - 1;
          return (
            <li key={n} className="rounded-xl bg-latar p-3">
              <p className="text-sub font-semibold tabular-nums text-teks">
                {jamDari(p.pergi)} → {jamDari(p.tiba)}
                <span className="ml-2 text-kecil font-medium text-teks-redup">
                  {p.tiba - p.pergi} {tx("mnt")}
                  {p.pergi >= SEHARI && ` · ${tx("besoknya")}`}
                  {p.pergi < 0 && ` · ${tx("malam sebelumnya")}`}
                </span>
              </p>
              <p className="text-kecil text-teks-redup">
                {ganti > 0 ? tx("{0}× ganti kereta", { 0: ganti }) : tx("Tanpa ganti")} ·{" "}
                {harga ? `${tarifPerkiraan(p.langkah) ? "±" : ""}${tulisTarif(harga)}` : tx("tarif belum diketahui")}
              </p>
              <ol className="mt-2 space-y-1">
                {p.langkah.map((l, i) =>
                  l.jenis === "jalan" ? (
                    <li key={i} className="flex items-center gap-2 py-1 text-kecil text-teks-redup">
                      <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {tx("Jalan kaki ke")} {nama(l.ke)} ±{l.meter} m ({l.menit} {tx("mnt)")}
                    </li>
                  ) : (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => onKereta(l.trip.no, l.hari > 0)}
                        className="flex w-full items-start gap-2 rounded-lg py-1.5 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-teks"
                      >
                        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: warnaRute(l.trip.rute) }} aria-hidden="true" />
                        <span className="min-w-0 text-kecil text-teks">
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
