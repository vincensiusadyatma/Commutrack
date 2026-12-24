import { useEffect, useState } from "react";

// Ramalan per jam dari Open-Meteo untuk petak ±11 km yang dilewati jalur (stasiun berdekatan berbagi satu petak).
type Titik = { lat: number; lng: number };
type Jam = {
  time: number[];
  temperature_2m: number[];
  apparent_temperature: number[];
  precipitation_probability: (number | null)[];
  weather_code: number[];
  wind_speed_10m: number[];
};
export type DataCuaca = Map<string, Jam>;
export type Cuaca = { ms: number; suhu: number; terasa: number; peluang: number; kode: number; angin: number };

const SEGARKAN_MS = 30 * 60_000;
const JAM_MS = 3_600_000;
const KOLOM = "temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m";
const petak = (t: Titik) => `${Math.round(t.lat * 10)},${Math.round(t.lng * 10)}`;

async function muatCuaca(stasiun: Titik[]): Promise<DataCuaca> {
  const sel = [...new Set(stasiun.map(petak))].map((kunci) => {
    const [lat, lng] = kunci.split(",").map((x) => Number(x) / 10);
    return { kunci, lat, lng };
  });
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${sel.map((x) => x.lat)}&longitude=${sel.map((x) => x.lng)}&hourly=${KOLOM}&timezone=Asia%2FJakarta&timeformat=unixtime&forecast_days=2`,
  );
  if (!res.ok) throw new Error(`cuaca ${res.status}`);
  const isi: { hourly: Jam }[] = [await res.json()].flat(); // satu petak = objek, banyak petak = array
  return new Map(sel.map(({ kunci }, i) => [kunci, isi[i].hourly]));
}

// Gagal atau offline: data lama tetap dipakai, dan tanpa data peta tampil seperti biasa.
export function useCuaca(stasiun: Titik[]) {
  const [data, setData] = useState<DataCuaca | null>(null);
  useEffect(() => {
    let batal = false;
    const muat = () =>
      muatCuaca(stasiun).then(
        (x) => {
          if (!batal) setData(x);
        },
        () => {},
      );
    muat();
    const id = setInterval(muat, SEGARKAN_MS);
    window.addEventListener("online", muat);
    return () => {
      batal = true;
      clearInterval(id);
      window.removeEventListener("online", muat);
    };
  }, [stasiun]);
  return data;
}

// Cuaca di jam terdekat; null bila jamnya di luar ramalan (hari ini dan besok).
export function cuacaPada(data: DataCuaca, titik: Titik, ms: number): Cuaca | null {
  const j = data.get(petak(titik));
  if (!j) return null;
  const i = Math.round((ms - j.time[0] * 1000) / JAM_MS);
  if (j.weather_code[i] == null) return null;
  return {
    ms: j.time[i] * 1000,
    suhu: j.temperature_2m[i],
    terasa: j.apparent_temperature[i],
    peluang: j.precipitation_probability[i] ?? 0,
    kode: j.weather_code[i],
    angin: j.wind_speed_10m[i],
  };
}

export const jamBerikut = (data: DataCuaca, titik: Titik, ms: number, banyak: number) =>
  Array.from({ length: banyak }, (_, i) => cuacaPada(data, titik, ms + (i + 1) * JAM_MS)).filter((c) => c !== null);

// Kode cuaca WMO.
export function jenisCuaca(kode: number): { teks: string; mendung: number; hujan: number } {
  if (kode >= 95) return { teks: "Hujan petir", mendung: 1, hujan: 1 };
  if ([65, 67, 82].includes(kode)) return { teks: "Hujan lebat", mendung: 1, hujan: 1 };
  if ([63, 81].includes(kode)) return { teks: "Hujan sedang", mendung: 0.9, hujan: 0.65 };
  if (kode >= 61) return { teks: "Hujan ringan", mendung: 0.8, hujan: 0.4 };
  if (kode >= 51) return { teks: "Gerimis", mendung: 0.7, hujan: 0.25 };
  if (kode >= 45) return { teks: "Berkabut", mendung: 0.7, hujan: 0 };
  if (kode === 3) return { teks: "Mendung", mendung: 0.6, hujan: 0 };
  if (kode === 2) return { teks: "Cerah berawan", mendung: 0.2, hujan: 0 };
  return { teks: "Cerah", mendung: 0, hujan: 0 };
}

// Untuk langit dan cahaya, 0..1.
export function suasanaDari({ kode }: Cuaca) {
  const { mendung, hujan } = jenisCuaca(kode);
  return { mendung, kabut: kode === 45 || kode === 48 ? 1 : 0.6 * hujan };
}
