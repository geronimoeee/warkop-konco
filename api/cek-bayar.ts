import type { VercelRequest, VercelResponse } from '@vercel/node';
import { dbAdmin, pengguna } from '../server/firebase';
import { GalatPesan, awal, jawabGalat } from '../server/http';
import { midtransSiap, selaraskan } from '../server/midtrans';

// POST /api/cek-bayar {id}: pembeli (atau staf) meminta status pembayaran dibaca ulang dari Midtrans.
// Dipakai saat pembeli kembali dari halaman bayar, juga sebagai cadangan kalau pemberitahuan terlambat.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!awal(req, res)) return;
  try {
    const user = await pengguna(req.headers.authorization);
    if (!user) throw new GalatPesan(401, 'Masuk dulu');
    const id = typeof req.body?.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(req.body.id) ? req.body.id : '';
    const db = dbAdmin();
    const o = id ? (await db.doc(`orders/${id}`).get()).data() : undefined;
    if (!o || o.online !== true) throw new GalatPesan(404, 'Pesanan online tidak ditemukan');
    if (o.uid !== user.uid && !(await db.doc(`staff/${user.uid}`).get()).exists) throw new GalatPesan(403, 'Bukan pesananmu');
    if (!midtransSiap()) throw new GalatPesan(503, 'Midtrans belum disetel');
    if (o.lunas === true) return void res.status(200).json({ lunas: true });
    const hasil = await selaraskan(db, id);
    res.status(200).json({ lunas: hasil === 'lunas', hasil });
  } catch (e) {
    jawabGalat(res, e);
  }
}
