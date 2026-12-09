import { router } from 'expo-router';
import { ReactNode, useEffect } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  FadeInDown,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hitungJumlah, useCart } from '../store/cart';
import { C, bayang } from '../theme';
import { Ikon, NamaIkon } from './Ikon';

export function Tekan({
  children,
  onPress,
  style,
  skala = 0.96,
  disabled,
  isi,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  skala?: number;
  disabled?: boolean;
  isi?: boolean;
}) {
  const t = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: t.value }] }));
  return (
    <Pressable
      style={isi ? { flex: 1 } : undefined}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => (t.value = withTiming(skala, { duration: 90 }))}
      onPressOut={() => (t.value = withTiming(1, { duration: 200 }))}
    >
      <Animated.View style={[style, st]}>{children}</Animated.View>
    </Pressable>
  );
}

export function TombolBulat({
  ikon,
  onPress,
  badge,
  warna = '#1B1B1B',
}: {
  ikon: NamaIkon;
  onPress?: () => void;
  badge?: number;
  warna?: string;
}) {
  return (
    <Tekan onPress={onPress} skala={0.88} style={s.bulat}>
      <Ikon n={ikon} size={20} color={warna} />
      {!!badge && (
        <Animated.View key={badge} entering={FadeInDown.duration(200)} style={s.badge}>
          <Text style={s.badgeTeks}>{badge}</Text>
        </Animated.View>
      )}
    </Tekan>
  );
}

export function TombolKeranjang() {
  const n = useCart((st) => hitungJumlah(st.items));
  return <TombolBulat ikon="bag" badge={n} onPress={() => router.push('/keranjang')} />;
}

export function Atas({ judul, kanan, kembali = true }: { judul: string; kanan?: ReactNode; kembali?: boolean }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.atas, { paddingTop: top + 8 }]}>
      <View style={s.slot}>{kembali && <TombolBulat ikon="back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}</View>
      <Text style={s.judul} numberOfLines={1}>
        {judul}
      </Text>
      <View style={[s.slot, { alignItems: 'flex-end' }]}>{kanan}</View>
    </View>
  );
}

export function Tombol({
  label,
  onPress,
  tipe = 'isi',
  disabled,
  ikon,
}: {
  label: string;
  onPress?: () => void;
  tipe?: 'isi' | 'garis' | 'bahaya';
  disabled?: boolean;
  ikon?: NamaIkon;
}) {
  const aktif = useSharedValue(disabled ? 0 : 1);
  useEffect(() => {
    aktif.value = withTiming(disabled ? 0 : 1, { duration: 200 });
  }, [disabled, aktif]);
  const st = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(aktif.value, [0, 1], ['#EAE8E4', tipe === 'isi' ? C.hijau : '#fff']),
    borderColor: interpolateColor(aktif.value, [0, 1], ['#EAE8E4', tipe === 'bahaya' ? C.merah : C.hijau]),
  }));
  const warnaTeks = disabled ? '#B3AFA8' : tipe === 'isi' ? '#fff' : tipe === 'bahaya' ? C.merah : C.hijau;
  return (
    <Tekan onPress={onPress} disabled={disabled} style={{}}>
      <Animated.View style={[s.tombol, st]}>
        {ikon && <Ikon n={ikon} size={18} color={warnaTeks} />}
        <Text style={[s.tombolTeks, { color: warnaTeks }]}>{label}</Text>
      </Animated.View>
    </Tekan>
  );
}

export function Stepper({ nilai, ubah, kecil }: { nilai: number; ubah: (d: number) => void; kecil?: boolean }) {
  const d = kecil ? 28 : 34;
  return (
    <View style={s.stepper}>
      <Tekan skala={0.85} onPress={() => ubah(-1)} style={[s.stepBtn, { width: d, height: d, borderRadius: d / 2 }]}>
        <Ikon n={nilai <= 1 ? 'trash' : 'minus'} size={kecil ? 14 : 16} color={nilai <= 1 ? C.merah : C.teks} />
      </Tekan>
      <Animated.Text key={nilai} entering={FadeInDown.duration(160)} style={s.stepNilai}>
        {nilai}
      </Animated.Text>
      <Tekan skala={0.85} onPress={() => ubah(1)} style={[s.stepBtn, { width: d, height: d, borderRadius: d / 2, backgroundColor: C.hijau, borderColor: C.hijau }]}>
        <Ikon n="plus" size={kecil ? 14 : 16} color="#fff" />
      </Tekan>
    </View>
  );
}

export function Kosong({ ikon, judul, teks, aksi }: { ikon: NamaIkon; judul: string; teks: string; aksi?: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(200)} style={s.kosong}>
      <View style={s.kosongIkon}>
        <Ikon n={ikon} size={34} color={C.coklat} />
      </View>
      <Text style={s.kosongJudul}>{judul}</Text>
      <Text style={s.kosongTeks}>{teks}</Text>
      {aksi}
    </Animated.View>
  );
}

export function Kartu({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.kartu, style]}>{children}</View>;
}

export function Baris({ l, r, tebal, hijau }: { l: string; r: string; tebal?: boolean; hijau?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={[s.barisL, tebal && { fontWeight: '800', color: C.teks, fontSize: 16 }]}>{l}</Text>
      <Text style={[s.barisR, tebal && { fontSize: 16.5 }, hijau && { color: C.hijau }]}>{r}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  barisL: { fontSize: 14, color: C.abu2 },
  barisR: { fontSize: 14, fontWeight: '700', color: C.teks },
  bulat: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: C.garis, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: C.bg },
  badgeTeks: { color: '#fff', fontSize: 10, fontWeight: '800' },
  atas: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, backgroundColor: C.bg },
  slot: { width: 60 },
  judul: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700', color: C.teks },
  tombol: { height: 52, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  tombolTeks: { fontSize: 15.5, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.garis, alignItems: 'center', justifyContent: 'center' },
  stepNilai: { minWidth: 22, textAlign: 'center', fontSize: 15, fontWeight: '800', color: C.teks },
  kosong: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 70, gap: 8 },
  kosongIkon: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.krem, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  kosongJudul: { fontSize: 17, fontWeight: '800', color: C.teks },
  kosongTeks: { fontSize: 13.5, color: C.abu, textAlign: 'center', marginBottom: 12 },
  kartu: { backgroundColor: '#fff', borderRadius: 18, padding: 14, ...bayang },
});
