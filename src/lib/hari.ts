const LIBUR = new Set([
  "2026-12-25",
  "2027-01-01",
  "2027-01-05",
  "2027-02-06",
  "2027-03-08",
  "2027-03-10",
  "2027-03-11",
  "2027-03-26",
  "2027-03-28",
  "2027-05-01",
  "2027-05-06",
  "2027-05-17",
  "2027-05-20",
  "2027-06-01",
  "2027-06-06",
  "2027-08-15",
  "2027-08-17",
  "2027-12-25",
  "2027-12-26",
]);

function akhirPekan(d: Date) {
  const wib = new Date(d.getTime() + 7 * 3_600_000);
  const hari = wib.getUTCDay();
  return hari === 0 || hari === 6 || LIBUR.has(wib.toISOString().slice(0, 10));
}

export function hariLayanan(d = new Date()) {
  const kini = akhirPekan(d);
  const dini = new Date(d.getTime() + 7 * 3_600_000).getUTCHours() < 3;
  const lintas = dini ? akhirPekan(new Date(d.getTime() - 86_400_000)) : kini;
  return { kini, lintas, kunci: `${kini},${lintas}` };
}
