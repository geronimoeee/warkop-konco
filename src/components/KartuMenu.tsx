import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { getar } from '../haptics';
import { itemDefault } from '../lib/item';
import { rupiah } from '../lib/format';
import type { Produk } from '../menu';
import { useAuth } from '../store/auth';
import { useCart } from '../store/cart';
import { useProfil } from '../store/profil';
import { C, bayang } from '../theme';
import { Ikon } from './Ikon';
import { Ilustrasi } from './Ilustrasi';
import { Tekan } from './ui';
import { useToast } from './Toast';

export function Hati({ id, ukuran = 18 }: { id: string; ukuran?: number }) {
  const suka = useProfil((s) => s.favorit.includes(id));
  const simpanSuka = useProfil((s) => s.toggleFavorit);
  const tamu = useAuth((s) => !s.user);
  // favorit disimpan di akun, jadi tamu diarahkan masuk dulu
  const toggle = (x: string) => (tamu ? router.push('/masuk') : simpanSuka(x));
  const t = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: t.value }] }));
  return (
    <Pressable
      hitSlop={8}
      onPress={() => {
        getar.pilih();
        t.value = withSequence(withTiming(1.15, { duration: 90 }), withTiming(1, { duration: 200 }));
        toggle(id);
      }}
    >
      <Animated.View style={[styles.hati, st]}>
        <Ikon n="heart" size={ukuran} color={suka ? '#E0446B' : C.abu2} fill={suka ? '#E0446B' : 'none'} w={2.2} />
      </Animated.View>
    </Pressable>
  );
}

export function KartuMenu({
  p,
  index = 0,
  lebar,
}: {
  p: Produk;
  index?: number;
  lebar?: number;
}) {
  const add = useCart((s) => s.add);
  const tampil = useToast((s) => s.tampil);
  const [ok, setOk] = useState(false);
  const pop = useSharedValue(1);
  const stPop = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const tambah = () => {
    if (p.habis) {
      getar.tolak();
      tampil(`${p.nama} sedang habis`);
      return;
    }
    add(itemDefault(p));
    getar.selesai();
    tampil(`${p.nama} ditambahkan`);
    setOk(true);
    pop.value = withSequence(withTiming(1.1, { duration: 100 }), withTiming(1, { duration: 200 }));
    setTimeout(() => setOk(false), 1100);
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 8) * 55).duration(200)}
      style={lebar ? { width: lebar } : { flex: 1 }}
    >
      <Tekan skala={0.97} onPress={() => router.push(`/produk/${p.id}`)} style={styles.kartu}>
        <View style={[styles.gambar, { backgroundColor: p.warna + '33' }]}>
          <Ilustrasi bentuk={p.bentuk} warna={p.warna} lebar={74} />
          <View style={styles.hatiPos}>
            <Hati id={p.id} />
          </View>
          {p.habis && (
            <View style={[styles.label, { backgroundColor: C.merah }]}>
              <Text style={styles.labelTeks}>Habis</Text>
            </View>
          )}
          {!p.habis && (p.baru || p.populer) && (
            <View style={[styles.label, { backgroundColor: p.baru ? C.kuning : C.hijau }]}>
              <Text style={styles.labelTeks}>{p.baru ? 'Baru' : 'Terlaris'}</Text>
            </View>
          )}
        </View>
        <View style={{ padding: 10, paddingTop: 8, gap: 3 }}>
          <Text style={styles.nama} numberOfLines={2}>
            {p.nama}
          </Text>
          <View style={styles.baris}>
            {(p.ratingJumlah ?? 0) > 0 ? (
              <>
                <Ikon n="star" size={12} color={C.kuning} fill={C.kuning} w={1.5} />
                <Text style={styles.rating}>{p.rating.toFixed(1)}</Text>
                <Text style={styles.terjual}>({p.ratingJumlah})</Text>
              </>
            ) : (
              <Text style={styles.terjual}>Belum ada ulasan</Text>
            )}
            {(p.terjual ?? 0) > 0 && <Text style={styles.terjual}>· {p.terjual} terjual</Text>}
          </View>
          <View style={[styles.baris, { justifyContent: 'space-between', marginTop: 4 }]}>
            <Text style={styles.harga}>{rupiah(p.harga)}</Text>
            <Pressable onPress={tambah} hitSlop={6}>
              <Animated.View style={[styles.tambah, ok && { backgroundColor: C.hijauGaris }, stPop]}>
                <Ikon n={ok ? 'check' : 'plus'} size={16} color="#fff" w={2.8} />
              </Animated.View>
            </Pressable>
          </View>
        </View>
      </Tekan>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  kartu: { backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', ...bayang },
  gambar: { height: 112, alignItems: 'center', justifyContent: 'center', paddingTop: 6 },
  hatiPos: { position: 'absolute', top: 8, right: 8 },
  hati: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', top: 10, left: 10, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  labelTeks: { color: '#fff', fontSize: 10, fontWeight: '800' },
  nama: { fontSize: 13.5, fontWeight: '700', color: C.teks, minHeight: 36 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rating: { fontSize: 11.5, fontWeight: '700', color: C.teks },
  terjual: { fontSize: 11, color: C.abu },
  harga: { fontSize: 14.5, fontWeight: '800', color: C.teks },
  tambah: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
});
