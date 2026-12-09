import * as Location from 'expo-location';

export type Lokasi = { lat: number; lng: number; akurasi: number; palsu: boolean };

// Membaca posisi saat ini. Hanya dipanggil saat tombol absen atau atur lokasi ditekan, tidak melacak terus-menerus.
export async function ambilLokasi(): Promise<Lokasi> {
  const izin = await Location.requestForegroundPermissionsAsync();
  if (izin.status !== 'granted') throw new Error('izin-ditolak');
  const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return {
    lat: p.coords.latitude,
    lng: p.coords.longitude,
    akurasi: p.coords.accuracy ?? 9999,
    // Android menandai lokasi dari aplikasi pemalsu GPS
    palsu: !!(p as { mocked?: boolean }).mocked,
  };
}

// Jarak dua titik (meter), rumus haversine.
export function jarakMeter(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const pesanLokasi = (e: unknown) =>
  (e as Error)?.message === 'izin-ditolak'
    ? 'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan peramban atau HP, lalu coba lagi.'
    : 'Tidak bisa membaca lokasi. Coba lagi di area terbuka.';
