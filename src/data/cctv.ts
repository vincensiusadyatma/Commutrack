// Kamera yang bisa diputar di dalam aplikasi (Des 2026). Kalau siaran mati, cek alamat atau ID-nya di sumber.
export type Kamera = {
  id: string;
  nama: string;
  lat: number;
  lng: number;
  url?: string; // siaran HLS
  youtube?: string; // ID video siaran langsung YouTube
  stasiun?: string; // kode stasiun; kamera stasiun tampil di detail stasiun, tanpa penanda sendiri di peta
};

// Stasiun Tugu: kanal resmi JITV (Pemda DIY), https://www.youtube.com/channel/UCrWSGmkE4HciRa7VmSdnxZQ/streams
// Keduanya menyorot bagian luar stasiun, bukan peron. ID video berubah bila siarannya dimulai ulang.
const TUGU = { lat: -7.789099, lng: 110.363475, stasiun: "YK" };

// Jalan dan perlintasan: kamera publik Pemerintah Kota Yogyakarta, https://cctv.jogjakota.go.id
const DASAR = "https://cctvjss.jogjakota.go.id";

export const CCTV_JOGJA: Kamera[] = [
  { id: "tugu-depan", nama: "Stasiun Tugu: jalan depan", youtube: "q71AvIzFCIk", ...TUGU },
  { id: "tugu-simpang", nama: "Stasiun Tugu: simpang dan perlintasan", youtube: "kyBmQwPxEbg", ...TUGU },
  { id: "teteg-utara", nama: "Teteg Malioboro (utara)", lat: -7.789521, lng: 110.366122, url: `${DASAR}/margo-utomo/Wisma-Ratih.stream/playlist.m3u8` },
  { id: "teteg-selatan", nama: "Teteg Malioboro (selatan)", lat: -7.789968, lng: 110.366029, url: `${DASAR}/malioboro/Malioboro_1_Selatan_Teteg.stream/playlist.m3u8` },
  { id: "jlagran", nama: "Simpang Jlagran", lat: -7.789038, lng: 110.357516, url: `${DASAR}/atcs/ATCS_jlagran.stream/playlist.m3u8` },
  { id: "atmosukarto", nama: "Simpang Atmosukarto", lat: -7.788264, lng: 110.378328, url: `${DASAR}/atcs/ATCS_Simpang_Atmosukarto.stream/playlist.m3u8` },
];

// Halaman CCTV stasiun milik DJKA Kemenhub (termasuk peron di sebagian stasiun): kode stasiun -> alamat halaman.
// Portalnya melarang ditanam (X-Frame-Options), jadi aplikasi hanya membukanya di tab baru.
export const DJKA = "https://cctv-stasiun.kemenhub.go.id/public/stasiun/live/";
export const DJKA_JOGJA: Record<string, string> = {
  YK: "tugu-yogyakarta",
  LPN: "lempuyangan",
  KTA: "kutoarjo",
};
export const DJKA_JABODETABEK: Record<string, string> = {
  JAKK: "jakarta-kota",
  PSE: "senen",
  MRI: "manggarai",
  THB: "tanah-abang",
  JNG: "jatinegara",
  BKS: "bekasi",
};
