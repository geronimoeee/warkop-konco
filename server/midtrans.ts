// Penghubung ke Midtrans Snap. Kunci server (MIDTRANS_SERVER_KEY) hanya ada di lingkungan Vercel.
import { createHash, timingSafeEqual } from 'node:crypto';
import { FieldValue, Firestore } from 'firebase-admin/firestore';
import { GalatPesan } from './http';

const produksi = () => process.env.MIDTRANS_PRODUCTION === 'true';
// Alamat bisa diganti lewat env, dipakai pengujian dengan Midtrans palsu.
const alamatSnap = () => process.env.MIDTRANS_SNAP_URL ?? (produksi() ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com');
const alamatApi = () => process.env.MIDTRANS_API_URL ?? (produksi() ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com');

export const kunciServer = () => process.env.MIDTRANS_SERVER_KEY ?? '';
export const midtransSiap = () => kunciServer() !== '';

const kepala = () => ({
  Authorization: `Basic ${Buffer.from(`${kunciServer()}:`).toString('base64')}`,
  'Content-Type': 'application/json',
  Accept: 'application/json',
});

// "2026-12-11 17:00:00 +0700"
const jamWib = (ms: number) => `${new Date(ms + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ')} +0700`;

export async function buatSnap(p: { orderId: string; jumlah: number; nama: string; telepon: string; kembali: string }) {
  const r = await fetch(`${alamatSnap()}/snap/v1/transactions`, {
    method: 'POST',
    headers: kepala(),
    body: JSON.stringify({
      transaction_details: { order_id: p.orderId, gross_amount: p.jumlah },
      customer_details: { first_name: p.nama.slice(0, 50) || 'Pelanggan', ...(p.telepon ? { phone: p.telepon } : {}) },
      // start_time membuat 60 menit dihitung dari sekarang, bukan dari saat pembeli memilih cara bayar
      expiry: { start_time: jamWib(Date.now()), unit: 'minutes', duration: 60 },
      callbacks: { finish: p.kembali },
    }),
  });
  const j = (await r.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
  if (!r.ok || !j.token || !j.redirect_url) {
    console.error('midtrans snap', r.status, j.error_messages);
    throw new GalatPesan(502, 'Midtrans menolak membuat pembayaran. Coba lagi atau bayar tunai.');
  }
  return { token: j.token, redirectUrl: j.redirect_url };
}

export type StatusMidtrans = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  transaction_status: string;
  fraud_status?: string;
  transaction_id?: string;
  payment_type?: string;
  signature_key?: string;
};

// null = Midtrans belum punya transaksi dengan nomor itu (pembeli belum memilih cara bayar).
export async function ambilStatus(orderId: string): Promise<StatusMidtrans | null> {
  const r = await fetch(`${alamatApi()}/v2/${encodeURIComponent(orderId)}/status`, { headers: kepala() });
  const j = (await r.json().catch(() => null)) as StatusMidtrans | null;
  if (r.status === 404 || j?.status_code === '404') return null;
  // Midtrans sedang gangguan: jangan dianggap "belum ada transaksi", nanti pesanan lunas ikut dibatalkan
  if (!j?.transaction_status) throw new GalatPesan(502, 'Gagal membaca status pembayaran');
  return j;
}

// Mematikan halaman bayar Snap yang belum dipakai. true = pasti tidak bisa dibayar lagi.
export async function matikanSnap(token: string): Promise<boolean> {
  if (!token) return false;
  const url = `${alamatSnap()}/snap/v1/transactions/${encodeURIComponent(token)}/cancel`;
  // dokumentasi Midtrans mencontohkan kunci tanpa "Basic", jadi dicoba dua-duanya
  for (const izin of [kepala().Authorization, kunciServer()]) {
    const r = await fetch(url, { method: 'POST', headers: { ...kepala(), Authorization: izin } });
    const j = (await r.json().catch(() => ({}))) as { canceled_at?: string; error_messages?: string[] };
    if (j.canceled_at || j.error_messages?.some((m) => /already cancel/i.test(m))) return true;
    if (r.status !== 401) {
      console.warn('midtrans matikan snap', r.status, j.error_messages);
      return false;
    }
  }
  return false;
}

// Membatalkan transaksi yang sudah punya kode bayar. Butuh izin "Cancel transaction" pada kunci server.
export async function batalTransaksi(orderId: string): Promise<boolean> {
  const r = await fetch(`${alamatApi()}/v2/${encodeURIComponent(orderId)}/cancel`, { method: 'POST', headers: kepala() });
  const j = (await r.json().catch(() => null)) as StatusMidtrans | null;
  return j?.status_code === '200' && j.transaction_status === 'cancel';
}

// signature_key = SHA512(order_id + status_code + gross_amount + kunci server), semuanya sebagai teks apa adanya.
export function tandaTanganSah(n: Partial<StatusMidtrans>): boolean {
  if (!n.order_id || !n.status_code || !n.gross_amount || !n.signature_key) return false;
  const harapan = createHash('sha512').update(`${n.order_id}${n.status_code}${n.gross_amount}${kunciServer()}`).digest('hex');
  const a = Buffer.from(harapan);
  const b = Buffer.from(n.signature_key);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type Arti = 'lunas' | 'gagal' | 'menunggu';

export function artiStatus(n: StatusMidtrans): Arti {
  const s = n.transaction_status;
  if (s === 'settlement' || (s === 'capture' && n.fraud_status !== 'challenge')) return n.fraud_status === 'deny' ? 'gagal' : 'lunas';
  if (s === 'deny' || s === 'cancel' || s === 'expire' || s === 'failure') return 'gagal';
  return 'menunggu';
}

const MIDTRANS = { uid: 'midtrans', nama: 'Midtrans' };
// kelonggaran sesudah masa bayar, untuk selisih jam dan pembayaran di detik terakhir
const TENGGANG_MS = 5 * 60000;

// Menyamakan pesanan dengan keadaan di Midtrans. Selalu bertanya dulu, jadi pesanan yang sudah
// dibayar tidak ikut dibatalkan hanya karena pemberitahuannya telat.
export async function selaraskan(db: Firestore, orderId: string) {
  const n = await ambilStatus(orderId);
  return terapkan(db, orderId, n, n ? Date.now() : Date.now() - TENGGANG_MS);
}

// Menerapkan hasil pembayaran ke pesanan. Dipanggil dari webhook dan dari pengecekan oleh pembeli.
export async function terapkan(db: Firestore, orderId: string, n: StatusMidtrans | null, sekarang = Date.now()) {
  const ref = db.collection('orders').doc(orderId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const o = snap.data();
    if (!o || o.online !== true) return 'abaikan' as const;
    const arti: Arti = n ? artiStatus(n) : (o.midtrans?.kadaluarsa ?? Infinity) < sekarang ? 'gagal' : 'menunggu';
    if (arti === 'lunas') {
      // jumlah yang dibayar harus sama dengan total pesanan
      if (n && Math.round(parseFloat(n.gross_amount)) !== o.total) {
        console.error('jumlah Midtrans tidak cocok', orderId);
        return 'abaikan' as const;
      }
      if (o.lunas === true) return 'tetap' as const;
      tx.update(ref, {
        lunas: true,
        lunasOleh: MIDTRANS,
        lunasAt: FieldValue.serverTimestamp(),
        'midtrans.status': n?.transaction_status ?? 'settlement',
        'midtrans.jenis': n?.payment_type ?? null,
        'midtrans.transaksi': n?.transaction_id ?? null,
      });
      return 'lunas' as const;
    }
    if (arti === 'gagal' && o.status === 'diterima' && o.lunas !== true) {
      tx.update(ref, {
        status: 'dibatalkan',
        ditolakOleh: MIDTRANS,
        ditolakAt: FieldValue.serverTimestamp(),
        alasanTolak: 'Pembayaran gagal atau kedaluwarsa',
        'midtrans.status': n?.transaction_status ?? 'expire',
      });
      if (o.kode && o.promoKunci) tx.delete(db.collection('promoPakai').doc(`${o.kode}_${o.uid}`));
      return 'dibatalkan' as const;
    }
    return 'tetap' as const;
  });
}
