import { gantiBahasa, useBahasa } from "@/lib/bahasa";

// label memakai bahasa tujuan, supaya bisa dibaca orang yang mencarinya
export default function TombolBahasa({ className = "" }: { className?: string }) {
  const bahasa = useBahasa();
  return (
    <button
      type="button"
      onClick={gantiBahasa}
      lang={bahasa === "id" ? "en" : "id"}
      className={`underline underline-offset-2 hover:text-teks focus-visible:outline-2 focus-visible:outline-teks ${className}`}
    >
      {bahasa === "id" ? "English" : "Bahasa Indonesia"}
    </button>
  );
}
