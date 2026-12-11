import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ikon } from '../../components/Ikon';
import { KepalaStaf } from '../../components/KepalaStaf';
import { Lembar } from '../../components/Lembar';
import { TambahanMenu } from '../../components/TambahanMenu';
import { useToast } from '../../components/Toast';
import { Kartu, Stepper, Tekan, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { GalatApi, panggilApi } from '../../lib/api';
import { rupiah } from '../../lib/format';
import { duaSuhu, itemPilihan, type PilihanMinum } from '../../lib/item';
import { cetakStruk } from '../../lib/struk';
import { GULA, UKURAN_PRODUK, adaOpsiMinuman, type Produk } from '../../menu';
import { useSudahAbsen } from '../../store/absensi';
import { useAuth } from '../../store/auth';
import { useBahanHabis } from '../../store/bahan';
import { useMenu } from '../../store/menu';
import type { Pesanan } from '../../store/pesanan';
import { useToko } from '../../store/toko';
import { C } from '../../theme';

const STANDAR: PilihanMinum = { besar: false, panas: false, gula: 2, bahan: [] };

type Baris = { kunci: string; p: Produk; pilihan: PilihanMinum; jumlah: number };
type CaraBayar = 'tunai' | 'qris' | 'nanti';

const kunciBaris = (id: string, x: PilihanMinum) => [id, x.besar, x.panas, x.gula, [...x.bahan].sort().join('+')].join('|');

function Pil({ teks, aktif, onPress }: { teks: string; aktif: boolean; onPress: () => void }) {
  return (
    <Tekan skala={0.94} onPress={() => { getar.pilih(); onPress(); }} style={[s.pil, aktif && s.pilOn]}>
      <Text style={[s.pilTeks, aktif && { color: C.hijau }]}>{teks}</Text>
    </Tekan>
  );
}

// Pilihan ukuran, suhu, gula, dan tambahan untuk satu minuman.
function AturMinuman({ p, tutup, tambah }: { p: Produk; tutup: () => void; tambah: (x: PilihanMinum) => void }) {
  const { height } = useWindowDimensions();
  const habis = useBahanHabis((st) => st.habis);
  const [x, setX] = useState<PilihanMinum>(STANDAR);
  const harga = itemPilihan(p, x).harga;
  return (
    <Lembar tampil tutup={tutup}>
      <Text style={s.judulLembar}>{p.nama}</Text>
      <ScrollView style={{ maxHeight: height * 0.55 }} contentContainerStyle={{ gap: 12 }} showsVerticalScrollIndicator={false}>
        <View style={s.deret}>
          {UKURAN_PRODUK.map((u, i) => (
            <Pil key={u.label} teks={u.tambah ? `${u.label} +${rupiah(u.tambah)}` : u.label} aktif={x.besar === (i === 1)} onPress={() => setX({ ...x, besar: i === 1 })} />
          ))}
        </View>
        {duaSuhu(p) && (
          <View style={s.deret}>
            <Pil teks="Dingin" aktif={!x.panas} onPress={() => setX({ ...x, panas: false })} />
            <Pil teks="Panas" aktif={x.panas} onPress={() => setX({ ...x, panas: true })} />
          </View>
        )}
        <View style={s.deret}>
          {GULA.map((g, i) => (
            <Pil key={g} teks={i === 0 ? g : `Gula ${g.toLowerCase()}`} aktif={x.gula === i} onPress={() => setX({ ...x, gula: i })} />
          ))}
        </View>
        <TambahanMenu kopi={p.kategori === 'kopi'} dipilih={x.bahan} habis={habis} ubah={(bahan) => setX({ ...x, bahan })} />
      </ScrollView>
      <Tombol label={`Tambah · ${rupiah(harga)}`} onPress={() => tambah(x)} />
    </Lembar>
  );
}

// Kasir: staf mengetik pesanan, menerima uang, dan mencetak struk.
export default function Kasir() {
  const peran = useAuth((st) => st.peran);
  const toko = useToko();
  const menu = useMenu().filter((p) => !p.habis);
  const habisBahan = useBahanHabis((st) => st.habis);
  const tampil = useToast((st) => st.tampil);
  const sudahAbsen = useSudahAbsen();
  const bolehKirim = sudahAbsen || peran === 'admin';

  const [metode, setMetode] = useState<'meja' | 'ambil'>('ambil');
  const [meja, setMeja] = useState<number | null>(null);
  const [nama, setNama] = useState('');
  const [daftar, setDaftar] = useState<Baris[]>([]);
  const [catatan, setCatatan] = useState('');
  const [cara, setCara] = useState<CaraBayar>('tunai');
  const [uang, setUang] = useState('');
  const [cari, setCari] = useState('');
  const [atur, setAtur] = useState<Produk | null>(null);
  const [kirim, setKirim] = useState(false);
  const [jadi, setJadi] = useState<Pesanan | null>(null);

  // harga dihitung dari menu terbaru; menu yang keburu dihapus atau habis ikut hilang dari daftar
  const baris = daftar.flatMap((b) => {
    const p = menu.find((m) => m.id === b.p.id);
    return p ? [{ ...b, p, item: itemPilihan(p, b.pilihan) }] : [];
  });
  const subtotal = baris.reduce((n, b) => n + b.item.harga * b.jumlah, 0);
  const total = subtotal > 0 ? subtotal + toko.layanan : 0;
  // kosong berarti uang pas
  const diterima = uang ? Number(uang) : total;
  const kurang = cara === 'tunai' && total > 0 && diterima < total ? total - diterima : 0;
  const pecahan = [20000, 50000, 100000, 200000].filter((n) => n > total).slice(0, 3);

  const tambah = (p: Produk, pilihan: PilihanMinum) => {
    const kunci = kunciBaris(p.id, pilihan);
    getar.pilih();
    setDaftar((d) =>
      d.some((b) => b.kunci === kunci)
        ? d.map((b) => (b.kunci === kunci ? { ...b, jumlah: Math.min(20, b.jumlah + 1) } : b))
        : [...d, { kunci, p, pilihan, jumlah: 1 }],
    );
  };
  const ubah = (kunci: string, n: number) =>
    setDaftar((d) => d.map((b) => (b.kunci === kunci ? { ...b, jumlah: Math.min(20, b.jumlah + n) } : b)).filter((b) => b.jumlah > 0));

  const kirimPesanan = async () => {
    if (kirim) return;
    if (!bolehKirim) return tampil('Absen masuk dulu di menu Absen');
    if (!toko.buka) return tampil('Kedai sedang tutup');
    if (metode === 'meja' && !meja) return tampil('Pilih nomor meja dulu');
    if (baris.length === 0) return tampil('Pilih menu dulu');
    if (kurang) return tampil(`Uang kurang ${rupiah(kurang)}`);
    const kosong = baris.find((b) => b.pilihan.bahan.some((id) => habisBahan.includes(id)));
    if (kosong) return tampil(`Ada tambahan ${kosong.p.nama} yang habis`);
    setKirim(true);
    try {
      // harga dihitung ulang di server dari menu resmi
      const hasil = await panggilApi<{ id: string; pesanan: Pesanan }>('/api/pesan', {
        sumber: 'staf',
        metode,
        meja: metode === 'meja' ? meja : undefined,
        nama: nama.trim(),
        catatan: catatan.trim(),
        bayar: cara === 'qris' ? 'qris' : 'tunai',
        lunas: cara !== 'nanti',
        diterima: cara === 'tunai' ? diterima : undefined,
        items: baris.map((b) => ({ produkId: b.p.id, ...b.pilihan, jumlah: b.jumlah })),
      });
      getar.selesai();
      setJadi(hasil.pesanan);
      setDaftar([]);
      setCatatan('');
      setNama('');
      setUang('');
      setMeja(null);
      setCara('tunai');
    } catch (e) {
      getar.tolak();
      tampil(e instanceof GalatApi ? e.message : 'Gagal mengirim pesanan. Cek koneksi lalu coba lagi.');
    } finally {
      setKirim(false);
    }
  };

  const cocok = menu.filter((p) => p.nama.toLowerCase().includes(cari.trim().toLowerCase()));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaStaf judul="Kasir" />
      <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 130, gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(200)}>
          <Kartu style={{ gap: 10 }}>
            <View style={s.deret}>
              <Pil teks="Bungkus" aktif={metode === 'ambil'} onPress={() => setMetode('ambil')} />
              <Pil teks="Di meja" aktif={metode === 'meja'} onPress={() => setMetode('meja')} />
            </View>
            {metode === 'meja' && (
              <View style={s.deret}>
                {Array.from({ length: toko.jumlahMeja }, (_, i) => i + 1).map((n) => (
                  <Tekan key={n} skala={0.92} onPress={() => { getar.pilih(); setMeja(n); }} style={[s.meja, meja === n && s.pilOn]}>
                    <Text style={[s.pilTeks, meja === n && { color: C.hijau }]}>{n}</Text>
                  </Tekan>
                ))}
              </View>
            )}
            <TextInput value={nama} onChangeText={setNama} placeholder="Nama pembeli (boleh kosong)" placeholderTextColor={C.abu} style={s.input} maxLength={40} />
          </Kartu>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(60).duration(200)}>
          <Kartu style={{ gap: 4 }}>
            <Text style={s.bagian}>Menu</Text>
            <View style={s.cari}>
              <Ikon n="search" size={17} color={C.abu} />
              <TextInput value={cari} onChangeText={setCari} placeholder="Cari menu" placeholderTextColor={C.abu} style={s.cariInput} />
            </View>
            {cocok.length === 0 && <Text style={s.kecil}>Menu tidak ditemukan.</Text>}
            {cocok.map((p) => (
              <View key={p.id} style={s.baris}>
                <View style={[s.titik, { backgroundColor: p.warna }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.nama} numberOfLines={1}>{p.nama}</Text>
                  <Text style={s.kecil}>{rupiah(p.harga)}</Text>
                </View>
                {adaOpsiMinuman(p) && (
                  <Tekan onPress={() => setAtur(p)} skala={0.92} style={s.atur}>
                    <Text style={s.aturTeks}>Atur</Text>
                  </Tekan>
                )}
                <Tekan onPress={() => tambah(p, { ...STANDAR, panas: p.bentuk === 'mug' })} skala={0.88} style={s.tambah}>
                  <Ikon n="plus" size={16} color="#fff" w={2.8} />
                </Tekan>
              </View>
            ))}
          </Kartu>
        </Animated.View>

        {baris.length > 0 && (
          <Animated.View entering={FadeInDown.duration(200)}>
            <Kartu style={{ gap: 10 }}>
              <Text style={s.bagian}>Pesanan</Text>
              {baris.map((b) => (
                <View key={b.kunci} style={s.baris}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.nama} numberOfLines={1}>{b.p.nama}</Text>
                    {b.item.opsi.length > 0 && <Text style={s.kecil}>{[b.item.ukuran, ...b.item.opsi].join(' · ')}</Text>}
                    <Text style={s.kecil}>{rupiah(b.item.harga * b.jumlah)}</Text>
                  </View>
                  <Stepper kecil nilai={b.jumlah} ubah={(n) => ubah(b.kunci, n)} />
                </View>
              ))}
              <TextInput value={catatan} onChangeText={setCatatan} placeholder="Catatan, contoh: es dipisah" placeholderTextColor={C.abu} style={s.input} maxLength={200} />
              <View style={s.garis} />
              <View style={s.ringkas}>
                <Text style={s.kecil}>Subtotal</Text>
                <Text style={s.kecil}>{rupiah(subtotal)}</Text>
              </View>
              <View style={s.ringkas}>
                <Text style={s.kecil}>Biaya layanan</Text>
                <Text style={s.kecil}>{rupiah(toko.layanan)}</Text>
              </View>
              <View style={s.ringkas}>
                <Text style={s.total}>Total</Text>
                <Text style={s.total}>{rupiah(total)}</Text>
              </View>
            </Kartu>
          </Animated.View>
        )}

        {baris.length > 0 && (
          <Animated.View entering={FadeInDown.duration(200)}>
            <Kartu style={{ gap: 10 }}>
              <Text style={s.bagian}>Pembayaran</Text>
              <View style={s.deret}>
                <Pil teks="Tunai" aktif={cara === 'tunai'} onPress={() => setCara('tunai')} />
                <Pil teks="QRIS" aktif={cara === 'qris'} onPress={() => setCara('qris')} />
                <Pil teks="Bayar nanti" aktif={cara === 'nanti'} onPress={() => setCara('nanti')} />
              </View>
              {cara === 'tunai' && (
                <>
                  <TextInput
                    value={uang}
                    onChangeText={(t) => setUang(t.replace(/[^0-9]/g, '').slice(0, 8))}
                    placeholder={`Uang diterima (kosong = pas ${rupiah(total)})`}
                    placeholderTextColor={C.abu}
                    keyboardType="number-pad"
                    style={s.input}
                  />
                  <View style={s.deret}>
                    <Pil teks="Uang pas" aktif={!uang} onPress={() => setUang('')} />
                    {pecahan.map((n) => (
                      <Pil key={n} teks={rupiah(n)} aktif={uang === String(n)} onPress={() => setUang(String(n))} />
                    ))}
                  </View>
                  <View style={[s.kembali, kurang > 0 && { backgroundColor: '#F7DDD8' }]}>
                    <Text style={[s.kembaliLabel, kurang > 0 && { color: C.merah }]}>{kurang ? 'Uang kurang' : 'Kembalian'}</Text>
                    <Text style={[s.kembaliAngka, kurang > 0 && { color: C.merah }]}>{rupiah(kurang || diterima - total)}</Text>
                  </View>
                </>
              )}
              {cara === 'qris' && <Text style={s.kecil}>Pastikan uangnya sudah masuk di QRIS warung sebelum menyimpan.</Text>}
              {cara === 'nanti' && <Text style={s.kecil}>Pesanan dicatat belum bayar. Tandai lunas di Antrean setelah uang diterima.</Text>}
            </Kartu>
          </Animated.View>
        )}
      </ScrollView>

      <View style={s.bawah}>
        {!bolehKirim && <Text style={s.peringatan}>Absen masuk dulu di menu Absen untuk mengirim pesanan.</Text>}
        <Tombol
          label={kirim ? 'Menyimpan...' : total === 0 ? 'Pilih menu dulu' : cara === 'nanti' ? `Kirim ke dapur · ${rupiah(total)}` : `Terima bayar · ${rupiah(total)}`}
          disabled={kirim || total === 0 || kurang > 0 || (metode === 'meja' && !meja)}
          onPress={kirimPesanan}
        />
      </View>

      {atur && (
        <AturMinuman
          p={atur}
          tutup={() => setAtur(null)}
          tambah={(x) => {
            tambah(atur, x);
            setAtur(null);
          }}
        />
      )}

      <Lembar tampil={!!jadi} tutup={() => setJadi(null)}>
        {jadi && (
          <>
            <Text style={s.judulLembar}>{jadi.id} masuk dapur</Text>
            <View style={s.ringkas}>
              <Text style={s.nama}>{jadi.namaPelanggan}</Text>
              <Text style={s.total}>{rupiah(jadi.total)}</Text>
            </View>
            {jadi.kembalian !== undefined && (
              <View style={s.kembali}>
                <Text style={s.kembaliLabel}>Kembalian</Text>
                <Text style={s.kembaliAngka}>{rupiah(jadi.kembalian)}</Text>
              </View>
            )}
            {!jadi.lunas && <Text style={s.kecil}>Belum dibayar.</Text>}
            <Tombol
              tipe="garis"
              label="Cetak struk"
              onPress={() => {
                if (!cetakStruk(jadi, toko.alamat)) tampil('Cetak struk hanya tersedia di versi web');
              }}
            />
            <Tombol label="Pesanan baru" onPress={() => setJadi(null)} />
          </>
        )}
      </Lembar>
    </View>
  );
}

const s = StyleSheet.create({
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  judulLembar: { fontSize: 19, fontWeight: '900', color: C.teks },
  deret: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pil: { borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10 },
  pilOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  pilTeks: { fontSize: 13.5, fontWeight: '800', color: C.abu2 },
  meja: { width: 46, height: 42, borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  cari: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6, paddingHorizontal: 14, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.garis, backgroundColor: C.bg },
  cariInput: { flex: 1, fontSize: 13.5, color: C.teks, outlineStyle: 'none' } as never,
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
  titik: { width: 14, height: 14, borderRadius: 7 },
  nama: { fontSize: 14.5, fontWeight: '700', color: C.teks },
  kecil: { fontSize: 12.5, color: C.abu, lineHeight: 18 },
  atur: { borderRadius: 14, borderWidth: 1.5, borderColor: C.hijauGaris, paddingHorizontal: 12, paddingVertical: 7 },
  aturTeks: { fontSize: 12.5, fontWeight: '800', color: C.hijau },
  tambah: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: C.bg, borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
  garis: { height: 1, backgroundColor: C.garis },
  ringkas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  total: { fontSize: 17, fontWeight: '900', color: C.teks },
  kembali: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.hijauMuda, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  kembaliLabel: { fontSize: 14, fontWeight: '800', color: C.hijau },
  kembaliAngka: { fontSize: 22, fontWeight: '900', color: C.hijau },
  bawah: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 8, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.garis },
  peringatan: { fontSize: 12.5, fontWeight: '700', color: C.merah, textAlign: 'center' },
});
