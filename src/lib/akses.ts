import { useSyncExternalStore } from "react";
import { ambil, taruh } from "./simpan";

export type Akses = "huruf" | "kontras" | "ringan";
const PERISTIWA = "akses";

const langganan = (cb: () => void) => {
  const dariTabLain = () => {
    for (const nama of ["huruf", "kontras", "ringan"] satisfies Akses[]) document.documentElement.toggleAttribute(`data-${nama}`, ambil(nama) === "1");
    cb();
  };
  window.addEventListener(PERISTIWA, cb);
  window.addEventListener("storage", dariTabLain);
  return () => {
    window.removeEventListener(PERISTIWA, cb);
    window.removeEventListener("storage", dariTabLain);
  };
};

export function useAkses(nama: Akses) {
  const nyala = useSyncExternalStore(
    langganan,
    () => ambil(nama) === "1",
    () => false,
  );
  return [
    nyala,
    (x: boolean) => {
      taruh(nama, x ? "1" : "0");
      document.documentElement.toggleAttribute(`data-${nama}`, x);
      window.dispatchEvent(new Event(PERISTIWA));
    },
  ] as const;
}
