import type { Dunia, Pejalan, StatusJalan } from "@/lib/peta/jalan";
import { jalurKereta } from "@/lib/peta/jalan";
import type { Keberangkatan, Stasiun } from "@/lib/posisi";
import { menitDari, urutan } from "@/lib/posisi";
import { buatPengumum, JEDA_SINGGAH, type KeadaanKereta, type KeadaanPeron } from "@/lib/pengumuman";
import { type BunyiKereta, type JenisBunyi, lamaBaca, mesinSuara } from "@/lib/suara";
import { KRL } from "@/lib/gerbong";
import { useData } from "@/lib/konteks";
import { lajuJam, waktu } from "@/lib/jam";
import { ambil, taruh } from "@/lib/simpan";
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

const JEDA_MS = 100;
const SEHARI = 1440;
const NADA_JOGJA = 1.25;

type Props = {
  jalanRef: RefObject<Pejalan | null>;
  duniaRef: RefObject<Dunia | null>;
  naik: StatusJalan["naik"];
  stasiun: Stasiun | null;
  berikut: Keberangkatan | undefined;
};

export function useSuaraJalan({ jalanRef, duniaRef, naik, stasiun, berikut }: Props) {
  const d = useData();
  const [bisu, setBisu] = useState(() => ambil("suara-mati") === "1");
  const [teks, setTeks] = useState("");
  const mesinRef = useRef<ReturnType<typeof mesinSuara> | null>(null);
  const hapusTeks = useRef(0);

  const jenisBunyi = (rute: string): JenisBunyi => {
    const gaya = d.gayaRute(rute);
    return KRL.includes(gaya) ? "krl" : gaya === "prameks" || gaya === "yia" ? "diesel" : "lain";
  };
  const keterangan = (w: Dunia, rute: string, tujuan: string, kode: string | undefined) => {
    const layanan =
      jenisBunyi(rute) === "krl" ? "Commuter Line" : d.gayaRute(rute) === "yia" ? "Kereta Bandara" : (d.RUTE.find((r) => r.id === rute)?.layanan ?? "Kereta");
    const urut = urutan({ tujuan }, d.stasiunRute(rute));
    const i = urut.findIndex((s) => s.kode === kode);
    const nama = d.SEMUA_STASIUN.find((s) => s.kode === kode)?.nama;
    const peron = w.peron.find((p) => p.nama === nama);
    return { layanan, tujuan, jalur: peron ? jalurKereta(peron, rute, urut[i < 0 ? 0 : i - 1], i < 0 ? undefined : urut[i + 1]) : null };
  };
  const dengar = useEffectEvent((mesin: ReturnType<typeof mesinSuara>, pengumum: ReturnType<typeof buatPengumum>) => {
    const j = jalanRef.current;
    const w = duniaRef.current;
    if (!j || !w) return mesin.atur({ dalam: false, kereta: null }, bisu);
    const kx = Math.cos((j.lat * Math.PI) / 180);
    const semua = w.kereta.map(({ k, gerbong }) => ({
      k,
      jarak: j.naik?.no === k.no ? 0 : Math.min(...gerbong.map((g) => Math.hypot((g.lng - j.lng) * kx, g.lat - j.lat) * 111_320)),
    }));
    const utama = semua.filter((x) => !j.naik || x.k.no === j.naik.no).sort((a, b) => a.jarak - b.jarak)[0];
    const kereta: BunyiKereta | null = utama && {
      no: utama.k.no,
      jenis: jenisBunyi(utama.k.rute),
      nada: d.ganda ? NADA_JOGJA : 1,
      jarak: utama.jarak,
      laju: utama.k.kmj,
      pintu: utama.k.pintu,
      berhenti: utama.k.berhenti,
      berangkat: utama.k.berangkat,
      sisaM: utama.k.sisaM,
    };
    mesin.atur({ dalam: Boolean(j.naik), kereta: kereta ?? null }, bisu);
    if (lajuJam() > 1) return;

    let kabar = null;
    if (j.naik && utama) {
      const { k } = utama;
      const urut = urutan(k, d.stasiunRute(k.rute));
      const [jam, menit] = k.tiba.split(":").map(Number);
      const akhir = k.ke === urut.length - 1;
      const keadaan: KeadaanKereta = {
        ...keterangan(w, k.rute, k.tujuan, urut[k.ke]?.kode),
        k,
        menit: ((jam * 60 + menit - menitDari(waktu()) + SEHARI) % SEHARI) - (akhir ? 0 : JEDA_SINGGAH),
        akhir,
      };
      kabar = pengumum.diKereta(keadaan);
    } else if (!j.naik && stasiun) {
      const keadaan: KeadaanPeron = {
        stasiun,
        berikut: berikut
          ? { ...keterangan(w, berikut.trip.rute, berikut.trip.tujuan, stasiun.kode), no: berikut.trip.no, lagi: berikut.lagi + (berikut.trip.telat ?? 0) }
          : null,
        dekat: semua.map(({ k, jarak }) => ({
          ...keterangan(w, k.rute, k.tujuan, stasiun.kode),
          k,
          jarak,
          singgah: d.stasiunRute(k.rute).some((s) => s.kode === stasiun.kode),
        })),
      };
      kabar = pengumum.diPeron(keadaan);
    }
    if (!kabar) return;
    const { teks: isi, bel } = kabar;
    const jadwal = bisu ? { tunda: 0, lama: lamaBaca(isi) } : mesin.umumkan(isi, bel);
    if (!jadwal) return;
    window.setTimeout(() => {
      if (mesinRef.current !== mesin) return;
      clearTimeout(hapusTeks.current);
      setTeks(isi.replace(/\b[A-Z](?: [A-Z])+\b/g, (x) => x.replaceAll(" ", "")));
      hapusTeks.current = window.setTimeout(() => setTeks(""), jadwal.lama);
    }, jadwal.tunda);
  });
  useEffect(() => {
    const mesin = (mesinRef.current = mesinSuara());
    const pengumum = buatPengumum();
    const id = setInterval(() => dengar(mesin, pengumum), JEDA_MS);
    return () => {
      clearInterval(id);
      clearTimeout(hapusTeks.current);
      mesinRef.current = null;
      mesin.buang();
    };
  }, []);
  const pindah = naik?.no ?? "";
  useEffect(() => mesinRef.current?.hening(), [pindah]);

  const gantiBisu = () => {
    taruh("suara-mati", bisu ? "0" : "1");
    if (!bisu) mesinRef.current?.hening();
    setBisu(!bisu);
  };
  return { bisu, gantiBisu, teks };
}
