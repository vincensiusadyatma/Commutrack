// Web Share bila ada (ponsel), selain itu salin ke papan klip. true = tautan disalin.
export async function bagikanTautan(url: string, title: string) {
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return false;
    }
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false; // dibatalkan pengguna, atau akses papan klip ditolak
  }
}
