"use client";
import { tx, useBahasa } from "@/lib/bahasa";

export default function Teks({ isi, nilai }: { isi: string; nilai?: (string | number)[] }) {
  useBahasa();
  return tx(isi, nilai);
}
