import { ComponentRef, Fragment, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOutUp,
  cancelAnimation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GelasKopi } from '../../components/Gelas';
import { BAHAN, SELISIH_DINGIN, UKURAN, cariBahan, namaMinuman, penuhJenis, pesanBatas, rupiah, type Bahan } from '../../data';
import { useBahanHabis } from '../../store/bahan';
import { useCart } from '../../store/cart';
import { useGelas } from './useGelas';

const HIJAU = '#2F7D32';
const HIJAU_MUDA = '#E3F3DB';
const HIJAU_GARIS = '#5BA84C';

function IkonKembali() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M15 5 L8 12 L15 19" stroke="#1B1B1B" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function IkonKeranjang() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 8 H19 L18 20 H6 Z"
        stroke="#1B1B1B"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M9 8 V6.5 A3 3 0 0 1 15 6.5 V8" stroke="#1B1B1B" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function Centang() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12.5 L10 17.5 L19 7" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function TombolIkon({
  children,
  onPress,
  badge,
  bump,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  badge?: number;
  bump?: ReturnType<typeof useSharedValue<number>>;
}) {
  const tekan = useSharedValue(1);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: tekan.value * (bump ? bump.value : 1) }],
  }));
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => (tekan.value = withTiming(0.88, { duration: 90 }))}
      onPressOut={() => (tekan.value = withSpring(1, { damping: 10, stiffness: 260 }))}
    >
      <Animated.View style={[styles.tombolIkon, style]}>
        {children}
        {!!badge && (
          <View style={styles.badge}>
            <Text style={styles.badgeTeks}>{badge}</Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const WARNA_PERCIK = ['#2F7D32', '#F2B33D', '#C77F2A', '#5BA84C'];

function Percik({ i, ledak }: { i: number; ledak: ReturnType<typeof useSharedValue<number>> }) {
  const style = useAnimatedStyle(() => {
    const p = ledak.value;
    const a = (i / 10) * Math.PI * 2;
    return {
      opacity: p > 0 && p < 1 ? 1 - p : 0,
      transform: [{ translateX: Math.cos(a) * 34 * p }, { translateY: Math.sin(a) * 34 * p }, { scale: 1 - p * 0.5 }],
    };
  });
  return <Animated.View style={[styles.percik, { backgroundColor: WARNA_PERCIK[i % 4] }, style]} />;
}

function Ledakan({ ledak }: { ledak: ReturnType<typeof useSharedValue<number>> }) {
  const cincin = useAnimatedStyle(() => ({
    opacity: ledak.value > 0 && ledak.value < 1 ? 1 - ledak.value : 0,
    transform: [{ scale: 0.7 + ledak.value * 1.1 }],
  }));
  const satu = useAnimatedStyle(() => ({
    opacity: ledak.value > 0 && ledak.value < 1 ? Math.min(1, (1 - ledak.value) * 2.5) : 0,
    transform: [{ translateY: 16 + ledak.value * 22 }],
  }));
  return (
    <View style={styles.ledakan} pointerEvents="none">
      <Animated.View style={[styles.cincin, cincin]} />
      {Array.from({ length: 10 }, (_, i) => (
        <Percik key={i} i={i} ledak={ledak} />
      ))}
      <Animated.Text style={[styles.tambahSatu, satu]}>+1</Animated.Text>
    </View>
  );
}

function KartuBahan({
  bahan,
  aktif,
  onPress,
  blocked,
  index,
  kunci,
  jeda,
  kecil,
  habis,
}: {
  bahan: Bahan;
  aktif: boolean;
  onPress: () => void;
  blocked: boolean;
  index: number;
  kunci: boolean;
  jeda: number;
  kecil?: boolean;
  habis?: boolean;
}) {
  const a = useSharedValue(0);
  const tekan = useSharedValue(1);
  const centang = useSharedValue(0);
  const geser = useSharedValue(0);

  useEffect(() => {
    a.value = withTiming(aktif ? 1 : 0, { duration: 220 });
    centang.value = aktif ? withSpring(1, { damping: 7, stiffness: 240 }) : withTiming(0, { duration: 120 });
  }, [aktif, a, centang]);

  const kartu = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(a.value, [0, 1], ['#FFFFFF', HIJAU_MUDA]),
    borderColor: interpolateColor(a.value, [0, 1], ['#E6E3DD', HIJAU_GARIS]),
    transform: [{ translateX: geser.value }, { scale: tekan.value }],
  }));
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: 1 + a.value * 0.18 }] }));
  const tanda = useAnimatedStyle(() => ({
    opacity: Math.min(1, centang.value * 1.5),
    transform: [{ scale: centang.value }],
  }));

  return (
    <Animated.View style={{ flex: 1 }} entering={FadeInDown.delay(jeda + Math.min(index, 9) * 50).springify().damping(13)}>
    <Pressable
      onPress={() => {
        if (blocked || kunci || (habis && !aktif)) {
          geser.value = withSequence(
            withTiming(-7, { duration: 50 }),
            withTiming(7, { duration: 90 }),
            withTiming(-4, { duration: 80 }),
            withTiming(0, { duration: 60 }),
          );
        }
        onPress();
      }}
      onPressIn={() => (tekan.value = withTiming(0.95, { duration: 90 }))}
      onPressOut={() => (tekan.value = withSpring(1, { damping: 8, stiffness: 260 }))}
    >
      <Animated.View style={[styles.kartu, kecil && styles.kartuKecil, kartu]}>
        {/* diredupkan lewat isi, bukan kartunya, supaya warna latar animasinya tetap */}
        <Animated.View style={[styles.titik, { backgroundColor: bahan.warna }, dot]} />
        <View style={[kecil ? styles.isiKecil : { flex: 1 }, { opacity: kunci || habis ? 0.45 : 1 }]}>
          <Text style={[styles.kartuNama, kecil && styles.namaKecil]} numberOfLines={kecil ? 2 : 1}>{bahan.label}</Text>
          <Text style={[styles.kartuSub, kecil && styles.subKecil]} numberOfLines={1}>
            {habis ? 'Habis' : kunci ? 'Tuang dulu' : kecil ? `+${bahan.harga / 1000}rb` : `+${rupiah(bahan.harga)}`}
          </Text>
        </View>
        <Animated.View style={[styles.centang, kecil && styles.centangKecil, tanda]}>
          <Centang />
        </Animated.View>
      </Animated.View>
    </Pressable>
    </Animated.View>
  );
}

function TombolUtama({
  mode,
  sedangAduk,
  sibuk,
  harga,
  kosong,
  onAduk,
  onTambah,
}: {
  mode: number;
  sedangAduk: boolean;
  sibuk: boolean;
  harga: number;
  kosong: boolean;
  onAduk: () => void;
  onTambah: () => void;
}) {
  const m = useSharedValue(0);
  const tekan = useSharedValue(1);
  const napas = useSharedValue(1);
  const kilau = useSharedValue(0);
  const lebar = useSharedValue(320);
  useEffect(() => {
    m.value = withTiming(mode, { duration: 260 });
    if (mode === 2) {
      napas.value = withRepeat(
        withSequence(withTiming(1.014, { duration: 950 }), withTiming(1, { duration: 950 })),
        -1,
      );
      kilau.value = withRepeat(
        withSequence(withDelay(700, withTiming(1, { duration: 750 })), withTiming(0, { duration: 0 })),
        -1,
      );
    } else {
      cancelAnimation(napas);
      cancelAnimation(kilau);
      napas.value = withTiming(1, { duration: 200 });
      kilau.value = 0;
    }
  }, [mode, m, napas, kilau]);

  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(m.value, [0, 1, 2], ['#EAE8E4', '#FFFFFF', HIJAU]),
    borderColor: interpolateColor(m.value, [0, 1, 2], ['#EAE8E4', HIJAU, HIJAU]),
    transform: [{ scale: tekan.value * napas.value }],
  }));
  const sapu = useAnimatedStyle(() => ({
    opacity: mode === 2 ? 1 : 0,
    transform: [{ translateX: interpolate(kilau.value, [0, 1], [-90, lebar.value + 30]) }, { skewX: '-20deg' }],
  }));
  const teksStyle = useAnimatedStyle(() => ({
    color: interpolateColor(m.value, [0, 1, 2], ['#B3AFA8', HIJAU, '#FFFFFF']),
  }));

  const label =
    mode === 0
      ? kosong
        ? 'Pilih bahan dulu'
        : 'Pilih isian dulu'
      : sedangAduk
        ? 'Mengaduk...'
        : mode === 1
          ? 'Aduk dulu 🥄'
          : `Tambah ke Keranjang · ${rupiah(harga)}`;
  const nonaktif = mode === 0 || sedangAduk || sibuk;

  return (
    <Pressable
      disabled={nonaktif}
      onPress={mode === 1 ? onAduk : onTambah}
      onPressIn={() => (tekan.value = withTiming(0.96, { duration: 90 }))}
      onPressOut={() => (tekan.value = withSpring(1, { damping: 8, stiffness: 260 }))}
    >
      <Animated.View
        style={[styles.tombol, style]}
        onLayout={(e) => (lebar.value = e.nativeEvent.layout.width)}
      >
        <Animated.Text
          key={label}
          entering={FadeInDown.duration(220)}
          exiting={FadeOutUp.duration(140)}
          style={[styles.tombolTeks, teksStyle]}
        >
          {label}
        </Animated.Text>
        <Animated.View style={[styles.sapu, sapu]} pointerEvents="none">
          <Svg width={60} height={60}>
            <Defs>
              <LinearGradient id="kilau" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#fff" stopOpacity={0} />
                <Stop offset="0.5" stopColor="#fff" stopOpacity={0.38} />
                <Stop offset="1" stopColor="#fff" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={60} height={60} fill="url(#kilau)" />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

function Toast({ pesan, info }: { pesan: string; info?: boolean }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={styles.toast}
      entering={FadeInUp.springify().damping(13)}
      exiting={FadeOutUp.duration(220)}
    >
      <View style={styles.toastIkon}>
        {info ? <Text style={styles.toastInfo}>!</Text> : <Centang />}
      </View>
      <Text style={styles.toastTeks} numberOfLines={1}>
        {pesan}
      </Text>
    </Animated.View>
  );
}

function ChipUkuran({ ukuran, onPress }: { ukuran: number; onPress: () => void }) {
  const tekan = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: tekan.value }] }));
  const label = `${UKURAN[ukuran].label} · ${UKURAN[ukuran].ml} ml`;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => (tekan.value = withTiming(0.92, { duration: 80 }))}
      onPressOut={() => (tekan.value = withSpring(1, { damping: 7, stiffness: 260 }))}
    >
      <Animated.View style={[styles.chip, style]}>
        <Animated.Text key={label} entering={FadeIn.duration(220)} style={styles.chipTeks} numberOfLines={1}>
          {label}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

export default function RacikKopiScreen() {
  const g = useGelas();
  const items = useCart((s) => s.items);
  const jumlah = items.reduce((n, i) => n + i.jumlah, 0);
  const [toast, setToast] = useState<string | null>(null);
  const jumlahLama = useRef(jumlah);
  // angka di tombol keranjang baru naik saat gelasnya sampai
  const [angka, setAngka] = useState(jumlah);
  const hargaKirim = useRef(0);
  const [fit, setFit] = useState(1);
  const bahanHabis = useBahanHabis((s) => s.habis);
  const [tab, setTab] = useState<Bahan['jenis']>('isian');
  const [pernahGanti, setPernahGanti] = useState(false);
  const [petunjuk, setPetunjuk] = useState<string | null>(null);
  const panggung = useRef<ComponentRef<typeof View>>(null);
  const keranjang = useRef<ComponentRef<typeof View>>(null);
  const daftarBahan = BAHAN.filter((b) => b.jenis === tab);
  const kelompok = Array.from(new Set(daftarBahan.map((b) => b.grup)));

  useEffect(() => {
    if (!petunjuk) return;
    const t = setTimeout(() => setPetunjuk(null), 1800);
    return () => clearTimeout(t);
  }, [petunjuk]);

  // ukur posisi tombol keranjang dari tengah panggung supaya gelas mendarat tepat di sana
  const kirimKeKeranjang = () => {
    hargaKirim.current = g.hargaTampil;
    if (!panggung.current || !keranjang.current) return g.tambah();
    panggung.current.measureInWindow((px, py, pw, ph) => {
      keranjang.current?.measureInWindow((kx, ky, kw, kh) => {
        g.tambah({ x: kx + kw / 2 - (px + pw / 2), y: ky + kh / 2 - (py + ph / 2) });
      });
    });
  };

  useEffect(() => {
    if (jumlah > jumlahLama.current) {
      // racikan yang sama digabung di keranjang, jadi item terakhir belum tentu yang baru ditambahkan
      const harga = hargaKirim.current || items[items.length - 1].harga;
      const t0 = setTimeout(() => setAngka(jumlah), 1180);
      const t1 = setTimeout(() => setToast(`Masuk keranjang · ${rupiah(harga)}`), 1250);
      const t2 = setTimeout(() => setToast(null), 3200);
      jumlahLama.current = jumlah;
      return () => {
        clearTimeout(t0);
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
    jumlahLama.current = jumlah;
    setAngka(jumlah);
  }, [jumlah, items]);

  const hargaStyle = useAnimatedStyle(() => ({
    color: interpolateColor(g.sv.hargaPulse.value, [1, 1.16], ['#1B1B1B', HIJAU]),
    transform: [{ scale: g.sv.hargaPulse.value }],
  }));
  const nama = g.dipilih.length ? namaMinuman(g.dipilih, g.panas) : 'Racik sendiri';

  return (
    <SafeAreaView style={styles.layar}>
      <Animated.View style={styles.header} entering={FadeInDown.duration(450)}>
        <TombolIkon onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <IkonKembali />
        </TombolIkon>
        <Text style={styles.judul}>Racik Minumanmu</Text>
        <View ref={keranjang} collapsable={false}>
          <TombolIkon onPress={() => router.push('/keranjang')} badge={angka} bump={g.sv.bump}>
            <IkonKeranjang />
          </TombolIkon>
          <Ledakan ledak={g.sv.ledak} />
        </View>
      </Animated.View>
      {toast && <Toast pesan={toast} />}
      {petunjuk && <Toast pesan={petunjuk} info />}

      <View
        ref={panggung}
        collapsable={false}
        style={styles.panggung}
        onLayout={(e) => setFit(Math.max(0.5, Math.min(1, (e.nativeEvent.layout.height - 16) / 360)))}
      >
        <GelasKopi g={g} fit={fit} />
      </View>

      <View style={styles.bawah}>
        <Animated.View style={styles.produk} entering={FadeIn.delay(300).duration(400)}>
          <View style={styles.avatar}>
            <Svg width={14} height={14}>
              <Circle cx={7} cy={7} r={7} fill="#E8D5C0" />
              <Circle cx={7} cy={7} r={4} fill="#7B4A2A" />
            </Svg>
          </View>
          <View style={{ flex: 1, height: 18, justifyContent: 'center' }}>
            <Animated.Text
              key={nama}
              entering={FadeInDown.duration(220)}
              exiting={FadeOutUp.duration(120)}
              style={[styles.produkNama, { position: 'absolute' }]}
              numberOfLines={1}
            >
              {nama}
            </Animated.Text>
          </View>
          <ChipUkuran ukuran={g.ukuran} onPress={g.pilihUkuran} />
        </Animated.View>

        <View style={styles.seg}>
          {(['isian', 'manis', 'topping'] as const).map((t) => {
            const n = g.dipilih.filter((id) => cariBahan(id).jenis === t).length;
            return (
              <Pressable
                key={t}
                style={[styles.segTab, tab === t && styles.segAktif]}
                onPress={() => {
                  setTab(t);
                  setPernahGanti(true);
                }}
              >
                <Text style={[styles.segTeks, tab === t && { color: '#1B1B1B' }]}>
                  {t === 'isian' ? 'Isian' : t === 'manis' ? 'Pemanis' : 'Topping'}
                  {n > 0 ? ` (${n})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* tinggi tetap supaya gelas tidak berubah ukuran saat tab diganti; daftarnya digulir */}
        <ScrollView key={tab} style={styles.grid} contentContainerStyle={styles.gridIsi} nestedScrollEnabled>
          {kelompok.map((grup, k) => {
            const isi = daftarBahan.filter((b) => b.grup === grup);
            return (
              <Fragment key={grup}>
                <Text style={styles.grupTeks}>{grup}</Text>
                {Array.from({ length: Math.ceil(isi.length / 5) }, (_, r) => {
                  const baris = isi.slice(r * 5, r * 5 + 5);
                  return (
                    <View key={r} style={styles.gridBaris}>
                      {baris.map((b, c) => (
                        <KartuBahan
                          key={b.id}
                          index={k * 5 + r * 5 + c}
                          jeda={pernahGanti ? 0 : 420}
                          kecil
                          bahan={b}
                          kunci={!!b.perluCairan && !g.berisi}
                          aktif={g.dipilih.includes(b.id)}
                          habis={bahanHabis.includes(b.id)}
                          blocked={g.sibuk || g.sedangAduk}
                          onPress={() => {
                            const baruDipilih = !g.dipilih.includes(b.id);
                            // yang sudah terpilih tetap boleh dilepas
                            if (baruDipilih && bahanHabis.includes(b.id)) return setPetunjuk(`${b.label} sedang habis`);
                            if (baruDipilih && penuhJenis(g.dipilih, b.id)) return setPetunjuk(pesanBatas(b.id));
                            if (!g.pilih(b.id)) setPetunjuk('Pilih isian dulu');
                            else if (b.jenis === 'manis' && baruDipilih && !g.berisi) setPetunjuk('Pemanis hanya di dasar. Pilih isian juga');
                          }}
                        />
                      ))}
                      {Array.from({ length: 5 - baris.length }, (_, x) => (
                        <View key={`kosong-${x}`} style={{ flex: 1 }} />
                      ))}
                    </View>
                  );
                })}
              </Fragment>
            );
          })}
        </ScrollView>

        <Animated.View style={styles.hargaBaris} entering={FadeIn.delay(780).duration(400)}>
          <View style={styles.suhu}>
            {[false, true].map((hangat) => (
              <Pressable key={String(hangat)} style={[styles.suhuTab, g.panas === hangat && styles.segAktif]} onPress={() => g.pilihSuhu(hangat)}>
                <Text style={[styles.segTeks, g.panas === hangat && { color: hangat ? '#B4531C' : '#1B6A9C' }]}>
                  {hangat ? 'Panas' : `Dingin +${SELISIH_DINGIN / 1000}rb`}
                </Text>
              </Pressable>
            ))}
          </View>
          <Animated.Text style={[styles.hargaNilai, hargaStyle]}>{rupiah(g.hargaTampil)}</Animated.Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(860).springify().damping(13)}>
          <TombolUtama
            mode={g.mode}
            sedangAduk={g.sedangAduk}
            sibuk={g.sibuk}
            harga={g.hargaTampil}
            kosong={g.dipilih.length === 0}
            onAduk={g.mulaiAduk}
            onTambah={kirimKeKeranjang}
          />
        </Animated.View>
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  layar: { flex: 1, backgroundColor: '#FBF8F2', },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  judul: { fontSize: 18, fontWeight: '700', color: '#1B1B1B' },
  tombolIkon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E3DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: HIJAU,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FBF8F2',
  },
  badgeTeks: { color: '#fff', fontSize: 10, fontWeight: '800' },
  panggung: { flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 180 },
  bawah: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  produk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E6E3DD',
  },
  produkNama: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#4A453E' },
  chip: {
    minWidth: 128,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D9D5CE',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#fff',
  },
  chipTeks: { fontSize: 12, fontWeight: '700', color: '#2A2824', textAlign: 'center' },
  toastInfo: { color: '#fff', fontSize: 13, fontWeight: '900' },
  seg: { flexDirection: 'row', backgroundColor: '#EFEBE3', borderRadius: 14, padding: 3 },
  segTab: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 11 },
  segAktif: { backgroundColor: '#fff' },
  segTeks: { fontSize: 13, fontWeight: '800', color: '#8A857D' },
  ledakan: { position: 'absolute', left: 19, top: 19, width: 0, height: 0, zIndex: 20 },
  cincin: { position: 'absolute', left: -21, top: -21, width: 42, height: 42, borderRadius: 21, borderWidth: 3, borderColor: HIJAU_GARIS },
  percik: { position: 'absolute', left: -3.5, top: -3.5, width: 7, height: 7, borderRadius: 4 },
  tambahSatu: { position: 'absolute', left: -14, top: -8, width: 28, textAlign: 'center', fontSize: 15, fontWeight: '900', color: HIJAU },
  // sedikit lebih tinggi dari dua baris supaya kelompok berikutnya mengintip (tanda bisa digulir)
  grid: { height: 192, flexGrow: 0 },
  gridIsi: { gap: 7, paddingBottom: 4 },
  grupTeks: { fontSize: 11.5, fontWeight: '800', color: '#8A857D', marginBottom: -2 },
  gridBaris: { flexDirection: 'row', gap: 7, height: 70 },
  kartuKecil: { flexDirection: 'column', justifyContent: 'flex-start', gap: 3, paddingHorizontal: 2, paddingVertical: 0, paddingTop: 5, height: 70 },
  isiKecil: { alignSelf: 'stretch', alignItems: 'center' },
  namaKecil: { fontSize: 10.5, lineHeight: 12, textAlign: 'center' },
  subKecil: { fontSize: 9.5, lineHeight: 12, marginTop: 0 },
  centangKecil: { position: 'absolute', top: 2, right: 2, width: 17, height: 17 },
  suhu: { flexDirection: 'row', backgroundColor: '#EFEBE3', borderRadius: 12, padding: 3 },
  suhuTab: { paddingHorizontal: 13, paddingVertical: 5, borderRadius: 9 },
  kartu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  titik: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  kartuNama: { fontSize: 14, fontWeight: '700', color: '#1B1B1B' },
  kartuSub: { fontSize: 11.5, color: '#8A857D', marginTop: 1 },
  centang: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: HIJAU,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hargaBaris: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
    marginTop: 2,
  },
  hargaNilai: { fontSize: 17, fontWeight: '800', color: '#1B1B1B' },
  tombol: {
    height: 50,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tombolTeks: { fontSize: 15.5, fontWeight: '700', position: 'absolute' },
  sapu: { position: 'absolute', top: -5, left: 0, width: 60, height: 60 },
  toast: {
    position: 'absolute',
    top: 64,
    alignSelf: 'center',
    maxWidth: '86%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1F2A1E',
    borderRadius: 22,
    paddingVertical: 10,
    paddingHorizontal: 14,
    zIndex: 10,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  toastIkon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: HIJAU_GARIS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastTeks: { color: '#fff', fontWeight: '600', fontSize: 13 },
  latar: { flex: 1, backgroundColor: 'rgba(20,16,10,0.35)' },
  lembar: {
    backgroundColor: '#FBF8F2',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingBottom: 28,
    gap: 12,
  },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D9D5CE' },
  lembarJudul: { fontSize: 18, fontWeight: '800', color: '#1B1B1B' },
  kosong: { color: '#8A857D', paddingVertical: 14 },
  baris: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEEAE3' },
  hapus: { color: '#B3402E', fontWeight: '700', fontSize: 12.5 },
  totalBaris: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tombolKecil: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tombolKecilTeks: { fontWeight: '700', fontSize: 14.5 },
});
