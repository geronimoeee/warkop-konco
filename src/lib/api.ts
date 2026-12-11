// Pemanggil fungsi server (Vercel Functions di folder api/). Di web alamatnya relatif ke situs yang
// sama; di HP atau saat uji lokal, isi EXPO_PUBLIC_API_URL dengan alamat situs (tanpa garis miring akhir).
import { Linking, Platform } from 'react-native';
import { auth } from '../firebase';

const ALAMAT = process.env.EXPO_PUBLIC_API_URL ?? '';

export class GalatApi extends Error {
  constructor(
    pesan: string,
    public kode: number,
  ) {
    super(pesan);
  }
}

export async function panggilApi<T>(path: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new GalatApi('Masuk dulu', 401);
  if (!ALAMAT && Platform.OS !== 'web') throw new GalatApi('Alamat server belum diatur', 0);
  const token = await user.getIdToken();
  let r: Response;
  try {
    r = await fetch(`${ALAMAT}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new GalatApi('Server tidak terjangkau. Cek koneksi lalu coba lagi.', 0);
  }
  const j = (await r.json().catch(() => ({}))) as { pesan?: string };
  if (!r.ok) throw new GalatApi(j.pesan ?? 'Server menolak permintaan', r.status);
  return j as T;
}

// Membuka halaman bayar Midtrans: di web pindah halaman, di HP buka peramban.
export function bukaTautan(url: string) {
  if (Platform.OS === 'web') window.location.assign(url);
  else Linking.openURL(url);
}
