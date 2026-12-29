import type { Metadata } from "next";
import Gerbang from "@/components/Gerbang";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return <Gerbang />;
}
