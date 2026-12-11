// Membatalkan pesanan bayar online yang belum dibayar. Halaman bayarnya dimatikan dulu di Midtrans,
// baru pesanannya dibatalkan. Kalau Midtrans tidak bisa memastikan, pesanan dibiarkan: lebih baik
// pembeli menunggu daripada uang masuk untuk pesanan yang sudah batal.
import { FieldValue, Firestore } from 'firebase-admin/firestore';
import type { Pengguna } from './firebase';
import { GalatPesan } from './http';
import { ambilStatus, artiStatus, batalTransaksi, matikanSnap, midtransSiap, terapkan } from './midtrans';
import { dataStaf, type Staf } from './staf';

const galat = (kode: number, pesan: string) => new GalatPesan(kode, pesan);
const SUDAH_BAYAR = 'Sudah dibayar, tidak bisa dibatalkan';

export async function batalkanOnline(db: Firestore, user: Pengguna, body: Record<string, unknown>) {
  const id = typeof body.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(body.id) ? body.id : '';
  const o = id ? (await db.doc(`orders/${id}`).get()).data() : undefined;
  if (!o || o.online !== true) throw galat(404, 'Pesanan online tidak ditemukan');

  // pemilik pesanan, atau barista (yang sedang absen) dan admin
  let staf: Staf | null = null;
  if (o.uid !== user.uid) {
    staf = await dataStaf(db, user.uid);
    if (!staf || (staf.role !== 'admin' && staf.role !== 'barista')) throw galat(403, 'Bukan pesananmu');
    if (staf.role !== 'admin' && !staf.absen) throw galat(403, 'Absen masuk dulu di menu Absen');
  }
  const alasan = typeof body.alasan === 'string' ? body.alasan.trim().slice(0, 80) : '';
  if (staf && !alasan) throw galat(400, 'Pilih alasan penolakan');

  if (o.status === 'dibatalkan') return { dibatalkan: true };
  if (o.lunas === true) throw galat(409, SUDAH_BAYAR);
  if (o.status !== 'diterima') throw galat(409, 'Pesanan sudah diproses');
  if (!midtransSiap()) throw galat(503, 'Midtrans belum disetel');

  const token = String(o.midtrans?.token ?? '');
  const n = await ambilStatus(id);
  if (n) {
    const arti = artiStatus(n);
    if (arti === 'lunas') {
      await terapkan(db, id, n);
      throw galat(409, SUDAH_BAYAR);
    }
    if (arti === 'menunggu' && !(await batalTransaksi(id))) throw galat(409, 'Kode bayar sudah dibuat. Batal otomatis dalam 1 jam');
    await matikanSnap(token);
  } else if ((o.midtrans?.kadaluarsa ?? Infinity) > Date.now() && !(await matikanSnap(token))) {
    // belum memilih cara bayar, tetapi halaman bayarnya masih hidup dan gagal dimatikan
    throw galat(409, 'Belum bisa dibatalkan. Coba lagi sebentar');
  }

  await db.runTransaction(async (tx) => {
    const ref = db.doc(`orders/${id}`);
    const kini = (await tx.get(ref)).data();
    if (!kini || kini.status === 'dibatalkan') return;
    if (kini.lunas === true) throw galat(409, SUDAH_BAYAR);
    if (kini.status !== 'diterima') throw galat(409, 'Pesanan sudah diproses');
    tx.update(ref, {
      status: 'dibatalkan',
      ...(staf
        ? { ditolakOleh: { uid: user.uid, nama: staf.nama || user.nama || 'Staf' }, ditolakAt: FieldValue.serverTimestamp(), alasanTolak: alasan }
        : {}),
    });
    if (kini.kode && kini.promoKunci) tx.delete(db.doc(`promoPakai/${kini.kode}_${kini.uid}`));
  });
  return { dibatalkan: true };
}
