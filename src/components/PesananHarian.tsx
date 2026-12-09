import { Timestamp, collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { db } from '../firebase';
import { jam, rupiah } from '../lib/format';
import { Pesanan, dariDok, usePesanan } from '../store/pesanan';
import { C } from '../theme';
import { Ikon } from './Ikon';
import { Tekan } from './ui';

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const STATUS: Record<Pesanan['status'], string> = {
  diterima: 'Baru',
  diracik: 'Diracik',
  siap: 'Siap',
  diantar: 'Diantar',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

const awalHari = (t: number) => new Date(t).setHours(0, 0, 0, 0);

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// tengah malam sekian hari sebelum waktu t
const hariKe = (t: number, mundur: number) => {
  const d = new Date(awalHari(t));
  d.setDate(d.getDate() - mundur);
  return d.getTime();
};

// Pilih tanggal (tujuh hari per halaman, bisa mundur per minggu), lalu cari pesanan di hari itu.
export function PesananHarian({ sekarang }: { sekarang: number }) {
  const daftar = usePesanan((s) => s.daftar);
  const [mundur, setMundur] = useState(0); // 0 = hari ini
  const [cari, setCari] = useState('');

  const minggu = Math.floor(mundur / 7);
  const tanggal = Array.from({ length: 7 }, (_, i) => {
    const m = minggu * 7 + (6 - i);
    const awalT = hariKe(sekarang, m);
    return { mundur: m, awal: awalT, d: new Date(awalT) };
  });
  const awal = hariKe(sekarang, mundur);
  const akhir = hariKe(sekarang, mundur - 1);

  // Hari ini sudah ada di memori. Hari lampau diambil langsung dari server supaya lengkap.
  const [lampau, setLampau] = useState<{ awal: number; isi: Pesanan[] }>({ awal: 0, isi: [] });
  useEffect(() => {
    if (mundur === 0) return;
    return onSnapshot(
      query(collection(db, 'orders'), where('waktu', '>=', Timestamp.fromMillis(awal)), where('waktu', '<', Timestamp.fromMillis(akhir))),
      (snap) => setLampau({ awal, isi: snap.docs.map((d) => dariDok(d.id, d.data())) }),
      (e) => console.warn('pesanan harian:', e.message),
    );
  }, [mundur, awal, akhir]);
  const memuat = mundur > 0 && lampau.awal !== awal;
  const sumber = mundur === 0 ? daftar.filter((o) => awalHari(o.dibuat) === awal) : memuat ? [] : lampau.isi;

  // pindah satu minggu, posisi harinya tetap
  const geser = (arah: number) => setMundur((m) => Math.max(0, m + arah * 7));
  const kata = cari.trim().toLowerCase();
  const isi = sumber
    .filter(
      (o) =>
        !kata ||
        [o.id, o.namaPelanggan, o.meja ? `meja ${o.meja}` : '', ...o.items.map((x) => x.nama)].join(' ').toLowerCase().includes(kata),
    )
    .sort((a, b) => b.dibuat - a.dibuat);

  return (
    <View style={{ gap: 10 }}>
      <Text style={s.judul}>Pesanan per hari</Text>
      <View style={s.navigasi}>
        <Tekan skala={0.9} onPress={() => geser(1)} style={s.panah}>
          <Ikon n="back" size={18} color={C.teks} />
        </Tekan>
        <Text style={s.rentang}>
          {tanggal[0].d.getDate()} {BULAN[tanggal[0].d.getMonth()]} - {tanggal[6].d.getDate()} {BULAN[tanggal[6].d.getMonth()]} {tanggal[6].d.getFullYear()}
        </Text>
        <Tekan skala={0.9} disabled={minggu === 0} onPress={() => geser(-1)} style={[s.panah, minggu === 0 && { opacity: 0.35 }]}>
          <Ikon n="right" size={18} color={C.teks} />
        </Tekan>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {tanggal.map((t) => {
          const aktif = t.mundur === mundur;
          return (
            <Tekan key={t.awal} isi skala={0.92} onPress={() => setMundur(t.mundur)} style={[s.hari, aktif && s.hariAktif]}>
              <Text style={[s.hariNama, aktif && { color: '#fff' }]}>{t.mundur === 0 ? 'Kini' : HARI[t.d.getDay()]}</Text>
              <Text style={[s.hariAngka, aktif && { color: '#fff' }]}>{String(t.d.getDate()).padStart(2, '0')}</Text>
            </Tekan>
          );
        })}
      </View>

      <View style={s.kartu}>
        <View style={s.cari}>
          <Ikon n="search" size={17} color={C.abu} />
          <TextInput value={cari} onChangeText={setCari} placeholder="Cari nama, meja, atau menu" placeholderTextColor={C.abu} style={s.input} />
        </View>
        {isi.length === 0 ? (
          <Text style={s.kosong}>{memuat ? 'Memuat...' : kata ? 'Tidak ada yang cocok.' : 'Belum ada pesanan di tanggal ini.'}</Text>
        ) : (
          isi.slice(0, 20).map((o, i) => (
            <Animated.View key={o.id} entering={FadeInDown.delay(Math.min(i, 6) * 50).duration(200)} style={s.baris}>
              <Text style={s.jam}>{jam(o.dibuat)}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.nama} numberOfLines={1}>
                  {o.metode === 'meja' ? `Meja ${o.meja ?? '?'}` : o.namaPelanggan || 'Pelanggan'}
                </Text>
                <Text style={s.sub} numberOfLines={1}>{o.items.map((x) => `${x.jumlah}x ${x.nama}`).join(', ')}</Text>
                <Text style={s.sub}>{rupiah(o.total)} · {o.lunas ? 'Lunas' : 'Belum bayar'}</Text>
              </View>
              <View style={s.pil}>
                <Text style={s.pilTeks}>{STATUS[o.status]}</Text>
              </View>
            </Animated.View>
          ))
        )}
        {isi.length > 20 && <Text style={s.kosong}>Menampilkan 20 terbaru. Selengkapnya di tab Antrean.</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  judul: { fontSize: 16, fontWeight: '900', color: C.teks },
  navigasi: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  panah: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', borderWidth: 1, borderColor: C.garis, alignItems: 'center', justifyContent: 'center' },
  rentang: { fontSize: 13, fontWeight: '800', color: C.abu2 },
  hari: { paddingVertical: 9, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: C.garis, alignItems: 'center', gap: 2 },
  hariAktif: { backgroundColor: C.hijau, borderColor: C.hijau },
  hariNama: { fontSize: 10, color: C.abu, fontWeight: '600' },
  hariAngka: { fontSize: 18, fontWeight: '900', color: C.teks },
  kartu: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  cari: { flexDirection: 'row', alignItems: 'center', gap: 8, margin: 12, paddingHorizontal: 14, height: 42, borderRadius: 21, borderWidth: 1, borderColor: C.garis, backgroundColor: C.bg },
  input: { flex: 1, fontSize: 13.5, color: C.teks, outlineStyle: 'none' } as never,
  kosong: { paddingHorizontal: 14, paddingBottom: 14, fontSize: 13, color: C.abu },
  baris: { flexDirection: 'row', gap: 12, padding: 14, borderTopWidth: 1, borderTopColor: C.garis },
  jam: { width: 48, fontSize: 14, fontWeight: '800', color: C.teks },
  nama: { fontSize: 14, fontWeight: '800', color: C.teks },
  sub: { fontSize: 12, color: C.abu2 },
  pil: { alignSelf: 'flex-start', backgroundColor: '#EFEBE3', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  pilTeks: { fontSize: 11.5, fontWeight: '800', color: C.abu2 },
});
