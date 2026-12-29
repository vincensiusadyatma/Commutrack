const waktuIcs = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
const amankan = (s: string) => s.replace(/([\\;,])/g, "\\$1");

const SEBELUM_MENIT = 10;

export const bisaDiingatkan = (ms: number) => ms - Date.now() > SEBELUM_MENIT * 60_000;

export function unduhPengingat(nama: string, judul: string, mulaiMs: number, menitSebelum = SEBELUM_MENIT) {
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
