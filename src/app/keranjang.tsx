import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeOutLeft, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GambarItem } from '../components/GambarItem';
import { Ikon } from '../components/Ikon';
import { useToast } from '../components/Toast';
import { Atas, Baris, Kartu, Kosong, Stepper, Tekan, Tombol } from '../components/ui';
import { getar } from '../haptics';
import { rupiah } from '../lib/format';
import { hargaSekarang } from '../lib/item';
import { ingatTujuan } from '../lib/tujuan';
import { useAuth } from '../store/auth';
import { useMenu } from '../store/menu';
import { hitungDiskon, usePromoList } from '../store/promos';
import { useToko } from '../store/toko';
import { hitungSubtotal, useCart } from '../store/cart';
import { usePromo } from '../store/promo';
import { C } from '../theme';

export default function Keranjang() {
  const { bottom } = useSafeAreaInsets();
  const { items: itemsMentah, ubah, clear } = useCart();
  const menu = useMenu();
  const tamu = useAuth((s) => !s.user);
  // harga mengikuti menu terbaru, bukan harga saat item dimasukkan ke keranjang
  const items = useMemo(() => itemsMentah.map((i) => ({ ...i, harga: hargaSekarang(i, menu) })), [itemsMentah, menu]);
  const { kode, pakai } = usePromo();
  const tampil = useToast((s) => s.tampil);
  const [isi, setIsi] = useState(kode ?? '');
  const [konfirmasi, setKonfirmasi] = useState(false);

  const sub = hitungSubtotal(items);
  const promos = usePromoList();
  const promoAktif = promos.find((x) => x.kode === kode);
  const layanan = useToko((st) => st.layanan);
  const diskon = hitungDiskon(promoAktif, sub);
  const total = Math.max(0, sub - diskon) + (items.length ? layanan : 0);

  const terapkan = () => {
    const k = isi.trim().toUpperCase();
    const p = promos.find((x) => x.kode === k);
    if (!p) { getar.tolak(); tampil('Kode promo tidak ditemukan'); return; }
    if (sub < p.min) { getar.tolak(); tampil(`Minimal belanja ${rupiah(p.min)}`); return; }
    pakai(k); setIsi(k); getar.selesai(); tampil(`${k} dipakai`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Atas
        judul="Keranjang"
        kanan={
          items.length > 0 ? (
            <Tekan onPress={() => (konfirmasi ? (clear(), setKonfirmasi(false)) : (setKonfirmasi(true), setTimeout(() => setKonfirmasi(false), 2500)))}>
              <Text style={[styles.kosongkan, konfirmasi && { color: C.merah }]}>{konfirmasi ? 'Yakin?' : 'Kosongkan'}</Text>
            </Tekan>
          ) : undefined
        }
      />
      {items.length === 0 ? (
        <Kosong ikon="bag" judul="Keranjangmu kosong" teks="Yuk pilih kopi favoritmu atau racik sendiri." aksi={<View style={{ alignSelf: 'stretch' }}><Tombol label="Lihat menu" onPress={() => router.replace('/menu')} /></View>} />
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 140 + bottom }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {items.map((it) => (
              <Animated.View key={it.id} entering={FadeInDown.duration(200)} exiting={FadeOutLeft.duration(220)} layout={LinearTransition.duration(200)}>
                <Kartu>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <GambarItem item={it} menu={menu} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={styles.nama}>{it.nama}</Text>
                      {!!it.ukuran && <Text style={styles.sub}>{[it.ukuran, ...it.opsi].join(' · ')}</Text>}
                      {!it.ukuran && it.opsi.length > 0 && <Text style={styles.sub}>{it.opsi.join(' · ')}</Text>}
                      {!!it.catatan && <Text style={[styles.sub, { fontStyle: 'italic' }]}>{`"${it.catatan}"`}</Text>}
                      <Text style={styles.harga}>{rupiah(it.harga * it.jumlah)}</Text>
                    </View>
                    <Stepper kecil nilai={it.jumlah} ubah={(d) => { getar.pilih(); ubah(it.id, d); }} />
                  </View>
                </Kartu>
              </Animated.View>
            ))}

            <Animated.View layout={LinearTransition.duration(200)}>
              <Kartu style={{ gap: 12 }}>
                <Text style={styles.bagian}>Kode promo</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={styles.inputBox}>
                    <Ikon n="tag" size={17} color={C.abu} />
                    <TextInput value={isi} onChangeText={setIsi} autoCapitalize="characters" placeholder="Masukkan kode" placeholderTextColor={C.abu} style={styles.input} onSubmitEditing={terapkan} />
                  </View>
                  <Tekan onPress={terapkan} style={styles.terapkan}>
                    <Text style={styles.terapkanTeks}>Pakai</Text>
                  </Tekan>
                </View>
                {kode && (
                  <Animated.View entering={FadeInDown.duration(200)} style={styles.promoAktif}>
                    <Ikon n="check" size={15} color={C.hijau} w={3} />
                    <Text style={styles.promoTeks}>{kode}: {diskon > 0 ? `hemat ${rupiah(diskon)}` : `minimal belanja ${rupiah((promoAktif?.min ?? 0))}`}</Text>
                    <Tekan onPress={() => { pakai(null); setIsi(''); }}>
                      <Ikon n="x" size={15} color={C.abu2} />
                    </Tekan>
                  </Animated.View>
                )}
              </Kartu>
            </Animated.View>

            <Animated.View layout={LinearTransition.duration(200)}>
              <Kartu style={{ gap: 10 }}>
                <Text style={styles.bagian}>Ringkasan</Text>
                <Baris l="Subtotal" r={rupiah(sub)} />
                {diskon > 0 && <Baris l="Diskon" r={`-${rupiah(diskon)}`} hijau />}
                <Baris l="Biaya layanan" r={rupiah(layanan)} />
                <View style={styles.garis} />
                <Baris l="Total" r={rupiah(total)} tebal />
              </Kartu>
            </Animated.View>
          </ScrollView>
          <View style={[styles.bawah, { paddingBottom: bottom + 12 }]}>
            <Tombol label={tamu ? `Masuk untuk memesan · ${rupiah(total)}` : `Checkout · ${rupiah(total)}`} onPress={() => {
              if (tamu) ingatTujuan('/keranjang');
              router.push(tamu ? '/masuk' : '/checkout');
            }} />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kosongkan: { fontSize: 13, fontWeight: '700', color: C.abu2, textAlign: 'right' },
  nama: { fontSize: 15, fontWeight: '800', color: C.teks },
  sub: { fontSize: 12.5, color: C.abu },
  harga: { fontSize: 14.5, fontWeight: '800', color: C.hijau, marginTop: 2 },
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  inputBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.bg, borderRadius: 12, paddingHorizontal: 12, height: 44, borderWidth: 1, borderColor: C.garis },
  input: { flex: 1, fontSize: 14, color: C.teks, fontWeight: '700', outlineStyle: 'none' } as never,
  terapkan: { backgroundColor: C.hijau, borderRadius: 12, paddingHorizontal: 18, height: 44, alignItems: 'center', justifyContent: 'center' },
  terapkanTeks: { color: '#fff', fontWeight: '800', fontSize: 14 },
  promoAktif: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.hijauMuda, borderRadius: 10, padding: 10 },
  promoTeks: { flex: 1, fontSize: 12.5, fontWeight: '700', color: C.hijau },
  garis: { height: 1, backgroundColor: C.garis },
  bawah: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.garis },
});
