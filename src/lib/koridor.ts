type Titik = { lat: number; lng: number };

export function koridor(jalur: Titik[], km: number): [number, number][] {
  const d = km / 111.32;
  const cos = Math.cos((jalur[0].lat * Math.PI) / 180);
  const p = jalur.map((t) => [t.lng * cos, t.lat]);
  const arah = (a: number[], b: number[]) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  const kiri: number[][] = [];
  const kanan: number[][] = [];
  p.forEach((t, i) => {
    const [ux, uy] = arah(p[Math.max(i - 1, 0)], p[Math.min(i + 1, p.length - 1)]);
    const maju = i === 0 ? -d : i === p.length - 1 ? d : 0;
    const x = t[0] + ux * maju;
    const y = t[1] + uy * maju;
    kiri.push([x - uy * d, y + ux * d]);
    kanan.push([x + uy * d, y - ux * d]);
  });
  const cincin = [...kiri, ...kanan.reverse()];
  cincin.push(cincin[0]);
  return cincin.map(([x, y]) => [x / cos, y]);
}
