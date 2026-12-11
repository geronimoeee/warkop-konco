import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ikon } from '../../components/Ikon';
import { Ilustrasi } from '../../components/Ilustrasi';
import { useToast } from '../../components/Toast';
import { Atas, Baris, Kartu, Kosong, Tekan, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { jam, mmss, rupiah, tanggal } from '../../lib/format';
import { GalatApi, bukaTautan, panggilApi } from '../../lib/api';
import { useSekarang } from '../../lib/waktu';
import { useCart } from '../../store/cart';
import { batalkan as batal, indeksStatus, menungguBayar, perluKonfirmasi, sisaDetik, tahapDari, usePesanan } from '../../store/pesanan';
import { kirimUlasan } from '../../store/ulasan';
import { C } from '../../theme';

const WARNA_KONFETI = ['#2F7D32', '#F2B33D', '#B3402E', '#6F4A2F', '#5BA84C', '#E0446B'];

function Potong({ x, d, w, r, s }: { x: number; d: number; w: string; r: number; s: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(d, withTiming(1, { duration: 2200 }));
  }, [d, t]);
  const st = useAnimatedStyle(() => ({
    opacity: t.value < 0.75 ? 1 : (1 - t.value) * 4,
    transform: [{ translateY: -20 + t.value * 520 }, { translateX: Math.sin(t.value * 9 + r) * 22 }, { rotate: `${r + t.value * 540}deg` }],
  }));
  return (
    <Animated.View
      style={[{ position: 'absolute', top: 0, left: `${x * 100}%`, width: s, height: s * 1.6, borderRadius: 2, backgroundColor: w }, st]}
    />
  );
}

function Konfeti() {
  const bagian = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        x: ((i * 53) % 100) / 100,
        d: (i % 6) * 90,
        w: WARNA_KONFETI[i % 6],
        r: (i * 47) % 360,
        s: 6 + (i % 3) * 3,
      })),
    [],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bagian.map((b, i) => (
        <Potong key={i} {...b} />
      ))}
    </View>
  );
}

function Langkah({ judul, sub, status, akhir }: { judul: string; sub: string; status: 'selesai' | 'jalan' | 'nanti'; akhir: boolean }) {
  const p = useSharedValue(0);
  const g = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(status === 'nanti' ? 0 : 1, { duration: 450 });
    g.value = withTiming(status === 'selesai' ? 1 : 0, { duration: 600 });
  }, [status, p, g]);
  const bulat = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], ['#EFEBE3', C.hijau]),
    transform: [{ scale: status === 'jalan' ? 1.08 : 1 }],
  }));
  const garis = useAnimatedStyle(() => ({ height: `${g.value * 100}%` as never }));
  return (
    <View style={{ flexDirection: 'row', gap: 14, minHeight: 58 }}>
      <View style={{ alignItems: 'center' }}>
        <Animated.View style={[styles.langkahBulat, bulat]}>{status !== 'nanti' && <Ikon n="check" size={15} color="#fff" w={3.2} />}</Animated.View>
        {!akhir && (
          <View style={styles.garisLatar}>
            <Animated.View style={[styles.garisIsi, garis]} />
          </View>
        )}
      </View>
      <View style={{ flex: 1, paddingBottom: 14 }}>
        <Text style={[styles.langkahJudul, status === 'nanti' && { color: C.abu }]}>{judul}</Text>
        <Text style={styles.langkahSub}>{sub}</Text>
      </View>
    </View>
  );
}

function Info({ ikon, l, r }: { ikon: 'store' | 'bike' | 'clock' | 'wallet' | 'edit' | 'cup'; l: string; r: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={styles.infoIkon}>
        <Ikon n={ikon} size={17} color={C.coklat} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoL}>{l}</Text>
        <Text style={styles.infoR}>{r}</Text>
      </View>
    </View>
  );
}

const SUB_AMBIL = ['Kedai menerima pesananmu', 'Barista sedang meracik', 'Pesananmu siap, ambil di kasir', 'Selamat menikmati'];
const SUB_ANTAR = ['Kedai menerima pesananmu', 'Barista sedang meracik', 'Kurir menuju alamatmu', 'Pesanan sudah sampai'];
const SUB_MEJA = ['Kedai menerima pesananmu', 'Barista sedang meracik', 'Pesananmu diantar ke mejamu', 'Selamat menikmati'];
const BAYAR_LABEL = { qris: 'QRIS', ewallet: 'E-Wallet', transfer: 'Transfer Bank', online: 'Bayar online', tunai: 'Tunai' };

export default function DetailPesanan() {
  const { id, baru } = useLocalSearchParams<{ id: string; baru?: string }>();
  const { bottom } = useSafeAreaInsets();
  const o = usePesanan((s) => s.daftar.find((x) => x.id === id));
  const add = useCart((s) => s.add);
  const tampil = useToast((s) => s.tampil);
  const sekarang = useSekarang(true);
  const [yakin, setYakin] = useState(false);
  const [sukses, setSukses] = useState(!!baru);

  const centang = useSharedValue(0);
  useEffect(() => {
    if (!baru) return;
    centang.value = withDelay(150, withTiming(1, { duration: 200 }));
    const t = setTimeout(() => setSukses(false), 3600);
    return () => clearTimeout(t);
  }, [baru, centang]);
  const stCentang = useAnimatedStyle(() => ({ transform: [{ scale: centang.value }] }));

  // Pesanan bayar online yang belum lunas: minta server membaca status dari Midtrans, sebagai
  // cadangan kalau pemberitahuan dari Midtrans terlambat. Lunasnya sendiri datang lewat Firestore.
  const perluCek = !!o && menungguBayar(o);
  useEffect(() => {
    if (!perluCek || !id) return;
    const cek = () => panggilApi('/api/cek-bayar', { id }).catch(() => undefined);
    cek();
    const t = setInterval(cek, 8000);
    return () => clearInterval(t);
  }, [perluCek, id]);

  if (!o) {
    return (
      <View style={{ flex: 1 }}>
        <Atas judul="Pesanan" />
        <Kosong
          ikon="receipt"
          judul="Pesanan tidak ditemukan"
          teks="Pesanan ini sudah dihapus."
          aksi={<Tombol label="Kembali" onPress={() => router.replace('/pesanan')} />}
        />
      </View>
    );
  }

  const idx = indeksStatus(o, sekarang);
  const tahap = tahapDari(o);
  const subDasar = o.metode === 'ambil' ? SUB_AMBIL : o.metode === 'meja' ? SUB_MEJA : SUB_ANTAR;
  const tunggu = o.metode === 'antar' ? 'Staf akan meneleponmu untuk konfirmasi' : 'Waiter akan mengecek mejamu dulu';
  const sub = perluKonfirmasi(o) ? [tunggu, ...subDasar.slice(1)] : subDasar;
  const selesai = !o.dibatalkan && idx === 3;
  const aktif = !o.dibatalkan && idx < 3;

  const pesanLagi = () => {
    o.items.forEach((i) =>
      add({ produkId: i.produkId, nama: i.nama, harga: i.harga, ukuran: i.ukuran, opsi: i.opsi, catatan: i.catatan, tambahan: i.tambahan, bahan: i.bahan, besar: i.besar, panas: i.panas, gula: i.gula, jumlah: i.jumlah }),
    );
    getar.selesai();
    tampil('Pesanan dimasukkan ke keranjang');
    router.push('/keranjang');
  };

  const ikonStatus = idx === 0 ? 'receipt' : idx === 2 ? (o.metode === 'ambil' ? 'store' : o.metode === 'meja' ? 'cup' : 'bike') : 'check';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Atas judul={o.id} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 + bottom }} showsVerticalScrollIndicator={false}>
        {sukses && (
          <Animated.View entering={FadeInDown.duration(200)} style={styles.sukses}>
            <Animated.View style={[styles.suksesIkon, stCentang]}>
              <Ikon n="check" size={26} color="#fff" w={3.4} />
            </Animated.View>
            <View style={{ flex: 1 }}>
              <Text style={styles.suksesJudul}>Pesanan diterima!</Text>
              <Text style={styles.suksesSub}>{o.poin} poin masuk setelah pesanan selesai</Text>
            </View>
          </Animated.View>
        )}

        {menungguBayar(o) && (
          <Animated.View entering={FadeInDown.duration(200)}>
            <Kartu style={{ gap: 10 }}>
              <Text style={styles.bagian}>Menunggu pembayaran</Text>
              <Text style={{ fontSize: 13, color: C.abu2, lineHeight: 19 }}>
                Pesananmu baru diracik setelah pembayaran masuk. Halaman ini otomatis berubah begitu lunas.
              </Text>
              {!!o.midtrans?.redirectUrl && <Tombol label="Bayar sekarang" onPress={() => bukaTautan(o.midtrans!.redirectUrl)} />}
            </Kartu>
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(80).duration(200)}>
          <Kartu style={{ alignItems: 'center', gap: 6, paddingVertical: 20 }}>
            {o.dibatalkan ? (
              <>
                <View style={[styles.statusIkon, { backgroundColor: '#F7DDD8' }]}>
                  <Ikon n="x" size={34} color={C.merah} w={2.6} />
                </View>
                <Text style={[styles.statusBesar, { color: C.merah }]}>Dibatalkan</Text>
                <Text style={styles.statusSub}>{o.alasanTolak ? `Alasan dari kedai: ${o.alasanTolak}` : 'Kamu bisa memesan lagi kapan saja.'}</Text>
              </>
            ) : (
              <>
                <Animated.View key={idx} entering={FadeIn.duration(350)} style={styles.statusIkon}>
                  {idx === 1 ? (
                    <Ilustrasi bentuk="mug" warna="#6F4A2F" lebar={64} />
                  ) : (
                    <Ikon n={ikonStatus} size={36} color={C.hijau} w={2.2} />
                  )}
                </Animated.View>
                <Animated.Text key={`t${idx}`} entering={FadeInDown.duration(250)} style={styles.statusBesar}>
                  {tahap[idx]}
                </Animated.Text>
                <Text style={styles.statusSub}>{sub[idx]}</Text>
                {aktif && (
                  <View style={styles.estimasi}>
                    <Ikon n="clock" size={15} color={C.hijau} />
                    <Text style={styles.estimasiTeks}>Estimasi selesai {mmss(sisaDetik(o, sekarang))}</Text>
                  </View>
                )}
              </>
            )}
          </Kartu>
        </Animated.View>

        {!o.dibatalkan && (
          <Animated.View entering={FadeInDown.delay(150).duration(200)}>
            <Kartu style={{ paddingBottom: 2 }}>
              {tahap.map((t, i) => (
                <Langkah
                  key={t}
                  judul={t}
                  sub={sub[i]}
                  status={i < idx ? 'selesai' : i === idx ? (idx === 3 ? 'selesai' : 'jalan') : 'nanti'}
                  akhir={i === tahap.length - 1}
                />
              ))}
            </Kartu>
          </Animated.View>
        )}

        {selesai && (
          <Animated.View entering={FadeInDown.duration(200)}>
            <Kartu style={{ alignItems: 'center', gap: 10 }}>
              <Text style={styles.bagian}>{o.rating ? 'Terima kasih atas penilaianmu' : 'Bagaimana pesananmu?'}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Tekan
                    key={n}
                    skala={0.8}
                    onPress={() => {
                      if (o.rating) return;
                      getar.pilih();
                      kirimUlasan(o, n).catch(() => tampil('Gagal mengirim ulasan.'));
                    }}
                  >
                    <Ikon n="star" size={34} color={C.kuning} fill={(o.rating ?? 0) >= n ? C.kuning : 'none'} w={1.8} />
                  </Tekan>
                ))}
              </View>
            </Kartu>
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(220).duration(200)}>
          <Kartu style={{ gap: 12 }}>
            <Text style={styles.bagian}>Detail pesanan</Text>
            <Info
              ikon={o.metode === 'ambil' ? 'store' : o.metode === 'meja' ? 'cup' : 'bike'}
              l={o.metode === 'ambil' ? 'Ambil di kedai' : o.metode === 'meja' ? 'Makan di tempat' : 'Diantar ke'}
              r={o.alamat}
            />
            <Info ikon="clock" l="Waktu" r={`${o.jadwal}${o.jadwalAt ? ` (target ${jam(o.jadwalAt)})` : ''} · dipesan ${jam(o.dibuat)}, ${tanggal(o.dibuat)}`} />
            <Info ikon="wallet" l="Pembayaran" r={`${BAYAR_LABEL[o.bayar]} · ${o.lunas ? 'Lunas' : 'Belum dibayar'}`} />
            {!!o.catatan && <Info ikon="edit" l="Catatan" r={o.catatan} />}
          </Kartu>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(290).duration(200)}>
          <Kartu style={{ gap: 10 }}>
            <Text style={styles.bagian}>Item</Text>
            {o.items.map((i) => (
              <View key={i.id} style={{ flexDirection: 'row', gap: 10 }}>
                <Text style={styles.qty}>{i.jumlah}x</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemNama}>{i.nama}</Text>
                  <Text style={styles.itemSub}>{[i.ukuran, ...i.opsi].filter(Boolean).join(' · ')}</Text>
                </View>
                <Text style={styles.itemHarga}>{rupiah(i.harga * i.jumlah)}</Text>
              </View>
            ))}
            <View style={styles.garis} />
            <Baris l="Subtotal" r={rupiah(o.subtotal)} />
            {o.diskon > 0 && <Baris l="Diskon" r={`-${rupiah(o.diskon)}`} hijau />}
            <Baris l="Biaya layanan" r={rupiah(o.layanan)} />
            {o.ongkir > 0 && <Baris l="Ongkos kirim" r={rupiah(o.ongkir)} />}
            <Baris l="Total" r={rupiah(o.total)} tebal />
          </Kartu>
        </Animated.View>

        <View style={{ gap: 10 }}>
          {(selesai || o.dibatalkan) && <Tombol label="Pesan lagi" ikon="bag" onPress={pesanLagi} />}
          {!o.dibatalkan && idx === 0 && !o.lunas && (
            <Tombol
              tipe="garis"
              label={yakin ? 'Ketuk lagi untuk membatalkan' : 'Batalkan pesanan'}
              onPress={() => {
                if (!yakin) {
                  setYakin(true);
                  setTimeout(() => setYakin(false), 3000);
                  return;
                }
                getar.tolak();
                batal(o)
                  .then(() => tampil('Pesanan dibatalkan'))
                  .catch((e) => tampil(e instanceof GalatApi ? e.message : 'Gagal membatalkan. Coba lagi.'));
              }}
            />
          )}
          {aktif && idx > 0 && <Text style={styles.catatanBatal}>Pesanan yang sudah diracik tidak bisa dibatalkan.</Text>}
        </View>
      </ScrollView>
      {sukses && <Konfeti />}
    </View>
  );
}

const styles = StyleSheet.create({
  sukses: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.hijau, borderRadius: 20, padding: 16 },
  suksesIkon: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.hijauGaris, alignItems: 'center', justifyContent: 'center' },
  suksesJudul: { color: '#fff', fontSize: 18, fontWeight: '900' },
  suksesSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  statusIkon: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.hijauMuda, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  statusBesar: { fontSize: 22, fontWeight: '900', color: C.teks },
  statusSub: { fontSize: 13.5, color: C.abu2, textAlign: 'center' },
  estimasi: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.hijauMuda, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7, marginTop: 6 },
  estimasiTeks: { fontSize: 13, fontWeight: '800', color: C.hijau },
  langkahBulat: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  garisLatar: { flex: 1, width: 3, backgroundColor: '#EFEBE3', marginVertical: 3, borderRadius: 2, overflow: 'hidden' },
  garisIsi: { width: 3, backgroundColor: C.hijau },
  langkahJudul: { fontSize: 14.5, fontWeight: '800', color: C.teks },
  langkahSub: { fontSize: 12.5, color: C.abu, marginTop: 1 },
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  infoIkon: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.krem, alignItems: 'center', justifyContent: 'center' },
  infoL: { fontSize: 12, color: C.abu, fontWeight: '600' },
  infoR: { fontSize: 13.5, color: C.teks, fontWeight: '600', marginTop: 1 },
  qty: { fontSize: 14, fontWeight: '800', color: C.hijau, width: 28 },
  itemNama: { fontSize: 14, fontWeight: '700', color: C.teks },
  itemSub: { fontSize: 12, color: C.abu },
  itemHarga: { fontSize: 13.5, fontWeight: '700', color: C.teks },
  garis: { height: 1, backgroundColor: C.garis },
  catatanBatal: { textAlign: 'center', fontSize: 12, color: C.abu },
});
