const MAKS_BYTE = 4000;
const MAKS_PER_ALAMAT = 5;
const MAKS_PER_MENIT = 120;

let menit = 0;
let jumlah = 0;
const perAlamat = new Map<string, number>();

const bersih = (x: unknown, maks: number) => (typeof x === "string" ? x.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]+/g, " ").slice(0, maks) : "");

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });
  const panjang = Number(request.headers.get("content-length"));
  if (!panjang || panjang > MAKS_BYTE) return new Response(null, { status: 413 });

  const kini = Math.floor(Date.now() / 60_000);
  if (kini !== menit) {
    [menit, jumlah] = [kini, 0];
    perAlamat.clear();
  }
  const alamat = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const dariAlamat = perAlamat.get(alamat) ?? 0;
  if (dariAlamat >= MAKS_PER_ALAMAT || jumlah >= MAKS_PER_MENIT) return new Response(null, { status: 429 });
  perAlamat.set(alamat, dariAlamat + 1);
  jumlah++;

  let data: { pesan?: unknown; jejak?: unknown; halaman?: unknown } | null;
  try {
    data = JSON.parse(await request.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  console.error(
    "[galat-klien]",
    JSON.stringify({
      pesan: bersih(data?.pesan, 300),
      jejak: bersih(data?.jejak, 2000),
      halaman: bersih(data?.halaman, 100),
      peramban: bersih(request.headers.get("user-agent"), 200),
    }),
  );
  return new Response(null, { status: 204 });
}
