import { router, type Href } from 'expo-router';
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, type Peran } from '../store/auth';
import { perluKonfirmasi, usePesanan, type Pesanan } from '../store/pesanan';
import { useToko } from '../store/toko';
import { C } from '../theme';
import { Ikon } from './Ikon';
import { Tekan } from './ui';

export const inisial = (nama: string) =>
  nama.split(/\s+/).filter(Boolean).slice(0, 2).map((k) => k[0].toUpperCase()).join('') || '?';

// Nama tampilan akun yang sedang login; kalau belum diisi, memakai nama penggunanya.
export function useNamaStaf() {
  const user = useAuth((s) => s.user);
  const namaStaf = useAuth((s) => s.namaStaf);
  const pengguna = user?.email?.split('@')[0] ?? '';
  return namaStaf || user?.displayName || (pengguna ? pengguna[0].toUpperCase() + pengguna.slice(1) : 'Staf');
}

// Pesanan yang menunggu dikerjakan oleh peran ini.
export const menungguUntuk = (daftar: Pesanan[], peran: Peran) =>
  daftar.filter((o) => {
    if (o.status === 'selesai' || o.status === 'dibatalkan') return false;
    if (peran === 'admin') return true;
    if (peran === 'waiter') return o.status === 'siap' || o.status === 'diantar' || perluKonfirmasi(o);
    return o.status === 'diterima' || o.status === 'diracik' || (o.status === 'siap' && o.metode === 'ambil');
  });

const buka = (path: string) => () => router.navigate(path as Href);

// Header yang sama di semua halaman staf: judul, status kedai, lonceng, dan inisial akun.
export function KepalaStaf({ judul }: { judul: string }) {
  const { top } = useSafeAreaInsets();
  const nama = useNamaStaf();
  const peran = useAuth((s) => s.peran);
  const tokoBuka = useToko((s) => s.buka);
  const jumlah = usePesanan((s) => menungguUntuk(s.daftar, peran).length);

  return (
    <View style={[s.kepala, { paddingTop: top + 10 }]}>
      <View style={s.logo}>
        <Ikon n="cup" size={22} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.judul} numberOfLines={1}>{judul}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ikon n="store" size={13} color={C.abu} />
          <Text style={s.kedai} numberOfLines={1}>Warkop Konco</Text>
        </View>
      </View>
      <View style={[s.pil, { backgroundColor: tokoBuka ? C.hijauMuda : '#F7DDD8' }]}>
        <View style={[s.titik, { backgroundColor: tokoBuka ? C.hijau : C.merah }]} />
        <Text style={[s.pilTeks, { color: tokoBuka ? C.hijau : C.merah }]}>{tokoBuka ? 'Buka' : 'Tutup'}</Text>
      </View>
      <Tekan skala={0.9} onPress={buka('/admin/antrean')} style={s.bulat}>
        <Ikon n="bell" size={19} color={C.teks} />
        {jumlah > 0 && (
          <View style={s.lencana}>
            <Text style={s.lencanaTeks}>{jumlah > 9 ? '9+' : jumlah}</Text>
          </View>
        )}
      </Tekan>
      <Tekan skala={0.9} onPress={buka('/admin/toko')} style={s.bulat}>
        <Text style={s.inisial}>{inisial(nama)}</Text>
      </Tekan>
    </View>
  );
}

// Header halaman turunan (dibuka dari menu): tombol kembali, judul, dan aksi di kanan.
export function KepalaSub({ judul, kembali, kanan }: { judul: string; kembali: () => void; kanan?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.kepala, { paddingTop: top + 10 }]}>
      <Tekan skala={0.9} onPress={kembali} style={s.bulat}>
        <Ikon n="back" size={20} color={C.teks} />
      </Tekan>
      <View style={{ flex: 1 }}>
        <Text style={s.judul} numberOfLines={1}>{judul}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ikon n="store" size={13} color={C.abu} />
          <Text style={s.kedai}>Warkop Konco</Text>
        </View>
      </View>
      {kanan}
    </View>
  );
}

const s = StyleSheet.create({
  kepala: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: C.bg },
  logo: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  judul: { fontSize: 19, fontWeight: '900', color: C.teks },
  kedai: { fontSize: 12, color: C.abu, fontWeight: '600' },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  pilTeks: { fontSize: 11.5, fontWeight: '800' },
  titik: { width: 7, height: 7, borderRadius: 4 },
  bulat: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', borderWidth: 1, borderColor: C.garis, alignItems: 'center', justifyContent: 'center' },
  lencana: { position: 'absolute', top: -3, right: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.merah, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  lencanaTeks: { color: '#fff', fontSize: 10, fontWeight: '800' },
  inisial: { fontSize: 13, fontWeight: '800', color: C.hijau },
});
