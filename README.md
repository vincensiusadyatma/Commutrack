<p align="center">
  <img src="docs/kepala.svg" width="100%" alt="Kartun kereta commuter melintas dari Tugu Jogja sampai Monas">
</p>

# Commuter Live

Peta kereta commuter Jogja dan Jabodetabek yang bergerak mengikuti jadwal. Klik satu kereta dan kamera ikut jalan bersamanya dari stasiun ke stasiun, di peta datar atau 3D.

<p align="center">
  <img src="docs/blueprint.webp" width="100%" alt="Rancangan kereta bergaris oranye dirakit bagian demi bagian, lalu berganti menjadi model 3D enam tipe kereta">
</p>

Letak kereta dihitung dari jadwal, bukan GPS. Kalau kereta aslinya telat, kereta di peta ini tetap tepat waktu.

## Isinya

Data jadwalnya memuat 2.559 perjalanan di 146 stasiun: KRL, MRT, LRT Jabodebek, LRT Jakarta, Prameks, dan KA Bandara YIA.

- Papan keberangkatan stasiun pilihan, jadwal sehari penuh per stasiun, dan pengingat kalender 10 menit sebelum kereta berangkat.
- Pencarian rute antarstasiun dengan ganti kereta, jalan kaki antarmoda, dan perkiraan tarif.
- Penggeser jam untuk melihat kereta pukul berapa saja, dengan kecepatan 1, 10, atau 60 kali.
- Kamera dari kabin masinis dan kamera sinematik untuk kereta yang sedang diikuti.
- CCTV stasiun dan jalan di Jogja, ramalan cuaca per jam, serta tampilan Indonesia dan Inggris.
- Bisa dipasang di layar utama ponsel.

## Peta

<p align="center">
  <img src="docs/peta.webp" width="100%" alt="Peta Dukuh Atas sampai Manggarai: kereta bergerak di peta datar, peta dimiringkan ke 3D, lalu berganti dari siang ke senja dan malam">
</p>

Klip ini memperlihatkan Dukuh Atas sampai Manggarai pada pukul 12.02, 17.38, dan 19.30, dengan waktu dipercepat sepuluh kali. Tombol 3D memiringkan peta dan menaikkan gedung. Sejak itu warna peta, bayangan gedung, dan lampu kereta mengikuti jam.

Petaknya dari OpenFreeMap, tetapi gaya petanya ditulis sendiri di `src/lib/peta/gaya.ts`. Isinya 17 lapisan, sedangkan gaya Bright milik OpenFreeMap 119, dan setiap lapisan digambar ulang tiap kali peta digeser. Kereta 2D punya kanvas sendiri supaya kereta yang bergerak tidak ikut menggambar ulang petanya.

three.js baru diunduh saat tombol 3D ditekan. Selama modelnya disiapkan, yang tampil adalah rancangan kereta seperti di gambar pertama, dan bagian-bagiannya terpasang sesuai kemajuan yang sebenarnya.

## Kereta dan stasiun

<p align="center">
  <img src="docs/kereta.webp" width="100%" alt="Sepuluh model kereta: KfW, JR 205, CRRC CLI-125, Tokyo Metro 7000, KfW oranye, KRDI Prameks, KA Bandara YIA, MRT Jakarta, LRT Jabodebek, dan LRT Jakarta">
</p>

Setiap lin memakai satu tipe kereta yang berdinas di sana, dicocokkan dengan fotonya. Semua model dibangun dari kode, tanpa berkas 3D. Badan kereta disusun dari ukuran di `src/lib/model3d/profil.ts`, sedangkan muka dan livery dilukis ke kanvas lalu ditempel. Tombol Model membukanya satu per satu untuk diputar, dibuka pintunya, dan dibandingkan dengan foto asli. Di sana isi gerbongnya ikut dibangun, dari bangku dan gantungan tangan sampai meja masinis, jadi kameranya bisa masuk.

<p align="center">
  <img src="docs/stasiun.webp" width="100%" alt="Model stasiun besar dengan gedung beratap genting, halaman parkir, peron berkanopi, dan KRL yang sedang berhenti">
</p>

Stasiunnya juga dari kode, sampai motor yang parkir di depannya.

## Cara posisi dihitung

1. Setiap perjalanan punya jam berangkat di tiap stasiun. Kereta dianggap berhenti paling lama satu menit sebelum jam itu.
2. Di antara dua stasiun, kereta menambah laju selama seperlima waktu pertama, melaju tetap, lalu mengerem di seperlima terakhir.
3. Jarak tempuhnya diletakkan di geometri rel OpenStreetMap, jadi kereta berbelok mengikuti rel.

Kodenya ada di `src/lib/posisi.ts`.

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | ESLint |
| `npm run cek-data` | Memeriksa konsistensi jadwal dan rel |

## Pengaturan

- `NEXT_PUBLIC_LAPOR` berisi email atau tautan formulir untuk tombol "Lapor jadwal salah" di halaman Tentang. Tanpa nilai ini tombolnya tidak tampil. Isi di `.env.local` atau di pengaturan hosting, lalu build ulang.
- Kesalahan di perangkat pengguna dikirim ke `/api/galat`, hanya di build produksi. Cari `[galat-klien]` di log server.
- Ukuran huruf panel dan kontrol peta diatur lima token `--huruf-*` di `src/app/globals.css`, terpisah untuk ponsel dan layar lebar.
- Kunci terjemahan adalah kalimat Indonesia di kode. Terjemahan Inggrisnya ada di `src/lib/en.ts`.

## Mengubah data dan model

- Jadwal dan rel ada di `src/data/`. Setelah mengubahnya, jalankan `npm run cek-data`.
- Untuk tipe kereta baru, tambah `KunciGaya` dan `GAYA_FOTO` di `src/lib/gerbong.ts`, profilnya di `src/lib/model3d/profil.ts`, lalu keterangannya di `src/data/tipe.ts`.
- Libur nasional di `src/lib/hari.ts` harus diperbarui setiap tahun, karena MRT dan LRT Jabodebek memakai jadwal akhir pekan pada hari itu.

## Struktur

| Lokasi | Isi |
| --- | --- |
| `src/app/` | Layout dan halaman utama (Next.js App Router) |
| `src/components/` | `Gerbang` (pilih wilayah), `App` (panel), `Peta` (MapLibre), detail kereta, stasiun, dan CCTV |
| `src/components/panel/` | Isi panel samping: daftar kereta, rute, stasiun, cari perjalanan |
| `src/components/kontrol/` | Lapisan peta dan kontrol di atasnya, termasuk layar rancangan kereta |
| `src/lib/peta/` | Gaya peta, loop animasi, kereta 2D, GeoJSON, pencari perlintasan dan pohon |
| `src/lib/model3d/` | Kereta, stasiun, properti, dan cahaya dalam three.js. `pamer.ts` adalah penampil modelnya, dengan isi gerbong di `ruang.ts` dan `kabin.ts`, bahan di `bahanPamer.ts`, dan pascaproses di `pasca.ts` |
| `src/lib/posisi.ts` | Posisi kereta dan keberangkatan dari jadwal |
| `src/lib/perjalanan.ts` | Pencarian rute dengan ganti kereta dan pindah moda |
| `src/lib/tarif.ts` | Perkiraan tarif Jabodetabek |
| `src/data/` | Jadwal, geometri rel, keterangan foto, dan CCTV |
| `public/foto/` | Foto kereta dan stasiun |

## Batasannya

- Keterlambatan, pembatalan, dan kereta tambahan tidak terlihat.
- Nomor KRL Jogja dan KA Bandara YIA adalah urutan jam berangkat, bukan nomor resmi.
- Semua KRL digambar delapan kereta, padahal rangkaian aslinya empat sampai dua belas.
- Tarif Jabodetabek dihitung dari jarak, jadi bisa meleset dari tarif resmi.

## Sumber data

- Jadwal Jawa Tengah dan DIY: Tribun Jogja, detikJateng, dan 168Railway. Rinciannya di `catatan` dalam `src/data/jadwal.json`.
- Jadwal Jabodetabek: GAPEKA 2026, dengan daftar stasiun dari Open-KRL (CC BY 4.0). Rinciannya di `catatan` dalam `src/data/jadwal-jabodetabek.json`.
- Peta dan rel: © kontributor OpenStreetMap (ODbL), petak dari OpenFreeMap.
- Foto: Wikimedia Commons. Pembuat dan lisensinya ada di `src/data/foto.json` dan tampil di aplikasi.
- Cuaca: Open-Meteo (CC BY 4.0), gratis tanpa kunci untuk pemakaian nonkomersial.
- Libur nasional: SKB 3 Menteri (setneg.go.id).
- CCTV: kamera stasiun dari kanal YouTube [JITV Pemda DIY](https://www.youtube.com/channel/UCrWSGmkE4HciRa7VmSdnxZQ/streams), kamera jalan dari [Pemerintah Kota Yogyakarta](https://cctv.jogjakota.go.id), dan tautan ke halaman kamera [DJKA Kemenhub](https://cctv-stasiun.kemenhub.go.id). Daftarnya di `src/data/cctv.ts`. Kamera Pemkot perlu izin sebelum aplikasi dipublikasikan.

Gambar di halaman ini dirender dari model, gaya peta, dan jadwal di repo ini, sehingga cahayanya sedikit berbeda dengan yang tampil di browser.

Aplikasi ini tidak berafiliasi dengan KAI Commuter, MRT Jakarta, atau LRT.
