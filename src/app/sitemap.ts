import type { MetadataRoute } from "next";
import { HALAMAN_STASIUN } from "@/lib/halamanStasiun";
import { SITUS } from "@/lib/situs";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/stasiun", ...HALAMAN_STASIUN.map((h) => `/stasiun/${h.alamat}`), "/tentang"].map((alamat) => ({
    url: SITUS + alamat,
  }));
}
