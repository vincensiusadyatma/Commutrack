# Commuter Live: Jogja & Jabodetabek

Peta posisi perkiraan, jadwal, dan pencarian perjalanan kereta commuter:

- Jawa Tengah & DIY: KRL Yogyakarta–Palur, Prameks Yogyakarta–Kutoarjo/Kebumen, dan KA bandara YIA.
- Jabodetabek: KRL, MRT, LRT Jabodebek, dan LRT Jakarta.

Posisi dihitung dari jadwal (bukan GPS). Peta mulai dua dimensi; tombol "3D" menampilkan gedung, stasiun, dan model kereta. Model 3D mengikuti foto asli tiap lin: KfW merah (Yogyakarta), KfW oranye (Tanjung Priok), JR 205 (Bogor, Rangkasbitung), Tokyo Metro 7000 (Tangerang), CRRC CLI-125 (Cikarang), KRDI Prameks, KA Bandara YIA, MRT, dan LRT. Tombol "Model" membuka penampil 3D tiap tipe.

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Pengaturan

- `NEXT_PUBLIC_LAPOR` — email atau tautan formulir untuk tombol "Lapor jadwal salah" di halaman Tentang. Tanpa nilai ini tombolnya tidak tampil. Isi di `.env.local` (lokal) atau di pengaturan hosting, lalu build ulang.
- Catatan error: kesalahan di perangkat pengguna dikirim ke `/api/galat` (hanya di build produksi). Cari `[galat-klien]` di log server.
- Ukuran huruf panel dan kontrol peta: lima token `--huruf-*` di `src/app/globals.css` (HP dan layar lebar terpisah).
- Bahasa: kunci terjemahan adalah kalimat Indonesia di kode; terjemahan Inggris ada di `src/lib/en.ts`.

## Perintah

| Perintah        | Fungsi                                      |
| --------------- | ------------------------------------------- |
| `npm run dev`   | Server pengembangan                         |
| `npm run build` | Build produksi                              |
| `npm run start` | Menjalankan hasil build                     |
| `npm run lint`  | ESLint                                      |
| `npm run cek-data` | Periksa konsistensi jadwal dan rel       |

## Struktur

- `src/app/` — layout dan halaman utama (Next.js App Router)
- `src/components/` — `Gerbang` (pilih wilayah), `App` (panel), `Peta` (MapLibre), detail kereta, stasiun, dan CCTV
- `src/components/panel/` — isi panel samping (daftar kereta, rute, cari perjalanan, stasiun, Stasiunku)
- `src/components/kontrol/` — lapisan peta dan kontrol di atasnya (kartu kereta, tombol, penggeser jam, peta mini)
- `src/lib/peta/` — loop animasi, gaya peta (`gaya.ts`), kereta 2D di kanvas sendiri (`kereta2d.ts`), data GeoJSON, pindai perlintasan dan pohon
- `src/lib/model3d/` — model three.js (kereta, stasiun, properti, cahaya); diunduh hanya saat tampilan 3D dinyalakan. Tipe kereta baru: tambah `KunciGaya` dan `GAYA_FOTO` di `gerbong.ts`, profilnya di `profil.ts`, lalu keterangannya di `src/data/tipe.ts`
- `src/lib/model3d/pamer.ts` — mesin penampil model (kamera orbit, oklusi ambien layar, pendar, gradasi warna)
- `src/lib/posisi.ts` — hitung posisi kereta dan keberangkatan dari jadwal
- `src/lib/perjalanan.ts` — cari perjalanan antar-stasiun (ganti kereta dan pindah moda)
- `src/lib/hari.ts` — hari libur nasional (perbarui setiap tahun)
- `src/lib/tarif.ts` — perkiraan tarif Jabodetabek
- `src/lib/gerbong.ts` — susunan gerbong di atas jejak rel
- `src/lib/data.ts` — muat data jadwal dan rel per wilayah
- `src/data/` — jadwal, geometri rel OSM, `foto.json` (foto & lisensi), `rute.ts` (rute Jogja)
- `public/foto/` — foto kereta dan stasiun dari Wikimedia Commons (lisensi tercantum di aplikasi)

## Sumber data

- Jadwal Jawa Tengah & DIY: Tribun Jogja, detikJateng, 168Railway (lihat `catatan` di `src/data/jadwal.json`).
- Jadwal Jabodetabek: GAPEKA 2026; lihat `catatan` di `src/data/jadwal-jabodetabek.json`.
- Hari libur: SKB 3 Menteri (setneg.go.id).
- CCTV: kamera stasiun dari kanal YouTube [JITV Pemda DIY](https://www.youtube.com/channel/UCrWSGmkE4HciRa7VmSdnxZQ/streams) (pemutar resmi YouTube); kamera jalan dari [Pemerintah Kota Yogyakarta](https://cctv.jogjakota.go.id); halaman kamera stasiun [DJKA Kemenhub](https://cctv-stasiun.kemenhub.go.id) dibuka di tab baru. Daftar di `src/data/cctv.ts`. Minta izin kamera Pemkot sebelum dipublikasikan.
- Peta dasar: OpenFreeMap (style Bright dan Dark); data peta © kontributor OpenStreetMap.
- Cuaca: ramalan Open-Meteo (CC-BY 4.0), gratis tanpa kunci untuk pemakaian non-komersial.

Aplikasi ini tidak berafiliasi dengan KAI Commuter.
