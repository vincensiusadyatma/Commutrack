import { tx } from "@/lib/bahasa";
import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { useData } from "@/lib/konteks";
import { formatLagi, keberangkatan, type Stasiun } from "@/lib/posisi";

// jarak lurus dua titik (km), rumus haversine
const jarakKm = (s: Stasiun, lat: number, lng: number) => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(s.lat - lat);
  const dLng = rad(s.lng - lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(s.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

type Keadaan =
  | { status: "awal" }
  | { status: "cari" }
  | { status: "gagal"; pesan: string }
  | { status: "ok"; stasiun: Stasiun; km: number };

// stasiun terdekat dari lokasi perangkat (hanya dicari saat tombol ditekan) + 3 keberangkatan berikutnya
export default function Terdekat({
  now,
  onKereta,
  onStasiun,
}: {
  now: number | null;
  onKereta: (no: string) => void;
  onStasiun: (kode: string) => void;
}) {
  const { SEMUA_STASIUN, TRIPS, stasiunRute } = useData();
  const [keadaan, setKeadaan] = useState<Keadaan>({ status: "awal" });

  const cari = () => {
    if (!navigator.geolocation) {
      setKeadaan({ status: "gagal", pesan: tx("Browser tidak mendukung lokasi.") });
      return;
    }
    setKeadaan({ status: "cari" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        let stasiun = SEMUA_STASIUN[0];
        let km = jarakKm(stasiun, coords.latitude, coords.longitude);
        for (const s of SEMUA_STASIUN) {
          const d = jarakKm(s, coords.latitude, coords.longitude);
          if (d < km) [stasiun, km] = [s, d];
        }
        setKeadaan({ status: "ok", stasiun, km });
      },
      () => setKeadaan({ status: "gagal", pesan: tx("Lokasi tidak diizinkan atau tidak tersedia.") }),
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  const tombol =
    "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-aksen px-3.5 py-2 text-[14px] font-semibold text-stone-900 transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teks";

  if (keadaan.status !== "ok") {
    return (
      <section aria-label={tx("Stasiun terdekat")} className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-kartu p-3 md:mb-5 md:p-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-teks">{tx("Stasiun terdekat")}</h2>
          <p className="text-[13px] text-teks-redup" role={keadaan.status === "gagal" ? "alert" : undefined}>
            {keadaan.status === "gagal" ? keadaan.pesan : tx("Pakai lokasi perangkat Anda")}
          </p>
        </div>
        <button type="button" onClick={cari} disabled={keadaan.status === "cari"} className={tombol}>
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          {keadaan.status === "cari" ? tx("Mencari…") : tx("Cari")}
        </button>
      </section>
    );
  }

  const { stasiun, km } = keadaan;
  const berikut = now === null ? [] : keberangkatan(TRIPS, stasiunRute, stasiun.kode, now, 3);

  return (
    <section aria-label={tx("Stasiun terdekat")} className="mb-4 rounded-2xl bg-kartu p-3 md:mb-5 md:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium uppercase tracking-wide text-teks-redup">{tx("Stasiun terdekat")}</p>
          <button
            type="button"
            onClick={() => onStasiun(stasiun.kode)}
            className="truncate text-left text-[17px] font-semibold text-teks underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-teks"
          >
            {stasiun.nama}
          </button>
          <p className="text-[13px] text-teks-redup">
            {km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`} {tx("dari lokasi Anda")}
          </p>
        </div>
        <button type="button" onClick={cari} className="shrink-0 text-[13px] font-medium text-teks-redup underline underline-offset-2 hover:text-teks">
          {tx("Ulangi")}
        </button>
      </div>

      {km > 50 ? (
        <p className="mt-3 rounded-xl bg-latar px-3 py-2.5 text-[13px] text-teks-redup">{tx("Lokasi Anda jauh dari jalur Commuter Line.")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-garis overflow-hidden rounded-xl bg-latar">
          {berikut.map((b) => (
            <li key={b.trip.no}>
              <button
                type="button"
                onClick={() => onKereta(b.trip.no)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teks"
              >
                <span className="min-w-0 truncate text-[14px] text-teks">
                  <span className="font-semibold tabular-nums">{b.jam}</span> → {b.trip.tujuan}
                </span>
                <span className={`shrink-0 text-[13px] font-semibold tabular-nums ${b.lagi < 10 ? "text-aksen-teks" : "text-teks"}`}>
                  {formatLagi(b.lagi)}
                </span>
              </button>
            </li>
          ))}
          {berikut.length === 0 && <li className="px-3 py-2.5 text-[13px] text-teks-redup">{tx("Tidak ada keberangkatan lagi dari stasiun ini hari ini.")}</li>}
        </ul>
      )}
    </section>
  );
}
