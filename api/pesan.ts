import type { VercelRequest, VercelResponse } from '@vercel/node';
import { dbAdmin, pengguna } from '../server/firebase';
import { GalatPesan, alamatSitus, awal, jawabGalat } from '../server/http';
import { buatPesananServer } from '../server/pesan';

// POST /api/pesan: pembeli mengirim keranjang, server menghitung harga lalu membuat pesanan.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!awal(req, res)) return;
  try {
    const user = await pengguna(req.headers.authorization);
    if (!user) throw new GalatPesan(401, 'Masuk dulu');
    const hasil = await buatPesananServer(dbAdmin(), user, (req.body ?? {}) as Record<string, unknown>, alamatSitus(req));
    res.status(200).json(hasil);
  } catch (e) {
    jawabGalat(res, e);
  }
}
