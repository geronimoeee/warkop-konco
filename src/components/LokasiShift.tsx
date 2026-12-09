import { doc, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { getar } from '../haptics';
import { db } from '../firebase';
import { ambilLokasi, pesanLokasi } from '../lib/lokasi';
import { useToko } from '../store/toko';
import { C } from '../theme';
import { useToast } from './Toast';
import { Kartu, Tombol } from './ui';

const angka = (t: string) => parseInt(t.replace(/\D/g, ''), 10) || 0;
const jamSah = (t: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(t.trim());

function Kolom({ label, ...p }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.abu} {...p} style={s.input} />
    </View>
  );
}

// Admin: titik lokasi kedai dan jam shift untuk absensi.
export function LokasiShift() {
  const toko = useToko();
  const tampil = useToast((st) => st.tampil);
  const [radius, setRadius] = useState(String(toko.radius));
  const [pagiMulai, setPagiMulai] = useState(toko.pagiMulai);
  const [pagiSelesai, setPagiSelesai] = useState(toko.pagiSelesai);
  const [soreMulai, setSoreMulai] = useState(toko.soreMulai);
  const [soreSelesai, setSoreSelesai] = useState(toko.soreSelesai);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    setRadius(String(toko.radius));
    setPagiMulai(toko.pagiMulai);
    setPagiSelesai(toko.pagiSelesai);
    setSoreMulai(toko.soreMulai);
    setSoreSelesai(toko.soreSelesai);
  }, [toko.radius, toko.pagiMulai, toko.pagiSelesai, toko.soreMulai, toko.soreSelesai]);

  const tulis = async (data: Record<string, unknown>, pesan: string) => {
    try {
      await setDoc(doc(db, 'settings', 'toko'), data, { merge: true });
      getar.selesai();
      tampil(pesan);
    } catch {
      getar.tolak();
      tampil('Gagal menyimpan. Hanya admin yang boleh mengubah ini.');
    }
  };

  const pakaiLokasi = async () => {
    setProses(true);
    try {
      const l = await ambilLokasi();
      await tulis({ lat: l.lat, lng: l.lng }, l.akurasi > 50 ? `Lokasi disimpan, tapi akurasi ±${Math.round(l.akurasi)} m. Ulangi di area terbuka.` : 'Lokasi kedai disimpan');
    } catch (e) {
      tampil(pesanLokasi(e));
    } finally {
      setProses(false);
    }
  };

  const simpan = async () => {
    if (![pagiMulai, pagiSelesai, soreMulai, soreSelesai].every(jamSah)) return tampil('Format jam harus HH:MM, contoh 08:00');
    await tulis(
      { radius: Math.min(500, Math.max(20, angka(radius))), pagiMulai: pagiMulai.trim(), pagiSelesai: pagiSelesai.trim(), soreMulai: soreMulai.trim(), soreSelesai: soreSelesai.trim() },
      'Pengaturan absensi disimpan',
    );
  };

  return (
    <Kartu style={{ gap: 12 }}>
      <Text style={s.bagian}>Lokasi dan shift (absensi)</Text>
      <Text style={s.petunjuk}>
        {toko.lat != null && toko.lng != null
          ? `Lokasi kedai: ${toko.lat.toFixed(5)}, ${toko.lng.toFixed(5)}`
          : 'Lokasi kedai belum diatur. Berdirilah di dalam kedai, lalu tekan tombol di bawah.'}
      </Text>
      <Tombol tipe="garis" ikon="pin" label={proses ? 'Membaca lokasi...' : 'Pakai posisiku sekarang sebagai lokasi kedai'} disabled={proses} onPress={pakaiLokasi} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Kolom label="Radius absen (m)" value={radius} onChangeText={setRadius} keyboardType="number-pad" />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Kolom label="Pagi mulai" value={pagiMulai} onChangeText={setPagiMulai} placeholder="08:00" />
        <Kolom label="Pagi selesai" value={pagiSelesai} onChangeText={setPagiSelesai} placeholder="15:00" />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Kolom label="Sore mulai" value={soreMulai} onChangeText={setSoreMulai} placeholder="15:00" />
        <Kolom label="Sore selesai" value={soreSelesai} onChangeText={setSoreSelesai} placeholder="22:00" />
      </View>
      <Tombol label="Simpan pengaturan absensi" onPress={simpan} />
    </Kartu>
  );
}

const s = StyleSheet.create({
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  petunjuk: { fontSize: 12.5, color: C.abu2, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  input: { backgroundColor: C.bg, borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
});
