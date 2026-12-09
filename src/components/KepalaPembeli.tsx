import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToko } from '../store/toko';
import { C } from '../theme';
import { Ikon } from './Ikon';
import { TombolKeranjang } from './ui';

// Header halaman utama pelanggan, senada dengan header staf.
export function KepalaPembeli({ judul, sub, kanan }: { judul: string; sub?: string; kanan?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const buka = useToko((s) => s.buka);
  return (
    <View style={[s.kepala, { paddingTop: top + 10 }]}>
      <View style={s.logo}>
        <Ikon n="cup" size={22} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.judul} numberOfLines={1}>{judul}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ikon n="pin" size={13} color={C.abu} />
          <Text style={s.sub} numberOfLines={1}>{sub ?? 'Warkop Konco'}</Text>
        </View>
      </View>
      <View style={[s.pil, { backgroundColor: buka ? C.hijauMuda : '#F7DDD8' }]}>
        <View style={[s.titik, { backgroundColor: buka ? C.hijau : C.merah }]} />
        <Text style={[s.pilTeks, { color: buka ? C.hijau : C.merah }]}>{buka ? 'Buka' : 'Tutup'}</Text>
      </View>
      {kanan ?? <TombolKeranjang />}
    </View>
  );
}

const s = StyleSheet.create({
  kepala: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: C.bg },
  logo: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  judul: { fontSize: 19, fontWeight: '900', color: C.teks },
  sub: { flex: 1, fontSize: 12, color: C.abu, fontWeight: '600' },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  pilTeks: { fontSize: 11.5, fontWeight: '800' },
  titik: { width: 7, height: 7, borderRadius: 4 },
});
