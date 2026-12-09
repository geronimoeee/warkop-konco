import { router, type Href } from 'expo-router';
import { Modal, StyleSheet, View } from 'react-native';
import AdminPromo from '../app/admin/promo';
import { useAuth } from '../store/auth';
import { useMenuStaf } from '../store/menuStaf';
import { C } from '../theme';
import { CekKas } from './CekKas';
import { KelolaStaf } from './KelolaStaf';
import { RekapAbsen } from './RekapAbsen';
import { Kelompok, SemuaMenu } from './SemuaMenu';

const ke = (path: string) => () => router.navigate(path as Href);

// Menu lengkap per peran, beserta halaman yang hanya bisa dibuka dari sini.
export function MenuStaf() {
  const peran = useAuth((s) => s.peran);
  const { sheet, halaman, tutupSheet, buka, tutup } = useMenuStaf();
  const admin = peran === 'admin';
  const waiter = peran === 'waiter';

  const kerja: Kelompok['isi'] = [
    { ikon: waiter ? 'bike' : 'receipt', label: waiter ? 'Antar' : 'Antrean', buka: ke('/admin/antrean') },
    ...(waiter
      ? [{ ikon: 'bag' as const, label: 'Pesan di meja', buka: ke('/admin/pesan') }]
      : [{ ikon: 'cup' as const, label: admin ? 'Kelola menu' : 'Stok menu', buka: ke('/admin/menu') }]),
  ];

  const kelompok: Kelompok[] = admin
    ? [
        { judul: 'Pekerjaan', isi: kerja },
        {
          judul: 'Toko',
          isi: [
            { ikon: 'chart', label: 'Laporan', buka: ke('/admin/laporan') },
            { ikon: 'tag', label: 'Promo', buka: () => buka('promo') },
            { ikon: 'cash', label: 'Cek kas', buka: () => buka('kas') },
            { ikon: 'store', label: 'Toko', buka: ke('/admin/toko') },
          ],
        },
        {
          judul: 'Karyawan',
          isi: [
            { ikon: 'user', label: 'Kelola staf', buka: () => buka('staf') },
            { ikon: 'clock', label: 'Rekap absensi', buka: () => buka('rekap') },
          ],
        },
      ]
    : [
        { judul: 'Pekerjaan', isi: kerja },
        {
          judul: 'Karyawan',
          isi: [
            { ikon: 'clock', label: 'Absen', buka: ke('/admin/absen') },
            { ikon: 'user', label: 'Akun', buka: ke('/admin/toko') },
            { ikon: 'cash', label: 'Minus kas', buka: () => buka('kas') },
          ],
        },
      ];

  return (
    <>
      <SemuaMenu tampil={sheet} tutup={tutupSheet} kelompok={kelompok} />
      <Modal visible={halaman !== null} animationType="slide" onRequestClose={tutup}>
        <View style={s.modal}>
          {halaman === 'staf' && <KelolaStaf tutup={tutup} />}
          {halaman === 'rekap' && <RekapAbsen tutup={tutup} />}
          {halaman === 'promo' && <AdminPromo tutup={tutup} />}
          {halaman === 'kas' && <CekKas tutup={tutup} />}
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  modal: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: C.bg },
});
