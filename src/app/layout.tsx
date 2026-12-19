import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import DaftarSW from "@/components/DaftarSW";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const DESKRIPSI = "Peta posisi perkiraan kereta Commuter Line Yogyakarta menurut jadwal.";

export const metadata: Metadata = {
  title: "Commuter Jogja Live",
  description: DESKRIPSI,
  openGraph: {
    title: "Commuter Jogja Live",
    description: DESKRIPSI,
    locale: "id_ID",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${figtree.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* pilihan tema disimpan sebelum halaman tampil, supaya tidak ada kedip terang lalu gelap */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("tema");if(t==="gelap"||t==="terang")document.documentElement.dataset.tema=t}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <DaftarSW />
      </body>
    </html>
  );
}
