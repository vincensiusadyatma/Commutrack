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
import Image from "next/image";
import Link from "next/link";
import { KonteksWilayah } from "@/lib/konteks";

// Fotonya dari foto.json, ditulis ulang di sini supaya halaman pertama tidak ikut mengunduh seluruh daftar foto.
const PILIHAN: { id: IdWilayah; nama: string; ket: string; foto: string; pembuat: string; sumber: string }[] = [
  {
    id: "jateng",
    nama: "Jawa Tengah & DIY",
    ket: "KRL Solo–Yogyakarta–Kutoarjo, Prameks, dan bandara YIA",
    foto: "/foto/krl.jpg",
    pembuat: "Luthfi Ramadhan D",
    sumber: "https://commons.wikimedia.org/wiki/File:KRL_Yogyakarta_Line_meninggalkan_Stasiun_Palur.jpg",
  },
  {
    id: "jabodetabek",
    nama: "Jabodetabek",
    ket: "KRL, MRT, dan LRT Jabodetabek",
    foto: "/foto/krl-cikarang.jpg",
    pembuat: "TyewongX",
    sumber: "https://commons.wikimedia.org/wiki/File:KRL_SFC120-V_Cikarang_Line.jpg",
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
    if (PILIHAN.some((p) => p.id === w)) pilih(w as IdWilayah);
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
    <main inert={tampil} className="flex min-h-dvh flex-col justify-center gap-6 bg-kepala px-[max(1rem,calc(50%_-_30rem))] py-8 text-kepala-teks md:gap-8 md:px-[max(2rem,calc(50%_-_30rem))]">
      <header>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight md:text-[44px]">Commuter Live</h1>
        <p className="mt-1.5 max-w-[46ch] text-[16px] leading-relaxed text-kepala-redup">{tx("Jadwal dan posisi perkiraan kereta commuter line. Pilih wilayah untuk membuka petanya.")}</p>
      </header>

      {gagal && idAktif && (
        <p role="alert" className="rounded-2xl bg-latar px-4 py-3 text-[14px] text-teks">
          {tx("Jadwal gagal diunduh. Periksa koneksi internet.")}{" "}
          <button type="button" onClick={() => pilih(idAktif)} className="min-h-11 font-semibold underline underline-offset-2">
            {tx("Coba lagi")}
          </button>
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {PILIHAN.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => pilih(w.id)}
            className="group relative isolate flex min-h-[14.5rem] flex-col items-start justify-end overflow-hidden rounded-[1.75rem] bg-papan p-5 text-left text-white shadow-[0_18px_40px_-18px_rgb(60_36_8/0.6)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-kepala-teks md:min-h-[25rem] md:p-7"
          >
            <Image
              src={w.foto}
              alt=""
              fill
              loading="eager"
              sizes="(min-width: 768px) 30rem, 100vw"
              className="-z-20 object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
            />
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(28_16_4/0.94)_10%,rgb(28_16_4/0.6)_45%,transparent_82%)]" />
            <span className="text-[25px] font-semibold leading-tight tracking-tight md:text-[30px]">{tx(w.nama)}</span>
            <span className="mt-1 max-w-[34ch] text-[15px] leading-snug text-white/85">{tx(w.ket)}</span>
            <span className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-aksen px-5 text-[15px] font-semibold text-stone-950">
              {tx("Buka peta")}
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>

      <footer className="flex flex-wrap items-center gap-x-5 text-[13px] text-kepala-redup">
        <Link href="/tentang" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-kepala-teks">
          {tx("Tentang aplikasi")}
        </Link>
        <TombolBahasa className="min-h-11" />
        <p>
          {tx("Foto:")}{" "}
          {PILIHAN.map((w, i) => (
            <span key={w.id}>
              {i > 0 && ", "}
              <a href={w.sumber} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-kepala-teks">
                {w.pembuat}
              </a>
            </span>
          ))}{" "}
          (CC BY-SA 4.0, Wikimedia Commons)
        </p>
      </footer>
    </main>
    </>
  );
}
