import { useEffect, useSyncExternalStore } from "react";
import { BERLAKU } from "@/data/berlaku";
import { EN } from "./en";
import { ambil, taruh } from "./simpan";

export type Bahasa = "id" | "en";
const KUNCI = "bahasa";
let aktif: Bahasa = "id";

const tanggalBerlaku = () =>
  new Intl.DateTimeFormat(aktif === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(Date.parse(BERLAKU));

export function tx(teks: string, isi?: Record<number, string | number | null | undefined>) {
  const s = ((aktif === "en" && EN[teks]) || teks).replace("{berlaku}", tanggalBerlaku);
  return isi ? s.replace(/\{(\d+)\}/g, (_, i: string) => String(isi[Number(i)])) : s;
}

export const formatLagi = (m: number) => {
  if (m < 1) return tx("Sekarang");
  if (m < 60) return tx("{0} mnt", { 0: Math.floor(m) });
  const sisa = Math.floor(m % 60);
  return tx("{0} j{1}", { 0: Math.floor(m / 60), 1: sisa ? ` ${tx("{0} mnt", { 0: sisa })}` : "" });
};

const baca = (): Bahasa => (ambil(KUNCI) === "en" ? "en" : "id");
const terapkan = (b: Bahasa) => {
  aktif = b;
};
const langganan = (cb: () => void) => {
  window.addEventListener(KUNCI, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(KUNCI, cb);
    window.removeEventListener("storage", cb);
  };
};

export function useBahasa() {
  const b = useSyncExternalStore(langganan, baca, (): Bahasa => "id");
  terapkan(b);
  useEffect(() => {
    document.documentElement.lang = b;
  }, [b]);
  return b;
}

export function gantiBahasa() {
  const baru: Bahasa = baca() === "en" ? "id" : "en";
  taruh(KUNCI, baru);
  document.documentElement.lang = baru;
  window.dispatchEvent(new Event(KUNCI));
}
