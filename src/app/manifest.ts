import type { MetadataRoute } from "next";

// membuat aplikasi bisa dipasang di layar utama ponsel
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Commuter Live: Jogja & Jabodetabek",
    short_name: "Commuter",
    description: "Jadwal dan posisi perkiraan kereta commuter.",
    lang: "id",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#d97706",
    icons: [
      { src: "/ikon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/ikon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/ikon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
