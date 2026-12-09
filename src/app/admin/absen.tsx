import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ikon } from '../../components/Ikon';
import { KepalaStaf, inisial, useNamaStaf } from '../../components/KepalaStaf';
import { Lembar } from '../../components/Lembar';
import { useToast } from '../../components/Toast';
import { Kartu, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { jam } from '../../lib/format';
import { ambilLokasi, jarakMeter, pesanLokasi } from '../../lib/lokasi';
import { useSekarang } from '../../lib/waktu';
import { Absen, TOLERANSI_MENIT, catatMasuk, catatPulang, idAbsen, menitTelat, useAbsensi, kunciHari, msJam } from '../../store/absensi';
import { useAuth } from '../../store/auth';
import { waktuDari } from '../../store/pesanan';
import { useToko } from '../../store/toko';
import { C } from '../../theme';

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MAKS_AKURASI = 100; // meter

function statusMasuk(a: Absen) {
  const t = waktuDari(a.masukAt);
  if (!t) return { teks: 'Tercatat', warna: C.abu2, bg: '#EFEBE3' };
  const telat = menitTelat(a, t);
  return telat <= TOLERANSI_MENIT
    ? { teks: 'Tepat waktu', warna: C.hijau, bg: C.hijauMuda }
    : { teks: `Terlambat ${telat} mnt`, warna: C.merah, bg: '#F7DDD8' };
}

export default function AbsenScreen() {
  const nama = useNamaStaf();
  const user = useAuth((s) => s.user);
  const namaStaf = useAuth((s) => s.namaStaf);
  const shift = useAuth((s) => s.shift);
  const toko = useToko();
  const riwayat = useAbsensi((s) => s.riwayat);
  const tampil = useToast((s) => s.tampil);
  const sekarang = useSekarang(true);
  const [proses, setProses] = useState(false);
  const [info, setInfo] = useState('');
  const [konfirmasi, setKonfirmasi] = useState(false);

  const adaShift = shift === 'pagi' || shift === 'sore';
  const mulai = shift === 'sore' ? toko.soreMulai : toko.pagiMulai;
  const selesai = shift === 'sore' ? toko.soreSelesai : toko.pagiSelesai;
  const hariIni = user ? riwayat.find((a) => a.id === idAbsen(user.uid, sekarang)) : undefined;
  const sudahMasuk = !!hariIni;
  const sudahPulang = !!hariIni?.keluarAt;
  const kedaiSiap = toko.lat != null && toko.lng != null;
  const d = new Date(sekarang);

  // pulang baru bisa saat shift sudah selesai (pas jamnya juga boleh), sama dengan Rules
  const hariKunci = kunciHari(sekarang).tanggal;
  const akhirShift = msJam(hariKunci, selesai);
  const belumJamPulang = sudahMasuk && !sudahPulang && akhirShift > msJam(hariKunci, mulai) && sekarang < akhirShift;

  // Ketukan pertama hanya membuka konfirmasi; absen baru dicatat setelah disetujui.
  const minta = () => {
    if (!user || proses || belumJamPulang) return;
    if (!kedaiSiap) return setInfo('Admin belum mengatur lokasi kedai. Minta admin mengaturnya di tab Toko.');
    if (!sudahMasuk) {
      const awal = msJam(hariKunci, mulai);
      if (Date.now() < awal - 3600000) return setInfo(`Absen masuk dibuka pukul ${jam(awal - 3600000)}.`);
      if (akhirShift > awal && Date.now() > akhirShift + 59999) return setInfo('Shift kamu hari ini sudah selesai.');
    }
    setInfo('');
    setKonfirmasi(true);
  };

  const tekan = async () => {
    setKonfirmasi(false);
    if (!user || proses) return;
    if (!kedaiSiap) return setInfo('Admin belum mengatur lokasi kedai. Minta admin mengaturnya di tab Toko.');
    if (!sudahMasuk) {
      // sama dengan Rules: dibuka 60 menit sebelum shift, ditutup saat shift selesai
      const { tanggal: tgl } = kunciHari(Date.now());
      const awal = msJam(tgl, mulai);
      const akhir = msJam(tgl, selesai);
      if (Date.now() < awal - 3600000) return setInfo(`Absen masuk dibuka pukul ${jam(awal - 3600000)}.`);
      if (akhir > awal && Date.now() > akhir + 59999) return setInfo('Shift kamu hari ini sudah selesai.');
    }
    setProses(true);
    setInfo('');
    try {
      const lok = await ambilLokasi();
      if (lok.palsu) {
        getar.tolak();
        return setInfo('Lokasi terdeteksi palsu (mock). Matikan aplikasi pemalsu lokasi.');
      }
      if (lok.akurasi > MAKS_AKURASI) {
        getar.tolak();
        return setInfo(`Akurasi lokasi kurang baik (±${Math.round(lok.akurasi)} m). Coba lagi di area terbuka.`);
      }
      const jarak = jarakMeter(lok, { lat: toko.lat as number, lng: toko.lng as number });
      if (jarak > toko.radius) {
        getar.tolak();
        return setInfo(`Kamu ${Math.round(jarak)} m dari kedai. Absen hanya bisa dalam radius ${toko.radius} m.`);
      }
      if (!sudahMasuk) {
        await catatMasuk({ uid: user.uid, nama: namaStaf || user.displayName || 'Staf', shift, jadwalMulai: mulai, jadwalSelesai: selesai }, lok, jarak);
        tampil('Absen masuk tercatat');
      } else {
        await catatPulang(user.uid, lok, jarak);
        tampil('Absen pulang tercatat');
      }
      getar.selesai();
      setInfo(`Jarak dari kedai ${Math.round(jarak)} m.`);
    } catch (e) {
      getar.tolak();
      const kode = (e as { code?: string })?.code;
      setInfo(kode === 'permission-denied' ? 'Absen ditolak server. Cek jam HP dan lokasi, lalu coba lagi.' : pesanLokasi(e));
    } finally {
      setProses(false);
    }
  };

  const status = hariIni ? statusMasuk(hariIni) : undefined;
  const masukMs = hariIni ? waktuDari(hariIni.masukAt) : undefined;
  const keluarMs = hariIni ? waktuDari(hariIni.keluarAt) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    <KepalaStaf judul="Absen" />
    <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 30, gap: 14 }} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeInDown.duration(200)} style={s.hero}>
        <View style={s.avatar}>
          <Text style={s.avatarTeks}>{inisial(nama)}</Text>
        </View>
        <Text style={s.hari}>{NAMA_HARI[d.getDay()]}, {d.getDate()} {['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][d.getMonth()]} {d.getFullYear()}</Text>
        <Text style={s.jamBesar}>{jam(sekarang)}</Text>
        <Text style={s.shift}>
          {adaShift ? `Shift ${shift === 'sore' ? 'Sore' : 'Pagi'} · ${mulai} - ${selesai}` : 'Shift kamu belum diatur. Minta admin mengaturnya.'}
        </Text>
        {status && (
          <View style={[s.chip, { backgroundColor: status.bg, alignSelf: 'center' }]}>
            <Text style={[s.chipTeks, { color: status.warna }]}>{status.teks}</Text>
          </View>
        )}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(50).duration(200)}>
        <Kartu>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[s.bulat, !!masukMs && { backgroundColor: C.hijauMuda }]}>
              <Ikon n="right" size={18} color={masukMs ? C.hijau : C.abu2} />
            </View>
            <View>
              <Text style={s.catatan}>Datang</Text>
              <Text style={s.barisTeks}>{masukMs ? jam(masukMs) : 'Belum'}</Text>
              {!!hariIni && <Text style={s.catatan}>{hariIni.masukJarak ?? '?'} m</Text>}
            </View>
            <View style={[s.putus, !!keluarMs && { borderColor: C.hijauGaris }]} />
            <View style={[s.bulat, !!keluarMs && { backgroundColor: C.hijauMuda }]}>
              <Ikon n="logout" size={18} color={keluarMs ? C.hijau : C.abu2} />
            </View>
            <View>
              <Text style={s.catatan}>Pulang</Text>
              <Text style={s.barisTeks}>{keluarMs ? jam(keluarMs) : 'Belum'}</Text>
            </View>
          </View>
        </Kartu>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80).duration(200)} style={{ gap: 10 }}>
        <Tombol
          ikon="pin"
          label={proses ? 'Membaca lokasi...' : sudahPulang ? 'Sudah selesai hari ini' : belumJamPulang ? `Absen pulang dibuka ${jam(akhirShift)}` : sudahMasuk ? 'Absen pulang' : 'Absen masuk'}
          disabled={proses || sudahPulang || belumJamPulang || !adaShift}
          onPress={minta}
        />
        {!!info && (
          <View style={s.info}>
            <Text style={s.infoTeks}>{info}</Text>
          </View>
        )}
        {!kedaiSiap && (
          <Text style={s.catatan}>Lokasi kedai belum diatur admin, jadi absen belum bisa dipakai.</Text>
        )}
        <Text style={s.catatan}>
          Lokasi hanya dibaca saat kamu menekan tombol, tidak dilacak terus-menerus. Absen hanya bisa dalam radius {toko.radius} m dari kedai.
        </Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(160).duration(200)} style={s.daftar}>
        <Text style={s.daftarJudul}>Riwayat absen</Text>
        {riwayat.length === 0 ? (
          <Text style={[s.catatan, { paddingHorizontal: 14, paddingBottom: 14 }]}>Belum ada catatan.</Text>
        ) : (
          riwayat.slice(0, 14).map((a) => {
            const st = statusMasuk(a);
            const m = waktuDari(a.masukAt);
            const k = waktuDari(a.keluarAt);
            return (
              <View key={a.id} style={s.riwayat}>
                <Text style={s.riwayatJam}>{m ? jam(m) : '-'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.riwayatTanggal}>{a.tanggal.split('-').reverse().join('/')}</Text>
                  <Text style={s.catatan}>{k ? `Pulang ${jam(k)}` : 'Belum pulang'}</Text>
                </View>
                <View style={[s.chip, { backgroundColor: st.bg }]}>
                  <Text style={[s.chipTeks, { color: st.warna }]}>{st.teks}</Text>
                </View>
              </View>
            );
          })
        )}
      </Animated.View>
    </ScrollView>

      <Lembar tampil={konfirmasi} tutup={() => setKonfirmasi(false)}>
        <>
          <Text style={s.lembarJudul}>{sudahMasuk ? 'Absen pulang sekarang?' : 'Absen masuk sekarang?'}</Text>
          <Text style={s.lembarTeks}>
            {nama} · Shift {shift === 'sore' ? 'Sore' : 'Pagi'} {mulai} - {selesai}. Pukul {jam(sekarang)}. Setelah dicatat tidak bisa kamu ubah.
          </Text>
          <Tombol ikon="check" label={sudahMasuk ? 'Ya, absen pulang' : 'Ya, absen masuk'} onPress={tekan} />
          <Tombol tipe="garis" label="Batal" onPress={() => setKonfirmasi(false)} />
        </>
      </Lembar>
    </View>
  );
}

const s = StyleSheet.create({
  lembarJudul: { fontSize: 18, fontWeight: '900', color: C.teks },
  lembarTeks: { fontSize: 13.5, color: C.abu2, lineHeight: 20 },
  hero: { backgroundColor: C.hijau, borderRadius: 26, padding: 18, alignItems: 'center', gap: 4 },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#fff', borderWidth: 3, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  avatarTeks: { fontSize: 20, fontWeight: '900', color: C.hijau },
  hari: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  jamBesar: { fontSize: 44, fontWeight: '900', color: '#fff' },
  shift: { fontSize: 13.5, fontWeight: '700', color: '#fff', textAlign: 'center' },
  chip: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 },
  chipTeks: { fontSize: 12, fontWeight: '800' },
  info: { backgroundColor: C.krem, borderRadius: 12, padding: 12 },
  infoTeks: { fontSize: 13, fontWeight: '700', color: C.coklat },
  catatan: { fontSize: 12.5, color: C.abu, lineHeight: 18 },
  barisTeks: { fontSize: 15.5, fontWeight: '800', color: C.teks },
  bulat: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EFEBE3', alignItems: 'center', justifyContent: 'center' },
  putus: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed', borderColor: C.garis },
  daftar: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  daftarJudul: { fontSize: 15, fontWeight: '800', color: C.teks, padding: 14 },
  riwayat: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: 1, borderTopColor: C.garis },
  riwayatJam: { width: 46, fontSize: 14, fontWeight: '800', color: C.teks },
  riwayatTanggal: { fontSize: 14, fontWeight: '800', color: C.teks },
});
