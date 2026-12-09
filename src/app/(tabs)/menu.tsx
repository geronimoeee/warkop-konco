import { useLocalSearchParams } from 'expo-router';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ikon } from '../../components/Ikon';
import { KartuMenu } from '../../components/KartuMenu';
import { KerangkaKartuMenu } from '../../components/Kerangka';
import { Kosong } from '../../components/ui';
import { KepalaPembeli } from '../../components/KepalaPembeli';
import { KATEGORI, type Kategori } from '../../menu';
import { useMenu, useMenuStore } from '../../store/menu';
import { C } from '../../theme';

const URUT = [
  { id: 'laris', label: 'Terlaris' },
  { id: 'murah', label: 'Termurah' },
  { id: 'rating', label: 'Rating' },
] as const;

export default function Menu() {
  const semua = useMenu();
  const menuSiap = useMenuStore((s) => s.siap);
  const params = useLocalSearchParams<{ kategori?: string; fokus?: string }>();
  const [kat, setKat] = useState<Kategori | 'semua'>('semua');
  const [q, setQ] = useState('');
  const [urut, setUrut] = useState<(typeof URUT)[number]['id']>('laris');
  const [lebarTab, setLebarTab] = useState(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const x = useSharedValue(0);

  useEffect(() => {
    const k = params.kategori as Kategori | undefined;
    if (k && KATEGORI.some((t) => t.id === k)) setKat(k);
    if (params.fokus) setTimeout(() => input.current?.focus(), 350);
  }, [params.kategori, params.fokus]);

  useEffect(() => {
    const i = KATEGORI.findIndex((t) => t.id === kat);
    x.value = withTiming(i * lebarTab, { duration: 200 });
  }, [kat, lebarTab, x]);
  const garis = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const data = useMemo(() => {
    const kata = q.trim().toLowerCase();
    let d = semua.filter((p) => (kat === 'semua' || p.kategori === kat) && (!kata || p.nama.toLowerCase().includes(kata)));
    d = [...d].sort((a, b) => (urut === 'murah' ? a.harga - b.harga : urut === 'rating' ? b.rating - a.rating : b.terjual - a.terjual));
    return d;
  }, [semua, kat, q, urut]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaPembeli judul="Menu" />
      <View style={styles.atas}>
        <View style={styles.cari}>
          <Ikon n="search" size={19} color={C.abu} />
          <TextInput ref={input} value={q} onChangeText={setQ} placeholder="Cari menu..." placeholderTextColor={C.abu} style={styles.input} />
          {q.length > 0 && (
            <Pressable onPress={() => setQ('')} hitSlop={8}>
              <Animated.View entering={FadeIn.duration(150)} style={styles.hapus}>
                <Ikon n="x" size={12} color="#fff" w={3} />
              </Animated.View>
            </Pressable>
          )}
        </View>
        <View style={styles.tabs} onLayout={(e) => setLebarTab(e.nativeEvent.layout.width / KATEGORI.length)}>
          {KATEGORI.map((t) => (
            <Pressable key={t.id} style={styles.tab} onPress={() => setKat(t.id)}>
              <Text style={[styles.tabTeks, kat === t.id && { color: C.hijau }]}>{t.label}</Text>
            </Pressable>
          ))}
          <Animated.View style={[styles.garis, { width: lebarTab }, garis]}>
            <View style={styles.garisIsi} />
          </Animated.View>
        </View>
      </View>

      {!menuSiap ? (
        <View style={{ padding: 16, gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              <KerangkaKartuMenu />
              <KerangkaKartuMenu />
            </View>
          ))}
        </View>
      ) : (
      <FlatList
        key={`${kat}-${urut}-${q}`}
        data={data}
        numColumns={2}
        keyExtractor={(p) => p.id}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 30 }}
        ListHeaderComponent={
          <View style={styles.urutBaris}>
            <Text style={styles.jumlah}>{data.length} menu</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {URUT.map((u) => (
                <Pressable key={u.id} onPress={() => setUrut(u.id)} style={[styles.chip, urut === u.id && styles.chipAktif]}>
                  <Text style={[styles.chipTeks, urut === u.id && { color: '#fff' }]}>{u.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={<Kosong ikon="search" judul="Menu tidak ditemukan" teks={`Tidak ada hasil untuk "${q}". Coba kata lain.`} />}
        renderItem={({ item, index }) => <KartuMenu p={item} index={index} />}
        keyboardShouldPersistTaps="handled"
      />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  atas: { backgroundColor: C.bg, paddingHorizontal: 16, gap: 12, borderBottomWidth: 1, borderBottomColor: C.garis },
  judul: { flex: 1, fontSize: 24, fontWeight: '900', color: C.teks },
  cari: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 14, height: 46, borderWidth: 1, borderColor: C.garis },
  input: { flex: 1, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
  hapus: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.abu, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', position: 'relative' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  tabTeks: { fontSize: 14, fontWeight: '700', color: C.abu },
  garis: { position: 'absolute', bottom: 0, left: 0, height: 3, alignItems: 'center' },
  garisIsi: { width: '50%', height: 3, borderRadius: 2, backgroundColor: C.hijau },
  urutBaris: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  jumlah: { fontSize: 13, color: C.abu, fontWeight: '600' },
  chip: { borderRadius: 14, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 11, paddingVertical: 6 },
  chipAktif: { backgroundColor: C.hijau, borderColor: C.hijau },
  chipTeks: { fontSize: 12, fontWeight: '700', color: C.abu2 },
});
