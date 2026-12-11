import type { VercelRequest, VercelResponse } from '@vercel/node';
import { batalkanOnline } from '../server/batal';
import { dbAdmin, pengguna } from '../server/firebase';
import { GalatPesan, awal, jawabGalat } from '../server/http';

// POST /api/batal {id, alasan?}: membatalkan pesanan bayar online yang belum dibayar.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!awal(req, res)) return;
  try {
    const user = await pengguna(req.headers.authorization);
    if (!user) throw new GalatPesan(401, 'Masuk dulu');
    res.status(200).json(await batalkanOnline(dbAdmin(), user, (req.body ?? {}) as Record<string, unknown>));
  } catch (e) {
    jawabGalat(res, e);
  }
}
