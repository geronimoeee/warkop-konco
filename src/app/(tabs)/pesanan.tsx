import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useToast } from '../../components/Toast';
import { Kartu, Kosong, Tekan, Tombol } from '../../components/ui';
import { KepalaPembeli } from '../../components/KepalaPembeli';
import { getar } from '../../haptics';
import { jam, mmss, rupiah, tanggal } from '../../lib/format';
import { useSekarang } from '../../lib/waktu';
import { useAuth } from '../../store/auth';
import { useCart } from '../../store/cart';
import { indeksStatus, labelMetode, masihAktif, sisaDetik, tahapDari, usePesanan, type Pesanan } from '../../store/pesanan';
import { C } from '../../theme';

function Chip({ teks, warna, bg }: { teks: string; warna: string; bg: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipTeks, { color: warna }]}>{teks}</Text>
    </View>
  );
}

function KartuPesanan({ o, sekarang, i }: { o: Pesanan; sekarang: number; i: number }) {
  const add = useCart((s) => s.add);
  const tampil = useToast((s) => s.tampil);
  const idx = indeksStatus(o, sekarang);
  const aktif = masihAktif(o, sekarang);
  const jumlah = o.items.reduce((n, x) => n + x.jumlah, 0);
  const ringkas = o.items.map((x) => `${x.jumlah}x ${x.nama}`).join(', ');
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(i, 6) * 60).duration(200)}>
      <Tekan skala={0.98} onPress={() => router.push(`/pesanan/${o.id}`)}>
        <Kartu style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.id}>{o.id}</Text>
            <View style={{ flex: 1 }} />
            {o.dibatalkan ? (
              <Chip teks="Dibatalkan" warna={C.merah} bg="#F7DDD8" />
            ) : aktif ? (
              <Chip teks={tahapDari(o)[idx]} warna={C.hijau} bg={C.hijauMuda} />
            ) : (
              <Chip teks="Selesai" warna={C.abu2} bg="#EFEBE3" />
            )}
          </View>
          <Text style={styles.waktu}>
            {tanggal(o.dibuat)} · {jam(o.dibuat)} · {labelMetode(o)}
          </Text>
          <Text style={styles.ringkas} numberOfLines={2}>
            {ringkas}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.total}>
              {jumlah} item · {rupiah(o.total)}
            </Text>
            {aktif ? (
              <Text style={styles.sisa}>~{mmss(sisaDetik(o, sekarang))}</Text>
            ) : (
              <Pressable
                hitSlop={8}
                onPress={() => {
                  o.items.forEach((x) =>
                    add({ produkId: x.produkId, nama: x.nama, harga: x.harga, ukuran: x.ukuran, opsi: x.opsi, catatan: x.catatan, tambahan: x.tambahan, bahan: x.bahan, besar: x.besar, panas: x.panas, gula: x.gula, jumlah: x.jumlah }),
                  );
                  getar.selesai();
                  tampil('Dimasukkan ke keranjang');
                }}
              >
                <Text style={styles.lagi}>Pesan lagi</Text>
              </Pressable>
            )}
          </View>
        </Kartu>
      </Tekan>
    </Animated.View>
  );
}

export default function PesananTab() {
  const tamu = useAuth((s) => !s.user);
  const daftar = usePesanan((s) => s.daftar);
  const sekarang = useSekarang(daftar.length > 0);
  const [tab, setTab] = useState(0);
  const [lebar, setLebar] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withTiming(tab * lebar, { duration: 200 });
  }, [tab, lebar, x]);
  const geser = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const aktif = daftar.filter((o) => masihAktif(o, sekarang));
  const riwayat = daftar.filter((o) => !masihAktif(o, sekarang));
  const data = tab === 0 ? aktif : riwayat;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaPembeli judul="Pesanan" />
      <View style={styles.atas}>
        <View style={styles.seg} onLayout={(e) => setLebar((e.nativeEvent.layout.width - 8) / 2)}>
          <Animated.View style={[styles.segIsi, { width: lebar }, geser]} />
          {['Aktif', 'Riwayat'].map((t, i) => (
            <Pressable key={t} style={styles.segTab} onPress={() => setTab(i)}>
              <Text style={[styles.segTeks, tab === i && { color: C.teks }]}>
                {t}
                {i === 0 && aktif.length > 0 ? ` (${aktif.length})` : ''}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <FlatList
        key={tab}
        data={data}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 30 }}
        ListEmptyComponent={
          <Kosong
            ikon="receipt"
            judul={tamu ? 'Kamu belum masuk' : tab === 0 ? 'Belum ada pesanan aktif' : 'Belum ada riwayat'}
            teks={tamu ? 'Masuk atau daftar untuk memesan dan memantau pesananmu.' : tab === 0 ? 'Pesananmu yang sedang diproses akan muncul di sini.' : 'Pesanan yang sudah selesai akan tersimpan di sini.'}
            aksi={
              <View style={{ alignSelf: 'stretch' }}>
                <Tombol label={tamu ? 'Masuk / Daftar' : 'Pesan sekarang'} onPress={() => router.push(tamu ? '/masuk' : '/menu')} />
              </View>
            }
          />
        }
        renderItem={({ item, index }) => <KartuPesanan o={item} sekarang={sekarang} i={index} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  atas: { paddingHorizontal: 16, gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.garis },
  seg: { flexDirection: 'row', backgroundColor: '#EFEBE3', borderRadius: 14, padding: 4 },
  segIsi: { position: 'absolute', top: 4, left: 4, bottom: 4, borderRadius: 10, backgroundColor: '#fff' },
  segTab: { flex: 1, alignItems: 'center', paddingVertical: 9 },
  segTeks: { fontSize: 14, fontWeight: '800', color: C.abu },
  chip: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  chipTeks: { fontSize: 12, fontWeight: '800' },
  id: { fontSize: 15, fontWeight: '900', color: C.teks },
  waktu: { fontSize: 12.5, color: C.abu },
  ringkas: { fontSize: 13.5, color: C.abu2, lineHeight: 19 },
  total: { fontSize: 14, fontWeight: '800', color: C.teks },
  sisa: { fontSize: 13, fontWeight: '800', color: C.hijau },
  lagi: { fontSize: 13.5, fontWeight: '800', color: C.hijau },
});
