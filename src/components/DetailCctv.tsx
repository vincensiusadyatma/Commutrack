import { tx } from "@/lib/bahasa";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type Hls from "hls.js";
import type { Kamera } from "@/data/cctv";
import { TombolTutup } from "./Detail";

const PORTAL = "https://cctv.jogjakota.go.id";
const KANAL_JITV = "https://www.youtube.com/channel/UCrWSGmkE4HciRa7VmSdnxZQ/streams";

// tab tidak terlihat: pemutar YouTube dilepas, supaya kuota tidak terus terpakai
const langgananTampak = (cb: () => void) => {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
};
const tampakKini = () => !document.hidden;

function PemutarYoutube({ id, judul }: { id: string; judul: string }) {
  const tampak = useSyncExternalStore(langgananTampak, tampakKini, () => true);
  if (!tampak) return <div className="aspect-video w-full" />;
  return (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0`}
      title={judul}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className="aspect-video w-full"
    />
  );
}

// Pustaka hls.js baru diunduh bila browser tidak bisa memutar HLS sendiri.
function PemutarHls({ url, judul }: { url: string; judul: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"memuat" | "main" | "gagal">("memuat");

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let hls: Hls | undefined;
    let batal = false;
    const gagal = () => setStatus("gagal");
    const pakaiHls = () =>
      import("hls.js/light").then(({ default: Pemutar }) => {
        if (batal) return;
        if (!Pemutar.isSupported()) return gagal();
        hls = new Pemutar();
        hls.on(Pemutar.Events.ERROR, (_, e) => {
          if (e.fatal) gagal();
        });
        hls.loadSource(url);
        hls.attachMedia(v);
      }, gagal);

    if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.addEventListener("error", pakaiHls, { once: true });
      v.src = url;
    } else pakaiHls();

    // tab tidak terlihat: jeda, supaya kuota tidak terus terpakai
    const tampak = () => {
      if (document.hidden) v.pause();
      else v.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", tampak);

    return () => {
      batal = true;
      document.removeEventListener("visibilitychange", tampak);
      v.removeEventListener("error", pakaiHls);
      hls?.destroy();
      v.removeAttribute("src");
      v.load();
    };
  }, [url]);

  return (
    <>
      <video ref={video} autoPlay muted playsInline controls onPlaying={() => setStatus("main")} aria-label={judul} className="aspect-video w-full" />
      {status !== "main" && (
        <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-[14px] text-white">
          {status === "gagal" ? tx("Kamera tidak bisa diputar. Coba lagi nanti atau buka portal di bawah.") : tx("Memuat siaran…")}
        </p>
      )}
    </>
  );
}

// Siaran langsung satu kamera.
export default function DetailCctv({ kamera, onTutup }: { kamera: Kamera; onTutup: () => void }) {
  const nama = tx(kamera.nama);
  const judul = tx("Siaran langsung {0}", { 0: nama });

  return (
    <section aria-label={`CCTV ${nama}`}>
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold leading-tight text-teks">{nama}</h2>
          <p className="text-[14px] text-teks-redup">{tx("CCTV · siaran langsung")}</p>
        </div>
        <TombolTutup onClick={onTutup} />
      </header>

      <div className="relative mt-3 overflow-hidden rounded-2xl bg-black">
        {kamera.youtube ? <PemutarYoutube id={kamera.youtube} judul={judul} /> : <PemutarHls url={kamera.url!} judul={judul} />}
      </div>

      <p className="mt-3 text-[13px] leading-snug text-teks-redup">
        {tx("Siaran bisa tertunda beberapa detik dan memakai kuota data. Posisi kereta di peta dihitung dari jadwal, jadi bisa berbeda dengan yang terlihat di kamera.")}
      </p>
      <p className="mt-2 text-[13px] text-teks-redup">
        {tx("Sumber:")}{" "}
        <a href={kamera.youtube ? KANAL_JITV : PORTAL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-teks">
          {kamera.youtube ? tx("JITV Pemda DIY di YouTube") : tx("CCTV Pemerintah Kota Yogyakarta")}
        </a>
      </p>
      {kamera.youtube && <p className="mt-1 text-[13px] text-teks-redup">{tx("Kalau siaran sudah berakhir, buka kanalnya.")}</p>}
    </section>
  );
}
