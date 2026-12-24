import type { NextConfig } from "next";

// Hanya sumber yang benar-benar dipakai. Menambah layanan luar (peta, kamera, sematan) berarti menambahkannya di sini,
// kalau tidak browser memblokirnya. 'unsafe-inline' dibutuhkan skrip bawaan Next dan skrip tema di layout;
// 'unsafe-eval' hanya untuk server pengembangan.
const PETA = "https://tiles.openfreemap.org";
const CCTV = "https://cctvjss.jogjakota.go.id";
const CUACA = "https://api.open-meteo.com";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${PETA}`,
  "font-src 'self'",
  `connect-src 'self' data: blob: ${PETA} ${CCTV} ${CUACA}`,
  `media-src 'self' blob: ${CCTV}`,
  "worker-src 'self' blob:",
  "frame-src https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // foto jarang berubah: hasil optimasi disimpan sebulan
  // localPatterns: optimizer gambar hanya melayani foto aplikasi
  images: { minimumCacheTTL: 2592000, localPatterns: [{ pathname: "/foto/**", search: "" }] },
  poweredByHeader: false,
  // header keamanan
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: CSP },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
