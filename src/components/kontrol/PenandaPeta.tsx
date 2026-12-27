import { tx, useBahasa } from "@/lib/bahasa";
import { memo } from "react";
import type { InfoKereta } from "./keretaPilihan";
import { Marker } from "react-map-gl/maplibre";
import { Cctv } from "lucide-react";
import type { Kamera } from "@/data/cctv";
import { teksDi } from "@/lib/langit";
import { formatLagi, type Keberangkatan, type Stasiun } from "@/lib/posisi";

// Penanda DOM: jam tiba di stasiun berikutnya, ikon stasiun, dan kamera CCTV saat zoom dekat.
type Props = {
  berikut: InfoKereta["stasiunBerikut"];
  warna: string;
  zoomDekat: boolean;
  terlihat: Stasiun[];
  berangkat: Record<string, Keberangkatan | undefined>; // kereta berikutnya per stasiun; kosong saat zoom jauh
  warnaRute: (rute: string) => string;
  warnaStasiun: Record<string, string[]>;
  onPilihStasiun: (kode: string) => void;
  kamera: Kamera[];
  onPilihKamera: (id: string) => void;
  saya: { lng: number; lat: number } | null;
};

export default memo(function PenandaPeta({ berikut, warna, zoomDekat, terlihat, berangkat, warnaRute, warnaStasiun, onPilihStasiun, kamera, onPilihKamera, saya }: Props) {
  useBahasa(); // di-memo, jadi berlangganan sendiri
  return (
    <>
      {berikut[0] && (
        <Marker longitude={berikut[0].lng} latitude={berikut[0].lat} anchor="center" style={{ pointerEvents: "none" }}>
          <span className="denyut block h-6 w-6 rounded-full border-[3px]" style={{ borderColor: warna }} aria-hidden="true" />
        </Marker>
      )}
      {berikut.map((s, i) => (
        <Marker
          key={`jam-${s.kode}`}
          longitude={s.lng}
          latitude={s.lat}
          anchor="bottom"
          offset={[0, zoomDekat ? -42 : -12]}
          style={{ pointerEvents: "none", zIndex: 3 - i }}
        >
          <span
            className={`block whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums shadow-md ${i === 0 ? "" : "bg-latar text-teks ring-1 ring-garis"}`}
            style={i === 0 ? { background: warna, color: teksDi(warna) } : undefined}
          >
            {s.jam}
          </span>
        </Marker>
      ))}
      {zoomDekat &&
        terlihat.map((s) => {
          const b = berangkat[s.kode];
          // stasiun di depan kereta terpilih sudah memakai tempat ini untuk jam tiba
          const papan = b && b.lagi < 60 && !berikut.some((x) => x.kode === s.kode) ? b : undefined;
          return (
          <Marker key={s.kode} longitude={s.lng} latitude={s.lat} anchor="bottom" offset={[0, -8]} onClick={() => onPilihStasiun(s.kode)}>
            <button
              type="button"
              aria-label={tx("Stasiun {0}", { 0: s.nama }) + (papan ? `, ${papan.trip.tujuan} ${formatLagi(papan.lagi)}` : "")}
              className="group relative grid h-7 w-7 cursor-pointer place-items-center rounded-xl border-2 border-white bg-latar text-teks shadow-md focus-visible:outline-2 focus-visible:outline-teks"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <rect x="5" y="2.5" width="14" height="13" rx="3" />
                <path d="M5 10.5h14M9 18.5l-2 3M15 18.5l2 3" />
                <circle cx="9" cy="13" r="1" fill="currentColor" />
                <circle cx="15" cy="13" r="1" fill="currentColor" />
              </svg>
              <span className="pointer-events-none absolute left-full top-1/2 ml-1 flex -translate-y-1/2 gap-0.5" aria-hidden="true">
                {(warnaStasiun[s.kode] ?? []).map((w) => (
                  <span key={w} className="h-2.5 w-2.5 rounded-full ring-2 ring-latar" style={{ background: w }} />
                ))}
              </span>
              {papan && (
                <span
                  className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-latar/95 py-0.5 pl-2 pr-1 text-[12px] shadow-md ring-1 ring-garis transition-opacity group-hover:opacity-0 group-focus-visible:opacity-0"
                  aria-hidden="true"
                >
                  <span className="max-w-24 truncate">{papan.trip.tujuan}</span>
                  <span className="rounded-full px-1.5 font-semibold tabular-nums" style={{ background: warnaRute(papan.trip.rute), color: teksDi(warnaRute(papan.trip.rute)) }}>
                    {formatLagi(papan.lagi)}
                  </span>
                </span>
              )}
              <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-teks px-2 py-1 text-[12px] font-medium text-latar opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{s.nama}</span>
            </button>
          </Marker>
          );
        })}
      {saya && (
        <Marker longitude={saya.lng} latitude={saya.lat} anchor="center" style={{ pointerEvents: "none" }}>
          <span role="img" aria-label={tx("Lokasi Anda")} className="block h-4 w-4 rounded-full border-2 border-white bg-[#1a73e8] ring-4 ring-[#1a73e8]/30" />
        </Marker>
      )}
      {kamera.map((k) => (
        <Marker
          key={k.id}
          longitude={k.lng}
          latitude={k.lat}
          anchor="center"
          onClick={(e) => {
            e.originalEvent.stopPropagation(); // jangan diteruskan ke klik peta (stasiun/kereta di bawahnya)
            onPilihKamera(k.id);
          }}
        >
          <button
            type="button"
            aria-label={`CCTV ${k.nama}`}
            title={k.nama}
            className="grid h-11 w-11 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-aksen-teks"
          >
            {/* lingkaran 32px di dalam area sentuh 44px */}
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-latar text-teks shadow-md">
              <Cctv className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        </Marker>
      ))}
    </>
  );
});
