"use client";
import { tx, useBahasa } from "@/lib/bahasa";
import LayarMuat from "./LayarMuat";
import TombolBahasa from "./TombolBahasa";
import { KotaLewat, Logo } from "./panel/Pemandangan";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { ArrowRight } from "lucide-react";
import type App from "./App";
import { muatWilayah, type Data, type IdWilayah } from "@/lib/data";
import { hariLayanan } from "@/lib/hari";
import { kirimGalat } from "@/lib/galat";
import { ambil, taruh } from "@/lib/simpan";
import Link from "next/link";
import { KonteksWilayah } from "@/lib/konteks";

const PILIHAN: { id: IdWilayah; nama: string; ket: string }[] = [
  { id: "jateng", nama: "Jawa Tengah & DIY", ket: "KRL, Prameks, dan KA Bandara YIA" },
  { id: "jabodetabek", nama: "Jabodetabek", ket: "KRL, MRT, dan LRT" },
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
    <main inert={tampil} className="flex min-h-dvh flex-col bg-latar text-teks">
      <header className="mx-auto flex w-full max-w-[35rem] flex-1 flex-col justify-end px-5 pb-7 pt-10 md:pb-9">
        <div className="flex items-center gap-4">
          <Logo className="h-14 w-14 shrink-0 md:h-16 md:w-16" />
          <div>
            <h1 className="text-[30px] font-semibold leading-tight tracking-tight md:text-[38px]">Commuter Live</h1>
            <p className="text-[15px] leading-snug text-teks-redup">{tx("Peta kereta commuter yang bergerak mengikuti jadwal")}</p>
          </div>
        </div>
      </header>

      <KotaLewat className="h-[clamp(7.5rem,18svh,10rem)] shrink-0 md:h-[clamp(9rem,24svh,15rem)]" />

      <section aria-label={tx("Pilih wilayah")} className="mx-auto w-full max-w-[35rem] flex-[1.3] px-5 pt-4 md:pt-6">
        {gagal && idAktif && (
          <p role="alert" className="mb-3 rounded-xl bg-kartu px-4 py-3 text-[14px]">
            {tx("Jadwal gagal diunduh. Periksa koneksi internet.")}{" "}
            <button type="button" onClick={() => pilih(idAktif)} className="min-h-11 font-semibold underline underline-offset-2">
              {tx("Coba lagi")}
            </button>
          </p>
        )}
        <ul className="divide-y divide-garis">
          {PILIHAN.map((w) => (
            <li key={w.id} className="py-1.5">
              <button
                type="button"
                onClick={() => pilih(w.id)}
                className="group -mx-3 flex w-[calc(100%_+_1.5rem)] items-center gap-4 rounded-2xl px-3 py-4 text-left transition-colors hover:bg-kartu focus-visible:outline-2 focus-visible:outline-aksen"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[22px] font-semibold leading-tight tracking-tight md:text-[28px]">{tx(w.nama)}</span>
                  <span className="mt-1 block text-[14px] leading-normal text-teks-redup md:text-[15px]">{tx(w.ket)}</span>
                </span>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-aksen text-stone-950">
                  <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mx-auto flex w-full max-w-[35rem] items-center gap-5 px-5 pb-4 pt-6 text-[13px] text-teks-redup">
        <Link href="/tentang" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-teks">
          {tx("Tentang aplikasi")}
        </Link>
        <TombolBahasa className="min-h-11" />
      </footer>
    </main>
    </>
  );
}
