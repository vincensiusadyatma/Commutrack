"use client";
import { useEffect } from "react";

// service worker hanya di build produksi; di dev cache justru mengganggu hot reload
export default function DaftarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
