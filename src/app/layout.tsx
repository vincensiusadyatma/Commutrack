import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import DaftarSW from "@/components/DaftarSW";
import PencatatGalat from "@/components/PencatatGalat";
import { SITUS } from "@/lib/situs";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const JUDUL = "Commutrack: Jogja & Jabodetabek";
const DESKRIPSI = "Jadwal dan posisi perkiraan kereta commuter di Jawa Tengah & DIY serta Jabodetabek.";

export const metadata: Metadata = {
  metadataBase: new URL(SITUS),
  title: { default: JUDUL, template: "%s · Commutrack" },
  description: DESKRIPSI,
  openGraph: {
    siteName: "Commutrack",
    locale: "id_ID",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#121212" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${figtree.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("tema");if(t==="gelap"||t==="terang")document.documentElement.dataset.tema=t;if(localStorage.getItem("bahasa")==="en")document.documentElement.lang="en";for(var a of ["huruf","kontras","ringan"])if(localStorage.getItem(a)==="1")document.documentElement.setAttribute("data-"+a,"")}catch(e){}`,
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
