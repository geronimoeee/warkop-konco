import { router, type Href } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ikon, NamaIkon } from '../../components/Ikon';
import { KepalaStaf, inisial, menungguUntuk, useNamaStaf } from '../../components/KepalaStaf';
import { PesananHarian } from '../../components/PesananHarian';
import { Kartu, Tekan } from '../../components/ui';
import { jam, rupiah } from '../../lib/format';
import { useSekarang } from '../../lib/waktu';
import { idAbsen, useAbsensi } from '../../store/absensi';
import { useAuth } from '../../store/auth';
import { useMenuStaf } from '../../store/menuStaf';
import { Pesanan, belumBayar, perluKonfirmasi, usePesanan, waktuDari } from '../../store/pesanan';
import { useToko } from '../../store/toko';
import { C, bayang } from '../../theme';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const PERAN = { admin: 'Admin', barista: 'Barista', waiter: 'Waiter', pelanggan: '' };

function Aksi({ ikon, label, onPress }: { ikon: NamaIkon; label: string; onPress: () => void }) {
  return (
    <Tekan isi skala={0.9} onPress={onPress} style={s.aksi}>
      <View style={s.aksiBulat}>
        <Ikon n={ikon} size={23} color="#fff" />
      </View>
      <Text style={s.aksiLabel} numberOfLines={1}>{label}</Text>
    </Tekan>
  );
}

function statusPesanan(o: Pesanan) {
  if (perluKonfirmasi(o)) return { teks: 'Konfirmasi', warna: C.merah, bg: '#F7DDD8' };
  switch (o.status) {
    case 'diterima':
      return { teks: 'Baru', warna: C.merah, bg: '#F7DDD8' };
    case 'diracik':
      return { teks: 'Diracik', warna: C.coklat, bg: C.krem };
    case 'siap':
      return { teks: 'Siap', warna: C.hijau, bg: C.hijauMuda };
    default:
      return { teks: 'Diantar', warna: C.hijau, bg: C.hijauMuda };
  }
}

const judulPesanan = (o: Pesanan) =>
  o.metode === 'meja' ? `Meja ${o.meja ?? '?'}` : o.metode === 'antar' ? 'Diantar' : 'Ambil di kedai';

// Beranda staf: sapaan, aksi cepat, absen hari ini, dan pesanan yang belum selesai.
export default function BerandaStaf() {
  const user = useAuth((st) => st.user);
  const peran = useAuth((st) => st.peran);
  const shift = useAuth((st) => st.shift);
  const toko = useToko();
  const daftar = usePesanan((st) => st.daftar);
  const riwayat = useAbsensi((st) => st.riwayat);
  const sekarang = useSekarang(true);
  const bukaHalaman = useMenuStaf((st) => st.buka);
  const bukaSheet = useMenuStaf((st) => st.bukaSheet);

  const admin = peran === 'admin';
  const waiter = peran === 'waiter';
  const nama = useNamaStaf();
  const d = new Date(sekarang);
  const buka = (path: string) => () => router.navigate(path as Href);

  const absen = user ? riwayat.find((a) => a.id === idAbsen(user.uid, sekarang)) : undefined;
  const masuk = absen ? waktuDari(absen.masukAt) : undefined;
  const pulang = absen ? waktuDari(absen.keluarAt) : undefined;

  // Tiap peran melihat yang menunggu dikerjakan olehnya.
  const menunggu = menungguUntuk(daftar, peran).sort((a, b) => a.dibuat - b.dibuat);

  const awalHari = new Date(sekarang).setHours(0, 0, 0, 0);
  const hariIni = daftar.filter((o) => o.dibuat >= awalHari && o.status !== 'dibatalkan');
  const uangMasuk = hariIni.filter((o) => o.lunas).reduce((n, o) => n + o.total, 0);

  const jamShift =
    shift === 'sore' ? `Shift Sore ${toko.soreMulai} - ${toko.soreSelesai}` : shift === 'pagi' ? `Shift Pagi ${toko.pagiMulai} - ${toko.pagiSelesai}` : 'Shift belum diatur';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaStaf judul="Beranda" />
      <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 36, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(200)} style={s.hero}>
          <View style={s.heroHias} />
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={s.avatar}>
              <Text style={s.avatarTeks}>{inisial(nama)}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.heroTanggal}>{`${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`}</Text>
              <Text style={s.heroNama} numberOfLines={1}>Halo, {nama}</Text>
              <Text style={s.heroPeran}>{PERAN[peran]}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <Ikon n="clock" size={15} color="#fff" />
                <Text style={s.heroShift} numberOfLines={1}>{admin ? `Pukul ${jam(sekarang)}` : `${jamShift} · ${jam(sekarang)}`}</Text>
              </View>
            </View>
          </View>
          <View style={s.aksiBaris}>
            {admin ? (
              <>
                <Aksi ikon="receipt" label="Antrean" onPress={buka('/admin/antrean')} />
                <Aksi ikon="chart" label="Laporan" onPress={buka('/admin/laporan')} />
                <Aksi ikon="tag" label="Promo" onPress={() => bukaHalaman('promo')} />
                <Aksi ikon="user" label="Staf" onPress={() => bukaHalaman('staf')} />
                <Aksi ikon="grid" label="Lainnya" onPress={bukaSheet} />
              </>
            ) : waiter ? (
              <>
                <Aksi ikon="bike" label="Antar" onPress={buka('/admin/antrean')} />
                <Aksi ikon="bag" label="Pesan" onPress={buka('/admin/pesan')} />
                <Aksi ikon="clock" label="Absen" onPress={buka('/admin/absen')} />
                <Aksi ikon="user" label="Akun" onPress={buka('/admin/toko')} />
                <Aksi ikon="grid" label="Lainnya" onPress={bukaSheet} />
              </>
            ) : (
              <>
                <Aksi ikon="receipt" label="Antrean" onPress={buka('/admin/antrean')} />
                <Aksi ikon="clock" label="Absen" onPress={buka('/admin/absen')} />
                <Aksi ikon="cup" label="Stok" onPress={buka('/admin/menu')} />
                <Aksi ikon="user" label="Akun" onPress={buka('/admin/toko')} />
                <Aksi ikon="grid" label="Lainnya" onPress={bukaSheet} />
              </>
            )}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(200)}>
          {admin ? (
            <Kartu style={{ gap: 12 }}>
              <View style={s.kartuKepala}>
                <Text style={s.bagian}>Hari ini</Text>
                <Tekan onPress={buka('/admin/laporan')}>
                  <Text style={s.tautan}>Laporan</Text>
                </Tekan>
              </View>
              <View style={{ flexDirection: 'row' }}>
                {[
                  ['Pesanan', String(hariIni.length)],
                  ['Uang diterima', rupiah(uangMasuk)],
                  ['Belum bayar', String(hariIni.filter(belumBayar).length)],
                ].map(([l, n]) => (
                  <View key={l} style={{ flex: 1, gap: 2 }}>
                    <Text style={s.kecil}>{l}</Text>
                    <Text style={s.besar} numberOfLines={1}>{n}</Text>
                  </View>
                ))}
              </View>
            </Kartu>
          ) : (
            <Kartu style={{ gap: 14 }}>
              <View style={s.kartuKepala}>
                <Text style={s.bagian}>Absensi</Text>
                {!pulang && (
                  <Tekan onPress={buka('/admin/absen')}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                      <Text style={s.tautan}>{absen ? 'Absen pulang' : 'Absen datang'}</Text>
                      <Ikon n="right" size={14} color={C.hijau} w={2.4} />
                    </View>
                  </Tekan>
                )}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[s.absenIkon, !!absen && { backgroundColor: C.hijauMuda }]}>
                  <Ikon n="right" size={18} color={absen ? C.hijau : C.abu2} />
                </View>
                <View>
                  <Text style={s.kecil}>Datang</Text>
                  <Text style={s.besar}>{masuk ? jam(masuk) : 'Belum'}</Text>
                </View>
                <View style={[s.putus, !!pulang && { borderColor: C.hijauGaris }]} />
                <View style={[s.absenIkon, !!pulang && { backgroundColor: C.hijauMuda }]}>
                  <Ikon n="logout" size={18} color={pulang ? C.hijau : C.abu2} />
                </View>
                <View>
                  <Text style={s.kecil}>Pulang</Text>
                  <Text style={s.besar}>{pulang ? jam(pulang) : 'Belum'}</Text>
                </View>
              </View>
            </Kartu>
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(150).duration(200)} style={[s.daftar, menunggu.length > 0 && { borderColor: '#E9B8AF' }]}>
          <View style={s.daftarKepala}>
            <Ikon n="bell" size={17} color={menunggu.length > 0 ? C.merah : C.abu2} />
            <Text style={s.bagian}>{admin ? 'Pesanan belum selesai' : 'Menunggu kamu'}</Text>
            {menunggu.length > 0 && (
              <View style={s.jumlah}>
                <Text style={s.jumlahTeks}>{menunggu.length}</Text>
              </View>
            )}
            <View style={{ flex: 1 }} />
            <Tekan onPress={buka('/admin/antrean')}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Text style={s.tautan}>Semua</Text>
                <Ikon n="right" size={14} color={C.hijau} w={2.4} />
              </View>
            </Tekan>
          </View>
          {menunggu.length === 0 ? (
            <Text style={s.kosong}>Tidak ada pesanan yang menunggu.</Text>
          ) : (
            menunggu.slice(0, 5).map((o, i) => {
              const st = statusPesanan(o);
              const t = new Date(o.dibuat);
              return (
                <Animated.View key={o.id} entering={FadeInDown.delay(200 + i * 60).duration(200)}>
                  <Tekan skala={0.98} onPress={buka('/admin/antrean')} style={s.baris}>
                    <View style={{ width: 48 }}>
                      <Text style={s.barisJam}>{jam(o.dibuat)}</Text>
                      <Text style={s.kecil}>{`${t.getDate()}/${t.getMonth() + 1}`}</Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.barisJudul} numberOfLines={1}>{judulPesanan(o)}</Text>
                      <Text style={s.barisSub} numberOfLines={1}>{o.items.map((x) => `${x.jumlah}x ${x.nama}`).join(', ')}</Text>
                      <Text style={s.kecil} numberOfLines={1}>{o.namaPelanggan || 'Pelanggan'}</Text>
                    </View>
                    <View style={[s.pil, { backgroundColor: st.bg, alignSelf: 'flex-start' }]}>
                      <Text style={[s.pilTeks, { color: st.warna }]}>{st.teks}</Text>
                    </View>
                  </Tekan>
                </Animated.View>
              );
            })
          )}
        </Animated.View>
        <PesananHarian sekarang={sekarang} />
      </ScrollView>

    </View>
  );
}

const s = StyleSheet.create({
  pil: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  pilTeks: { fontSize: 11.5, fontWeight: '800' },
  hero: { backgroundColor: C.hijau, borderRadius: 26, padding: 18, gap: 18, overflow: 'hidden', ...bayang },
  heroHias: { position: 'absolute', width: 190, height: 190, borderRadius: 95, right: -60, top: -80, backgroundColor: 'rgba(255,255,255,0.09)' },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#fff', borderWidth: 3, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center' },
  avatarTeks: { fontSize: 20, fontWeight: '900', color: C.hijau },
  heroTanggal: { color: 'rgba(255,255,255,0.82)', fontSize: 12.5, fontWeight: '600' },
  heroNama: { color: '#fff', fontSize: 19, fontWeight: '900' },
  heroPeran: { color: 'rgba(255,255,255,0.82)', fontSize: 13 },
  heroShift: { flex: 1, color: '#fff', fontSize: 12.5, fontWeight: '700' },
  aksiBaris: { flexDirection: 'row', justifyContent: 'space-between' },
  aksi: { alignItems: 'center', gap: 7 },
  aksiBulat: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  aksiLabel: { color: '#fff', fontSize: 12, fontWeight: '600' },
  kartuKepala: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  tautan: { fontSize: 13, fontWeight: '800', color: C.hijau },
  kecil: { fontSize: 11.5, color: C.abu },
  besar: { fontSize: 15.5, fontWeight: '800', color: C.teks },
  absenIkon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EFEBE3', alignItems: 'center', justifyContent: 'center' },
  putus: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed', borderColor: C.garis },
  daftar: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  daftarKepala: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14 },
  jumlah: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: '#F7DDD8', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  jumlahTeks: { fontSize: 12, fontWeight: '800', color: C.merah },
  kosong: { paddingHorizontal: 14, paddingBottom: 16, fontSize: 13, color: C.abu },
  baris: { flexDirection: 'row', gap: 12, padding: 14, borderTopWidth: 1, borderTopColor: C.garis },
  barisJam: { fontSize: 14, fontWeight: '800', color: C.teks },
  barisJudul: { fontSize: 14, fontWeight: '800', color: C.teks },
  barisSub: { fontSize: 12.5, color: C.abu2 },
});
