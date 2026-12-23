import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import DaftarSW from "@/components/DaftarSW";
import PencatatGalat from "@/components/PencatatGalat";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const JUDUL = "Commuter Live: Jogja & Jabodetabek";
const DESKRIPSI = "Jadwal dan posisi perkiraan kereta commuter di Jawa Tengah & DIY serta Jabodetabek.";

export const metadata: Metadata = {
  title: JUDUL,
  description: DESKRIPSI,
  openGraph: {
    title: JUDUL,
    description: DESKRIPSI,
    locale: "id_ID",
    type: "website",
  },
};

// cover: supaya env(safe-area-inset-*) terisi di HP berponi
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#d97706" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${figtree.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="anonymous" />
        {/* pilihan tema disimpan sebelum halaman tampil, supaya tidak ada kedip terang lalu gelap */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("tema");if(t==="gelap"||t==="terang")document.documentElement.dataset.tema=t;if(localStorage.getItem("bahasa")==="en")document.documentElement.lang="en"}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <DaftarSW />
        <PencatatGalat />
      </body>
    </html>
  );
}
