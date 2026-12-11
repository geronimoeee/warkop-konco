import type { VercelRequest, VercelResponse } from '@vercel/node';

export class GalatPesan extends Error {
  constructor(
    public kode: number,
    pesan: string,
  ) {
    super(pesan);
  }
}

// Mengurus CORS (token dikirim lewat header, jadi aman dibuka) dan metode. false = sudah dijawab.
export function awal(req: VercelRequest, res: VercelResponse): boolean {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ pesan: 'Metode tidak didukung' });
    return false;
  }
  return true;
}

export function jawabGalat(res: VercelResponse, e: unknown) {
  if (e instanceof GalatPesan) return res.status(e.kode).json({ pesan: e.message });
  console.error(e);
  return res.status(500).json({ pesan: 'Server gagal memproses permintaan' });
}

export const alamatSitus = (req: VercelRequest) =>
  process.env.SITE_URL ?? `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
