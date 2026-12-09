import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { router } from 'expo-router';
import { ComponentProps, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ikon } from '../../components/Ikon';
import { KepalaSub } from '../../components/KepalaStaf';
import { Lembar } from '../../components/Lembar';
import { useToast } from '../../components/Toast';
import { Kartu, Kosong, Tekan, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { db } from '../../firebase';
import { rupiah } from '../../lib/format';
import { PROMO_AWAL, labelPromo, useSemuaPromo, type Promo } from '../../store/promos';
import { C } from '../../theme';

type Form = { kode: string; baru: boolean; tipe: 'persen' | 'nominal'; nilai: string; min: string; maks: string; sekali: boolean };
const kosong: Form = { kode: '', baru: true, tipe: 'persen', nilai: '', min: '', maks: '', sekali: true };
const angka = (t: string) => parseInt(t.replace(/\D/g, ''), 10) || 0;

function Kolom({ label, ...p }: { label: string } & ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.abu} {...p} style={s.input} />
    </View>
  );
}

export default function AdminPromo({ tutup }: { tutup?: () => void }) {
  const daftar = useSemuaPromo();
  const tampil = useToast((st) => st.tampil);
  const [form, setForm] = useState<Form | null>(null);
  const [yakin, setYakin] = useState(false);
  const [simpan, setSimpan] = useState(false);
  const ubah = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));

  const isiAwal = async () => {
    try {
      const b = writeBatch(db);
      PROMO_AWAL.forEach(({ kode, ...data }) => b.set(doc(db, 'promos', kode), data));
      await b.commit();
      getar.selesai();
      tampil('Promo awal ditambahkan');
    } catch {
      getar.tolak();
      tampil('Gagal. Pastikan akunmu admin dan Rules sudah dipublikasikan.');
    }
  };

  const aktifkan = async (p: Promo, v: boolean) => {
    try {
      await updateDoc(doc(db, 'promos', p.kode), { aktif: v });
      tampil(v ? `${p.kode} diaktifkan` : `${p.kode} dimatikan`);
    } catch {
      tampil('Gagal mengubah promo.');
    }
  };

  const bukaEdit = (p: Promo) => {
    setYakin(false);
    setForm({ kode: p.kode, baru: false, tipe: p.tipe, nilai: String(p.nilai), min: String(p.min), maks: p.maks ? String(p.maks) : '', sekali: p.sekali !== false });
  };

  const simpanForm = async () => {
    if (!form) return;
    const kode = form.kode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const nilai = angka(form.nilai);
    if (kode.length < 3 || !nilai || (form.tipe === 'persen' && nilai > 100)) {
      tampil('Isi kode (min. 3 huruf) dan nilai dengan benar');
      return;
    }
    if (form.baru && daftar.some((p) => p.kode === kode)) {
      tampil('Kode itu sudah ada');
      return;
    }
    setSimpan(true);
    try {
      await setDoc(
        doc(db, 'promos', kode),
        { tipe: form.tipe, nilai, sekali: form.sekali, min: angka(form.min), maks: form.tipe === 'persen' ? angka(form.maks) : 0, aktif: form.baru ? true : (daftar.find((p) => p.kode === kode)?.aktif ?? true) },
        { merge: true },
      );
      getar.selesai();
      tampil(form.baru ? 'Promo ditambahkan' : 'Promo diperbarui');
      setForm(null);
    } catch {
      getar.tolak();
      tampil('Gagal menyimpan. Cek izin akun.');
    } finally {
      setSimpan(false);
    }
  };

  const hapus = async () => {
    if (!form || form.baru) return;
    if (!yakin) {
      setYakin(true);
      setTimeout(() => setYakin(false), 3000);
      return;
    }
    try {
      await deleteDoc(doc(db, 'promos', form.kode));
      tampil('Promo dihapus');
      setForm(null);
    } catch {
      tampil('Gagal menghapus.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaSub
        judul="Promo"
        kembali={tutup ?? (() => router.navigate('/admin'))}
        kanan={
          <Tekan onPress={() => { setYakin(false); setForm(kosong); }} style={s.tambah}>
            <Ikon n="plus" size={18} color="#fff" w={2.8} />
            <Text style={s.tambahTeks}>Promo</Text>
          </Tekan>
        }
      />
      <FlatList
        data={daftar}
        keyExtractor={(p) => p.kode}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 30 }}
        ListEmptyComponent={
          <Kosong
            ikon="tag"
            judul="Belum ada promo di Firestore"
            teks="Pelanggan sekarang melihat promo bawaan. Isi promo awal supaya bisa kamu atur."
            aksi={
              <View style={{ alignSelf: 'stretch' }}>
                <Tombol label="Isi promo awal" onPress={isiAwal} />
              </View>
            }
          />
        }
        renderItem={({ item }) => (
          <Animated.View entering={FadeInDown.duration(200)} layout={LinearTransition.duration(200)}>
            <Tekan skala={0.98} onPress={() => bukaEdit(item)}>
              <Kartu style={[s.baris, !item.aktif && { opacity: 0.6 }]}>
                <View style={s.ikon}>
                  <Ikon n="tag" size={20} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.kode}>{item.kode}</Text>
                  <Text style={s.sub}>
                    {labelPromo(item)} · min. {rupiah(item.min)}
                  </Text>
                </View>
                <Switch value={item.aktif} onValueChange={(v) => aktifkan(item, v)} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
              </Kartu>
            </Tekan>
          </Animated.View>
        )}
      />

      <Lembar tampil={!!form} tutup={() => setForm(null)}>
        {form && (
          <>
            <Text style={s.lembarJudul}>{form.baru ? 'Promo baru' : `Ubah ${form.kode}`}</Text>
            {form.baru && <Kolom label="Kode" value={form.kode} onChangeText={(t) => ubah({ kode: t.toUpperCase() })} autoCapitalize="characters" placeholder="KONCO20" />}
            <View style={{ gap: 6 }}>
              <Text style={s.label}>Jenis potongan</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['persen', 'nominal'] as const).map((t) => (
                  <Pressable key={t} onPress={() => ubah({ tipe: t })} style={[s.pil, form.tipe === t && s.pilOn]}>
                    <Text style={[s.pilTeks, form.tipe === t && { color: C.hijau }]}>{t === 'persen' ? 'Persen (%)' : 'Nominal (Rp)'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Kolom label={form.tipe === 'persen' ? 'Besar diskon (%)' : 'Besar potongan (Rp)'} value={form.nilai} onChangeText={(t) => ubah({ nilai: t })} keyboardType="number-pad" />
            <Kolom label="Minimal belanja (Rp)" value={form.min} onChangeText={(t) => ubah({ min: t })} keyboardType="number-pad" placeholder="0" />
            {form.tipe === 'persen' && <Kolom label="Diskon maksimal (Rp, kosongkan jika tanpa batas)" value={form.maks} onChangeText={(t) => ubah({ maks: t })} keyboardType="number-pad" />}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={s.label}>Sekali pakai per akun</Text>
              <Switch value={form.sekali} onValueChange={(v) => ubah({ sekali: v })} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
            </View>
            <Tombol label={simpan ? 'Menyimpan...' : 'Simpan'} onPress={simpanForm} disabled={simpan} />
            {!form.baru && <Tombol tipe="garis" label={yakin ? 'Ketuk lagi untuk menghapus' : 'Hapus promo'} onPress={hapus} />}
          </>
        )}
      </Lembar>
    </View>
  );
}

const s = StyleSheet.create({
  tambah: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.hijau, borderRadius: 14, paddingHorizontal: 14, height: 40 },
  tambahTeks: { color: '#fff', fontWeight: '800', fontSize: 14 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  ikon: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  kode: { fontSize: 15, fontWeight: '900', color: C.teks },
  sub: { fontSize: 12.5, color: C.abu, marginTop: 2 },
  latar: { flex: 1, backgroundColor: 'rgba(20,16,10,0.4)' },
  lembar: { backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D9D5CE' },
  lembarJudul: { fontSize: 18, fontWeight: '900', color: C.teks },
  label: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  input: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
  pil: { borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 9 },
  pilOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  pilTeks: { fontSize: 13.5, fontWeight: '700', color: C.abu2 },
});
