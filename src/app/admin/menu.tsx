import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { ComponentProps, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ikon } from '../../components/Ikon';
import { KepalaStaf } from '../../components/KepalaStaf';
import { StokBahan } from '../../components/StokBahan';
import { useToast } from '../../components/Toast';
import { Kosong, Tekan, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { db } from '../../firebase';
import { rupiah } from '../../lib/format';
import { MENU, type Bentuk, type Kategori, type Produk } from '../../menu';
import { Lembar } from '../../components/Lembar';
import { useAuth } from '../../store/auth';
import { useMenuStore } from '../../store/menu';
import { C } from '../../theme';

const WARNA = ['#A8754F', '#3B2418', '#C79A6B', '#8DB36B', '#6B3E2A', '#E8C547', '#B5303B', '#D9A441'];
const KAT: { id: Kategori; label: string }[] = [
  { id: 'kopi', label: 'Kopi' },
  { id: 'nonkopi', label: 'Non-Kopi' },
  { id: 'makanan', label: 'Makanan' },
];
const BENTUK: { id: Bentuk; label: string }[] = [
  { id: 'gelas', label: 'Gelas' },
  { id: 'mug', label: 'Mug' },
  { id: 'piring', label: 'Piring' },
];

type Form = {
  id?: string;
  nama: string;
  kategori: Kategori;
  harga: string;
  deskripsi: string;
  bentuk: Bentuk;
  warna: string;
  populer: boolean;
  baru: boolean;
  bisaPanas: boolean;
};

const kosong: Form = { nama: '', kategori: 'kopi', harga: '', deskripsi: '', bentuk: 'gelas', warna: WARNA[0], populer: false, baru: false, bisaPanas: false };

const slug = (t: string) =>
  t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) + '-' + Math.floor(Math.random() * 1000).toString(36);

function Kolom({ label, ...p }: { label: string } & ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.abu} {...p} style={[s.input, p.multiline && { minHeight: 70, textAlignVertical: 'top' }]} />
    </View>
  );
}

function Pilih<T extends string>({ daftar, nilai, ubah }: { daftar: { id: T; label: string }[]; nilai: T; ubah: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      {daftar.map((d) => (
        <Pressable key={d.id} onPress={() => ubah(d.id)} style={[s.pil, nilai === d.id && s.pilOn]}>
          <Text style={[s.pilTeks, nilai === d.id && { color: C.hijau }]}>{d.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function AdminMenu() {
  const [cari, setCari] = useState('');
  const [lihat, setLihat] = useState<'menu' | 'bahan'>('menu');
  const tinggiLayar = useWindowDimensions().height;
  const daftar = useMenuStore((st) => st.daftar);
  // Admin mengelola menu penuh; barista hanya menandai tersedia atau habis.
  const admin = useAuth((st) => st.peran) === 'admin';
  const tampil = useToast((st) => st.tampil);
  const [form, setForm] = useState<Form | null>(null);
  const [yakin, setYakin] = useState(false);
  const [simpan, setSimpan] = useState(false);
  const [yakinNol, setYakinNol] = useState(false);

  const ubah = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));

  const isiAwal = async () => {
    try {
      const b = writeBatch(db);
      MENU.forEach(({ id, ...data }) => b.set(doc(db, 'menu', id), data));
      await b.commit();
      getar.selesai();
      tampil(`${MENU.length} menu awal ditambahkan`);
    } catch {
      getar.tolak();
      tampil('Gagal. Pastikan akunmu admin dan Rules sudah dipublikasikan.');
    }
  };

  const sedia = async (p: Produk, v: boolean) => {
    try {
      await updateDoc(doc(db, 'menu', p.id), { habis: !v });
      tampil(v ? `${p.nama} tersedia` : `${p.nama} ditandai habis`);
    } catch {
      tampil('Gagal mengubah ketersediaan.');
    }
  };

  const bukaEdit = (p: Produk) => {
    setYakin(false);
    setForm({
      id: p.id,
      nama: p.nama,
      kategori: p.kategori,
      harga: String(p.harga),
      deskripsi: p.deskripsi,
      bentuk: p.bentuk,
      warna: p.warna,
      populer: !!p.populer,
      baru: !!p.baru,
      bisaPanas: !!p.bisaPanas,
    });
  };

  const simpanForm = async () => {
    if (!form) return;
    const harga = parseInt(form.harga.replace(/\D/g, ''), 10);
    if (form.nama.trim().length < 2 || !harga) {
      tampil('Isi nama dan harga dengan benar');
      return;
    }
    setSimpan(true);
    try {
      const id = form.id ?? slug(form.nama);
      const lama = daftar.find((x) => x.id === id);
      await setDoc(
        doc(db, 'menu', id),
        {
          nama: form.nama.trim(),
          kategori: form.kategori,
          harga,
          deskripsi: form.deskripsi.trim(),
          bentuk: form.kategori === 'makanan' ? 'piring' : form.bentuk,
          warna: form.warna,
          populer: form.populer,
          baru: form.baru,
          bisaPanas: form.bisaPanas,
          rating: lama?.rating ?? 4.5,
          terjual: lama?.terjual ?? 0,
          habis: lama?.habis ?? false,
        },
        { merge: true },
      );
      getar.selesai();
      tampil(form.id ? 'Menu diperbarui' : 'Menu ditambahkan');
      setForm(null);
    } catch {
      getar.tolak();
      tampil('Gagal menyimpan. Cek izin akun.');
    } finally {
      setSimpan(false);
    }
  };

  const hapus = async () => {
    if (!form?.id) return;
    if (!yakin) {
      setYakin(true);
      setTimeout(() => setYakin(false), 3000);
      return;
    }
    try {
      await deleteDoc(doc(db, 'menu', form.id));
      tampil('Menu dihapus');
      setForm(null);
    } catch {
      tampil('Gagal menghapus.');
    }
  };

  const nolkan = async () => {
    if (!yakinNol) {
      setYakinNol(true);
      setTimeout(() => setYakinNol(false), 3000);
      return;
    }
    try {
      const b = writeBatch(db);
      daftar.forEach((p) => b.update(doc(db, 'menu', p.id), { terjual: 0, ratingTotal: 0, ratingJumlah: 0 }));
      await b.commit();
      setYakinNol(false);
      getar.selesai();
      tampil('Jumlah terjual dinolkan');
    } catch {
      tampil('Gagal menolkan.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaStaf judul={admin ? 'Kelola menu' : 'Stok menu'} />
      <View style={s.seg}>
        <Pilih daftar={[{ id: 'menu', label: 'Menu' }, { id: 'bahan', label: 'Bahan racik & topping' }]} nilai={lihat} ubah={setLihat} />
      </View>
      <View style={s.atas}>
        <View style={s.cari}>
          <Ikon n="search" size={17} color={C.abu} />
          <TextInput value={cari} onChangeText={setCari} placeholder={lihat === 'menu' ? 'Cari menu' : 'Cari bahan'} placeholderTextColor={C.abu} style={s.cariInput} />
        </View>
        {admin && lihat === 'menu' && (
          <Tekan onPress={() => { setYakin(false); setForm(kosong); }} style={s.tambah}>
            <Ikon n="plus" size={18} color="#fff" w={2.8} />
            <Text style={s.tambahTeks}>Menu</Text>
          </Tekan>
        )}
      </View>

      {lihat === 'bahan' ? (
        <StokBahan cari={cari} admin={admin} />
      ) : (
      <FlatList
        data={daftar.filter((p) => p.nama.toLowerCase().includes(cari.trim().toLowerCase()))}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 30 }}
        ListHeaderComponent={
          admin && daftar.length > 0 ? (
            <Pressable onPress={nolkan} style={s.nol}>
              <Text style={s.nolTeks}>{yakinNol ? 'Ketuk lagi untuk menolkan semua jumlah terjual' : 'Nolkan jumlah terjual (hapus angka contoh)'}</Text>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={
          <Kosong
            ikon="cup"
            judul="Belum ada menu di Firestore"
            teks="Pelanggan sekarang melihat menu bawaan. Isi menu awal supaya bisa kamu ubah dan tandai habis."
            aksi={
              admin ? (
                <View style={{ alignSelf: 'stretch' }}>
                  <Tombol label={`Isi ${MENU.length} menu awal`} onPress={isiAwal} />
                </View>
              ) : undefined
            }
          />
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.duration(200)} layout={LinearTransition.duration(200)}>
            <Tekan skala={0.98} onPress={admin ? () => bukaEdit(item) : undefined}>
              <View style={[s.baris, index === 0 && s.pertama, item.habis && { opacity: 0.6 }]}>
                <View style={[s.swatch, { backgroundColor: item.warna }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.nama} numberOfLines={1}>{item.nama}</Text>
                  <Text style={s.sub}>
                    {item.kategori === 'nonkopi' ? 'Non-Kopi' : item.kategori === 'kopi' ? 'Kopi' : 'Makanan'} · {rupiah(item.harga)}
                    {item.habis ? ' · HABIS' : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'center', gap: 2 }}>
                  <Switch value={!item.habis} onValueChange={(v) => sedia(item, v)} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
                  <Text style={s.tersedia}>Tersedia</Text>
                </View>
              </View>
            </Tekan>
          </Animated.View>
        )}
      />
      )}

      <Lembar tampil={!!form} tutup={() => setForm(null)}>
        {form && (
          <>
            <Text style={s.lembarJudul}>{form.id ? 'Ubah menu' : 'Menu baru'}</Text>
            <ScrollView style={{ maxHeight: Math.max(240, tinggiLayar - 340) }} contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Kolom label="Nama" value={form.nama} onChangeText={(t) => ubah({ nama: t })} />
              <View style={{ gap: 6 }}>
                <Text style={s.label}>Kategori</Text>
                <Pilih daftar={KAT} nilai={form.kategori} ubah={(v) => ubah({ kategori: v, bentuk: v === 'makanan' ? 'piring' : form.bentuk === 'piring' ? 'gelas' : form.bentuk })} />
              </View>
              <Kolom label={form.bisaPanas ? 'Harga dingin (Rp), panas Rp3.000 lebih murah' : 'Harga (Rp)'} value={form.harga} onChangeText={(t) => ubah({ harga: t })} keyboardType="number-pad" placeholder="18000" />
              <Kolom label="Deskripsi" value={form.deskripsi} onChangeText={(t) => ubah({ deskripsi: t })} multiline />
              {form.kategori !== 'makanan' && (
                <View style={{ gap: 6 }}>
                  <Text style={s.label}>Disajikan di</Text>
                  <Pilih daftar={BENTUK.filter((b) => b.id !== 'piring')} nilai={form.bentuk} ubah={(v) => ubah({ bentuk: v })} />
                </View>
              )}
              <View style={{ gap: 6 }}>
                <Text style={s.label}>Warna</Text>
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  {WARNA.map((w) => (
                    <Pressable key={w} onPress={() => ubah({ warna: w })} style={[s.warna, { backgroundColor: w }, form.warna === w && s.warnaOn]} />
                  ))}
                </View>
              </View>
              <View style={s.saklar}>
                <Text style={s.saklarTeks}>Tandai Terlaris</Text>
                <Switch value={form.populer} onValueChange={(v) => ubah({ populer: v })} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
              </View>
              <View style={s.saklar}>
                <Text style={s.saklarTeks}>Tandai Baru</Text>
                <Switch value={form.baru} onValueChange={(v) => ubah({ baru: v })} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
              </View>
              {form.kategori !== 'makanan' && (
                <View style={s.saklar}>
                  <Text style={s.saklarTeks}>Bisa disajikan panas dan dingin</Text>
                  <Switch value={form.bisaPanas} onValueChange={(v) => ubah({ bisaPanas: v })} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
                </View>
              )}
            </ScrollView>
            <View style={{ gap: 10 }}>
              <Tombol label={simpan ? 'Menyimpan...' : 'Simpan'} onPress={simpanForm} disabled={simpan} />
              {form.id && <Tombol tipe="garis" label={yakin ? 'Ketuk lagi untuk menghapus' : 'Hapus menu'} onPress={hapus} />}
            </View>
          </>
        )}
      </Lembar>
    </View>
  );
}

const s = StyleSheet.create({
  seg: { paddingHorizontal: 16, paddingBottom: 8 },
  atas: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 8 },
  cari: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 42, borderRadius: 21, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff' },
  cariInput: { flex: 1, fontSize: 13.5, color: C.teks, outlineStyle: 'none' } as never,
  pertama: { borderTopWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  tambah: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.hijau, borderRadius: 14, paddingHorizontal: 14, height: 40 },
  nol: { alignSelf: 'flex-start', borderRadius: 10, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 8 },
  nolTeks: { fontSize: 12, fontWeight: '700', color: C.abu2 },
  tambahTeks: { color: '#fff', fontWeight: '800', fontSize: 14 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#fff', borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: C.garis },
  swatch: { width: 40, height: 40, borderRadius: 12 },
  nama: { fontSize: 14.5, fontWeight: '800', color: C.teks },
  sub: { fontSize: 12.5, color: C.abu, marginTop: 2 },
  tersedia: { fontSize: 10.5, color: C.abu, fontWeight: '600' },
  latar: { flex: 1, backgroundColor: 'rgba(20,16,10,0.4)' },
  lembar: { backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D9D5CE' },
  lembarJudul: { fontSize: 18, fontWeight: '900', color: C.teks },
  label: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  input: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
  pil: { borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 9 },
  pilOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  pilTeks: { fontSize: 13.5, fontWeight: '700', color: C.abu2 },
  warna: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: 'transparent' },
  warnaOn: { borderColor: C.teks },
  saklar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saklarTeks: { fontSize: 14, fontWeight: '600', color: C.teks },
});
