import type { Metadata } from "next";
import Tentang from "@/components/Tentang";

export const metadata: Metadata = { title: "Tentang · Commuter Live" };

export default function HalamanTentang() {
  return <Tentang />;
}
