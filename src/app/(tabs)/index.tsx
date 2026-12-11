import { router } from 'expo-router';
import { ComponentRef, Fragment, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ikon, NamaIkon } from '../../components/Ikon';
import { Ilustrasi } from '../../components/Ilustrasi';
import { KartuMenu } from '../../components/KartuMenu';
import { KepalaPembeli } from '../../components/KepalaPembeli';
import { KerangkaKartuMenu } from '../../components/Kerangka';
import { useToast } from '../../components/Toast';
import { Tekan } from '../../components/ui';
import { getar } from '../../haptics';
import { mmss, rupiah } from '../../lib/format';
import { sapa, useSekarang } from '../../lib/waktu';
import { useAuth } from '../../store/auth';
import { useMenu, useMenuStore } from '../../store/menu';
import { hitungPoin, masihAktif, indeksStatus, sisaDetik, tahapDari, usePesanan } from '../../store/pesanan';
import { usePromo } from '../../store/promo';
import { judulPromo, usePromoList } from '../../store/promos';
import { useToko } from '../../store/toko';
import { levelDari, useProfil } from '../../store/profil';
import { C, bayang } from '../../theme';

const WARNA_PROMO = [
  { warna: '#2F7D32', warna2: '#4C9A3F' },
  { warna: '#8A4B24', warna2: '#B0703F' },
  { warna: '#3B2A5C', warna2: '#5C4488' },
  { warna: '#1F5F7A', warna2: '#3B86A6' },
];

function Titik({ aktif }: { aktif: boolean }) {
  const w = useSharedValue(aktif ? 20 : 7);
  useEffect(() => {
    w.value = withTiming(aktif ? 20 : 7, { duration: 220 });
  }, [aktif, w]);
  const st = useAnimatedStyle(() => ({ width: w.value, backgroundColor: aktif ? C.hijau : '#D9D5CE' }));
  return <Animated.View style={[{ height: 7, borderRadius: 4 }, st]} />;
}

function Promo({ lebar }: { lebar: number }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const [idx, setIdx] = useState(0);
  const pakai = usePromo((s) => s.pakai);
  const tampil = useToast((s) => s.tampil);
  const sentuh = useRef(false);
  const PROMO_KARTU = usePromoList()
    .slice(0, 4)
    .map((p, i) => ({
      kode: p.kode,
      judul: judulPromo(p),
      sub: `Min. belanja ${rupiah(p.min)}`,
      ...WARNA_PROMO[i % WARNA_PROMO.length],
    }));

  const jumlah = PROMO_KARTU.length;
  useEffect(() => {
    const t = setInterval(() => {
      if (sentuh.current) return;
      setIdx((i) => {
        const n = (i + 1) % Math.max(1, jumlah);
        ref.current?.scrollTo({ x: n * (lebar + 12), animated: true });
        return n;
      });
    }, 4200);
    return () => clearInterval(t);
  }, [lebar, jumlah]);

  if (PROMO_KARTU.length === 0) return null;
  return (
    <View>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={lebar + 12}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        onScrollBeginDrag={() => (sentuh.current = true)}
        onMomentumScrollEnd={(e) => {
          setIdx(Math.round(e.nativeEvent.contentOffset.x / (lebar + 12)));
          setTimeout(() => (sentuh.current = false), 5000);
        }}
      >
        {PROMO_KARTU.map((p) => (
          <Tekan
            key={p.kode}
            skala={0.98}
            onPress={() => {
              getar.selesai();
              pakai(p.kode);
              tampil(`Kode ${p.kode} siap dipakai`);
            }}
            style={[styles.promo, { width: lebar, backgroundColor: p.warna }]}
          >
            <View style={[styles.promoBulat, { backgroundColor: p.warna2, right: -30, top: -40, width: 150, height: 150 }]} />
            <View style={[styles.promoBulat, { backgroundColor: p.warna2, right: 60, bottom: -60, width: 110, height: 110, opacity: 0.6 }]} />
            <Text style={styles.promoSub}>{p.sub}</Text>
            <Text style={styles.promoJudul}>{p.judul}</Text>
            <View style={styles.kode}>
              <Ikon n="tag" size={14} color="#fff" />
              <Text style={styles.kodeTeks}>{p.kode}</Text>
              <Text style={[styles.kodeTeks, { opacity: 0.7, fontWeight: '600' }]}>· Ketuk untuk pakai</Text>
            </View>
          </Tekan>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {PROMO_KARTU.map((p, i) => (
          <Titik key={p.kode} aktif={i === idx} />
        ))}
      </View>
    </View>
  );
}

function PesananAktif() {
  const daftar = usePesanan((s) => s.daftar);
  const sekarang = useSekarang(daftar.some((o) => !o.dibatalkan));
  const o = daftar.find((x) => masihAktif(x, sekarang));
  const kedip = useSharedValue(1);
  useEffect(() => {
    kedip.value = withRepeat(withSequence(withTiming(0.3, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [kedip]);
  const st = useAnimatedStyle(() => ({ opacity: kedip.value }));
  if (!o) return null;
  const idx = indeksStatus(o, sekarang);
  const tahap = tahapDari(o);
  return (
    <Animated.View entering={FadeInDown.duration(200)} style={{ paddingHorizontal: 16 }}>
      <Tekan onPress={() => router.push(`/pesanan/${o.id}`)} style={styles.aktif}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Animated.View style={[styles.denyut, st]} />
          <Text style={styles.aktifJudul}>Pesanan {o.id}</Text>
          <Text style={styles.aktifSisa}>~{mmss(sisaDetik(o, sekarang))}</Text>
        </View>
        <View style={styles.langkah}>
          {tahap.map((t, i) => (
            <Fragment key={t}>
              {i > 0 && <View style={[styles.langkahGaris, i <= idx && { borderColor: C.hijau }]} />}
              <View style={[styles.langkahBulat, i <= idx && { backgroundColor: C.hijau }]}>
                {i <= idx && <Ikon n="check" size={13} color="#fff" w={3.2} />}
              </View>
            </Fragment>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {tahap.map((t, i) => (
            <Text key={t} style={[styles.langkahTeks, i <= idx && { color: C.hijau, fontWeight: '800' }]}>{t}</Text>
          ))}
        </View>
      </Tekan>
    </Animated.View>
  );
}

function Kategori({ ikon, label, onPress, warna }: { ikon: NamaIkon; label: string; onPress: () => void; warna: string }) {
  return (
    <Tekan onPress={onPress} style={{ alignItems: 'center', gap: 6, width: 72 }}>
      <View style={[styles.katIkon, { backgroundColor: warna }]}>
        <Ikon n={ikon} size={26} color="#3A2A1A" />
      </View>
      <Text style={styles.katLabel}>{label}</Text>
    </Tekan>
  );
}

function Banner() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withSequence(withTiming(1, { duration: 1800 }), withTiming(0, { duration: 1800 })), -1);
  }, [t]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: -t.value * 6 }, { rotate: `${-3 + t.value * 6}deg` }] }));
  return (
    <Tekan onPress={() => router.push('/racik')} skala={0.98} style={styles.racik}>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={styles.racikKecil}>Baru</Text>
        <Text style={styles.racikJudul}>Racik kopimu sendiri</Text>
        <Text style={styles.racikSub}>Pilih bahan, tuang, aduk, dan lihat gelasmu terisi.</Text>
        <View style={styles.racikTombol}>
          <Text style={styles.racikTombolTeks}>Mulai meracik</Text>
          <Ikon n="right" size={14} color={C.hijau} w={3} />
        </View>
      </View>
      <Animated.View style={st}>
        <Ilustrasi bentuk="gelas" warna="#A8754F" lebar={92} />
      </Animated.View>
    </Tekan>
  );
}

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Kartu sapaan dengan tombol bulat, seperti Beranda staf.
function Sapaan({ nama }: { nama: string }) {
  const poin = hitungPoin(usePesanan((s) => s.daftar));
  const tamu = useAuth((s) => !s.user);
  const d = new Date();
  const aksi: { ikon: NamaIkon; label: string; buka: () => void }[] = [
    { ikon: 'cup', label: 'Menu', buka: () => router.push('/menu') },
    { ikon: 'receipt', label: 'Pesanan', buka: () => router.push('/pesanan') },
    { ikon: 'heart', label: 'Favorit', buka: () => router.push(useAuth.getState().user ? '/favorit' : '/masuk') },
    { ikon: 'tag', label: 'Voucher', buka: () => router.push('/profil') },
  ];
  return (
    <View style={styles.hero}>
      <View style={styles.heroHias} />
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={styles.heroAvatar}>
          <Text style={styles.heroAvatarTeks}>{(nama || 'K').slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.heroTanggal}>{`${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`}</Text>
          <Text style={styles.heroNama} numberOfLines={1}>{sapa()}, {tamu ? 'Kak' : nama}</Text>
          {tamu ? (
            <Pressable onPress={() => router.push('/masuk')}>
              <Text style={[styles.heroTanggal, { textDecorationLine: 'underline' }]}>Masuk atau daftar untuk memesan</Text>
            </Pressable>
          ) : (
            <Text style={styles.heroTanggal}>{levelDari(poin).nama} · {poin} poin</Text>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {aksi.map((a) => (
          <Tekan key={a.label} isi skala={0.9} onPress={a.buka} style={{ alignItems: 'center', gap: 7 }}>
            <View style={styles.heroBulat}>
              <Ikon n={a.ikon} size={23} color="#fff" />
            </View>
            <Text style={styles.heroLabel}>{a.label}</Text>
          </Tekan>
        ))}
      </View>
    </View>
  );
}

export default function Beranda() {
  const { width } = useWindowDimensions();
  const nama = useProfil((s) => s.nama);
  const toko = useToko();
  const menu = useMenu();
  const menuSiap = useMenuStore((s) => s.siap);
  const lebar = Math.min(width, 480) - 32;
  const populer = menu.filter((p) => p.populer);
  const baru = menu.filter((p) => p.baru || p.rating >= 4.7).slice(0, 6);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    <KepalaPembeli judul="Beranda" sub={`Warkop Konco · ${toko.alamat}`} />
    <ScrollView contentContainerStyle={{ paddingTop: 4, paddingBottom: 28, gap: 20 }} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeInDown.duration(450)} style={{ paddingHorizontal: 16 }}>
        <Sapaan nama={nama} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80).duration(450)} style={{ paddingHorizontal: 16 }}>
        <Tekan onPress={() => router.push({ pathname: '/menu', params: { fokus: '1' } })} skala={0.98} style={styles.cari}>
          <Ikon n="search" size={19} color={C.abu} />
          <Text style={styles.cariTeks}>Cari kopi, teh, atau makanan...</Text>
        </Tekan>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(160).duration(450)}>
        <Promo lebar={lebar} />
      </Animated.View>

      <PesananAktif />

      <Animated.View entering={FadeInDown.delay(220).duration(450)} style={styles.kategori}>
        <Kategori ikon="cup" label="Kopi" warna="#EBD9C2" onPress={() => router.push({ pathname: '/menu', params: { kategori: 'kopi' } })} />
        <Kategori ikon="gift" label="Non-Kopi" warna="#DCEBD2" onPress={() => router.push({ pathname: '/menu', params: { kategori: 'nonkopi' } })} />
        <Kategori ikon="store" label="Makanan" warna="#F5DFB0" onPress={() => router.push({ pathname: '/menu', params: { kategori: 'makanan' } })} />
        <Kategori ikon="star" label="Racik" warna="#F3CFCF" onPress={() => router.push('/racik')} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(280).duration(450)} style={{ paddingHorizontal: 16 }}>
        <Banner />
      </Animated.View>

      <View style={{ gap: 12 }}>
        <View style={styles.judulBaris}>
          <Text style={styles.judulBagian}>Menu populer</Text>
          <Pressable onPress={() => router.push('/menu')}>
            <Text style={styles.lihat}>Lihat semua</Text>
          </Pressable>
        </View>
        {!menuSiap ? (
          <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, overflow: 'hidden' }}>
            {[0, 1, 2].map((i) => <KerangkaKartuMenu key={i} lebar={158} />)}
          </View>
        ) : (
        <FlatList
          horizontal
          data={populer}
          keyExtractor={(p) => p.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 6 }}
          renderItem={({ item, index }) => <KartuMenu p={item} index={index} lebar={158} />}
        />
        )}
      </View>

      <View style={{ gap: 12 }}>
        <View style={styles.judulBaris}>
          <Text style={styles.judulBagian}>Pilihan favorit pelanggan</Text>
        </View>
        {!menuSiap ? (
          <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, overflow: 'hidden' }}>
            {[0, 1, 2].map((i) => <KerangkaKartuMenu key={i} lebar={158} />)}
          </View>
        ) : (
        <FlatList
          horizontal
          data={baru}
          keyExtractor={(p) => p.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 6 }}
          renderItem={({ item, index }) => <KartuMenu p={item} index={index} lebar={158} />}
        />
        )}
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: C.hijau, borderRadius: 26, padding: 18, gap: 18, overflow: 'hidden', ...bayang },
  heroHias: { position: 'absolute', width: 190, height: 190, borderRadius: 95, right: -60, top: -80, backgroundColor: 'rgba(255,255,255,0.09)' },
  heroAvatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff', borderWidth: 3, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center' },
  heroAvatarTeks: { fontSize: 22, fontWeight: '900', color: C.hijau },
  heroTanggal: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '600' },
  heroNama: { color: '#fff', fontSize: 18, fontWeight: '900' },
  heroBulat: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  heroLabel: { color: '#fff', fontSize: 12, fontWeight: '600' },
  langkah: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, paddingHorizontal: 4 },
  langkahBulat: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  langkahGaris: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(47,125,50,0.28)' },
  langkahTeks: { fontSize: 11, color: C.abu2, fontWeight: '600' },
  cari: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 14, height: 48, borderWidth: 1, borderColor: C.garis },
  cariTeks: { color: C.abu, fontSize: 14 },
  promo: { borderRadius: 20, padding: 18, height: 128, overflow: 'hidden', justifyContent: 'flex-end', gap: 2 },
  promoBulat: { position: 'absolute', borderRadius: 100 },
  promoSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5, fontWeight: '600' },
  promoJudul: { color: '#fff', fontSize: 25, fontWeight: '900' },
  kode: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  kodeTeks: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 10 },
  aktif: { backgroundColor: C.hijauMuda, borderRadius: 18, padding: 14, gap: 6, borderWidth: 1.5, borderColor: C.hijauGaris },
  denyut: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.hijau },
  aktifJudul: { flex: 1, fontSize: 14, fontWeight: '800', color: C.teks },
  aktifSisa: { fontSize: 12.5, fontWeight: '700', color: C.hijau },
  kategori: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 8 },
  katIkon: { width: 62, height: 62, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  katLabel: { fontSize: 12.5, fontWeight: '700', color: C.teks },
  racik: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 22, padding: 18, paddingRight: 12, borderWidth: 1.5, borderColor: C.garis, ...bayang },
  racikKecil: { alignSelf: 'flex-start', backgroundColor: C.kuning, color: '#fff', fontSize: 10.5, fontWeight: '900', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden' },
  racikJudul: { fontSize: 19, fontWeight: '900', color: C.teks },
  racikSub: { fontSize: 12.5, color: C.abu2, lineHeight: 17 },
  racikTombol: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  racikTombolTeks: { color: C.hijau, fontWeight: '800', fontSize: 13.5 },
  judulBaris: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  judulBagian: { fontSize: 18, fontWeight: '800', color: C.teks },
  lihat: { fontSize: 13, fontWeight: '700', color: C.hijau },
});
