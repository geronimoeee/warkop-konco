import type { VercelRequest, VercelResponse } from '@vercel/node';
import { dbAdmin } from '../server/firebase';
import { jawabGalat } from '../server/http';
import { ambilStatus, midtransSiap, tandaTanganSah, terapkan, type StatusMidtrans } from '../server/midtrans';

// POST /api/midtrans: pemberitahuan dari Midtrans. Alamat ini dipasang di dashboard Midtrans
// (Settings -> Payment -> Notification URL). Keaslian dicek lewat tanda tangan, lalu status
// dibaca ulang langsung dari Midtrans supaya isi kiriman tidak dipercaya begitu saja.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return void res.status(405).json({ pesan: 'Metode tidak didukung' });
  try {
    if (!midtransSiap()) return void res.status(503).json({ pesan: 'Midtrans belum disetel' });
    const n = (req.body ?? {}) as Partial<StatusMidtrans>;
    if (!tandaTanganSah(n)) return void res.status(403).json({ pesan: 'Tanda tangan tidak sah' });
    const status = await ambilStatus(String(n.order_id));
    const hasil = await terapkan(dbAdmin(), String(n.order_id), status);
    res.status(200).json({ ok: true, hasil });
  } catch (e) {
    jawabGalat(res, e);
  }
}
