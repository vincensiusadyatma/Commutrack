import { useSyncExternalStore } from "react";
import { ambil, taruh } from "./simpan";

export type Akses = "huruf" | "kontras" | "ringan";
const PERISTIWA = "akses";

const langganan = (cb: () => void) => {
  window.addEventListener(PERISTIWA, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PERISTIWA, cb);
    window.removeEventListener("storage", cb);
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
