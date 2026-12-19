type Garis = [number, number][];
type P = [number, number];

const BELOK_PER_TITIK = 1.5;
const MAKS_SISIP = 8;

const sudut = (a: P, b: P, c: P) => {
  let t = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
  if (t > Math.PI) t = 2 * Math.PI - t;
  return (t * 180) / Math.PI;
};

function catmullRom(p0: P, p1: P, p2: P, p3: P, u: number): P {
  const jarak = (a: P, b: P) => Math.max(1e-9, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
  const t1 = jarak(p0, p1);
  const t2 = t1 + jarak(p1, p2);
  const t3 = t2 + jarak(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const L = (a: P, b: P, ta: number, tb: number): P => [
    ((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta),
    ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta),
  ];
  const A1 = L(p0, p1, 0, t1);
  const A2 = L(p1, p2, t1, t2);
  const A3 = L(p2, p3, t2, t3);
  return L(L(A1, A2, 0, t2), L(A2, A3, t1, t3), t1, t2);
}

export function haluskan(g: Garis): Garis {
  if (g.length < 3) return g;
  const kx = Math.cos((g[0][1] * Math.PI) / 180);
  const p: P[] = g.map(([x, y]) => [x * kx, y]);
  const n = p.length;
  const at = (i: number): P =>
    i < 0 ? [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]] : i >= n ? [2 * p[n - 1][0] - p[n - 2][0], 2 * p[n - 1][1] - p[n - 2][1]] : p[i];
  const hasil: Garis = [g[0]];
  for (let i = 0; i < n - 1; i++) {
    const belok = Math.max(sudut(at(i - 1), p[i], p[i + 1]), sudut(p[i], p[i + 1], at(i + 2)));
    const sisip = Math.min(MAKS_SISIP, Math.floor(belok / BELOK_PER_TITIK));
    for (let k = 1; k <= sisip; k++) {
      const [x, y] = catmullRom(at(i - 1), p[i], p[i + 1], at(i + 2), k / (sisip + 1));
      hasil.push([x / kx, y]);
    }
    hasil.push(g[i + 1]);
  }
  return hasil;
}
