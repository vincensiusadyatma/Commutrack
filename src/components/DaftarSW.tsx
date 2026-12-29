"use client";
import { useEffect } from "react";

const berkasTerpakai = () => [
  window.location.pathname,
  ...performance
    .getEntriesByType("resource")
    .map((x) => x.name)
    .filter((x) => x.startsWith(`${window.location.origin}/_next/static/`)),
];

export default function DaftarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const { serviceWorker } = navigator;
    const kunjunganPertama = !serviceWorker.controller;
    const simpan = () => serviceWorker.ready.then((sw) => sw.active?.postMessage({ simpan: berkasTerpakai() }));
    const sembunyi = () => {
      if (document.hidden) simpan();
    };
    serviceWorker.register("/sw.js").then(
      () => {
        if (kunjunganPertama) simpan();
      },
      () => {},
    );
    if (!kunjunganPertama) return;
    document.addEventListener("visibilitychange", sembunyi);
    return () => document.removeEventListener("visibilitychange", sembunyi);
  }, []);
  return null;
}
