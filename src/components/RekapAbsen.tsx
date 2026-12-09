import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { jam } from '../lib/format';
import { Absen, TOLERANSI_MENIT, kunciHari, langgananAbsenBulan, menitTelat } from '../store/absensi';
import { waktuDari } from '../store/pesanan';
import { C } from '../theme';
import { Ikon } from './Ikon';
import { KepalaSub } from './KepalaStaf';
import { Kartu } from './ui';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const durasi = (ms: number) => `${Math.floor(ms / 3600000)} j ${Math.floor((ms % 3600000) / 60000)} m`;

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

type Orang = { uid: string; nama: string; shift: string; hari: Absen[] };

// "2026-12-9" menjadi "Rabu, 9 Desember"
function judulHari(tanggal: string) {
  const [y, m, d] = tanggal.split('-').map(Number);
  const nama = `${HARI[new Date(y, m - 1, d).getDay()]}, ${d} ${BULAN[m - 1]}`;
  return tanggal === kunciHari().tanggal ? `Hari ini · ${nama}` : nama;
}

function BarisHari({ a }: { a: Absen }) {
  const m = waktuDari(a.masukAt);
  const k = waktuDari(a.keluarAt);
  const tl = m ? menitTelat(a, m) : 0;
  const telat = tl > TOLERANSI_MENIT;
  return (
    <View style={s.barisHari}>
      <Text style={s.barisJam}>{m ? jam(m) : '-'}</Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.barisNama} numberOfLines={1}>{a.nama}</Text>
        <Text style={s.barisSub}>
          Shift {a.shift === 'sore' ? 'Sore' : 'Pagi'} · {k ? `pulang ${jam(k)}` : 'belum pulang'}
          {m && k ? ` · ${durasi(k - m)}` : ''}
        </Text>
      </View>
      <View style={[s.pil, { backgroundColor: telat ? '#F7DDD8' : C.hijauMuda }]}>
        <Text style={[s.pilTeks, { color: telat ? C.merah : C.hijau }]}>{telat ? `Telat ${tl} mnt` : 'Tepat'}</Text>
      </View>
    </View>
  );
}

export function RekapAbsen({ tutup }: { tutup: () => void }) {
  const sekarang = kunciHari().bulan.split('-').map(Number);
  const [tahun, setTahun] = useState(sekarang[0]);
  const [bulan, setBulan] = useState(sekarang[1]);
  const [data, setData] = useState<Absen[]>([]);
  const [buka, setBuka] = useState<string | null>(null);
  const [mode, setMode] = useState<'hari' | 'orang'>('hari');

  useEffect(() => langgananAbsenBulan(`${tahun}-${bulan}`, setData), [tahun, bulan]);

  const geser = (d: number) => {
    const t = new Date(tahun, bulan - 1 + d, 1);
    setTahun(t.getFullYear());
    setBulan(t.getMonth() + 1);
  };

  const orang = useMemo(() => {
    const peta = new Map<string, Orang>();
    data.forEach((a) => {
      const o = peta.get(a.uid) ?? { uid: a.uid, nama: a.nama, shift: a.shift, hari: [] };
      o.hari.push(a);
      peta.set(a.uid, o);
    });
    return [...peta.values()]
      .map((o) => ({ ...o, hari: o.hari.sort((x, y) => (waktuDari(y.masukAt) ?? 0) - (waktuDari(x.masukAt) ?? 0)) }))
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [data]);

  // dikelompokkan per tanggal, yang terbaru di atas, urut jam masuk
  const perHari = useMemo(() => {
    const peta = new Map<string, Absen[]>();
    data.forEach((a) => peta.set(a.tanggal, [...(peta.get(a.tanggal) ?? []), a]));
    return [...peta.entries()]
      .sort((a, b) => Number(b[0].split('-')[2]) - Number(a[0].split('-')[2]))
      .map(([tanggal, isi]) => ({ tanggal, isi: isi.sort((x, y) => (waktuDari(x.masukAt) ?? 0) - (waktuDari(y.masukAt) ?? 0)) }));
  }, [data]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
      <KepalaSub judul="Rekap absensi" kembali={tutup} />
      <View style={s.bulan}>
        <Pressable onPress={() => geser(-1)} hitSlop={10}><Ikon n="back" size={20} color={C.teks} /></Pressable>
        <Text style={s.bulanTeks}>{BULAN[bulan - 1]} {tahun}</Text>
        <Pressable onPress={() => geser(1)} hitSlop={10}><Ikon n="right" size={20} color={C.teks} /></Pressable>
      </View>
      <View style={s.pilihan}>
        {([['hari', 'Per tanggal'], ['orang', 'Per orang']] as const).map(([id, label]) => (
          <Pressable key={id} onPress={() => setMode(id)} style={[s.pilih, mode === id && s.pilihAktif]}>
            <Text style={[s.pilihTeks, mode === id && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 30 }}>
        {orang.length === 0 && <Text style={s.kosong}>Belum ada absensi di bulan ini.</Text>}
        {mode === 'hari' &&
          perHari.map((h) => (
            <View key={h.tanggal} style={s.grup}>
              <View style={s.grupKepala}>
                <Text style={s.grupJudul}>{judulHari(h.tanggal)}</Text>
                <Text style={s.grupJumlah}>{h.isi.length} hadir</Text>
              </View>
              {h.isi.map((a) => (
                <BarisHari key={a.id} a={a} />
              ))}
            </View>
          ))}
        {mode === 'orang' && orang.map((o) => {
          let telat = 0;
          let kerja = 0;
          o.hari.forEach((a) => {
            const m = waktuDari(a.masukAt);
            const k = waktuDari(a.keluarAt);
            if (m && menitTelat(a, m) > TOLERANSI_MENIT) telat++;
            if (m && k) kerja += k - m;
          });
          const terbuka = buka === o.uid;
          return (
            <Kartu key={o.uid} style={{ gap: 10 }}>
              <Pressable onPress={() => setBuka(terbuka ? null : o.uid)} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={s.nama}>{o.nama}</Text>
                  <Text style={s.shift}>{o.shift === 'sore' ? 'Sore' : 'Pagi'}</Text>
                  <View style={{ flex: 1 }} />
                  <Ikon n="right" size={16} color={C.abu} />
                </View>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <Text style={s.angka}>{o.hari.length} <Text style={s.angkaLabel}>hari hadir</Text></Text>
                  <Text style={[s.angka, telat > 0 && { color: C.merah }]}>{telat} <Text style={s.angkaLabel}>terlambat</Text></Text>
                  <Text style={s.angka}>{durasi(kerja)} <Text style={s.angkaLabel}>kerja</Text></Text>
                </View>
              </Pressable>
              {terbuka &&
                o.hari.map((a) => {
                  const m = waktuDari(a.masukAt);
                  const k = waktuDari(a.keluarAt);
                  const tl = m ? menitTelat(a, m) : 0;
                  return (
                    <View key={a.id} style={s.hari}>
                      <Text style={s.hariTanggal}>{a.tanggal.split('-').reverse().join('/')}</Text>
                      <Text style={s.hariJam}>{m ? jam(m) : '-'} - {k ? jam(k) : 'belum pulang'}</Text>
                      <Text style={[s.hariStatus, { color: tl > TOLERANSI_MENIT ? C.merah : C.hijau }]}>
                        {tl > TOLERANSI_MENIT ? `telat ${tl} mnt` : 'tepat'}
                      </Text>
                    </View>
                  );
                })}
            </Kartu>
          );
        })}
        <Text style={s.catatan}>Toleransi keterlambatan {TOLERANSI_MENIT} menit. Hari tidak hadir tidak dihitung otomatis.</Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  kepala: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 },
  judul: { fontSize: 18, fontWeight: '700', color: C.teks },
  bulan: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 10 },
  bulanTeks: { fontSize: 16, fontWeight: '800', color: C.teks },
  kosong: { textAlign: 'center', color: C.abu, paddingVertical: 30 },
  nama: { fontSize: 15, fontWeight: '900', color: C.teks },
  shift: { fontSize: 12, fontWeight: '800', color: C.coklat, backgroundColor: C.krem, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  angka: { fontSize: 14, fontWeight: '800', color: C.teks },
  angkaLabel: { fontSize: 12, fontWeight: '600', color: C.abu },
  hari: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F7F4EC', borderRadius: 10, padding: 10 },
  hariTanggal: { fontSize: 13, fontWeight: '800', color: C.teks, width: 78 },
  hariJam: { flex: 1, fontSize: 12.5, color: C.abu2 },
  hariStatus: { fontSize: 12, fontWeight: '800' },
  catatan: { fontSize: 12, color: C.abu, textAlign: 'center', lineHeight: 17 },
  pilihan: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  pilih: { flex: 1, alignItems: 'center', borderRadius: 18, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', paddingVertical: 9 },
  pilihAktif: { backgroundColor: C.hijau, borderColor: C.hijau },
  pilihTeks: { fontSize: 13, fontWeight: '800', color: C.abu2 },
  grup: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  grupKepala: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, backgroundColor: C.krem },
  grupJudul: { fontSize: 14, fontWeight: '900', color: C.teks },
  grupJumlah: { fontSize: 12, fontWeight: '800', color: C.coklat },
  barisHari: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: 1, borderTopColor: C.garis },
  barisJam: { width: 46, fontSize: 14, fontWeight: '800', color: C.teks },
  barisNama: { fontSize: 14, fontWeight: '800', color: C.teks },
  barisSub: { fontSize: 12, color: C.abu2 },
  pil: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  pilTeks: { fontSize: 11.5, fontWeight: '800' },
});
