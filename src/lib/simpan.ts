// localStorage bisa melempar (data situs diblokir, kuota penuh); tanpa pengaman ini seluruh aplikasi ikut jatuh.
// Saat itu terjadi, nilai hanya diingat selama halaman terbuka.
const cadangan = new Map<string, string>();

export const ambil = (kunci: string): string | null => {
  try {
    return cadangan.get(kunci) ?? window.localStorage.getItem(kunci);
  } catch {
    return cadangan.get(kunci) ?? null;
  }
};

export const taruh = (kunci: string, nilai: string) => {
  try {
    window.localStorage.setItem(kunci, nilai);
    cadangan.delete(kunci);
  } catch {
    cadangan.set(kunci, nilai);
  }
};
