import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ikon } from './Ikon';
import { KepalaSub } from './KepalaStaf';
import { Lembar } from './Lembar';
import { useToast } from './Toast';
import { Kartu, Kosong, Tekan, Tombol } from './ui';
import { getar } from '../haptics';
import { buatAkunStaf, pesanGalat, useAuth } from '../store/auth';
import { hapusStaf, ubahShift, useStaf, type Staf } from '../store/staf';
import { C } from '../theme';

type Role = 'barista' | 'waiter' | 'admin';
const ROLE_LABEL: Record<Role, string> = { barista: 'Barista', waiter: 'Waiter', admin: 'Admin' };
const PETUNJUK: Record<Role, string> = {
  barista: 'Barista: meracik pesanan, dan menandai stok menu.',
  waiter: 'Waiter: mengantar pesanan ke meja atau pelanggan.',
  admin: 'Admin: semua fitur, termasuk laporan dan kelola staf.',
};

export function KelolaStaf({ tutup }: { tutup: () => void }) {
  const daftar = useStaf((s) => s.daftar);
  const uidSaya = useAuth((s) => s.user?.uid);
  const tampil = useToast((s) => s.tampil);
  const [buka, setBuka] = useState(false);
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [sandi, setSandi] = useState('');
  const [role, setRole] = useState<Role>('barista');
  const [shift, setShift] = useState<'pagi' | 'sore'>('pagi');
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  const [yakinId, setYakinId] = useState<string | null>(null);

  const reset = () => {
    setNama('');
    setUsername('');
    setSandi('');
    setRole('barista');
    setShift('pagi');
    setGalat('');
  };

  const simpan = async () => {
    setGalat('');
    const nm = username.trim().toLowerCase();
    if (nama.trim().length < 2) return setGalat('Isi nama karyawan.');
    if (!/^[a-z0-9._-]{3,20}$/.test(nm)) return setGalat('Nama pengguna 3-20 karakter: huruf, angka, titik, garis bawah, atau strip.');
    if (sandi.length < 6) return setGalat('Kata sandi minimal 6 karakter.');
    setProses(true);
    try {
      await buatAkunStaf(nama, nm, sandi, role, shift);
      getar.selesai();
      tampil(`Akun ${nm} dibuat`);
      setBuka(false);
      reset();
    } catch (e) {
      getar.tolak();
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  const hapus = async (uid: string) => {
    if (yakinId !== uid) {
      setYakinId(uid);
      setTimeout(() => setYakinId(null), 3000);
      return;
    }
    try {
      await hapusStaf(uid);
      getar.tolak();
      tampil('Akses staf dicabut');
    } catch {
      tampil('Gagal mencabut akses.');
    }
    setYakinId(null);
  };

  const pindahShift = async (x: Staf) => {
    if (x.role === 'admin') return;
    const baru = x.shift === 'sore' ? 'pagi' : 'sore';
    try {
      await ubahShift(x.uid, baru);
      tampil(`${x.nama ?? 'Staf'} pindah ke shift ${baru}`);
    } catch {
      tampil('Gagal mengubah shift.');
    }
  };

  const urut = [...daftar].sort((a, b) => (a.role === b.role ? (a.username ?? '').localeCompare(b.username ?? '') : a.role === 'admin' ? -1 : 1));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
      <KepalaSub
        judul="Kelola staf"
        kembali={tutup}
        kanan={
          <Tekan onPress={() => { reset(); setBuka(true); }} style={s.tambah}>
            <Ikon n="plus" size={16} color="#fff" w={2.8} />
          </Tekan>
        }
      />
      <FlatList
        data={urut}
        keyExtractor={(x) => x.uid}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 30 }}
        ListHeaderComponent={
          <Text style={s.catatan}>
            Karyawan masuk dengan nama pengguna dan kata sandi yang kamu buat di sini. Kata sandi yang terlupa diatur ulang
            lewat Firebase Console (Authentication → Users). Ketuk label peran untuk memindah shift.
          </Text>
        }
        ListEmptyComponent={<Kosong ikon="user" judul="Belum ada staf" teks="Tekan + untuk menambah karyawan." />}
        renderItem={({ item }) => {
          const saya = item.uid === uidSaya;
          return (
            <Animated.View entering={FadeInDown.duration(200)} layout={LinearTransition.duration(200)}>
              <Kartu style={s.baris}>
                <View style={[s.avatar, item.role === 'admin' && { backgroundColor: C.hijau }]}>
                  <Text style={s.avatarTeks}>{(item.nama || item.username || 'S').slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.nama} numberOfLines={1}>{item.nama || 'Dibuat lewat Console'}{saya ? ' (kamu)' : ''}</Text>
                  <Text style={s.sub}>{item.username ? `@${item.username}` : `ID ${item.uid.slice(0, 6)}…`}</Text>
                </View>
                <Pressable onPress={() => pindahShift(item)} hitSlop={6}>
                  <View style={[s.chip, item.role === 'admin' ? { backgroundColor: C.hijauMuda } : { backgroundColor: C.krem }]}>
                    <Text style={[s.chipTeks, { color: item.role === 'admin' ? C.hijau : C.coklat }]}>
                      {ROLE_LABEL[item.role]}
                      {item.shift ? ` · ${item.shift === 'sore' ? 'Sore' : 'Pagi'}` : ''}
                    </Text>
                  </View>
                </Pressable>
                {!saya && (
                  <Pressable onPress={() => hapus(item.uid)} hitSlop={8}>
                    <Text style={[s.hapus, yakinId === item.uid && { color: C.merah }]}>{yakinId === item.uid ? 'Yakin?' : 'Cabut'}</Text>
                  </Pressable>
                )}
              </Kartu>
            </Animated.View>
          );
        }}
      />

      <Lembar tampil={buka} tutup={() => setBuka(false)}>
        <>
          <Text style={s.lembarJudul}>Tambah staf</Text>
          <View style={{ gap: 6 }}>
            <Text style={s.label}>Nama karyawan</Text>
            <TextInput value={nama} onChangeText={setNama} placeholder="contoh: Budi" placeholderTextColor={C.abu} style={s.input} />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={s.label}>Nama pengguna (untuk login)</Text>
            <TextInput value={username} onChangeText={setUsername} placeholder="contoh: barista1" placeholderTextColor={C.abu} style={s.input} autoCapitalize="none" autoCorrect={false} />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={s.label}>Kata sandi awal</Text>
            <TextInput value={sandi} onChangeText={setSandi} placeholder="Minimal 6 karakter" placeholderTextColor={C.abu} style={s.input} secureTextEntry autoCapitalize="none" />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={s.label}>Peran</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['barista', 'waiter', 'admin'] as const).map((r) => (
                <Pressable key={r} onPress={() => setRole(r)} style={[s.pil, role === r && s.pilOn]}>
                  <Text style={[s.pilTeks, role === r && { color: C.hijau }]}>{ROLE_LABEL[r]}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.petunjuk}>{PETUNJUK[role]}</Text>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={s.label}>Shift</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['pagi', 'sore'] as const).map((sh) => (
                <Pressable key={sh} onPress={() => setShift(sh)} style={[s.pil, shift === sh && s.pilOn]}>
                  <Text style={[s.pilTeks, shift === sh && { color: C.hijau }]}>{sh === 'pagi' ? 'Pagi' : 'Sore'}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          {!!galat && (
            <View style={s.galat}>
              <Text style={s.galatTeks}>{galat}</Text>
            </View>
          )}
          <Tombol label={proses ? 'Membuat akun...' : 'Buat akun'} onPress={simpan} disabled={proses} />
        </>
      </Lembar>
    </View>
  );
}

const s = StyleSheet.create({
  tambah: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  catatan: { fontSize: 12.5, color: C.abu2, lineHeight: 18, marginBottom: 4 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.coklat, alignItems: 'center', justifyContent: 'center' },
  avatarTeks: { color: '#fff', fontWeight: '900', fontSize: 17 },
  nama: { fontSize: 14.5, fontWeight: '800', color: C.teks },
  sub: { fontSize: 12.5, color: C.abu, marginTop: 1 },
  chip: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  chipTeks: { fontSize: 12, fontWeight: '800' },
  hapus: { fontSize: 12.5, fontWeight: '800', color: C.abu2 },
  latar: { flex: 1, backgroundColor: 'rgba(20,16,10,0.4)' },
  lembar: { backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D9D5CE' },
  lembarJudul: { fontSize: 18, fontWeight: '900', color: C.teks },
  label: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  input: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
  pil: { borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 9 },
  pilOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  pilTeks: { fontSize: 13.5, fontWeight: '700', color: C.abu2 },
  petunjuk: { fontSize: 12, color: C.abu },
  galat: { backgroundColor: '#F7DDD8', borderRadius: 12, padding: 10 },
  galatTeks: { color: C.merah, fontSize: 13, fontWeight: '600' },
});
