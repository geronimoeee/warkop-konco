import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Ikon } from '../../components/Ikon';
import { KepalaStaf } from '../../components/KepalaStaf';
import { useToast } from '../../components/Toast';
import { Kartu, Kosong, Tekan } from '../../components/ui';
import { getar } from '../../haptics';
import { bunyi } from '../../lib/bunyi';
import { jam, rupiah, tanggal } from '../../lib/format';
import { useSekarang } from '../../lib/waktu';
import { useSudahAbsen } from '../../store/absensi';
import { Peran, useAuth } from '../../store/auth';
import { useMenu } from '../../store/menu';
import { useStaf } from '../../store/staf';
import { GalatApi } from '../../lib/api';
import {
  Aktor,
  Pesanan,
  Status,
  belumBayar,
  konfirmasiMeja,
  labelMetode,
  menungguBayar,
  perluKonfirmasi,
  tandaiLunas,
  ubahStatus,
  usePesanan,
  waktuDari,
} from '../../store/pesanan';
import { C } from '../../theme';

type FilterId = 'konfirmasi' | 'diterima' | 'diracik' | 'siap' | 'diantar' | 'belum' | 'riwayat';

const SEMUA_FILTER: { id: FilterId; label: string }[] = [
  { id: 'konfirmasi', label: 'Konfirmasi' },
  { id: 'diterima', label: 'Baru' },
  { id: 'diracik', label: 'Diracik' },
  { id: 'siap', label: 'Siap' },
  { id: 'diantar', label: 'Diantar' },
  { id: 'belum', label: 'Belum bayar' },
  { id: 'riwayat', label: 'Riwayat' },
];

// Tiap peran hanya melihat tahap yang menjadi bagiannya.
const FILTER_PERAN: Record<Exclude<Peran, 'pelanggan'>, FilterId[]> = {
  barista: ['diterima', 'diracik', 'siap', 'belum', 'riwayat'],
  waiter: ['siap', 'konfirmasi', 'diantar', 'belum', 'riwayat'],
  admin: ['diterima', 'diracik', 'siap', 'diantar', 'belum', 'riwayat'],
};

const cocok = (o: Pesanan, f: FilterId) => {
  if (f === 'konfirmasi') return perluKonfirmasi(o);
  if (f === 'belum') return belumBayar(o);
  if (f === 'riwayat') return o.status === 'selesai' || o.status === 'dibatalkan';
  return o.status === f;
};

const BAYAR = { qris: 'QRIS', ewallet: 'E-Wallet', transfer: 'Transfer', online: 'Online', tunai: 'Tunai' };
const ALASAN = ['Menu habis', 'Kedai sedang sibuk atau tutup', 'Pesanan tidak jelas', 'Lainnya'];

type Aksi = { ke: Status; label: string; konfirmasi?: boolean };

// Harus sejalan dengan Rules: barista meracik, waiter mengantar, admin bebas.
function aksiUntuk(o: Pesanan, peran: Peran): Aksi | undefined {
  const admin = peran === 'admin';
  const barista = peran === 'barista' || admin;
  const waiter = peran === 'waiter' || admin;
  switch (o.status) {
    case 'diterima':
      if (menungguBayar(o)) return undefined;
      if (perluKonfirmasi(o)) {
        const label = o.metode === 'antar' ? 'Sudah ditelepon' : 'Meja sudah dicek';
        return waiter ? { ke: 'diterima', label, konfirmasi: true } : undefined;
      }
      return barista ? { ke: 'diracik', label: 'Terima & racik' } : undefined;
    case 'diracik':
      return barista ? { ke: 'siap', label: 'Tandai siap' } : undefined;
    case 'siap':
      if (o.metode === 'ambil') return barista || waiter ? { ke: 'selesai', label: 'Sudah diambil' } : undefined;
      return waiter ? { ke: 'diantar', label: o.metode === 'meja' ? 'Antar ke meja' : 'Antar sekarang' } : undefined;
    case 'diantar':
      return waiter ? { ke: 'selesai', label: 'Sudah sampai' } : undefined;
    default:
      return undefined;
  }
}

// Pesanan yang sudah lunas hanya boleh dibatalkan admin (uangnya harus dikembalikan).
const bisaTolak = (o: Pesanan, peran: Peran) =>
  (peran === 'admin' || !o.lunas) &&
  (((peran === 'admin' || peran === 'barista') && (o.status === 'diterima' || o.status === 'diracik')) ||
    (peran === 'waiter' && perluKonfirmasi(o)));

function Chip({ teks, warna, bg }: { teks: string; warna: string; bg: string }) {
  return (
    <View style={[s.chip, { backgroundColor: bg }]}>
      <Text style={[s.chipTeks, { color: warna }]}>{teks}</Text>
    </View>
  );
}

function statusChip(o: Pesanan) {
  switch (o.status) {
    case 'diterima':
      return <Chip teks="Baru" warna="#fff" bg={C.merah} />;
    case 'diracik':
      return <Chip teks="Diracik" warna={C.coklat} bg={C.krem} />;
    case 'siap':
      return <Chip teks="Siap" warna={C.hijau} bg={C.hijauMuda} />;
    case 'diantar':
      return <Chip teks="Diantar" warna={C.hijau} bg={C.hijauMuda} />;
    case 'selesai':
      return <Chip teks="Selesai" warna={C.abu2} bg="#EFEBE3" />;
    default:
      return <Chip teks="Dibatalkan" warna={C.merah} bg="#F7DDD8" />;
  }
}

// Siapa mengerjakan apa, supaya mudah ditelusuri kalau ada keluhan.
function Jejak({ o }: { o: Pesanan }) {
  // daftar staf hanya terisi untuk admin
  const staf = useStaf((st) => st.daftar);
  const akun = (uid?: string) => staf.find((x) => x.uid === uid)?.username;
  const baris: { label: string; aktor?: Aktor; waktu?: unknown }[] = [
    { label: 'Dikonfirmasi', aktor: o.dikonfirmasiOleh, waktu: o.dikonfirmasiAt },
    { label: 'Diracik', aktor: o.diracikOleh, waktu: o.diracikAt },
    { label: 'Disiapkan', aktor: o.siapOleh, waktu: o.siapAt },
    { label: 'Diantar', aktor: o.diantarOleh, waktu: o.diantarAt },
    { label: 'Diselesaikan', aktor: o.selesaiOleh, waktu: o.selesaiAt },
    { label: 'Ditolak', aktor: o.ditolakOleh, waktu: o.ditolakAt },
    { label: 'Uang diterima', aktor: o.lunasOleh, waktu: o.lunasAt },
  ].filter((b) => b.aktor);
  if (baris.length === 0) return null;
  return (
    <View style={s.jejak}>
      <Text style={s.jejakJudul}>Jejak pengerjaan</Text>
      {baris.map((b) => {
        const t = waktuDari(b.waktu);
        return (
          <Text key={b.label} style={s.jejakBaris}>
            {b.label}: <Text style={s.jejakNama}>{b.aktor?.nama || 'Staf'}</Text>
            {akun(b.aktor?.uid) ? ` [${akun(b.aktor?.uid)}]` : ''}
            {b.aktor?.shift ? ` (shift ${b.aktor.shift})` : ''}
            {t ? ` · ${jam(t)}` : ''}
          </Text>
        );
      })}
      {!!o.alasanTolak && <Text style={s.jejakBaris}>Alasan: {o.alasanTolak}</Text>}
    </View>
  );
}

function KartuAntrean({ o, sekarang, peran }: { o: Pesanan; sekarang: number; peran: Peran }) {
  const tampil = useToast((st) => st.tampil);
  const user = useAuth((st) => st.user);
  const namaStaf = useAuth((st) => st.namaStaf);
  const shift = useAuth((st) => st.shift);
  const [pilihAlasan, setPilihAlasan] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const sudahAbsen = useSudahAbsen();
  const aksi = aksiUntuk(o, peran);
  const menit = Math.max(0, Math.floor((sekarang - o.dibuat) / 60000));
  const menu = useMenu();
  const aktif = o.status === 'diterima' || o.status === 'diracik';

  // Penanda kecurangan harga: dicek hanya pada pesanan yang masih berjalan.
  const curiga = useMemo(() => {
    if (!aktif) return false;
    if (o.items.reduce((n, i) => n + i.harga * i.jumlah, 0) !== o.subtotal) return true;
    if (o.total !== o.subtotal - o.diskon + o.layanan + o.ongkir) return true;
    return o.items.some((i) => {
      const m = i.produkId ? menu.find((x) => x.id === i.produkId) : undefined;
      return !!m && i.tambahan !== undefined && i.harga < m.harga + i.tambahan;
    });
  }, [o, menu, aktif]);

  const dijadwalkan = !!o.jadwalAt && o.jadwalAt - o.dibuat > 60000;
  const terlambat = !!o.jadwalAt && sekarang > o.jadwalAt + 5 * 60000 && aktif;
  const menggantung = aktif && menit >= 10 && !terlambat;

  const ubah = async (ke: Status, pesan: string, alasan?: string) => {
    if (!user) return;
    if (peran !== 'admin' && !sudahAbsen) {
      getar.tolak();
      tampil('Absen masuk dulu di menu Absen');
      return;
    }
    const aktor: Aktor = { uid: user.uid, nama: namaStaf || user.displayName || 'Staf', shift: shift || undefined };
    setSibuk(true);
    try {
      await ubahStatus(o, ke, aktor, alasan);
      getar.selesai();
      tampil(pesan);
    } catch (e) {
      getar.tolak();
      tampil(e instanceof GalatApi ? e.message : 'Gagal. Mungkin pesanan ini sudah diproses staf lain.');
    } finally {
      setSibuk(false);
      setPilihAlasan(false);
    }
  };

  const [yakinLunas, setYakinLunas] = useState(false);
  // konfirmasi meja dan pelunasan: syarat absennya sama dengan ubah status
  const catat = async (kerja: (a: Aktor) => Promise<void>, pesan: string) => {
    if (!user) return;
    if (peran !== 'admin' && !sudahAbsen) {
      getar.tolak();
      tampil('Absen masuk dulu di menu Absen');
      return;
    }
    const aktor: Aktor = { uid: user.uid, nama: namaStaf || user.displayName || 'Staf', shift: shift || undefined };
    setSibuk(true);
    try {
      await kerja(aktor);
      getar.selesai();
      tampil(pesan);
    } catch {
      getar.tolak();
      tampil('Gagal. Mungkin sudah dicatat staf lain.');
    } finally {
      setSibuk(false);
      setYakinLunas(false);
    }
  };
  const ketukLunas = () => {
    if (!yakinLunas) {
      setYakinLunas(true);
      setTimeout(() => setYakinLunas(false), 3000);
      return;
    }
    catat((a) => tandaiLunas(o, a), `${o.id}: uang diterima`);
  };

  const ikonMetode = o.metode === 'ambil' ? 'store' : o.metode === 'meja' ? 'cup' : 'bike';

  return (
    <Animated.View entering={FadeInDown.duration(200)} layout={LinearTransition.duration(200)}>
      <Kartu style={[s.kartuAntrean, o.status === 'diterima' && s.baru]}>
        <View style={s.kepalaKartu}>
          <View style={{ width: 50 }}>
            <Text style={s.kolomJam}>{jam(o.dibuat)}</Text>
            <Text style={s.waktu}>{`${new Date(o.dibuat).getDate()}/${new Date(o.dibuat).getMonth() + 1}`}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.id}>{o.id}</Text>
            <Text style={s.waktu}>{menit} mnt lalu</Text>
          </View>
          {statusChip(o)}
        </View>

        {o.metode === 'meja' && (
          <View style={s.mejaLabel}>
            <Ikon n="cup" size={16} color="#fff" />
            <Text style={s.mejaTeks}>MEJA {o.meja ?? '?'}</Text>
          </View>
        )}

        {o.sumber === 'staf' && <Text style={s.waktu}>Dipesankan waiter: {o.dibuatOleh?.nama ?? 'staf'}</Text>}

        {(dijadwalkan || terlambat || menggantung) && (
          <View style={[s.jadwal, (terlambat || menggantung) && { backgroundColor: '#F7DDD8' }]}>
            <Ikon n="clock" size={14} color={terlambat || menggantung ? C.merah : C.coklat} />
            <Text style={[s.jadwalTeks, (terlambat || menggantung) && { color: C.merah }]}>
              {menggantung
                ? `Sudah ${menit} menit menunggu`
                : `${terlambat ? 'Terlambat. ' : ''}Target siap ${o.jadwalAt ? jam(o.jadwalAt) : ''} (${o.jadwal})`}
            </Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ikon n="user" size={15} color={C.abu2} />
          <Text style={s.pelanggan}>
            {o.namaPelanggan || 'Pelanggan'}
            {o.telepon ? ` · ${o.telepon}` : ''}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <Ikon n={ikonMetode} size={15} color={C.abu2} />
          <Text style={[s.pelanggan, { flex: 1 }]}>
            {labelMetode(o)}
            {o.metode === 'antar' ? ` · ${o.alamat}` : ''} · {o.jadwal}
          </Text>
        </View>

        <View style={s.garis} />
        {o.items.map((i) => (
          <View key={i.id} style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={s.qty}>{i.jumlah}x</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.itemNama}>{i.nama}</Text>
              {[i.ukuran, ...i.opsi].filter(Boolean).length > 0 && (
                <Text style={s.itemSub}>{[i.ukuran, ...i.opsi].filter(Boolean).join(' · ')}</Text>
              )}
              {!!i.catatan && <Text style={s.itemCatatan}>{`"${i.catatan}"`}</Text>}
            </View>
          </View>
        ))}
        {!!o.catatan && (
          <View style={s.catatan}>
            <Ikon n="edit" size={14} color={C.coklat} />
            <Text style={s.catatanTeks}>{o.catatan}</Text>
          </View>
        )}
        <View style={s.garis} />

        {curiga && peran === 'admin' && (
          <View style={s.peringatan}>
            <Ikon n="x" size={14} color={C.merah} w={2.6} />
            <Text style={s.peringatanTeks}>Periksa: harga pesanan tidak cocok dengan menu. Cek sebelum diproses.</Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={s.total}>{rupiah(o.total)}</Text>
          <Text style={s.bayar}>
            {BAYAR[o.bayar]}
            {o.kode ? ` · ${o.kode}` : ''}
          </Text>
        </View>
        {o.lunas ? (
          <View style={{ flexDirection: 'row' }}>
            {o.dibatalkan ? (
              <Chip teks="Sudah dibayar: kembalikan uang" warna={C.merah} bg="#F7DDD8" />
            ) : (
              <Chip teks="Lunas" warna={C.hijau} bg={C.hijauMuda} />
            )}
          </View>
        ) : (
          !o.dibatalkan && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Chip teks="Belum bayar" warna={C.merah} bg="#F7DDD8" />
              {/* pesanan online dilunasi Midtrans; hanya admin yang boleh menandai manual */}
              {(!o.online || peran === 'admin') && (
                <Pressable disabled={sibuk} onPress={ketukLunas} style={[s.alasanChip, { borderColor: C.hijau }]}>
                  <Text style={[s.alasanTeks, { color: C.hijau }]}>{yakinLunas ? 'Ketuk lagi: uang sudah diterima' : 'Tandai lunas'}</Text>
                </Pressable>
              )}
            </View>
          )
        )}

        {menungguBayar(o) && (
          <View style={s.jadwal}>
            <Ikon n="wallet" size={14} color={C.coklat} />
            <Text style={s.jadwalTeks}>Menunggu pembayaran online dari pembeli. Belum boleh diracik.</Text>
          </View>
        )}

        {perluKonfirmasi(o) && (
          <View style={s.jadwal}>
            <Ikon n="cup" size={14} color={C.coklat} />
            <Text style={s.jadwalTeks}>
              {peran === 'barista'
                ? 'Jangan diracik dulu, menunggu konfirmasi waiter'
                : o.metode === 'antar'
                  ? `Telepon ${o.telepon || 'pemesan'} untuk memastikan pesanan sebelum dikonfirmasi`
                  : 'Pastikan ada tamu di meja ini sebelum dikonfirmasi'}
            </Text>
          </View>
        )}

        <Jejak o={o} />

        {pilihAlasan ? (
          <View style={{ gap: 8 }}>
            <Text style={s.alasanJudul}>Pilih alasan penolakan (dilihat pelanggan):</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ALASAN.map((a) => (
                <Pressable key={a} disabled={sibuk} onPress={() => ubah('dibatalkan', `${o.id} ditolak`, a)} style={s.alasanChip}>
                  <Text style={s.alasanTeks}>{a}</Text>
                </Pressable>
              ))}
              <Pressable onPress={() => setPilihAlasan(false)} style={[s.alasanChip, { borderColor: C.garis }]}>
                <Text style={[s.alasanTeks, { color: C.abu2 }]}>Batal</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          (aksi || bisaTolak(o, peran)) && (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {bisaTolak(o, peran) && (
                <Tekan disabled={sibuk} onPress={() => setPilihAlasan(true)} style={[s.tombol, s.tombolGaris]}>
                  <Text style={[s.tombolTeks, { color: C.merah }]}>Tolak</Text>
                </Tekan>
              )}
              {aksi && (
                <View style={{ flex: 1 }}>
                  <Tekan
                    disabled={sibuk}
                    onPress={() =>
                      aksi.konfirmasi
                        ? catat((a) => konfirmasiMeja(o, a), `${o.id} diteruskan ke barista`)
                        : ubah(aksi.ke, `${o.id}: ${aksi.label.toLowerCase()}`)
                    }
                    style={[s.tombol, s.tombolIsi]}
                  >
                    <Text style={[s.tombolTeks, { color: '#fff' }]}>{aksi.label}</Text>
                  </Tekan>
                </View>
              )}
            </View>
          )
        )}
      </Kartu>
    </Animated.View>
  );
}

export default function Antrean() {
  const [cari, setCari] = useState('');
  const peran = useAuth((st) => st.peran);
  const peranStaf = peran === 'pelanggan' ? 'barista' : peran;
  const daftar = usePesanan((st) => st.daftar);
  const tampil = useToast((st) => st.tampil);
  const sekarang = useSekarang(true);
  const sudahAbsenSaya = useSudahAbsen();

  const filterTersedia = useMemo(
    () => SEMUA_FILTER.filter((f) => FILTER_PERAN[peranStaf].includes(f.id)),
    [peranStaf],
  );
  const [filter, setFilter] = useState<FilterId>(FILTER_PERAN[peranStaf][0]);

  const jumlah = useMemo(
    () =>
      Object.fromEntries(SEMUA_FILTER.map((f) => [f.id, daftar.filter((o) => cocok(o, f.id)).length])) as Record<FilterId, number>,
    [daftar],
  );
  const data = useMemo(
    () =>
      daftar
        .filter((o) => cocok(o, filter))
        .filter((o) => {
          const kata = cari.trim().toLowerCase();
          if (!kata) return true;
          const teks = [o.id, o.namaPelanggan, o.meja ? `meja ${o.meja}` : '', ...o.items.map((x) => x.nama)];
          return teks.join(' ').toLowerCase().includes(kata);
        })
        .sort((a, b) =>
          filter === 'riwayat' ? b.dibuat - a.dibuat : (a.jadwalAt ?? a.dibuat) - (b.jadwalAt ?? b.dibuat),
        ),
    [daftar, filter, cari],
  );

  // Pantauan: barista menunggu pesanan yang sudah boleh diracik; waiter menunggu yang siap diantar atau perlu cek meja.
  const bolehDiracik = daftar.filter((o) => o.status === 'diterima' && !perluKonfirmasi(o)).length;
  const dipantau = peran === 'waiter' ? jumlah.siap + jumlah.konfirmasi : peran === 'barista' ? bolehDiracik : jumlah.diterima;
  const sebelumnya = useRef<number | null>(null);
  useEffect(() => {
    if (sebelumnya.current !== null && dipantau > sebelumnya.current) {
      getar.selesai();
      bunyi();
      tampil(peran === 'waiter' ? 'Ada pesanan menunggu kamu!' : 'Pesanan baru masuk!');
    }
    sebelumnya.current = dipantau;
  }, [dipantau, peran, tampil]);

  const judul = peran === 'waiter' ? 'Antar' : 'Antrean';
  const filterMerah: FilterId = peran === 'waiter' ? 'siap' : 'diterima';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <KepalaStaf judul={judul} />
      <View style={s.atas}>
        <View style={s.ringkas}>
          <Text style={s.ringkasJudul}>{judul === 'Antar' ? 'Antaran hari ini' : 'Antrean hari ini'}</Text>
          <Text style={s.tgl}>{tanggal(sekarang)} · {data.length} ditampilkan</Text>
          <View style={s.cari}>
            <Ikon n="search" size={17} color={C.abu} />
            <TextInput value={cari} onChangeText={setCari} placeholder="Cari nama, meja, atau menu" placeholderTextColor={C.abu} style={s.cariInput} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, flexGrow: 1 }}>
          {filterTersedia.map((f) => {
            const on = filter === f.id;
            const merah = (f.id === filterMerah || f.id === 'konfirmasi') && jumlah[f.id] > 0 && !on;
            return (
              <Pressable key={f.id} onPress={() => setFilter(f.id)} style={[s.filter, on && s.filterOn]}>
                <Text style={[s.filterTeks, on && { color: '#fff' }]}>{f.label}</Text>
                <View style={[s.filterJumlah, on && { backgroundColor: 'rgba(255,255,255,0.25)' }, merah && { backgroundColor: C.merah }]}>
                  <Text style={[s.filterJumlahTeks, (on || merah) && { color: '#fff' }]}>{jumlah[f.id]}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={data}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 30 }}
        ListHeaderComponent={
          peran !== 'admin' && !sudahAbsenSaya ? (
            <View style={s.peringatan}>
              <Ikon n="clock" size={14} color={C.merah} />
              <Text style={s.peringatanTeks}>Kamu belum absen masuk. Absen dulu di menu Absen supaya bisa memproses pesanan.</Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <Kosong
            ikon="receipt"
            judul={filter === filterMerah ? 'Belum ada pesanan' : 'Tidak ada pesanan'}
            teks={filter === filterMerah ? 'Pesanan yang masuk akan muncul di sini secara otomatis.' : 'Belum ada pesanan di bagian ini.'}
          />
        }
        renderItem={({ item }) => <KartuAntrean o={item} sekarang={sekarang} peran={peran} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  atas: { paddingHorizontal: 16, gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.garis },
  ringkas: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.garis, padding: 14, gap: 4 },
  ringkasJudul: { fontSize: 16, fontWeight: '900', color: C.teks },
  cari: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingHorizontal: 14, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.garis, backgroundColor: C.bg },
  cariInput: { flex: 1, fontSize: 13.5, color: C.teks, outlineStyle: 'none' } as never,
  tgl: { fontSize: 12.5, color: C.abu, fontWeight: '600' },
  filter: { flexGrow: 1, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 14, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', paddingVertical: 8 },
  filterOn: { backgroundColor: C.hijau, borderColor: C.hijau },
  filterTeks: { fontSize: 12, fontWeight: '800', color: C.abu2 },
  filterJumlah: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#EFEBE3', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  filterJumlahTeks: { fontSize: 11, fontWeight: '800', color: C.abu2 },
  chip: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  chipTeks: { fontSize: 12, fontWeight: '800' },
  mejaLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: C.coklat, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  mejaTeks: { color: '#fff', fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },
  jadwal: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.krem, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, alignSelf: 'flex-start' },
  jadwalTeks: { fontSize: 12.5, fontWeight: '800', color: C.coklat },
  peringatan: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#F7DDD8', borderRadius: 10, padding: 9 },
  peringatanTeks: { flex: 1, fontSize: 12.5, fontWeight: '700', color: C.merah },
  kartuAntrean: { gap: 10, borderRadius: 20, borderWidth: 1, borderColor: C.garis },
  kepalaKartu: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: -14, paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.garis },
  kolomJam: { fontSize: 14.5, fontWeight: '900', color: C.teks },
  baru: { borderWidth: 2, borderColor: C.merah },
  id: { fontSize: 15, fontWeight: '900', color: C.teks },
  waktu: { fontSize: 12, color: C.abu },
  pelanggan: { fontSize: 13.5, color: C.abu2, fontWeight: '600' },
  garis: { height: 1, backgroundColor: C.garis },
  qty: { fontSize: 14.5, fontWeight: '900', color: C.hijau, width: 30 },
  itemNama: { fontSize: 14.5, fontWeight: '800', color: C.teks },
  itemSub: { fontSize: 12.5, color: C.abu },
  itemCatatan: { fontSize: 12.5, color: C.coklat, fontStyle: 'italic' },
  catatan: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.krem, borderRadius: 10, padding: 9 },
  catatanTeks: { flex: 1, fontSize: 12.5, fontWeight: '700', color: C.coklat },
  total: { fontSize: 16, fontWeight: '900', color: C.teks },
  bayar: { fontSize: 12.5, fontWeight: '700', color: C.abu2 },
  jejak: { backgroundColor: '#F7F4EC', borderRadius: 10, padding: 10, gap: 3 },
  jejakJudul: { fontSize: 11.5, fontWeight: '800', color: C.abu2, textTransform: 'uppercase', letterSpacing: 0.4 },
  jejakBaris: { fontSize: 12.5, color: C.abu2 },
  jejakNama: { fontWeight: '800', color: C.teks },
  alasanJudul: { fontSize: 12.5, fontWeight: '700', color: C.abu2 },
  alasanChip: { borderRadius: 12, borderWidth: 1.5, borderColor: C.merah, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 8 },
  alasanTeks: { fontSize: 12.5, fontWeight: '800', color: C.merah },
  tombol: { height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  tombolIsi: { backgroundColor: C.hijau },
  tombolGaris: { borderWidth: 1.5, borderColor: C.merah, backgroundColor: '#fff' },
  tombolTeks: { fontSize: 14.5, fontWeight: '800' },
});
