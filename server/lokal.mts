// Server uji lokal: menyajikan fungsi di folder api/ pada port 8191 dan Midtrans palsu pada 8190,
// dengan emulator Firebase. Hanya untuk pengujian di laptop, tidak ikut ke Vercel.
// Jalankan di dalam "firebase emulators:exec --only auth,firestore ...".
import { createServer } from 'node:http';

process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8185';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID ??= 'demo-warkop';
process.env.MIDTRANS_SERVER_KEY ??= 'SB-kunci-uji';
process.env.MIDTRANS_SNAP_URL = 'http://127.0.0.1:8190';
process.env.MIDTRANS_API_URL = 'http://127.0.0.1:8190';

const { createHash } = await import('node:crypto');
const { dbAdmin } = await import('./firebase');
const { default: pesan } = await import('../api/pesan');
const { default: webhook } = await import('../api/midtrans');
const { default: cek } = await import('../api/cek-bayar');
const { default: batal } = await import('../api/batal');

// Midtrans palsu: status per pesanan bisa diubah lewat server utama (/__bayar)
const status = new Map<string, Record<string, string>>();
createServer((q, r) => {
  let data = '';
  q.on('data', (c) => (data += c));
  q.on('end', () => {
    r.setHeader('Content-Type', 'application/json');
    if (q.method === 'POST' && q.url === '/snap/v1/transactions') {
      const id = JSON.parse(data).transaction_details.order_id as string;
      r.statusCode = 201;
      return r.end(JSON.stringify({ token: `tok-${id}`, redirect_url: `https://bayar.test/${id}` }));
    }
    if (q.method === 'POST' && q.url?.startsWith('/snap/v1/transactions/')) return r.end(JSON.stringify({ canceled_at: new Date().toISOString() }));
    const id = decodeURIComponent((q.url ?? '').split('/')[2] ?? '');
    r.end(JSON.stringify(status.get(id) ?? { status_code: '404' }));
  });
}).listen(8190);

const rute: Record<string, (q: any, s: any) => unknown> = { '/api/pesan': pesan, '/api/midtrans': webhook, '/api/cek-bayar': cek, '/api/batal': batal };

createServer((q, r) => {
  let data = '';
  q.on('data', (c) => (data += c));
  q.on('end', async () => {
    const url = new URL(q.url ?? '/', 'http://x');
    // menyatakan pesanan sudah dibayar di Midtrans palsu, lalu mengirim pemberitahuan seperti Midtrans
    if (url.pathname === '/__bayar') {
      const id = url.searchParams.get('id')!;
      const o = (await dbAdmin().doc(`orders/${id}`).get()).data()!;
      const jumlah = `${o.total}.00`;
      status.set(id, { order_id: id, status_code: '200', gross_amount: jumlah, transaction_status: 'settlement', payment_type: 'qris' });
      const ttd = createHash('sha512').update(`${id}200${jumlah}${process.env.MIDTRANS_SERVER_KEY}`).digest('hex');
      const s = { setHeader() {}, status() { return s; }, json() { return s; }, end() {} };
      await webhook({ method: 'POST', headers: {}, body: { order_id: id, status_code: '200', gross_amount: jumlah, transaction_status: 'settlement', signature_key: ttd } } as never, s as never);
      r.end('ok');
      return;
    }
    const h = rute[url.pathname];
    if (!h) {
      r.statusCode = 404;
      return r.end('{}');
    }
    let body: unknown;
    try {
      body = data ? JSON.parse(data) : {};
    } catch {
      body = {};
    }
    const res = {
      setHeader: (k: string, v: string) => r.setHeader(k, v),
      status(k: number) {
        r.statusCode = k;
        return res;
      },
      json(o: unknown) {
        r.setHeader('Content-Type', 'application/json');
        r.end(JSON.stringify(o));
        return res;
      },
      end: () => r.end(),
    };
    console.log(url.pathname, JSON.stringify(body).slice(0, 300));
    await h({ method: q.method, headers: q.headers, body }, res);
    console.log("->", r.statusCode);
  });
}).listen(8191, () => console.log('server uji siap di 8191'));
