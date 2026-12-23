type Titik = { lat: number; lng: number };

// Poligon pita selebar ±km di kiri-kanan jalur (offset per titik, ujung diperpanjang).
// shortcut: offset sederhana, bisa terlipat di tikungan tajam; jalur KRL Jogja–Solo landai jadi cukup
export function koridor(jalur: Titik[], km: number): [number, number][] {
  const d = km / 111.32; // derajat lintang
  const cos = Math.cos((jalur[0].lat * Math.PI) / 180);
  // kerja di ruang datar: x = lng * cos(lat) supaya jarak timur-barat setara
  const p = jalur.map((t) => [t.lng * cos, t.lat]);
  const arah = (a: number[], b: number[]) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; // dua titik sama: jangan jadi NaN
    return [dx / l, dy / l];
  };
  const kiri: number[][] = [];
  const kanan: number[][] = [];
  p.forEach((t, i) => {
    const [ux, uy] = arah(p[Math.max(i - 1, 0)], p[Math.min(i + 1, p.length - 1)]);
    const maju = i === 0 ? -d : i === p.length - 1 ? d : 0; // perpanjang ujung
    const x = t[0] + ux * maju;
    const y = t[1] + uy * maju;
    kiri.push([x - uy * d, y + ux * d]);
    kanan.push([x + uy * d, y - ux * d]);
  });
  const cincin = [...kiri, ...kanan.reverse()];
  cincin.push(cincin[0]);
  return cincin.map(([x, y]) => [x / cos, y]);
}
