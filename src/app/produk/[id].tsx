import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Hati } from '../../components/KartuMenu';
import { Ikon } from '../../components/Ikon';
import { Ilustrasi } from '../../components/Ilustrasi';
import { useToast } from '../../components/Toast';
import { Kosong, Stepper, Tekan, Tombol, TombolBulat, TombolKeranjang } from '../../components/ui';
import { getar } from '../../haptics';
import { rupiah } from '../../lib/format';
import { TambahanMenu } from '../../components/TambahanMenu';
import { SELISIH_DINGIN, cariBahan, hargaTambahan, labelTambahan, type BahanId } from '../../data';
import { GULA, UKURAN_PRODUK, adaOpsiMinuman } from '../../menu';
import { useBahanHabis } from '../../store/bahan';
import { useMenu } from '../../store/menu';
import { useCart } from '../../store/cart';
import { C } from '../../theme';

function Pilihan({ daftar, aktif, onPilih }: { daftar: string[]; aktif: number; onPilih: (i: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      {daftar.map((d, i) => (
        <Tekan key={d} skala={0.94} onPress={() => { getar.pilih(); onPilih(i); }} style={[styles.pil, i === aktif && styles.pilAktif]}>
          <Text style={[styles.pilTeks, i === aktif && { color: C.hijau }]}>{d}</Text>
        </Tekan>
      ))}
    </View>
  );
}

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const semuaMenu = useMenu();
  const p = semuaMenu.find((x) => x.id === id);
  const { top, bottom } = useSafeAreaInsets();
  const add = useCart((s) => s.add);
  const tampil = useToast((s) => s.tampil);

  const minum = p ? adaOpsiMinuman(p) : false;
  const suhuAda = !p ? [] : p.bentuk === 'mug' ? ['Panas'] : p.bisaPanas ? ['Dingin', 'Panas'] : ['Dingin'];
  const [suhu, setSuhu] = useState(0);
  const [ukuran, setUkuran] = useState(0);
  const [gula, setGula] = useState(2);
  const [topping, setTopping] = useState<BahanId[]>([]);
  const habis = useBahanHabis((s) => s.habis);
  const [catatan, setCatatan] = useState('');
  const [jumlah, setJumlah] = useState(1);

  const melayang = useSharedValue(0);
  useEffect(() => {
    melayang.value = withRepeat(withSequence(withTiming(1, { duration: 1900 }), withTiming(0, { duration: 1900 })), -1);
  }, [melayang]);
  const besar = useSharedValue(1);
  useEffect(() => {
    besar.value = withTiming(ukuran === 1 ? 1.22 : 1, { duration: 200 });
  }, [ukuran, besar]);
  const stGambar = useAnimatedStyle(() => ({
    transform: [{ translateY: -melayang.value * 7 }, { rotate: `${-2 + melayang.value * 4}deg` }, { scale: besar.value }],
  }));

  if (!p) {
    return (
      <View style={{ flex: 1, paddingTop: top }}>
        <Kosong ikon="cup" judul="Menu tidak ditemukan" teks="Menu ini mungkin sudah tidak tersedia." aksi={<Tombol label="Kembali" onPress={() => router.back()} />} />
      </View>
    );
  }

  const panas = suhuAda[suhu] === 'Panas';
  // tambahan yang keburu habis tidak ikut dihitung
  const tambahan = topping.filter((x) => !habis.includes(x)).map(cariBahan);
  const hargaSatuan =
    p.harga +
    (minum ? UKURAN_PRODUK[ukuran].tambah : 0) -
    (panas && suhuAda.length > 1 ? SELISIH_DINGIN : 0) +
    tambahan.reduce((s, b) => s + hargaTambahan(b), 0);
  const total = hargaSatuan * jumlah;
  const bentuk = minum ? (panas ? 'mug' : p.bentuk === 'mug' ? 'mug' : 'gelas') : 'piring';

  const tambah = () => {
    add({
      produkId: p.id,
      nama: p.nama,
      harga: hargaSatuan,
      tambahan: hargaSatuan - p.harga,
      ukuran: minum ? `${UKURAN_PRODUK[ukuran].label} · ${UKURAN_PRODUK[ukuran].ml} ml` : '',
      opsi: minum ? [suhuAda[suhu], `Gula ${GULA[gula].toLowerCase()}`, ...tambahan.map(labelTambahan)] : [],
      bahan: tambahan.map((b) => b.id),
      besar: minum && ukuran === 1,
      panas: minum && panas,
      gula,
      catatan: catatan.trim(),
      jumlah,
    });
    getar.selesai();
    tampil(`${jumlah}x ${p.nama} ditambahkan`);
    if (router.canGoBack()) router.back();
    else router.replace('/menu');
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 + bottom }} keyboardShouldPersistTaps="handled">
        <View style={[styles.hero, { backgroundColor: p.warna + '38', paddingTop: top + 8 }]}>
          <View style={styles.heroAtas}>
            <TombolBulat ikon="back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <View style={styles.hatiBulat}>
                <Hati id={p.id} ukuran={20} />
              </View>
              <TombolKeranjang />
            </View>
          </View>
          <Animated.View key={bentuk} entering={FadeIn.duration(320)} exiting={FadeOut.duration(120)} style={[{ marginVertical: 14 }, stGambar]}>
            <Ilustrasi bentuk={bentuk} warna={p.warna} lebar={150} panas={panas} topping={minum ? tambahan.map((b) => b.id) : []} />
          </Animated.View>
        </View>

        <View style={styles.isi}>
          <Animated.View entering={FadeInDown.delay(80).duration(200)} style={{ gap: 6 }}>
            <Text style={styles.nama}>{p.nama}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {(p.ratingJumlah ?? 0) > 0 ? (
                <>
                  <Ikon n="star" size={15} color={C.kuning} fill={C.kuning} w={1.5} />
                  <Text style={styles.rating}>{p.rating.toFixed(1)}</Text>
                  <Text style={styles.terjual}>({p.ratingJumlah} ulasan)</Text>
                </>
              ) : (
                <Text style={styles.terjual}>Belum ada ulasan</Text>
              )}
              {(p.terjual ?? 0) > 0 && <Text style={styles.terjual}>· {p.terjual.toLocaleString('id-ID')} terjual</Text>}
            </View>
            <Text style={styles.harga}>{rupiah(p.harga)}</Text>
            <Text style={styles.deskripsi}>{p.deskripsi}</Text>
          </Animated.View>

          {minum && (
            <Animated.View entering={FadeInDown.delay(160).duration(200)} style={{ gap: 18 }}>
              {suhuAda.length > 1 && (
                <View style={styles.bagian}>
                  <Text style={styles.label}>Suhu</Text>
                  <Pilihan daftar={suhuAda.map((x) => (x === 'Panas' ? `Panas (-${rupiah(SELISIH_DINGIN)})` : x))} aktif={suhu} onPilih={setSuhu} />
                </View>
              )}
              <View style={styles.bagian}>
                <Text style={styles.label}>Ukuran</Text>
                <Pilihan daftar={UKURAN_PRODUK.map((u) => `${u.label} · ${u.ml} ml${u.tambah ? ` (+${rupiah(u.tambah)})` : ''}`)} aktif={ukuran} onPilih={setUkuran} />
              </View>
              <View style={styles.bagian}>
                <Text style={styles.label}>Level gula</Text>
                <Pilihan daftar={GULA} aktif={gula} onPilih={setGula} />
              </View>
              <TambahanMenu kopi={p.kategori === 'kopi'} dipilih={topping} habis={habis} ubah={setTopping} />
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(240).duration(200)} style={styles.bagian}>
            <Text style={styles.label}>Catatan <Text style={styles.opsional}>(opsional)</Text></Text>
            <TextInput value={catatan} onChangeText={setCatatan} placeholder="Contoh: es dipisah, jangan pakai sedotan" placeholderTextColor={C.abu} style={styles.catatan} multiline />
          </Animated.View>
        </View>
      </ScrollView>

      <View style={[styles.bawah, { paddingBottom: bottom + 12 }]}>
        <Stepper nilai={jumlah} ubah={(d) => setJumlah((j) => Math.max(1, Math.min(20, j + d)))} />
        <View style={{ flex: 1 }}>
          <Tombol label={p.habis ? 'Sedang habis' : `Tambah · ${rupiah(total)}`} onPress={tambah} disabled={!!p.habis} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingHorizontal: 16, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  heroAtas: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' },
  hatiBulat: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.garis },
  isi: { padding: 16, gap: 20 },
  nama: { fontSize: 24, fontWeight: '900', color: C.teks },
  rating: { fontSize: 14, fontWeight: '800', color: C.teks },
  terjual: { fontSize: 13, color: C.abu },
  harga: { fontSize: 20, fontWeight: '900', color: C.hijau, marginTop: 2 },
  deskripsi: { fontSize: 14, color: C.abu2, lineHeight: 21, marginTop: 4 },
  bagian: { gap: 10 },
  label: { fontSize: 15, fontWeight: '800', color: C.teks },
  opsional: { fontWeight: '500', color: C.abu, fontSize: 12.5 },
  pil: { borderRadius: 14, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  pilAktif: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  pilTeks: { fontSize: 13.5, fontWeight: '700', color: C.abu2 },
  catatan: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.garis, padding: 12, minHeight: 64, fontSize: 14, color: C.teks, textAlignVertical: 'top', outlineStyle: 'none' } as never,
  bawah: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.garis },
});
