"use client";
import { useEffect } from "react";
import { kirimGalat } from "@/lib/galat";

// menangkap kesalahan yang lolos (termasuk promise tanpa penanganan)
export default function PencatatGalat() {
  useEffect(() => {
    const salah = (e: ErrorEvent) => kirimGalat(e.error ?? e.message);
    const tolak = (e: PromiseRejectionEvent) => kirimGalat(e.reason);
    window.addEventListener("error", salah);
    window.addEventListener("unhandledrejection", tolak);
    return () => {
      window.removeEventListener("error", salah);
      window.removeEventListener("unhandledrejection", tolak);
    };
  }, []);
  return null;
}
