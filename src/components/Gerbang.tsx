"use client";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import App from "./App";
import { muatWilayah, type Data, type IdWilayah } from "@/lib/data";
import { KonteksWilayah } from "@/lib/konteks";

// wilayah yang belum punya data dibuat nonaktif; pilihan disimpan di state (tidak diingat setelah reload)
const PILIHAN = [
  {
    id: "jateng",
    nama: "Jawa Tengah & DIY",
    ket: "KRL Solo–Yogyakarta–Kutoarjo, Prameks, dan bandara YIA",
    aktif: true,
    // jalur singkat: stasiun di setiap titik sudut, titik ujung = stasiun yang sedang disorot
    jalur: "M16 70 L96 70 L136 34 L232 34 L300 62",
    titik: [
      [16, 70],
      [96, 70],
      [136, 34],
      [232, 34],
      [300, 62],
    ],
  },
  {
    id: "jabodetabek",
    nama: "Jabodetabek",
    ket: "KRL, MRT, dan LRT Jabodetabek",
    aktif: true,
    jalur: "M16 50 L110 50 L150 22 L304 22",
    titik: [
      [16, 50],
      [110, 50],
      [150, 22],
      [304, 22],
    ],
  },
];

export default function Gerbang() {
  const [data, setData] = useState<Data | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [idAktif, setIdAktif] = useState<IdWilayah | null>(null);
  const pilih = (id: IdWilayah) => {
    setMemuat(true);
    setIdAktif(id);
    muatWilayah(id)
      .then((d) => setData(d))
      .finally(() => setMemuat(false));
  };
  // tautan bersama: ?wilayah=... langsung membuka wilayah itu
  useEffect(() => {
    const w = new URLSearchParams(window.location.search).get("wilayah");
    if (PILIHAN.some((p) => p.id === w && p.aktif)) pilih(w as IdWilayah);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (data && idAktif) {
    return (
      <KonteksWilayah.Provider value={data}>
        <App
          wilayah={idAktif}
          onKembali={() => {
            window.history.replaceState(null, "", "/");
            setData(null);
          }}
        />
      </KonteksWilayah.Provider>
    );
  }
  if (memuat) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-latar">
        <p className="text-[15px] text-teks-redup">Memuat jadwal…</p>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-latar px-5 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_0%,color-mix(in_oklab,var(--aksen)_18%,transparent),transparent)]"
      />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 via-orange-400 to-rose-500" />

      <header className="relative mb-10 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-teks md:text-4xl">Pilih wilayah</h1>
        <p className="mt-2 text-[15px] text-teks-redup">Jadwal dan posisi perkiraan kereta commuter line</p>
      </header>

      <div className="relative grid w-full max-w-3xl gap-5 md:grid-cols-2">
        {PILIHAN.map((w) => (
          <button
            key={w.id}
            type="button"
            disabled={!w.aktif}
            onClick={() => pilih(w.id as IdWilayah)}
            className={`group flex min-h-[300px] flex-col rounded-3xl p-6 text-left ring-1 transition duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-aksen motion-reduce:transition-none ${
              w.aktif
                ? "bg-kartu ring-garis hover:-translate-y-1 hover:ring-2 hover:ring-aksen"
                : "cursor-not-allowed bg-transparent ring-garis"
            }`}
          >
            <svg viewBox="0 0 320 90" className="h-24 w-full overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id={`jalur-${w.id}`} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="55%" stopColor="#fb923c" />
                  <stop offset="100%" stopColor="#f43f5e" />
                </linearGradient>
              </defs>
              <path
                d={w.jalur}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={4}
                stroke={w.aktif ? `url(#jalur-${w.id})` : "currentColor"}
                strokeDasharray={w.aktif ? undefined : "6 7"}
                className={w.aktif ? "" : "text-garis"}
              />
              {w.titik.map(([x, y], i) => (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={5}
                  strokeWidth={3}
                  className={w.aktif ? "fill-latar stroke-aksen" : "fill-latar stroke-garis"}
                />
              ))}
            </svg>

            <div className="mt-auto pt-10">
              <div className="flex items-center gap-3">
                <h2 className={`text-2xl font-semibold tracking-tight ${w.aktif ? "text-teks" : "text-teks-redup"}`}>{w.nama}</h2>
                {!w.aktif && (
                  <span className="rounded-full bg-kartu px-2.5 py-0.5 text-[12px] font-medium text-teks-redup ring-1 ring-garis">
                    Segera hadir
                  </span>
                )}
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-teks-redup">{w.ket}</p>
              {/* baris ajakan selalu ada supaya judul kedua card sejajar */}
              <span
                className={`mt-6 inline-flex items-center gap-2 text-[15px] font-semibold ${w.aktif ? "text-aksen-teks" : "text-teks-redup"}`}
              >
                {w.aktif ? "Buka jadwal" : "Belum tersedia"}
                {w.aktif && (
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                )}
              </span>
            </div>
          </button>
        ))}
      </div>
    </main>
  );
}
