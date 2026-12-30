export type JenisBunyi = "krl" | "diesel" | "lain";
export type BunyiKereta = {
  no: string;
  jenis: JenisBunyi;
  nada: number;
  jarak: number;
  laju: number;
  pintu: number;
  berhenti: boolean;
  berangkat: number;
  sisaM: number;
};
export type Bunyi = { dalam: boolean; kereta: BunyiKereta | null };
export type Bel = "panjang" | "pendek" | "kereta";

const VOLUME = 0.7;
const REDAM_BICARA = 0.4;
const JANGKAU_M = 140;
const JANGKAU_BERANGKAT_M = 130;
const KLAKSON_M = 240;
const KLAKSON_DALAM_M = 450;
const PELUIT_MENIT = 0.14;
const MULAI_ULANG = 0.12;
const TUNGGU_BICARA_MS = 14_000;
const MS_PER_HURUF = 68;
const LAMA_BEL = { panjang: 8.7, pendek: 4.35, kereta: 1.1 };

const ULANG = { "dalam-krl": 16, "dalam-diam": 5.2, "dalam-diesel": 17, "luar-roda": 10.5, peron: 15 } as const;
const SEKALI = ["bel", "klakson-krl", "klakson-dalam", "klakson-diesel", "peluit"] as const;
type NamaUlang = keyof typeof ULANG;
type NamaSekali = (typeof SEKALI)[number];

export const lamaBaca = (teks: string) => teks.length * MS_PER_HURUF + 900;

const suaraIndonesia = () => {
  const semua = window.speechSynthesis?.getVoices().filter((x) => /^id/i.test(x.lang)) ?? [];
  return semua.find((x) => /natural|online/i.test(x.name)) ?? semua.find((x) => /google|gadis|damayanti/i.test(x.name)) ?? semua[0];
};

export function mesinSuara() {
  const ctx = new AudioContext();
  const utama = ctx.createGain();
  const latar = ctx.createGain();
  utama.gain.value = 0;
  latar.connect(utama).connect(ctx.destination);

  const saring = (jenis: BiquadFilterType, hz: number) => {
    const f = ctx.createBiquadFilter();
    f.type = jenis;
    f.frequency.value = hz;
    return f;
  };
  const putih = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  putih.getChannelData(0).forEach((_, i, x) => (x[i] = Math.random() * 2 - 1));

  const pustaka = new Map<string, AudioBuffer>();
  const batal = new AbortController();
  const muat = async (nama: string) => {
    const r = await fetch(`/bunyi/${nama}.mp3`, { signal: batal.signal });
    if (!r.ok) throw new Error(`${nama}: ${r.status}`);
    const isi = await ctx.decodeAudioData(await r.arrayBuffer());
    pustaka.set(nama, isi);
    return isi;
  };
  for (const nama of SEKALI) muat(nama).catch(() => {});

  const lapis = (nama: NamaUlang) => {
    const kuat = ctx.createGain();
    const sumber = ctx.createBufferSource();
    const f = saring("lowpass", 16_000);
    kuat.gain.value = 0;
    sumber.loop = true;
    sumber.loopStart = MULAI_ULANG;
    sumber.loopEnd = MULAI_ULANG + ULANG[nama];
    sumber.connect(f).connect(kuat).connect(latar);
    muat(nama).then(
      (isi) => {
        sumber.buffer = isi;
        sumber.start(0, MULAI_ULANG + Math.random() * ULANG[nama]);
      },
      () => {},
    );
    return (volume: number, laju = 1, hz = 16_000) => {
      const t = ctx.currentTime;
      kuat.gain.setTargetAtTime(volume, t, 0.25);
      sumber.playbackRate.setTargetAtTime(laju, t, 0.4);
      f.frequency.setTargetAtTime(hz, t, 0.3);
    };
  };
  const peron = lapis("peron");
  const diam = lapis("dalam-diam");
  const roda = lapis("luar-roda");
  const jalan = { krl: lapis("dalam-krl"), diesel: lapis("dalam-diesel") };

  type OpsiSekali = { laju?: number; hz?: number; dari?: number; lama?: number; ke?: AudioNode };
  const sekali = (nama: NamaSekali, volume: number, { laju = 1, hz = 14_000, dari = 0, lama, ke = latar }: OpsiSekali = {}) => {
    const isi = pustaka.get(nama);
    if (!isi || volume < 0.004) return null;
    const sumber = ctx.createBufferSource();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    const akhir = t + (lama ?? isi.duration - dari) / laju;
    sumber.buffer = isi;
    sumber.playbackRate.value = laju;
    g.gain.setValueAtTime(volume, t);
    g.gain.setValueAtTime(volume, Math.max(t, akhir - 0.15));
    g.gain.linearRampToValueAtTime(0, akhir);
    sumber.connect(saring("lowpass", hz)).connect(g).connect(ke);
    sumber.start(t, dari);
    sumber.stop(akhir + 0.02);
    return sumber;
  };
  const desis = (jenis: BiquadFilterType, hz: number, kuat: number, lama: number, tunda = 0) => {
    const sumber = ctx.createBufferSource();
    const g = ctx.createGain();
    const t = ctx.currentTime + tunda;
    sumber.buffer = putih;
    g.gain.setValueAtTime(kuat, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + lama);
    sumber.connect(saring(jenis, hz)).connect(g).connect(latar);
    sumber.start(t, Math.random() * 0.3, lama);
  };
  const nada = (hz: number, tunda: number, kuat: number, ke: AudioNode = latar) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + tunda;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(kuat, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    o.connect(g).connect(ke);
    o.start(t);
    o.stop(t + 0.75);
  };

  const klakson = ({ jenis, nada: tinggi, jarak }: BunyiKereta, dalam: boolean, pendek: boolean) => {
    if (jenis === "lain") return;
    if (dalam) {
      if (jenis === "krl") sekali("klakson-dalam", 0.42, pendek ? { dari: 1.42 } : {});
      else sekali("klakson-diesel", 0.3, { hz: 1100, lama: pendek ? 0.8 : 2.4 });
      return;
    }
    const kuat = 0.62 * Math.max(0, 1 - jarak / (1.35 * KLAKSON_M)) ** 1.3;
    const hz = 2200 + 11_000 * Math.max(0, 1 - jarak / KLAKSON_M) ** 2;
    if (jenis === "krl") sekali("klakson-krl", kuat, { laju: tinggi, hz, lama: pendek ? 0.7 : undefined });
    else sekali("klakson-diesel", kuat, { hz, lama: pendek ? 1 : 2.8 });
  };

  window.speechSynthesis?.getVoices();
  let lalu: BunyiKereta | null = null;
  let arahPintu = 0;
  const sudah = new Set<string>();
  const baru = (kunci: string) => !sudah.has(kunci) && Boolean(sudah.add(kunci));

  const tunda = new Set<number>();
  let bebas = 0;
  let belBunyi: AudioBufferSourceNode | null = null;
  const nanti = (ms: number, f: () => void) => {
    const id = window.setTimeout(() => {
      tunda.delete(id);
      f();
    }, ms);
    tunda.add(id);
  };
  const redam = (nyala: boolean) => latar.gain.setTargetAtTime(nyala ? REDAM_BICARA : 1, ctx.currentTime, 0.3);
  const hening = () => {
    for (const id of tunda) clearTimeout(id);
    tunda.clear();
    bebas = 0;
    belBunyi?.stop();
    belBunyi = null;
    redam(false);
    window.speechSynthesis?.cancel();
  };
  const bunyikanBel = (bel: Bel) => {
    if (bel === "kereta") {
      nada(659, 0, 0.2, utama);
      nada(523, 0.4, 0.2, utama);
      return;
    }
    belBunyi = sekali("bel", 0.4, { lama: LAMA_BEL[bel], ke: utama });
  };
  const bicara = (teks: string) => {
    const suara = suaraIndonesia();
    if (!suara) return;
    const u = new SpeechSynthesisUtterance(teks);
    Object.assign(u, { voice: suara, lang: suara.lang, rate: 0.96, pitch: 1.05, volume: 1 });
    window.speechSynthesis.speak(u);
  };

  return {
    atur({ dalam, kereta }: Bunyi, bisu: boolean) {
      if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
      if (ctx.state === "running" && document.hidden) void ctx.suspend();
      utama.gain.setTargetAtTime(bisu ? 0 : VOLUME, ctx.currentTime, 0.2);
      const k = kereta;
      const dekat = !k ? 0 : dalam ? 1 : Math.max(0, 1 - k.jarak / JANGKAU_M) ** 2;
      const cepat = Math.min(1, (k?.laju ?? 0) / 75);
      const ruang = k?.jenis === "diesel" ? "diesel" : "krl";
      peron(dalam ? (k && k.pintu > 0.3 ? 0.3 : 0.05) : 0.75, 1, dalam ? 1400 : 16_000);
      diam(dalam ? 1 - 0.75 * cepat : 0.5 * dekat, 1, dalam ? 9000 : 700);
      roda(dalam ? 0 : dekat * cepat ** 0.7 * 1.1, 0.68 + 0.5 * cepat, 1500 + 12_000 * dekat);
      for (const jenis of ["krl", "diesel"] as const)
        jalan[jenis](dalam && jenis === ruang ? Math.min(1, cepat * 1.7) ** 0.8 : 0, 0.72 + 0.4 * cepat, 900 + 9000 * cepat);

      const sama = lalu && k && lalu.no === k.no ? lalu : null;
      lalu = k && { ...k };
      if (!k) return;
      if (!sama) {
        arahPintu = 0;
        return;
      }
      if (bisu) return;
      const mendekat = !dalam && k.laju > 12 && k.jarak < KLAKSON_M && k.jarak < sama.jarak;
      if (mendekat && baru(`masuk ${k.no}`)) klakson(k, false, false);
      if (dalam && k.laju > 20 && sama.sisaM >= KLAKSON_DALAM_M && k.sisaM < KLAKSON_DALAM_M) klakson(k, true, false);
      if (sama.berhenti && !k.berhenti && (dalam || k.jarak < JANGKAU_BERANGKAT_M)) klakson(k, dalam, true);
      if (k.jenis !== "lain" && !dalam && k.jarak < JANGKAU_BERANGKAT_M && sama.berangkat >= PELUIT_MENIT && k.berangkat > 0 && k.berangkat < PELUIT_MENIT)
        sekali("peluit", 0.3 * (1 - k.jarak / JANGKAU_BERANGKAT_M));

      const gerak = Math.sign(k.pintu - sama.pintu);
      if (!gerak || gerak === arahPintu || dekat < 0.3) return;
      arahPintu = gerak;
      if (gerak < 0 && k.jenis === "lain") {
        nada(880, 0, 0.1 * dekat);
        nada(660, 0.35, 0.1 * dekat);
      }
      desis("bandpass", 3200, 0.16 * dekat, 0.7);
      desis("lowpass", 260, 0.9 * dekat, 0.2, 0.75);
      desis("lowpass", 900, 0.25 * dekat, 0.07, 0.78);
    },
    umumkan(teks: string, bel: Bel) {
      const kini = performance.now();
      const mulai = Math.max(kini, bebas);
      if (mulai - kini > TUNGGU_BICARA_MS) return null;
      const lamaBel = LAMA_BEL[bel] * 1000;
      const lama = lamaBel + lamaBaca(teks);
      bebas = mulai + lama;
      nanti(mulai - kini, () => {
        redam(true);
        bunyikanBel(bel);
      });
      nanti(mulai - kini + lamaBel, () => bicara(teks));
      nanti(mulai - kini + lama, () => redam(bebas > performance.now() + 50));
      return { tunda: mulai - kini, lama };
    },
    hening,
    buang() {
      hening();
      batal.abort();
      void ctx.close();
    },
  };
}
