// Pengingat lewat kalender ponsel (.ics): tetap berbunyi walau aplikasi ditutup, tanpa server.
const waktuIcs = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
const amankan = (s: string) => s.replace(/([\\;,])/g, "\\$1");

// menit ke-m pada hari ini (WIB) sebagai epoch ms; m ≥ 1440 berarti lewat tengah malam
export function msHariIni(menit: number) {
  const wib = 7 * 3_600_000;
  const awalHari = Math.floor((Date.now() + wib) / 86_400_000) * 86_400_000 - wib;
  return awalHari + menit * 60_000;
}

export function unduhPengingat(nama: string, judul: string, mulaiMs: number, menitSebelum = 10) {
  const isi = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//commutrack//pengingat//ID",
    "BEGIN:VEVENT",
    `UID:${nama}-${mulaiMs}@commutrack`,
    `DTSTAMP:${waktuIcs(Date.now())}`,
    `DTSTART:${waktuIcs(mulaiMs)}`,
    "DURATION:PT5M",
    `SUMMARY:${amankan(judul)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${amankan(judul)}`,
    `TRIGGER:-PT${menitSebelum}M`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([isi], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nama.replace(/\s+/g, "-")}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
