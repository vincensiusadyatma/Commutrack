import { createContext, useContext } from "react";
import type { Data } from "./data";

export const KonteksWilayah = createContext<Data | null>(null);

export function useData(): Data {
  const d = useContext(KonteksWilayah);
  if (!d) throw new Error("useData dipakai di luar KonteksWilayah");
  return d;
}
