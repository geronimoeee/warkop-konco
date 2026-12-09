// Daftar bahan racik untuk staf. Admin menandai tersedia atau habis.
import { SectionList, StyleSheet, Switch, Text, View } from 'react-native';
import { BAHAN, type Bahan } from '../data';
import { rupiah } from '../lib/format';
import { tandaiBahan, useBahanHabis } from '../store/bahan';
import { C } from '../theme';
import { useToast } from './Toast';

const JENIS = { isian: 'Isian', manis: 'Pemanis', topping: 'Topping' };

export function StokBahan({ cari, admin }: { cari: string; admin: boolean }) {
  const habis = useBahanHabis((s) => s.habis);
  const tampil = useToast((s) => s.tampil);
  const cocok = BAHAN.filter((b) => b.label.toLowerCase().includes(cari.trim().toLowerCase()));
  const bagian = Array.from(new Set(cocok.map((b) => `${JENIS[b.jenis]} · ${b.grup}`))).map((title) => ({
    title,
    data: cocok.filter((b) => `${JENIS[b.jenis]} · ${b.grup}` === title),
  }));

  const ubah = async (b: Bahan, tersedia: boolean) => {
    try {
      await tandaiBahan(b.id, !tersedia);
      tampil(tersedia ? `${b.label} tersedia` : `${b.label} ditandai habis`);
    } catch {
      tampil('Gagal mengubah ketersediaan.');
    }
  };

  return (
    <SectionList
      sections={bagian}
      keyExtractor={(b) => b.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 30 }}
      ListHeaderComponent={
        <Text style={s.info}>
          {admin ? 'Bahan yang habis tidak bisa dipilih pembeli.' : 'Hanya admin yang bisa mengubah ketersediaan bahan.'}
          {habis.length > 0 ? ` Sedang habis: ${habis.length}.` : ''}
        </Text>
      }
      ListEmptyComponent={<Text style={s.info}>Bahan tidak ditemukan.</Text>}
      renderSectionHeader={({ section }) => <Text style={s.judul}>{section.title}</Text>}
      renderItem={({ item }) => {
        const kosong = habis.includes(item.id);
        return (
          <View style={[s.baris, kosong && { opacity: 0.6 }]}>
            <View style={[s.titik, { backgroundColor: item.warna }]} />
            <View style={{ flex: 1 }}>
              <Text style={s.nama}>{item.label}</Text>
              <Text style={s.sub}>
                {rupiah(item.harga)}
                {kosong ? ' · HABIS' : ''}
              </Text>
            </View>
            <Switch
              value={!kosong}
              disabled={!admin}
              onValueChange={(v) => ubah(item, v)}
              trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }}
              thumbColor="#fff"
            />
          </View>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  info: { fontSize: 12.5, color: C.abu, marginBottom: 4 },
  judul: { fontSize: 13, fontWeight: '800', color: C.abu2, marginTop: 12, marginBottom: 6 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.garis, marginBottom: 6 },
  titik: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  nama: { fontSize: 14.5, fontWeight: '800', color: C.teks },
  sub: { fontSize: 12.5, color: C.abu },
});
