import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ikon } from '../../components/Ikon';
import { KepalaStaf } from '../../components/KepalaStaf';
import { useToast } from '../../components/Toast';
import { Kartu, Stepper, Tekan, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { rupiah } from '../../lib/format';
import { duaSuhu, itemDefault } from '../../lib/item';
import { useSudahAbsen } from '../../store/absensi';
import { useAuth } from '../../store/auth';
import { useMenu } from '../../store/menu';
import { buatPesanan } from '../../store/pesanan';
import { useToko } from '../../store/toko';
import { C } from '../../theme';

// Waiter mengetik pesanan pelanggan di meja.
export default function PesanDiMeja() {
  const user = useAuth((s) => s.user);
  const namaStaf = useAuth((s) => s.namaStaf);
  const shift = useAuth((s) => s.shift);
  const toko = useToko();
  const menu = useMenu().filter((p) => !p.habis);
  const tampil = useToast((s) => s.tampil);
  const sudahAbsen = useSudahAbsen();
  const [meja, setMeja] = useState<number | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [catatan, setCatatan] = useState('');
  const [kirim, setKirim] = useState(false);
  const [cari, setCari] = useState('');

  // minuman dengan dua suhu tampil dua baris, supaya dingin dan panas bisa dipesan bersamaan
  const varian = menu.flatMap((p) =>
    (duaSuhu(p) ? [false, true] : [false]).map((panas) => ({
      kunci: panas ? `${p.id}:panas` : p.id,
      p,
      item: itemDefault(p, panas),
      nama: duaSuhu(p) ? `${p.nama} · ${panas ? 'Panas' : 'Dingin'}` : p.nama,
    })),
  );
  const baris = varian.filter((v) => (qty[v.kunci] ?? 0) > 0);
  const subtotal = baris.reduce((n, v) => n + v.item.harga * (qty[v.kunci] ?? 0), 0);
  const total = subtotal > 0 ? subtotal + toko.layanan : 0;
  const ubah = (id: string, d: number) => setQty((q) => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + d) }));

  const kirimPesanan = async () => {
    if (!user || kirim) return;
    if (!sudahAbsen) return tampil('Absen masuk dulu di menu Absen');
    if (!toko.buka) return tampil('Kedai sedang tutup');
    if (!meja) return tampil('Pilih nomor meja dulu');
    if (baris.length === 0) return tampil('Pilih menu dulu');
    setKirim(true);
    try {
      const aktor = { uid: user.uid, nama: namaStaf || user.displayName || 'Waiter', shift: shift || undefined };
      await buatPesanan({
        uid: user.uid,
        namaPelanggan: `Meja ${meja}`,
        telepon: '',
        items: baris.map((v, i) => ({ ...v.item, id: i + 1, jumlah: qty[v.kunci] })) as never,
        subtotal,
        diskon: 0,
        ongkir: 0,
        layanan: toko.layanan,
        total,
        metode: 'meja',
        meja,
        alamat: `Meja ${meja}`,
        jadwal: 'Sekarang',
        jadwalAt: Date.now(),
        bayar: 'tunai',
        catatan: catatan.trim(),
        poin: Math.floor(total / 1000),
        sumber: 'staf',
        dibuatOleh: aktor,
      });
      getar.selesai();
      tampil(`Pesanan Meja ${meja} dikirim ke dapur`);
      setQty({});
      setCatatan('');
      setMeja(null);
    } catch {
      getar.tolak();
      tampil('Gagal mengirim pesanan. Cek koneksi lalu coba lagi.');
    } finally {
      setKirim(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaStaf judul="Pesan di meja" />
      <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 130, gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(200)}>
          <Kartu style={{ gap: 10 }}>
            <Text style={s.bagian}>Nomor meja</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {Array.from({ length: toko.jumlahMeja }, (_, i) => i + 1).map((n) => (
                <Tekan key={n} skala={0.92} onPress={() => { getar.pilih(); setMeja(n); }} style={[s.meja, meja === n && s.mejaOn]}>
                  <Text style={[s.mejaTeks, meja === n && { color: C.hijau }]}>{n}</Text>
                </Tekan>
              ))}
            </View>
          </Kartu>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(200)}>
          <Kartu style={{ gap: 4 }}>
            <Text style={s.bagian}>Menu</Text>
            <View style={s.cari}>
              <Ikon n="search" size={17} color={C.abu} />
              <TextInput value={cari} onChangeText={setCari} placeholder="Cari menu" placeholderTextColor={C.abu} style={s.cariInput} />
            </View>
            {varian.filter((v) => v.nama.toLowerCase().includes(cari.trim().toLowerCase())).map(({ kunci, p, item, nama }) => {
              const n = qty[kunci] ?? 0;
              return (
                <View key={kunci} style={s.baris}>
                  <View style={[s.titik, { backgroundColor: p.warna }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.nama} numberOfLines={1}>{nama}</Text>
                    <Text style={s.harga}>{rupiah(item.harga)}</Text>
                  </View>
                  {n === 0 ? (
                    <Tekan onPress={() => ubah(kunci, 1)} skala={0.88} style={s.tambah}>
                      <Ikon n="plus" size={16} color="#fff" w={2.8} />
                    </Tekan>
                  ) : (
                    <Stepper kecil nilai={n} ubah={(d) => ubah(kunci, d)} />
                  )}
                </View>
              );
            })}
          </Kartu>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(200)}>
          <Kartu style={{ gap: 8 }}>
            <Text style={s.bagian}>Catatan</Text>
            <TextInput value={catatan} onChangeText={setCatatan} placeholder="Contoh: es dipisah, tanpa gula" placeholderTextColor={C.abu} style={s.input} />
            <Text style={s.petunjuk}>Ukuran dan topping memakai pilihan standar (Reguler, gula normal). Tulis permintaan khusus di catatan.</Text>
          </Kartu>
        </Animated.View>
      </ScrollView>

      <View style={s.bawah}>
        {!sudahAbsen && <Text style={s.peringatan}>Absen masuk dulu di menu Absen untuk mengirim pesanan.</Text>}
        <Tombol
          label={kirim ? 'Mengirim...' : total > 0 ? `Kirim ke dapur · ${rupiah(total)}` : 'Kirim ke dapur'}
          disabled={kirim || total === 0 || !meja}
          onPress={kirimPesanan}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cari: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6, paddingHorizontal: 14, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.garis, backgroundColor: C.bg },
  cariInput: { flex: 1, fontSize: 13.5, color: C.teks, outlineStyle: 'none' } as never,
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  meja: { width: 46, height: 42, borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  mejaOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  mejaTeks: { fontSize: 14, fontWeight: '800', color: C.abu2 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  titik: { width: 14, height: 14, borderRadius: 7 },
  nama: { fontSize: 14.5, fontWeight: '700', color: C.teks },
  harga: { fontSize: 12.5, color: C.abu },
  tambah: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: C.bg, borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
  petunjuk: { fontSize: 12, color: C.abu, lineHeight: 17 },
  bawah: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 8, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.garis },
  peringatan: { fontSize: 12.5, fontWeight: '700', color: C.merah, textAlign: 'center' },
});
