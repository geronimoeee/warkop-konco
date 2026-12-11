import { doc, setDoc } from 'firebase/firestore';
import { ComponentProps, useEffect, useState } from 'react';
import { BackHandler, Modal, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ikon, NamaIkon } from '../../components/Ikon';
import { KepalaStaf, KepalaSub, inisial } from '../../components/KepalaStaf';
import { KelolaStaf } from '../../components/KelolaStaf';
import { LokasiShift } from '../../components/LokasiShift';
import { RekapAbsen } from '../../components/RekapAbsen';
import { useToast } from '../../components/Toast';
import { Kartu, Tekan, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { db } from '../../firebase';
import { gantiNamaStaf, gantiSandi, keluar, pesanGalat, useAuth } from '../../store/auth';
import { useToko } from '../../store/toko';
import { C } from '../../theme';

const angka = (t: string) => parseInt(t.replace(/\D/g, ''), 10) || 0;

function Kolom({ label, ...p }: { label: string } & ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.abu} {...p} style={s.input} />
    </View>
  );
}

const PERAN = { admin: 'Admin', barista: 'Barista', waiter: 'Waiter', pelanggan: '' };

function BarisMenu({ ikon, label, buka, onPress }: { ikon: NamaIkon; label: string; buka?: boolean; onPress: () => void }) {
  return (
    <Tekan skala={0.98} onPress={onPress} style={s.baris}>
      <Ikon n={ikon} size={20} color={C.hijau} />
      <Text style={s.barisLabel}>{label}</Text>
      <View style={buka ? { transform: [{ rotate: '90deg' }] } : undefined}>
        <Ikon n="right" size={16} color={C.abu} w={2.4} />
      </View>
    </Tekan>
  );
}

export default function Toko() {
  const user = useAuth((st) => st.user);
  const peran = useAuth((st) => st.peran);
  const toko = useToko();
  const admin = peran === 'admin';
  const tampil = useToast((st) => st.tampil);
  const [ongkir, setOngkir] = useState(String(toko.ongkir));
  const [layanan, setLayanan] = useState(String(toko.layanan));
  const [jumlahMeja, setJumlahMeja] = useState(String(toko.jumlahMeja));
  const [alamat, setAlamat] = useState(toko.alamat);
  const [jam, setJam] = useState(toko.jam);
  const [simpan, setSimpan] = useState(false);
  const [yakin, setYakin] = useState(false);
  const [stafBuka, setStafBuka] = useState(false);
  const [rekapBuka, setRekapBuka] = useState(false);
  const [lama, setLama] = useState('');
  const [baruSandi, setBaruSandi] = useState('');
  const [ganti, setGanti] = useState(false);
  const namaStaf = useAuth((st) => st.namaStaf);
  const shift = useAuth((st) => st.shift);
  const pengguna = user?.email?.split('@')[0] ?? '';
  const nama = namaStaf || user?.displayName || pengguna || 'Staf';
  const [panel, setPanel] = useState<'nama' | 'sandi' | null>(null);
  // halaman pengaturan dibuka di tempat (bukan Modal) supaya pesan "disimpan" tetap terlihat
  const [halaman, setHalaman] = useState<'utama' | 'pengaturan' | 'lokasi'>('utama');
  useEffect(() => {
    if (halaman === 'utama') return;
    const kembali = BackHandler.addEventListener('hardwareBackPress', () => {
      setHalaman('utama');
      return true;
    });
    return () => kembali.remove();
  }, [halaman]);
  const [namaBaru, setNamaBaru] = useState('');
  const [simpanNama, setSimpanNama] = useState(false);
  const bukaPanel = (p: 'nama' | 'sandi') => {
    if (p === 'nama') setNamaBaru(namaStaf || '');
    setPanel((lama) => (lama === p ? null : p));
  };

  useEffect(() => {
    setOngkir(String(toko.ongkir));
    setLayanan(String(toko.layanan));
    setJumlahMeja(String(toko.jumlahMeja));
    setAlamat(toko.alamat);
    setJam(toko.jam);
  }, [toko.ongkir, toko.layanan, toko.jumlahMeja, toko.alamat, toko.jam]);

  const tulis = async (data: Record<string, unknown>, pesan: string) => {
    try {
      await setDoc(doc(db, 'settings', 'toko'), data, { merge: true });
      getar.selesai();
      tampil(pesan);
    } catch {
      getar.tolak();
      tampil('Gagal menyimpan. Hanya admin yang boleh mengubah pengaturan toko.');
    }
  };

  if (halaman !== 'utama') {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaSub judul={halaman === 'pengaturan' ? 'Pengaturan toko' : 'Lokasi dan shift'} kembali={() => setHalaman('utama')} />
      <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 30, gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Animated.View key={halaman} entering={FadeInDown.duration(200)}>
          {halaman === 'lokasi' ? (
            <LokasiShift />
          ) : (
            <Kartu style={{ gap: 14 }}>
          <Kolom label="Alamat kedai" value={alamat} onChangeText={setAlamat} />
          <Kolom label="Jam buka" value={jam} onChangeText={setJam} placeholder="08.00 - 22.00" />
          <Kolom label="Ongkos kirim (Rp)" value={ongkir} onChangeText={setOngkir} keyboardType="number-pad" />
          <Kolom label="Biaya layanan (Rp)" value={layanan} onChangeText={setLayanan} keyboardType="number-pad" />
          <Kolom label="Jumlah meja" value={jumlahMeja} onChangeText={setJumlahMeja} keyboardType="number-pad" />
          <Tombol
            label={simpan ? 'Menyimpan...' : 'Simpan pengaturan'}
            disabled={simpan}
            onPress={async () => {
              setSimpan(true);
              await tulis({ alamat: alamat.trim(), jam: jam.trim(), ongkir: angka(ongkir), layanan: angka(layanan), jumlahMeja: Math.min(100, Math.max(1, angka(jumlahMeja))) }, 'Pengaturan disimpan');
              setSimpan(false);
            }}
          />
        </Kartu>
          )}
        </Animated.View>
      </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    <KepalaStaf judul={admin ? 'Toko' : 'Akun'} />
    <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 30, gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

      <Animated.View entering={FadeInDown.duration(200)} style={s.profil}>
        <View style={s.profilAtas}>
          <View style={s.avatar}>
            <Text style={s.avatarTeks}>{inisial(nama)}</Text>
          </View>
          <Text style={s.profilNama}>{nama}</Text>
          <View style={s.peran}>
            <Text style={s.peranTeks}>{PERAN[peran]}</Text>
          </View>
        </View>
        {[
          ['Nama pengguna', pengguna],
          ['Shift', peran === 'admin' ? '-' : shift === 'sore' ? `Sore ${toko.soreMulai} - ${toko.soreSelesai}` : shift === 'pagi' ? `Pagi ${toko.pagiMulai} - ${toko.pagiSelesai}` : 'Belum diatur'],
          ['Tempat', 'Warkop Konco'],
        ].map(([l, r]) => (
          <View key={l} style={s.info}>
            <Text style={s.infoL}>{l}</Text>
            <Text style={s.infoR} numberOfLines={1}>{r}</Text>
          </View>
        ))}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(60).duration(200)} style={s.daftar}>
        <BarisMenu ikon="edit" label="Ubah nama" buka={panel === 'nama'} onPress={() => bukaPanel('nama')} />
        {panel === 'nama' && (
          <View style={s.panel}>
            <Kolom label="Nama lengkap" value={namaBaru} onChangeText={setNamaBaru} maxLength={40} placeholder="Contoh: Budi Santoso" />
            <Text style={s.akunSub}>Login tetap memakai nama pengguna {pengguna}.</Text>
            <Tombol
              label={simpanNama ? 'Menyimpan...' : 'Simpan nama'}
              disabled={simpanNama || namaBaru.trim().length < 2}
              onPress={async () => {
                setSimpanNama(true);
                try {
                  await gantiNamaStaf(namaBaru);
                  setPanel(null);
                  getar.selesai();
                  tampil('Nama diganti');
                } catch {
                  getar.tolak();
                  tampil('Gagal mengganti nama. Cek koneksi dan Rules.');
                } finally {
                  setSimpanNama(false);
                }
              }}
            />
          </View>
        )}
        <BarisMenu ikon="lock" label="Ganti kata sandi" buka={panel === 'sandi'} onPress={() => bukaPanel('sandi')} />
        {panel === 'sandi' && (
          <View style={s.panel}>
            <Kolom label="Kata sandi sekarang" value={lama} onChangeText={setLama} secureTextEntry autoCapitalize="none" />
            <Kolom label="Kata sandi baru" value={baruSandi} onChangeText={setBaruSandi} secureTextEntry autoCapitalize="none" placeholder="Minimal 6 karakter" />
            <Tombol
              label={ganti ? 'Memproses...' : 'Ganti kata sandi'}
              disabled={ganti || !lama || baruSandi.length < 6}
              onPress={async () => {
                setGanti(true);
                try {
                  await gantiSandi(lama, baruSandi);
                  setLama('');
                  setBaruSandi('');
                  setPanel(null);
                  getar.selesai();
                  tampil('Kata sandi diganti');
                } catch (e) {
                  getar.tolak();
                  tampil(pesanGalat(e));
                } finally {
                  setGanti(false);
                }
              }}
            />
          </View>
        )}
        {admin && <BarisMenu ikon="store" label="Pengaturan toko" onPress={() => setHalaman('pengaturan')} />}
        {admin && <BarisMenu ikon="pin" label="Lokasi dan shift" onPress={() => setHalaman('lokasi')} />}
        {admin && <BarisMenu ikon="user" label="Kelola staf" onPress={() => setStafBuka(true)} />}
        {admin && <BarisMenu ikon="clock" label="Rekap absensi" onPress={() => setRekapBuka(true)} />}
      </Animated.View>

      {admin && (
        <Animated.View entering={FadeInDown.delay(80).duration(200)}>
        <Kartu style={[s.buka, { backgroundColor: toko.buka ? C.hijauMuda : '#F7DDD8' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.bukaJudul, { color: toko.buka ? C.hijau : C.merah }]}>{toko.buka ? 'Kedai buka' : 'Kedai tutup'}</Text>
            <Text style={s.bukaSub}>{toko.buka ? 'Pelanggan bisa memesan.' : 'Pelanggan tidak bisa memesan.'}</Text>
          </View>
          <Switch value={toko.buka} onValueChange={(v) => tulis({ buka: v }, v ? 'Kedai dibuka' : 'Kedai ditutup')} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
        </Kartu>
      </Animated.View>
      )}

      <Animated.View entering={FadeInDown.delay(150).duration(200)}>
        <Kartu style={s.buka}>
          <View style={{ flex: 1 }}>
            <Text style={s.bukaJudul}>Pembayaran online</Text>
            <Text style={s.bukaSub}>
              {toko.bayarOnline ? 'Pembeli bisa bayar lewat Midtrans.' : 'Mati. Nyalakan setelah kunci Midtrans dipasang di Vercel.'}
            </Text>
          </View>
          <Switch value={!!toko.bayarOnline} onValueChange={(v) => tulis({ bayarOnline: v }, v ? 'Pembayaran online dibuka' : 'Pembayaran online ditutup')} trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }} thumbColor="#fff" />
        </Kartu>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(220).duration(200)}>
        <Tombol
          tipe="bahaya"
          ikon="logout"
          label={yakin ? 'Ketuk lagi untuk keluar' : 'Keluar'}
          onPress={() => {
            if (!yakin) {
              setYakin(true);
              setTimeout(() => setYakin(false), 3000);
              return;
            }
            keluar();
          }}
        />
      </Animated.View>
      <Text style={s.versi}>Warkop Konco · versi 1.0.0</Text>
      <Modal visible={rekapBuka} animationType="slide" onRequestClose={() => setRekapBuka(false)}>
        <RekapAbsen tutup={() => setRekapBuka(false)} />
      </Modal>
      <Modal visible={stafBuka} animationType="slide" onRequestClose={() => setStafBuka(false)}>
        <KelolaStaf tutup={() => setStafBuka(false)} />
      </Modal>
    </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  akunSub: { fontSize: 12.5, color: C.abu },
  peran: { backgroundColor: C.hijauMuda, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  profil: { backgroundColor: '#fff', borderRadius: 22, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  profilAtas: { alignItems: 'center', gap: 8, paddingVertical: 20, paddingHorizontal: 14, backgroundColor: C.krem },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  avatarTeks: { color: '#fff', fontSize: 28, fontWeight: '900' },
  profilNama: { fontSize: 19, fontWeight: '900', color: C.teks, textAlign: 'center' },
  info: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.garis },
  infoL: { fontSize: 13, color: C.abu },
  infoR: { flexShrink: 1, fontSize: 13.5, fontWeight: '700', color: C.teks },
  daftar: { backgroundColor: '#fff', borderRadius: 22, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.garis },
  barisLabel: { flex: 1, fontSize: 14.5, fontWeight: '700', color: C.teks },
  panel: { gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: C.garis },
  versi: { textAlign: 'center', fontSize: 12, color: C.abu },
  peranTeks: { color: C.hijau, fontWeight: '800', fontSize: 12 },
  buka: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bukaJudul: { fontSize: 17, fontWeight: '900' },
  bukaSub: { fontSize: 13, color: C.abu2, marginTop: 2 },
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  label: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  input: { backgroundColor: C.bg, borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
});
