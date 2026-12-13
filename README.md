# Commuter Jogja Live

Peta posisi perkiraan kereta Commuter Line Yogyakarta–Palur, Yogyakarta–YIA, Yogyakarta–Kutoarjo, dan Yogyakarta–Kebumen.
Posisi dihitung dari jadwal (bukan GPS). Tampilan 3D menampilkan rangkaian kereta dengan warna sesuai tipe kereta di foto.

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Perintah

| Perintah        | Fungsi                                      |
| --------------- | ------------------------------------------- |
| `npm run dev`   | Server pengembangan                         |
| `npm run build` | Build produksi                              |
| `npm run start` | Menjalankan hasil build                     |
| `npm run lint`  | ESLint                                      |
| `npm test`      | Test logika posisi, gerbong 3D, dan data    |

## Struktur

- `src/app/` — layout dan halaman utama (Next.js App Router)
- `src/components/` — `App` (panel), `Peta` (MapLibre), `Detail`
- `src/lib/posisi.ts` — hitung posisi kereta dan keberangkatan dari jadwal
- `src/lib/gerbong.ts` — geometri 3D rangkaian dan warna per tipe kereta
- `src/lib/data.ts`, `src/lib/koridor.ts` — akses data jadwal dan rel, pita koridor label
- `src/data/` — `jadwal.json` (jadwal & stasiun), `rel.json` (geometri rel OSM), `foto.json` (foto & lisensi), `rute.ts` (daftar rute)
- `public/foto/` — foto kereta dan stasiun dari Wikimedia Commons (lisensi tercantum di aplikasi)
- `docs/referensi/` — tangkapan layar referensi desain (tidak dipakai aplikasi)

## Sumber data

- Jadwal: tiptip.id, Kompas, Tribun Jogja, Metro TV (lihat `catatan` di `src/data/jadwal.json`).
- Peta dasar: OpenFreeMap (style Positron); data peta © kontributor OpenStreetMap.

Aplikasi ini tidak berafiliasi dengan KAI Commuter.
