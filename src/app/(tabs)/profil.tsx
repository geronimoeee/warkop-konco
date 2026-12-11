import { router } from 'expo-router';
import { ComponentProps, ReactNode, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Ikon, NamaIkon } from '../../components/Ikon';
import { KepalaPembeli } from '../../components/KepalaPembeli';
import { Lembar } from '../../components/Lembar';
import { useToast } from '../../components/Toast';
import { Kartu, Kosong, Tekan, Tombol } from '../../components/ui';
import { getar } from '../../haptics';
import { keluar, useAuth } from '../../store/auth';
import { labelPromo, usePromoList } from '../../store/promos';
import { levelDari, useProfil } from '../../store/profil';
import { hitungPoin, usePesanan } from '../../store/pesanan';
import { usePromo } from '../../store/promo';
import { C } from '../../theme';

function Baris({ ikon, label, sub, onPress, kanan }: { ikon: NamaIkon; label: string; sub?: string; onPress?: () => void; kanan?: ReactNode }) {
  return (
    <Tekan skala={0.98} onPress={onPress} disabled={!onPress}>
      <View style={styles.baris}>
        <View style={styles.barisIkon}>
          <Ikon n={ikon} size={19} color={C.coklat} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.barisLabel}>{label}</Text>
          {!!sub && <Text style={styles.barisSub}>{sub}</Text>}
        </View>
        {kanan ?? (onPress ? <Ikon n="right" size={18} color={C.abu} /> : null)}
      </View>
    </Tekan>
  );
}

function Kolom({ label, ...p }: { label: string } & ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.kolomLabel}>{label}</Text>
      <TextInput placeholderTextColor={C.abu} {...p} style={styles.kolom} />
    </View>
  );
}

export default function Profil() {
  const tamu = useAuth((s) => !s.user);
  if (!tamu) return <ProfilAkun />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaPembeli judul="Profil" />
      <Kosong
        ikon="user"
        judul="Kamu belum masuk"
        teks="Masuk atau daftar untuk memesan, menyimpan favorit, dan mengumpulkan poin. Staf warkop juga masuk dari sini."
        aksi={
          <View style={{ alignSelf: 'stretch' }}>
            <Tombol label="Masuk / Daftar" onPress={() => router.push('/masuk')} />
          </View>
        }
      />
    </View>
  );
}

function ProfilAkun() {
  const p = useProfil();
  const tampil = useToast((s) => s.tampil);
  const pakai = usePromo((s) => s.pakai);
  const email = useAuth((s) => s.user?.email);
  const promos = usePromoList();
  const daftarVoucher = promos.map((v) => [v.kode, { label: labelPromo(v) }] as const);
  const [edit, setEdit] = useState(false);
  const [nama, setNama] = useState(p.nama);
  const [telepon, setTelepon] = useState(p.telepon);
  const [alamat, setAlamat] = useState(p.alamat);
  const [yakin, setYakin] = useState(false);
  const poin = hitungPoin(usePesanan((s) => s.daftar));
  const lv = levelDari(poin);
  const bar = useSharedValue(0);
  useEffect(() => {
    bar.value = withDelay(300, withTiming(lv.progres, { duration: 900 }));
  }, [lv.progres, bar]);
  const barSt = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` as never }));

  const bukaEdit = () => {
    setNama(p.nama);
    setTelepon(p.telepon);
    setAlamat(p.alamat);
    setEdit(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    <KepalaPembeli judul="Profil" />
    <ScrollView contentContainerStyle={{ paddingTop: 4, paddingBottom: 30, paddingHorizontal: 16, gap: 14 }} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeInDown.duration(200)} style={styles.daftar}>
        <View style={styles.identitas}>
          <View style={styles.avatar}>
            <Text style={styles.avatarTeks}>{(p.nama || 'K').slice(0, 1).toUpperCase()}</Text>
          </View>
          <Text style={styles.nama}>{p.nama}</Text>
          <View style={styles.levelPil}>
            <Text style={styles.levelPilTeks}>{lv.nama}</Text>
          </View>
          <View style={styles.editWadah}>
            <Tekan onPress={bukaEdit} style={styles.editBtn}>
              <Ikon n="edit" size={16} color={C.hijau} />
            </Tekan>
          </View>
        </View>
        {[
          ['Nama pengguna', (email ?? '').split('@')[0]],
          ['Telepon', p.telepon || 'Belum diisi'],
          ['Alamat utama', p.alamat || 'Belum diisi'],
        ].map(([l, r]) => (
          <View key={l} style={styles.info}>
            <Text style={styles.infoL}>{l}</Text>
            <Text style={styles.infoR} numberOfLines={2}>{r}</Text>
          </View>
        ))}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(50).duration(200)}>
        <View style={styles.poinKartu}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={styles.level}>{lv.nama}</Text>
            <Text style={styles.poin}>{poin} poin</Text>
          </View>
          <View style={styles.bar}>
            <Animated.View style={[styles.barIsi, barSt]} />
          </View>
          <Text style={styles.poinSub}>{lv.berikut ? `${lv.kurang} poin lagi menuju ${lv.berikut}` : 'Level tertinggi tercapai'}</Text>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80).duration(200)} style={styles.daftar}>
        <Baris ikon="edit" label="Ubah profil" onPress={bukaEdit} />
        <Baris ikon="heart" label="Menu favorit" sub={`${p.favorit.length} menu`} onPress={() => router.push('/favorit')} />
        <Baris ikon="receipt" label="Riwayat pesanan" onPress={() => router.push('/pesanan')} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(150).duration(200)}>
        <Kartu style={{ gap: 10 }}>
          <Text style={styles.bagian}>Voucher saya</Text>
          {daftarVoucher.map(([kode, v]) => (
            <View key={kode} style={styles.voucher}>
              <View style={styles.voucherIkon}>
                <Ikon n="tag" size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.voucherKode}>{kode}</Text>
                <Text style={styles.voucherSub}>{v.label}</Text>
              </View>
              <Tekan
                onPress={() => {
                  pakai(kode);
                  getar.selesai();
                  tampil(`${kode} siap dipakai`);
                }}
                style={styles.pakai}
              >
                <Text style={styles.pakaiTeks}>Pakai</Text>
              </Tekan>
            </View>
          ))}
        </Kartu>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(220).duration(200)} style={styles.daftar}>
          <Baris
            ikon="bell"
            label="Notifikasi pesanan"
            kanan={
              <Switch
                value={p.notifikasi}
                onValueChange={(v) => {
                  getar.pilih();
                  p.setNotifikasi(v);
                }}
                trackColor={{ true: C.hijauGaris, false: '#D9D5CE' }}
                thumbColor="#fff"
              />
            }
          />
          <Baris ikon="gift" label="Tentang Warkop Konco" sub="Versi 1.0 · Buka setiap hari 08.00 - 22.00" />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(290).duration(200)}>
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

      <Lembar tampil={edit} tutup={() => setEdit(false)}>
        <>
          <Text style={styles.lembarJudul}>Edit profil</Text>
          <Kolom label="Nama" value={nama} onChangeText={setNama} />
          <Kolom label="Nomor telepon" value={telepon} onChangeText={setTelepon} keyboardType="phone-pad" placeholder="08xxxxxxxxxx" />
          <Kolom label="Alamat utama" value={alamat} onChangeText={setAlamat} multiline placeholder="Alamat untuk pengantaran" />
          <Tombol
            label="Simpan"
            disabled={nama.trim().length === 0}
            onPress={() => {
              p.setProfil({ nama: nama.trim(), telepon: telepon.trim(), alamat: alamat.trim() });
              setEdit(false);
              getar.selesai();
              tampil('Profil disimpan');
            }}
          />
        </>
      </Lembar>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  daftar: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  identitas: { alignItems: 'center', gap: 8, paddingVertical: 20, backgroundColor: C.krem },
  levelPil: { backgroundColor: C.hijauMuda, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  levelPilTeks: { fontSize: 12, fontWeight: '800', color: C.hijau },
  info: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, padding: 14, borderTopWidth: 1, borderTopColor: C.garis },
  infoL: { fontSize: 13, color: C.abu },
  infoR: { flex: 1, textAlign: 'right', fontSize: 13.5, fontWeight: '800', color: C.teks },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  avatarTeks: { color: '#fff', fontSize: 26, fontWeight: '900' },
  nama: { fontSize: 19, fontWeight: '900', color: C.teks },
  editWadah: { position: 'absolute', top: 12, right: 12 },
  editBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.hijauMuda, alignItems: 'center', justifyContent: 'center' },
  poinKartu: { backgroundColor: C.krem, borderRadius: 16, padding: 14, gap: 8 },
  level: { fontSize: 17, fontWeight: '900', color: C.coklat },
  poin: { fontSize: 14, fontWeight: '800', color: C.coklat },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(111,74,47,0.18)', overflow: 'hidden' },
  barIsi: { height: 8, borderRadius: 4, backgroundColor: C.coklat },
  poinSub: { fontSize: 12.5, color: C.abu2 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: C.garis },
  barisIkon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.krem, alignItems: 'center', justifyContent: 'center' },
  barisLabel: { fontSize: 14.5, fontWeight: '700', color: C.teks },
  barisSub: { fontSize: 12.5, color: C.abu, marginTop: 1 },
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  voucher: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.bg, borderRadius: 14, padding: 10 },
  voucherIkon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.hijau, alignItems: 'center', justifyContent: 'center' },
  voucherKode: { fontSize: 14, fontWeight: '900', color: C.teks },
  voucherSub: { fontSize: 12, color: C.abu2 },
  pakai: { backgroundColor: C.hijau, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  pakaiTeks: { color: '#fff', fontWeight: '800', fontSize: 13 },
  latar: { flex: 1, backgroundColor: 'rgba(20,16,10,0.4)' },
  lembar: { backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#D9D5CE' },
  lembarJudul: { fontSize: 18, fontWeight: '900', color: C.teks },
  kolomLabel: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  kolom: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
});
