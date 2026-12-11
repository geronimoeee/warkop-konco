import { langgananBahan } from '../store/bahan';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect } from 'react';
import { useToast } from '../components/Toast';
import { db, firebaseSiap } from '../firebase';
import { getar } from '../haptics';
import { langgananAbsenSaya } from '../store/absensi';
import { useAuth } from '../store/auth';
import { langgananMenu } from '../store/menu';
import { Pesanan, langgananPesananPelanggan, langgananSemuaPesanan, menungguBayar, usePesanan } from '../store/pesanan';
import { langgananProfil, useProfil } from '../store/profil';
import { langgananPromo } from '../store/promos';
import { langgananStaf } from '../store/staf';
import { langgananToko } from '../store/toko';
import { panggilApi } from './api';
import { bunyi } from './bunyi';

const KABAR: Record<string, (o: Pesanan) => string> = {
  diracik: () => 'Pesananmu mulai diracik',
  siap: (o) => (o.metode === 'ambil' ? 'Pesananmu siap diambil!' : 'Pesananmu sudah jadi, segera diantar'),
  diantar: (o) => (o.metode === 'meja' ? 'Pesananmu sedang diantar ke mejamu' : 'Pesananmu sedang diantar'),
  selesai: () => 'Pesanan selesai. Selamat menikmati!',
  dibatalkan: () => 'Pesanan dibatalkan',
};

// Menyalakan langganan data realtime sesuai status login dan peran.
export function useSinkron() {
  const user = useAuth((s) => s.user);
  const peran = useAuth((s) => s.peran);
  const uid = user?.uid;
  const namaAkun = user?.displayName ?? '';

  useEffect(() => {
    if (!firebaseSiap) return;
    const batal = [langgananMenu(), langgananToko(), langgananBahan()];
    return () => batal.forEach((f) => f());
  }, []);

  useEffect(() => {
    if (!firebaseSiap) return;
    if (!uid) {
      usePesanan.setState({ daftar: [] });
      useProfil.getState().reset();
      return;
    }
    const batal = [langgananPromo()];
    if (peran === 'pelanggan') {
      batal.push(langgananProfil(uid, namaAkun), langgananPesananPelanggan(uid));
    } else {
      batal.push(langgananSemuaPesanan(), langgananAbsenSaya(uid));
      // shift atau nama yang diubah admin langsung berlaku tanpa login ulang
      batal.push(
        onSnapshot(
          doc(db, 'staff', uid),
          (snap) => {
            const d = snap.data();
            if (d) useAuth.setState({ shift: d.shift ?? '', namaStaf: d.nama ?? useAuth.getState().namaStaf });
          },
          (e) => console.warn('akun staf:', e.message),
        ),
      );
      if (peran === 'admin') batal.push(langgananStaf());
    }
    return () => batal.forEach((f) => f());
  }, [uid, peran, namaAkun]);

  // Pesanan online yang tidak dibayar sampai masa bayarnya lewat dibereskan saat ada staf yang
  // membuka aplikasi. Server bertanya ke Midtrans dulu sebelum membatalkan.
  useEffect(() => {
    if (!uid || peran === 'pelanggan') return;
    const sapu = () =>
      usePesanan
        .getState()
        .daftar.filter((o) => menungguBayar(o) && (o.midtrans?.kadaluarsa ?? Infinity) + 6 * 60000 < Date.now())
        .slice(0, 5)
        .forEach((o) => panggilApi('/api/cek-bayar', { id: o.id }).catch(() => undefined));
    const awal = setTimeout(sapu, 5000);
    const ulang = setInterval(sapu, 60000);
    return () => {
      clearTimeout(awal);
      clearInterval(ulang);
    };
  }, [uid, peran]);

  // Kabar dalam aplikasi saat status pesanan berubah. Notifikasi push saat aplikasi tertutup
  // butuh server (FCM + Cloud Functions), jadi belum ada.
  useEffect(() => {
    if (!uid || peran !== 'pelanggan') return;
    return usePesanan.subscribe((baru, lama) => {
      if (!useProfil.getState().notifikasi) return;
      const dulu = new Map(lama.daftar.map((o) => [o.id, o.status]));
      baru.daftar.forEach((o) => {
        const st = dulu.get(o.id);
        if (st && st !== o.status && KABAR[o.status]) {
          useToast.getState().tampil(KABAR[o.status](o));
          getar.selesai();
          bunyi();
        }
      });
    });
  }, [uid, peran]);
}
