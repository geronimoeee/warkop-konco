// Alarm pesanan untuk staf, aktif di semua halaman staf: bunyi saat ada pesanan baru, diulang
// selama belum dikerjakan, dan layar ditahan tetap menyala (web).
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useToast } from '../components/Toast';
import { getar } from '../haptics';
import { useAuth, type Peran } from '../store/auth';
import { menungguBayar, perluKonfirmasi, usePesanan, type Pesanan } from '../store/pesanan';
import { bunyi } from './bunyi';

const ULANG_MS = 30000;

// barista: yang sudah boleh diracik; waiter: yang siap diantar atau perlu dicek mejanya
const menunggu = (o: Pesanan, peran: Peran) =>
  peran === 'waiter'
    ? (o.status === 'siap' && o.metode !== 'ambil') || perluKonfirmasi(o)
    : o.status === 'diterima' && !menungguBayar(o) && (peran === 'admin' || !perluKonfirmasi(o));

function useLayarMenyala() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    type Kunci = { release: () => Promise<void> };
    const nav = navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<Kunci> } };
    let kunci: Kunci | null = null;
    const minta = () => {
      if (document.visibilityState !== 'visible') return;
      nav.wakeLock?.request('screen').then((k) => (kunci = k)).catch(() => {});
    };
    minta();
    document.addEventListener('visibilitychange', minta);
    return () => {
      document.removeEventListener('visibilitychange', minta);
      kunci?.release().catch(() => {});
    };
  }, []);
}

export function useAlarmPesanan() {
  const peran = useAuth((s) => s.peran);
  const uid = useAuth((s) => s.user?.uid);
  // pesanan baru yang diketik sendiri di kasir tidak membunyikan alarm; saat sudah siap tetap dikabari
  const jumlah = usePesanan((s) => s.daftar.filter((o) => menunggu(o, peran) && !(o.status === 'diterima' && o.dibuatOleh?.uid === uid)).length);
  const tampil = useToast((s) => s.tampil);
  const sebelumnya = useRef<number | null>(null);

  useEffect(() => {
    if (sebelumnya.current !== null && jumlah > sebelumnya.current) {
      getar.selesai();
      bunyi();
      tampil(peran === 'waiter' ? 'Ada pesanan menunggu kamu!' : 'Pesanan baru masuk!');
    }
    sebelumnya.current = jumlah;
  }, [jumlah, peran, tampil]);

  const ada = jumlah > 0;
  useEffect(() => {
    // admin cukup sekali; yang bertugas diingatkan terus sampai pesanannya dikerjakan
    if (!ada || peran === 'admin') return;
    const t = setInterval(() => {
      getar.selesai();
      bunyi();
    }, ULANG_MS);
    return () => clearInterval(t);
  }, [ada, peran]);

  useLayarMenyala();
}
