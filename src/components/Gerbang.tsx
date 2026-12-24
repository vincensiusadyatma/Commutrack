"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import LayarMuat from "./LayarMuat";
import TombolBahasa from "./TombolBahasa";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { ArrowRight } from "lucide-react";
import type App from "./App";
import { muatWilayah, type Data, type IdWilayah } from "@/lib/data";
import { hariLayanan } from "@/lib/hari";
import { kirimGalat } from "@/lib/galat";
import { ambil, taruh } from "@/lib/simpan";
import Link from "next/link";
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

const LAYAR_MENU_MS = 4500;
// Peta yang tidak kunjung siap (sinyal buruk) tidak boleh menahan jadwal selamanya.
const TUNGGU_PETA_MS = 12_000;

export default function Gerbang() {
  // data wilayah + panel aplikasi diunduh baru setelah wilayah dipilih, jadi halaman pertama ringan
  const [muatan, setMuatan] = useState<{ data: Data; App: ComponentType<Parameters<typeof App>[0]> } | null>(null);
  useBahasa(); // render ulang seluruh aplikasi saat bahasa diganti
  const [memuat, setMemuat] = useState(false);
  const [gagal, setGagal] = useState(false);
  const [idAktif, setIdAktif] = useState<IdWilayah | null>(null);
  // layar muat: di menu depan selama LAYAR_MENU_MS, saat membuka wilayah hanya sampai jadwal dan peta siap
  const [sesi, setSesi] = useState(0);
  const [cukup, setCukup] = useState(false);
  const [petaSiap, setPetaSiap] = useState(false);
  const mulaiMuat = (keMenu: boolean) => {
    setCukup(!keMenu);
    setPetaSiap(false);
    setSesi((n) => n + 1);
  };
  const onSiap = useCallback(() => setPetaSiap(true), []);
  useEffect(() => {
    const a = setTimeout(() => setCukup(true), LAYAR_MENU_MS);
    const b = setTimeout(() => setPetaSiap(true), TUNGGU_PETA_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [sesi]);
  const pilih = (id: IdWilayah) => {
    mulaiMuat(false);
    setMemuat(true);
    setGagal(false);
    setIdAktif(id);
    import("./Peta").catch(() => {}); // unduh kode peta bersamaan dengan jadwal
    Promise.all([muatWilayah(id), import("./App")])
      .then(([data, m]) => {
        setMuatan({ data, App: m.default });
        taruh("wilayah", id); // dibuka lagi: langsung ke wilayah terakhir
      })
      .catch((e) => {
        setGagal(true);
        kirimGalat(e);
      })
      .finally(() => setMemuat(false));
  };
  // tautan bersama (?wilayah=...) atau wilayah terakhir langsung dibuka
  useEffect(() => {
    const w = new URLSearchParams(window.location.search).get("wilayah") ?? ambil("wilayah");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL baru bisa dibaca setelah hydration
    if (PILIHAN.some((p) => p.id === w && p.aktif)) pilih(w as IdWilayah);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya sekali saat halaman dibuka
  }, []);
  // aplikasi dibiarkan terbuka melewati tengah malam: jenis hari bisa berganti, jadi jadwal dimuat ulang
  useEffect(() => {
    if (!muatan || !idAktif) return;
    const id = setInterval(() => {
      if (hariLayanan().kunci !== muatan.data.hari) muatWilayah(idAktif).then((data) => setMuatan((m) => m && { ...m, data }), () => {});
    }, 60_000);
    return () => clearInterval(id);
  }, [muatan, idAktif]);
  const tampil = !cukup || memuat || Boolean(muatan && !petaSiap);
  const layar = <LayarMuat tampil={tampil} teks={memuat ? "Memuat jadwal…" : muatan ? "Memuat peta…" : "Memuat halaman…"} />;
  if (muatan && idAktif) {
    const { data, App } = muatan;
    return (
      <>
        {layar}
        <div className="contents" inert={tampil}>
          <KonteksWilayah.Provider value={data}>
            <App
              wilayah={idAktif}
              onSiap={onSiap}
              onKembali={() => {
                window.history.replaceState(null, "", "/");
                setMuatan(null);
                mulaiMuat(true);
              }}
            />
          </KonteksWilayah.Provider>
        </div>
      </>
    );
  }

  return (
    <>
    {layar}
    <main inert={tampil} className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-latar px-5 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_0%,color-mix(in_oklab,var(--aksen)_18%,transparent),transparent)]"
      />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 via-orange-400 to-rose-500" />

      <header className="relative mb-10 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-teks md:text-4xl">{tx("Pilih wilayah")}</h1>
        <p className="mt-2 text-[15px] text-teks-redup">{tx("Jadwal dan posisi perkiraan kereta commuter line")}</p>
      </header>

      {gagal && idAktif && (
        <p role="alert" className="relative mb-6 rounded-2xl bg-kartu px-4 py-3 text-center text-[14px] text-teks">
          {tx("Jadwal gagal diunduh. Periksa koneksi internet.")}{" "}
          <button type="button" onClick={() => pilih(idAktif)} className="min-h-11 font-semibold underline underline-offset-2">
            {tx("Coba lagi")}
          </button>
        </p>
      )}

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
                <h2 className={`text-2xl font-semibold tracking-tight ${w.aktif ? "text-teks" : "text-teks-redup"}`}>{tx(w.nama)}</h2>
                {!w.aktif && (
                  <span className="rounded-full bg-kartu px-2.5 py-0.5 text-[12px] font-medium text-teks-redup ring-1 ring-garis">
                    {tx("Segera hadir")}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-teks-redup">{tx(w.ket)}</p>
              {/* baris ajakan selalu ada supaya judul kedua card sejajar */}
              <span
                className={`mt-6 inline-flex items-center gap-2 text-[15px] font-semibold ${w.aktif ? "text-aksen-teks" : "text-teks-redup"}`}
              >
                {w.aktif ? tx("Buka jadwal") : tx("Belum tersedia")}
                {w.aktif && (
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                )}
              </span>
            </div>
          </button>
        ))}
      </div>

      <Link href="/tentang" className="relative mt-8 inline-flex min-h-11 items-center text-[14px] text-teks-redup underline underline-offset-4 hover:text-teks">
        {tx("Tentang aplikasi")}
      </Link>
      <TombolBahasa className="relative min-h-11 text-[14px] text-teks-redup" />
    </main>
    </>
  );
}
