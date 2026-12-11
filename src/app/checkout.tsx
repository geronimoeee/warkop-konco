import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ikon, NamaIkon } from '../components/Ikon';
import { useToast } from '../components/Toast';
import { Atas, Baris, Kartu, Kosong, Tekan, Tombol } from '../components/ui';
import { getar } from '../haptics';
import { rupiah } from '../lib/format';
import { hitungDiskon, usePromoList } from '../store/promos';
import { BAHAN } from '../data';
import { hargaSekarang } from '../lib/item';
import { useBahanHabis } from '../store/bahan';
import { useMenu, useMenuStore } from '../store/menu';
import { useToko } from '../store/toko';
import { useAuth } from '../store/auth';
import { hitungSubtotal, useCart } from '../store/cart';
import { GalatApi, bukaTautan, panggilApi } from '../lib/api';
import { Bayar, Metode, usePesanan } from '../store/pesanan';
import { useProfil } from '../store/profil';
import { usePromo } from '../store/promo';
import { C } from '../theme';

const JADWAL = ['Sekarang', '15 menit', '30 menit', '1 jam'];
const MENIT = [0, 15, 30, 60];
const BAYAR: { id: Bayar; label: string; sub: string; ikon: NamaIkon }[] = [
  { id: 'online', label: 'Bayar online', sub: 'QRIS, e-wallet, atau transfer bank lewat Midtrans', ikon: 'qr' },
  { id: 'tunai', label: 'Tunai', sub: 'Bayar di kasir atau ke kurir', ikon: 'cash' },
];

function Bagian({ judul, children, i }: { judul: string; children: React.ReactNode; i: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(i * 70).duration(200)} layout={LinearTransition.duration(200)}>
      <Kartu style={{ gap: 12 }}>
        <Text style={styles.bagian}>{judul}</Text>
        {children}
      </Kartu>
    </Animated.View>
  );
}

export default function Checkout() {
  const { bottom } = useSafeAreaInsets();
  const { items: itemsMentah, clear } = useCart();
  const { kode, pakai } = usePromo();
  const profil = useProfil();
  const toko = useToko();
  const menu = useMenu();
  // harga mengikuti menu terbaru, bukan harga saat item dimasukkan ke keranjang
  const menuSiap = useMenuStore((st) => st.siap);
  const bahanHabis = useBahanHabis((st) => st.habis);
  const items = useMemo(() => itemsMentah.map((i) => ({ ...i, harga: hargaSekarang(i, menu) })), [itemsMentah, menu]);
  const promos = usePromoList();
  const user = useAuth((s) => s.user);
  const [kirim, setKirim] = useState(false);
  const tampil = useToast((s) => s.tampil);

  const [metode, setMetode] = useState<Metode>('ambil');
  const [meja, setMeja] = useState<number | null>(null);
  const [alamat, setAlamat] = useState(profil.alamat);
  const [jadwal, setJadwal] = useState(0);
  const [bayar, setBayar] = useState<Bayar>('tunai');
  const [catatan, setCatatan] = useState('');
  const [gagal, setGagal] = useState(false);
  const [telepon, setTelepon] = useState(profil.telepon);
  const [galatTelp, setGalatTelp] = useState(false);
  // hanya angka dan tanda + di depan, sama dengan pemeriksaan di Rules
  const nomor = telepon.replace(/[^0-9+]/g, '');

  const sub = hitungSubtotal(items);
  const diskon = hitungDiskon(promos.find((x) => x.kode === kode), sub);
  const ongkir = metode === 'antar' ? toko.ongkir : 0;
  const total = Math.max(0, sub - diskon) + toko.layanan + ongkir;
  const poin = Math.floor(total / 1000);

  if (items.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        <Atas judul="Checkout" />
        <Kosong ikon="bag" judul="Tidak ada pesanan" teks="Keranjangmu kosong." aksi={<Tombol label="Ke menu" onPress={() => router.replace('/menu')} />} />
      </View>
    );
  }

  const pesan = async () => {
    if (!user || kirim || !toko.buka) return;
    // menu yang sudah dihapus admin masih bisa tersisa di keranjang lama
    const hilang = menuSiap ? items.find((i) => i.produkId && !menu.some((m) => m.id === i.produkId)) : undefined;
    if (hilang) {
      getar.tolak();
      tampil(`${hilang.nama} sudah tidak tersedia. Hapus dari keranjang dulu.`);
      return;
    }
    const bahanKosong = BAHAN.find((b) => bahanHabis.includes(b.id) && items.some((i) => i.bahan?.includes(b.id)));
    if (bahanKosong) {
      getar.tolak();
      tampil(`${bahanKosong.label} habis. Hapus dari keranjang.`);
      return;
    }
    const habis = items.find((i) => i.produkId && menu.find((m) => m.id === i.produkId)?.habis);
    if (habis) {
      getar.tolak();
      tampil(`${habis.nama} sedang habis. Hapus dari keranjang dulu.`);
      return;
    }
    if (metode === 'antar' && alamat.trim().length < 8) {
      setGagal(true);
      getar.tolak();
      tampil('Isi alamat pengantaran dulu');
      return;
    }
    if (metode === 'antar' && !/^[+]?[0-9]{9,15}$/.test(nomor)) {
      setGalatTelp(true);
      getar.tolak();
      tampil('Isi nomor HP yang bisa dihubungi');
      return;
    }
    const promoDipakai = diskon > 0 && kode ? promos.find((x) => x.kode === kode) : undefined;
    const kunciPromo = !!promoDipakai && promoDipakai.sekali !== false;
    if (kunciPromo && usePesanan.getState().daftar.some((o) => o.kode === kode && o.status !== 'dibatalkan')) {
      getar.tolak();
      tampil(`Kode ${kode} sudah pernah kamu pakai`);
      return;
    }
    if (metode === 'meja' && !meja) {
      setGagal(true);
      getar.tolak();
      tampil('Pilih nomor meja dulu');
      return;
    }
    setKirim(true);
    try {
      const hasil = await panggilApi<{ id: string; total: number; redirectUrl?: string }>('/api/pesan', {
        items: itemsMentah.map((i) => ({
          produkId: i.produkId,
          nama: i.nama,
          // keranjang lama belum menyimpan ukuran dan suhu sebagai angka
          besar: i.besar ?? i.ukuran.startsWith('Large'),
          panas: i.panas ?? i.opsi.includes('Panas'),
          gula: i.gula,
          bahan: i.bahan,
          jumlah: i.jumlah,
          catatan: i.catatan,
        })),
        metode,
        meja: metode === 'meja' ? meja : undefined,
        alamat: metode === 'antar' ? alamat.trim() : undefined,
        telepon: metode === 'antar' ? nomor : undefined,
        jadwal,
        bayar,
        catatan: catatan.trim(),
        kode: promoDipakai ? kode : undefined,
      });
      const id = hasil.id;
      if (metode === 'antar') profil.setProfil({ alamat: alamat.trim(), telepon: nomor });
      clear();
      pakai(null);
      getar.selesai();
      if (hasil.redirectUrl) {
        // pembayaran online: pindah ke halaman bayar Midtrans, lalu kembali ke halaman pesanan
        if (Platform.OS !== 'web') router.replace({ pathname: '/pesanan/[id]', params: { id } });
        bukaTautan(hasil.redirectUrl);
        return;
      }
      router.replace({ pathname: '/pesanan/[id]', params: { id, baru: '1' } });
    } catch (e) {
      setKirim(false);
      getar.tolak();
      tampil(e instanceof GalatApi ? e.message : 'Gagal mengirim pesanan. Cek koneksi lalu coba lagi.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Atas judul="Checkout" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 130 + bottom }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Bagian judul="Cara menerima pesanan" i={0}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {([['ambil', 'Ambil', 'store', 'Gratis'], ['meja', 'Di tempat', 'cup', 'Gratis'], ['antar', 'Antar', 'bike', rupiah(toko.ongkir)]] as const).map(([id, label, ikon, harga]) => {
              const on = metode === id;
              return (
                <Tekan key={id} isi style={[styles.metode, on && styles.metodeOn]} onPress={() => { getar.pilih(); setMetode(id); }}>
                  <Ikon n={ikon} size={24} color={on ? C.hijau : C.abu2} />
                  <Text style={[styles.metodeLabel, on && { color: C.hijau }]}>{label}</Text>
                  <Text style={styles.metodeSub}>{harga}</Text>
                </Tekan>
              );
            })}
          </View>
          {metode === 'meja' ? (
            <Animated.View entering={FadeInDown.duration(200)} style={{ gap: 8 }}>
              <Text style={styles.infoTeks}>Pilih nomor mejamu:</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {Array.from({ length: toko.jumlahMeja }, (_, i) => i + 1).map((n) => (
                  <Tekan
                    key={n}
                    skala={0.92}
                    onPress={() => {
                      getar.pilih();
                      setMeja(n);
                      setGagal(false);
                    }}
                    style={[styles.meja, meja === n && styles.mejaOn]}
                  >
                    <Text style={[styles.mejaTeks, meja === n && { color: C.hijau }]}>{n}</Text>
                  </Tekan>
                ))}
              </View>
              {gagal && <Text style={styles.galat}>Pilih nomor meja dulu</Text>}
            </Animated.View>
          ) : metode === 'antar' ? (
            <Animated.View entering={FadeInDown.duration(200)} style={{ gap: 6 }}>
              <View style={[styles.inputBox, gagal && { borderColor: C.merah }]}>
                <Ikon n="pin" size={18} color={gagal ? C.merah : C.abu} />
                <TextInput value={alamat} onChangeText={(t) => { setAlamat(t); setGagal(false); }} placeholder="Alamat lengkap pengantaran" placeholderTextColor={C.abu} style={styles.input} multiline />
              </View>
              {gagal && <Text style={styles.galat}>Alamat minimal 8 karakter</Text>}
              <View style={[styles.inputBox, galatTelp && { borderColor: C.merah }]}>
                <Ikon n="user" size={18} color={galatTelp ? C.merah : C.abu} />
                <TextInput value={telepon} onChangeText={(t) => { setTelepon(t); setGalatTelp(false); }} placeholder="Nomor HP penerima" placeholderTextColor={C.abu} style={styles.input} keyboardType="phone-pad" />
              </View>
              {galatTelp && <Text style={styles.galat}>Nomor HP 9 sampai 15 angka</Text>}
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(200)} style={styles.info}>
              <Ikon n="pin" size={18} color={C.hijau} />
              <Text style={styles.infoTeks}>{`Warkop Konco, ${toko.alamat}. Buka setiap hari ${toko.jam}.`}</Text>
            </Animated.View>
          )}
        </Bagian>

        <Bagian judul="Waktu" i={1}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {JADWAL.map((j, i) => (
              <Tekan key={j} skala={0.94} onPress={() => { getar.pilih(); setJadwal(i); }} style={[styles.pil, jadwal === i && styles.pilOn]}>
                <Ikon n="clock" size={14} color={jadwal === i ? C.hijau : C.abu2} />
                <Text style={[styles.pilTeks, jadwal === i && { color: C.hijau }]}>{j}</Text>
              </Tekan>
            ))}
          </View>
        </Bagian>

        <Bagian judul="Pembayaran" i={2}>
          {BAYAR.filter((b) => b.id !== 'online' || toko.bayarOnline).map((b) => {
            const on = bayar === b.id;
            return (
              <Tekan key={b.id} skala={0.98} onPress={() => { getar.pilih(); setBayar(b.id); }} style={[styles.bayar, on && styles.bayarOn]}>
                <View style={[styles.bayarIkon, on && { backgroundColor: C.hijau }]}>
                  <Ikon n={b.ikon} size={20} color={on ? '#fff' : C.coklat} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bayarLabel}>{b.id === 'tunai' && metode === 'antar' ? 'Tunai ke kurir' : b.label}</Text>
                  <Text style={styles.bayarSub}>{b.sub}</Text>
                </View>
                <View style={[styles.radio, on && { borderColor: C.hijau }]}>{on && <View style={styles.radioIsi} />}</View>
              </Tekan>
            );
          })}
        </Bagian>

        <Bagian judul="Catatan untuk kedai" i={3}>
          <View style={styles.inputBox}>
            <TextInput value={catatan} onChangeText={setCatatan} placeholder="Opsional" placeholderTextColor={C.abu} style={styles.input} multiline />
          </View>
        </Bagian>

        <Bagian judul={`Ringkasan (${items.reduce((s, i) => s + i.jumlah, 0)} item)`} i={4}>
          <Baris l="Subtotal" r={rupiah(sub)} />
          {diskon > 0 && <Baris l={`Diskon ${kode}`} r={`-${rupiah(diskon)}`} hijau />}
          <Baris l="Biaya layanan" r={rupiah(toko.layanan)} />
          {ongkir > 0 && <Baris l="Ongkos kirim" r={rupiah(ongkir)} />}
          <View style={styles.garis} />
          <Baris l="Total" r={rupiah(total)} tebal />
          <View style={styles.poin}>
            <Ikon n="gift" size={16} color={C.coklat} />
            <Text style={styles.poinTeks}>Kamu dapat {poin} poin setelah pesanan selesai</Text>
          </View>
        </Bagian>
      </ScrollView>
      <View style={[styles.bawah, { paddingBottom: bottom + 12 }]}>
        <Tombol
          label={!toko.buka ? 'Kedai sedang tutup' : kirim ? 'Memproses...' : `Pesan sekarang · ${rupiah(total)}`}
          onPress={pesan}
          disabled={!toko.buka || kirim}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  metode: { flex: 1, alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: C.garis, borderRadius: 16, paddingVertical: 14, backgroundColor: '#fff' },
  metodeOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  metodeLabel: { fontSize: 14, fontWeight: '800', color: C.teks },
  metodeSub: { fontSize: 12, color: C.abu },
  inputBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: C.bg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: C.garis, minHeight: 46 },
  input: { flex: 1, fontSize: 14, color: C.teks, minHeight: 24, outlineStyle: 'none' } as never,
  galat: { color: C.merah, fontSize: 12, fontWeight: '600' },
  info: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.bg, borderRadius: 12, padding: 12 },
  infoTeks: { flex: 1, fontSize: 13, color: C.abu2, lineHeight: 18 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10 },
  pilOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  pilTeks: { fontSize: 13.5, fontWeight: '700', color: C.abu2 },
  bayar: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: C.garis, borderRadius: 16, padding: 12, backgroundColor: '#fff' },
  bayarOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  bayarIkon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.krem, alignItems: 'center', justifyContent: 'center' },
  bayarLabel: { fontSize: 14.5, fontWeight: '800', color: C.teks },
  bayarSub: { fontSize: 12, color: C.abu },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#CFCAC0', alignItems: 'center', justifyContent: 'center' },
  radioIsi: { width: 11, height: 11, borderRadius: 6, backgroundColor: C.hijau },
  meja: { width: 46, height: 42, borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  mejaOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  mejaTeks: { fontSize: 14, fontWeight: '800', color: C.abu2 },
  garis: { height: 1, backgroundColor: C.garis },
  poin: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.krem, borderRadius: 12, padding: 10 },
  poinTeks: { fontSize: 12.5, fontWeight: '700', color: C.coklat },
  bawah: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.garis },
});
