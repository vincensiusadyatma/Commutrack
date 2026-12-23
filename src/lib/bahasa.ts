// Dua bahasa tanpa pustaka tambahan. Teks yang belum ada terjemahannya tampil dalam Bahasa Indonesia.
import { useSyncExternalStore } from "react";
import { EN } from "./en";
import { ambil, taruh } from "./simpan";

export type Bahasa = "id" | "en";
const KUNCI = "bahasa";
let aktif: Bahasa = "id";

export function tx(teks: string, isi?: Record<number, string | number | null | undefined>) {
  const s = (aktif === "en" && EN[teks]) || teks;
  return isi ? s.replace(/\{(\d+)\}/g, (_, i: string) => String(isi[Number(i)])) : s;
}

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

// Dipanggil di komponen teratas yang harus ikut berganti bahasa (juga di komponen yang di-memo, seperti Peta).
// Render server dan hydration selalu Indonesia, lalu berganti bila pengguna pernah memilih Inggris.
export function useBahasa() {
  const b = useSyncExternalStore(langganan, baca, (): Bahasa => "id");
  terapkan(b);
  return b;
}

export function gantiBahasa() {
  const baru: Bahasa = baca() === "en" ? "id" : "en";
  taruh(KUNCI, baru);
  document.documentElement.lang = baru;
  window.dispatchEvent(new Event(KUNCI));
}
