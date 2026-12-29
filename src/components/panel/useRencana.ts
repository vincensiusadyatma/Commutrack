import { useEffect, useState } from "react";
import type { Stasiun } from "@/lib/posisi";
import { ambil, taruh } from "@/lib/simpan";

export type Pasangan = { dari: string; ke: string };
export type AsalTujuan = Pasangan & { jam: string; tiba: boolean; sedikit: boolean };

const KOSONG: AsalTujuan = { dari: "", ke: "", jam: "", tiba: false, sedikit: false };

const JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

const baca = (kunci: string): unknown => {
  try {
    return JSON.parse(ambil(kunci) ?? "null");
  } catch {
    return null;
  }
};

function periksa(x: unknown, kode: Set<string>): AsalTujuan | null {
  const o = (x ?? {}) as Partial<Record<keyof AsalTujuan, unknown>>;
  const sah = (k: unknown) => (typeof k === "string" && kode.has(k) ? k : "");
  const [dari, ke] = [sah(o.dari), sah(o.ke)];
  if (!dari && !ke) return null;
  const jam = typeof o.jam === "string" && JAM.test(o.jam) ? o.jam : "";
  return { dari, ke, jam, tiba: Boolean(jam && o.tiba), sedikit: Boolean(o.sedikit) };
}

export function useRencana(wilayah: string, stasiun: Stasiun[]) {
  const KUNCI = `cari-${wilayah}`;
  const KUNCI_FAVORIT = `rute-favorit-${wilayah}`;
  const [kode] = useState(() => new Set(stasiun.map((s) => s.kode)));
  const [tautan] = useState(() => periksa(Object.fromEntries(new URLSearchParams(window.location.search)), kode));
  const [nilai, ubah] = useState<AsalTujuan>(() => tautan ?? periksa({ ...(baca(KUNCI) as object), jam: "" }, kode) ?? KOSONG);
  const [favorit, setFavorit] = useState<Pasangan[]>(() => {
    const simpan = baca(KUNCI_FAVORIT);
    return Array.isArray(simpan) ? (simpan as Pasangan[]).filter((p) => kode.has(p?.dari) && kode.has(p?.ke)) : [];
  });

  useEffect(() => {
    taruh(KUNCI, JSON.stringify({ dari: nilai.dari, ke: nilai.ke, sedikit: nilai.sedikit }));
  }, [KUNCI, nilai.dari, nilai.ke, nilai.sedikit]);
  useEffect(() => {
    taruh(KUNCI_FAVORIT, JSON.stringify(favorit));
  }, [KUNCI_FAVORIT, favorit]);

  const gantiFavorit = ({ dari, ke }: Pasangan) =>
    setFavorit((f) => (f.some((p) => p.dari === dari && p.ke === ke) ? f.filter((p) => p.dari !== dari || p.ke !== ke) : [...f, { dari, ke }]));

  return { wilayah, nilai, ubah, favorit, gantiFavorit, dariTautan: tautan !== null };
}

export type Rencana = ReturnType<typeof useRencana>;
