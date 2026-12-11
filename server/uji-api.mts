// Uji fungsi server di emulator lokal (tidak menyentuh Firebase atau Midtrans asli).
// Jalankan lewat: firebase emulators:exec --only auth,firestore "npx tsx server/uji-api.mts"
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8185';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIREBASE_PROJECT_ID = 'demo-warkop';
process.env.MIDTRANS_SERVER_KEY = 'SB-kunci-uji';
process.env.MIDTRANS_SNAP_URL = 'http://127.0.0.1:8190';
process.env.MIDTRANS_API_URL = 'http://127.0.0.1:8190';

const { dbAdmin } = await import('./firebase');
const { hitungHarga } = await import('../src/data');
const { default: pesan } = await import('../api/pesan');
const { default: webhook } = await import('../api/midtrans');
const { default: cek } = await import('../api/cek-bayar');
const { default: batal } = await import('../api/batal');
const db = dbAdmin();

// ---- Midtrans palsu
const status = new Map<string, Record<string, string>>();
const snapDimatikan: string[] = [];
const snapBandel = new Set<string>(); // halaman bayar yang gagal dimatikan
const gangguan = new Set<string>(); // Midtrans membalas galat untuk pesanan ini
let bolehBatalTransaksi = false;
const snapMasuk: { auth?: string; body?: { transaction_details: { order_id: string; gross_amount: number } } }[] = [];
const palsu = createServer((q, r) => {
  let data = '';
  q.on('data', (c) => (data += c));
  q.on('end', () => {
    r.setHeader('Content-Type', 'application/json');
    if (q.method === 'POST' && q.url === '/snap/v1/transactions') {
      const body = JSON.parse(data);
      snapMasuk.push({ auth: q.headers.authorization, body });
      r.statusCode = 201;
      return r.end(JSON.stringify({ token: `tok-${body.transaction_details.order_id}`, redirect_url: `https://bayar.test/${body.transaction_details.order_id}` }));
    }
    const matikan = q.method === 'POST' && q.url?.match(/^\/snap\/v1\/transactions\/([^/]+)\/cancel$/);
    if (matikan) {
      const token = decodeURIComponent(matikan[1]);
      if (snapBandel.has(token)) {
        r.statusCode = 400;
        return r.end(JSON.stringify({ error_messages: ['Transaction is on progress'] }));
      }
      snapDimatikan.push(token);
      return r.end(JSON.stringify({ canceled_at: new Date().toISOString() }));
    }
    const id = decodeURIComponent((q.url ?? '').split('/')[2] ?? '');
    if (gangguan.has(id)) {
      r.statusCode = 502;
      return r.end('<html>Bad Gateway</html>');
    }
    if (q.method === 'POST' && q.url?.endsWith('/cancel')) {
      if (!bolehBatalTransaksi) {
        r.statusCode = 401;
        return r.end(JSON.stringify({ status_code: '401' }));
      }
      return r.end(JSON.stringify({ status_code: '200', transaction_status: 'cancel' }));
    }
    r.end(JSON.stringify(status.get(id) ?? { status_code: '404', status_message: 'Transaction doesn\'t exist.' }));
  });
});
await new Promise<void>((ok) => palsu.listen(8190, ok));

// ---- alat bantu
let lulus = 0;
let gagal = 0;
const cekIni = (nama: string, benar: boolean, info?: unknown) => {
  if (benar) lulus++;
  else {
    gagal++;
    console.log('GAGAL:', nama, info ?? '');
  }
};
const daftar = async (email: string) => {
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'rahasia123', returnSecureToken: true }),
  });
  const j = (await r.json()) as { idToken: string; localId: string };
  return { token: j.idToken, uid: j.localId };
};
type Jawab = { kode: number; isi: Record<string, any> };
const panggil = async (h: (q: any, s: any) => unknown, body: unknown, token?: string, metode = 'POST'): Promise<Jawab> => {
  const hasil: Jawab = { kode: 200, isi: {} };
  const s = {
    setHeader() {},
    status(k: number) {
      hasil.kode = k;
      return s;
    },
    json(o: Record<string, any>) {
      hasil.isi = o;
      return s;
    },
    end() {},
  };
  await h({ method: metode, headers: { authorization: token ? `Bearer ${token}` : undefined, host: 'situs.test' }, body }, s);
  return hasil;
};
const ttd = (id: string, kode: string, jumlah: string, kunci = 'SB-kunci-uji') =>
  createHash('sha512').update(`${id}${kode}${jumlah}${kunci}`).digest('hex');
const selesaikan = async (uid: string) => {
  const s = await db.collection('orders').where('uid', '==', uid).get();
  await Promise.all(s.docs.map((d) => d.ref.update({ status: 'selesai' })));
};
const ambil = async (id: string) => (await db.doc(`orders/${id}`).get()).data()!;

// ---- data awal
const menu = { kategori: 'kopi', deskripsi: '', rating: 4.5, terjual: 0, warna: '#A8754F' };
await db.doc('menu/latte').set({ ...menu, nama: 'Caffe Latte', harga: 22000, bentuk: 'gelas', bisaPanas: true });
await db.doc('menu/americano').set({ ...menu, nama: 'Americano', harga: 18000, bentuk: 'gelas', bisaPanas: false });
await db.doc('menu/tehmug').set({ ...menu, kategori: 'nonkopi', nama: 'Teh Mug', harga: 12000, bentuk: 'mug' });
await db.doc('menu/roti').set({ ...menu, kategori: 'makanan', nama: 'Roti Bakar', harga: 18000, bentuk: 'piring' });
await db.doc('menu/kosong').set({ ...menu, nama: 'Menu Kosong', harga: 10000, bentuk: 'gelas', habis: true });
await db.doc('settings/toko').set({ buka: true, bayarOnline: true, ongkir: 8000, layanan: 1000, jumlahMeja: 20 });
await db.doc('settings/bahan').set({ habis: ['kopijelly'] });
await db.doc('promos/HEMAT5').set({ tipe: 'nominal', nilai: 5000, min: 25000, maks: 0, aktif: true });
await db.doc('promos/MATI').set({ tipe: 'nominal', nilai: 5000, min: 0, maks: 0, aktif: false });
await db.doc('staff/STAF1').set({ role: 'barista' });

const u1 = await daftar('u1@konco.app');
const u2 = await daftar('u2@konco.app');
const u3 = await daftar('u3@konco.app');
await db.doc(`users/${u1.uid}`).set({ nama: 'Budi', telepon: '081200000001' });

const item = (x: Record<string, unknown> = {}) => ({ produkId: 'latte', jumlah: 1, ...x });
const pes = (items: unknown[], x: Record<string, unknown> = {}) => ({ items, metode: 'ambil', bayar: 'tunai', jadwal: 0, ...x });

// ---- harga dan validasi
cekIni('tanpa token ditolak', (await panggil(pesan, pes([item()]))).kode === 401);
cekIni('metode GET ditolak', (await panggil(pesan, {}, u1.token, 'GET')).kode === 405);

let r = await panggil(pesan, pes([item({ jumlah: 2, harga: 1, tambahan: -99999 })]), u1.token);
cekIni('harga dari HP diabaikan', r.kode === 200 && r.isi.total === 2 * 22000 + 1000, r);
let o = await ambil(r.isi.id);
cekIni('item tersimpan dengan harga server', o.items[0].harga === 22000 && o.status === 'diterima' && o.poin === 45 && o.namaPelanggan === 'Budi', o.items);
await selesaikan(u1.uid);

r = await panggil(pesan, pes([item({ besar: true, panas: true, bahan: ['boba', 'karamel'] })]), u1.token);
cekIni('large + panas + tambahan', r.isi.total === 22000 + 4000 - 3000 + 4000 + 3000 + 1000, r);
await selesaikan(u1.uid);

r = await panggil(pesan, pes([{ jumlah: 1, bahan: ['susu', 'aren'] }]), u1.token);
cekIni('racikan dihitung ulang', r.isi.total === hitungHarga(['susu', 'aren'], 0, false) + 1000, r);
await selesaikan(u1.uid);

r = await panggil(pesan, pes([{ jumlah: 1, bahan: ['susu', 'aren'], besar: true, panas: true }]), u1.token);
cekIni('racikan large panas', r.isi.total === hitungHarga(['susu', 'aren'], 1, true) + 1000, r);
await selesaikan(u1.uid);

const tolak = async (nama: string, items: unknown[], x: Record<string, unknown> = {}, kode = 400) => {
  const j = await panggil(pesan, pes(items, x), u1.token);
  cekIni(nama, j.kode === kode, j);
  await selesaikan(u1.uid);
};
await tolak('menu habis ditolak', [item({ produkId: 'kosong' })]);
await tolak('menu tidak ada ditolak', [item({ produkId: 'hantu' })]);
await tolak('bahan habis ditolak', [item({ bahan: ['kopijelly'] })]);
await tolak('bahan tidak dikenal ditolak', [item({ bahan: ['sihir'] })]);
await tolak('bahan kembar ditolak', [item({ bahan: ['boba', 'boba'] })]);
await tolak('terlalu banyak topping', [item({ bahan: ['boba', 'jelly', 'cincau', 'nata', 'popping', 'pudding'] })]);
await tolak('terlalu banyak isian', [{ jumlah: 1, bahan: ['susu', 'oat', 'almond', 'kedelai'] }]);
await tolak('racikan tanpa isian ditolak', [{ jumlah: 1, bahan: ['boba'] }]);
await tolak('racikan kosong ditolak', [{ jumlah: 1, bahan: [] }]);
await tolak('jumlah nol ditolak', [item({ jumlah: 0 })]);
await tolak('jumlah 21 ditolak', [item({ jumlah: 21 })]);
await tolak('jumlah pecahan ditolak', [item({ jumlah: 1.5 })]);
await tolak('keranjang kosong ditolak', []);
await tolak('makanan tidak boleh topping', [item({ produkId: 'roti', bahan: ['boba'] })]);
await tolak('extra shot hanya kopi', [item({ produkId: 'tehmug', bahan: ['espresso'] })]);
await tolak('menu tanpa opsi panas ditolak panas', [item({ produkId: 'americano', panas: true })]);
await tolak('cara bayar tidak sah', [item()], { bayar: 'gratis' });
await tolak('metode tidak sah', [item()], { metode: 'terbang' });
await tolak('meja di luar jumlah meja', [item()], { metode: 'meja', meja: 21 });
await tolak('antar tanpa alamat', [item()], { metode: 'antar', telepon: '081234567890' });
await tolak('antar tanpa telepon', [item()], { metode: 'antar', alamat: 'Jalan Merdeka 7 Jakarta' });
await tolak('kode promo tidak ada', [item({ jumlah: 2 })], { kode: 'HANTU' });
await tolak('kode promo nonaktif', [item({ jumlah: 2 })], { kode: 'MATI' });
await tolak('minimal belanja promo', [item({ produkId: 'tehmug' })], { kode: 'HEMAT5' });

r = await panggil(pesan, pes([item({ produkId: 'roti' })]), u1.token);
cekIni('makanan tanpa ukuran', r.kode === 200 && (await ambil(r.isi.id)).items[0].ukuran === '', r);
await selesaikan(u1.uid);

r = await panggil(pesan, pes([item({ produkId: 'tehmug' })]), u1.token);
o = await ambil(r.isi.id);
cekIni('mug selalu panas tanpa potongan', r.isi.total === 13000 && o.items[0].opsi[0] === 'Panas', o.items);
await selesaikan(u1.uid);

r = await panggil(pesan, pes([item({ jumlah: 2 })], { metode: 'antar', alamat: 'Jalan Merdeka 7 Jakarta', telepon: '081234567890' }), u1.token);
cekIni('ongkir antar dari server', r.isi.total === 44000 + 1000 + 8000, r);
await selesaikan(u1.uid);

r = await panggil(pesan, pes([item()], { metode: 'meja', meja: 5 }), u1.token);
o = await ambil(r.isi.id);
cekIni('pesanan meja', o.meja === 5 && o.alamat === 'Meja 5', o);
await selesaikan(u1.uid);

// ---- promo sekali pakai
r = await panggil(pesan, pes([item({ jumlah: 2 })], { kode: 'hemat5' }), u1.token);
o = await ambil(r.isi.id);
cekIni('promo memotong harga', r.isi.total === 44000 - 5000 + 1000 && o.diskon === 5000 && o.promoKunci === true, r);
cekIni('kunci promo dibuat', (await db.doc(`promoPakai/HEMAT5_${u1.uid}`).get()).exists);
await selesaikan(u1.uid);
await tolak('promo sekali pakai ditolak kedua kali', [item({ jumlah: 2 })], { kode: 'HEMAT5' });

// ---- kedai tutup
await db.doc('settings/toko').update({ buka: false });
await tolak('kedai tutup', [item()], {}, 403);
await db.doc('settings/toko').update({ buka: true });

// ---- batas pesanan menunggu
for (let i = 0; i < 4; i++) cekIni(`pesanan menunggu ${i + 1}`, (await panggil(pesan, pes([item()]), u3.token)).kode === 200);
cekIni('pesanan kelima ditolak', (await panggil(pesan, pes([item()]), u3.token)).kode === 429);

// ---- Midtrans
await db.doc('settings/toko').update({ bayarOnline: false });
cekIni('bayar online ditutup admin', (await panggil(pesan, pes([item()], { bayar: 'online' }), u2.token)).kode === 503);
await db.doc('settings/toko').update({ bayarOnline: true });

r = await panggil(pesan, pes([item({ jumlah: 2 })], { bayar: 'online', kode: 'HEMAT5' }), u2.token);
cekIni('pesanan online dibuat', r.kode === 200 && r.isi.redirectUrl === `https://bayar.test/${r.isi.id}`, r);
const idOn = r.isi.id as string;
o = await ambil(idOn);
cekIni('pesanan online menunggu bayar', o.online === true && o.lunas === undefined && o.status === 'diterima' && o.midtrans.orderId === idOn, o);
const kirimSnap = snapMasuk[snapMasuk.length - 1];
cekIni('Midtrans dipanggil dengan jumlah dan kunci yang benar',
  kirimSnap.body?.transaction_details.gross_amount === o.total && kirimSnap.auth === `Basic ${Buffer.from('SB-kunci-uji:').toString('base64')}`, kirimSnap);

const notif = (id: string, st: string, total: number, kunci?: string) => ({
  order_id: id,
  status_code: '200',
  gross_amount: `${total}.00`,
  transaction_status: st,
  signature_key: ttd(id, '200', `${total}.00`, kunci),
});
cekIni('webhook tanda tangan palsu ditolak', (await panggil(webhook, notif(idOn, 'settlement', o.total, 'kunci-lain'))).kode === 403);
cekIni('webhook tanpa tanda tangan ditolak', (await panggil(webhook, { order_id: idOn, transaction_status: 'settlement' })).kode === 403);
cekIni('webhook GET ditolak', (await panggil(webhook, {}, undefined, 'GET')).kode === 405);

// tanda tangan benar tetapi Midtrans bilang masih pending: tidak boleh lunas
status.set(idOn, { order_id: idOn, status_code: '201', gross_amount: `${o.total}.00`, transaction_status: 'pending' });
await panggil(webhook, notif(idOn, 'settlement', o.total));
cekIni('isi kiriman tidak dipercaya, status dibaca ulang', (await ambil(idOn)).lunas === undefined);

// jumlah tidak cocok dengan total pesanan
status.set(idOn, { order_id: idOn, status_code: '200', gross_amount: '1000.00', transaction_status: 'settlement' });
await panggil(webhook, notif(idOn, 'settlement', o.total));
cekIni('jumlah bayar tidak cocok diabaikan', (await ambil(idOn)).lunas === undefined);

status.set(idOn, { order_id: idOn, status_code: '200', gross_amount: `${o.total}.00`, transaction_status: 'settlement', payment_type: 'qris', transaction_id: 't-1' });
r = await panggil(webhook, notif(idOn, 'settlement', o.total));
o = await ambil(idOn);
cekIni('settlement melunasi pesanan', r.kode === 200 && o.lunas === true && o.lunasOleh.uid === 'midtrans' && o.midtrans.jenis === 'qris', o);
r = await panggil(webhook, notif(idOn, 'settlement', o.total));
cekIni('webhook ulang tidak merusak', r.kode === 200 && r.isi.hasil === 'tetap', r);
r = await panggil(webhook, notif('payment_notif_test_123', 'settlement', 1000));
cekIni('order tidak dikenal diabaikan', r.kode === 200 && r.isi.hasil === 'abaikan', r);
await selesaikan(u2.uid);

// kedaluwarsa dari Midtrans: batal dan kunci promo dilepas
await db.doc(`promoPakai/HEMAT5_${u2.uid}`).delete().catch(() => {});
r = await panggil(pesan, pes([item({ jumlah: 2 })], { bayar: 'online', kode: 'HEMAT5' }), u2.token);
const idExp = r.isi.id as string;
cekIni('kunci promo ada', (await db.doc(`promoPakai/HEMAT5_${u2.uid}`).get()).exists);
status.set(idExp, { order_id: idExp, status_code: '202', gross_amount: `${r.isi.total}.00`, transaction_status: 'expire' });
await panggil(webhook, notif(idExp, 'expire', r.isi.total));
o = await ambil(idExp);
cekIni('expire membatalkan pesanan', o.status === 'dibatalkan' && o.ditolakOleh.uid === 'midtrans', o);
cekIni('expire melepas kunci promo', !(await db.doc(`promoPakai/HEMAT5_${u2.uid}`).get()).exists);

// pengecekan oleh pembeli
r = await panggil(pesan, pes([item()], { bayar: 'online' }), u2.token);
const idCek = r.isi.id as string;
cekIni('cek-bayar tanpa token ditolak', (await panggil(cek, { id: idCek })).kode === 401);
cekIni('cek-bayar bukan pemilik ditolak', (await panggil(cek, { id: idCek }, u1.token)).kode === 403);
cekIni('cek-bayar pesanan tunai ditolak', (await panggil(cek, { id: (await panggil(pesan, pes([item()]), u1.token)).isi.id }, u1.token)).kode === 404);
await selesaikan(u1.uid);
r = await panggil(cek, { id: idCek }, u2.token);
cekIni('belum bayar: tetap menunggu', r.kode === 200 && r.isi.lunas === false && (await ambil(idCek)).status === 'diterima', r);
status.set(idCek, { order_id: idCek, status_code: '200', gross_amount: '23000.00', transaction_status: 'settlement', payment_type: 'gopay' });
r = await panggil(cek, { id: idCek }, u2.token);
cekIni('pembeli memicu pelunasan', r.isi.lunas === true && (await ambil(idCek)).lunas === true, r);
const staf = await panggil(cek, { id: idCek }, (await daftar('s1@konco.app')).token);
cekIni('akun biasa bukan staf ditolak', staf.kode === 403, staf);

// belum pernah dibuka dan masa bayar lewat: dibatalkan otomatis
await selesaikan(u2.uid);
r = await panggil(pesan, pes([item()], { bayar: 'online' }), u2.token);
const idLewat = r.isi.id as string;
await db.doc(`orders/${idLewat}`).update({ 'midtrans.kadaluarsa': Date.now() - 6 * 60000 });
await panggil(cek, { id: idLewat }, u2.token);
cekIni('masa bayar lewat membatalkan', (await ambil(idLewat)).status === 'dibatalkan');

// pesanan baru menyapu pesanan online kedaluwarsa milik sendiri
r = await panggil(pesan, pes([item()], { bayar: 'online' }), u2.token);
const idSapu = r.isi.id as string;
await db.doc(`orders/${idSapu}`).update({ 'midtrans.kadaluarsa': Date.now() - 6 * 60000 });
await panggil(pesan, pes([item()]), u2.token);
cekIni('pesanan baru menyapu yang kedaluwarsa', (await ambil(idSapu)).status === 'dibatalkan');

// bayar setelah pesanan dibatalkan pembeli: tercatat lunas supaya admin tahu harus refund
r = await panggil(pesan, pes([item()], { bayar: 'online' }), u2.token);
const idBatal = r.isi.id as string;
await db.doc(`orders/${idBatal}`).update({ status: 'dibatalkan' });
status.set(idBatal, { order_id: idBatal, status_code: '200', gross_amount: '23000.00', transaction_status: 'settlement' });
await panggil(webhook, notif(idBatal, 'settlement', 23000));
o = await ambil(idBatal);
cekIni('bayar setelah batal tercatat untuk refund', o.status === 'dibatalkan' && o.lunas === true, o);

// ---- kedaluwarsa tidak boleh membatalkan pesanan yang sudah dibayar
const online = async (x: Record<string, unknown> = {}) => {
  await selesaikan(u2.uid);
  const j = await panggil(pesan, pes([item()], { bayar: 'online', ...x }), u2.token);
  if (j.kode !== 200) console.log('gagal membuat pesanan uji', j);
  return j.isi.id as string;
};
const lewat = (id: string, menit = 6) => db.doc(`orders/${id}`).update({ 'midtrans.kadaluarsa': Date.now() - menit * 60000 });
const bayarkan = (id: string, st = 'settlement') => status.set(id, { order_id: id, status_code: '200', gross_amount: '23000.00', transaction_status: st });

let a = await online();
cekIni('masa bayar dikirim dengan waktu mulai', /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d \+0700$/.test((snapMasuk[snapMasuk.length - 1].body as any).expiry.start_time));
bayarkan(a);
await lewat(a);
await panggil(pesan, pes([item()]), u2.token);
o = await ambil(a);
cekIni('sudah dibayar tapi lewat waktu: dilunasi, tidak dibatalkan', o.lunas === true && o.status === 'diterima', o);

a = await online();
await lewat(a, 1);
await panggil(cek, { id: a }, u2.token);
cekIni('baru lewat 1 menit: masih ditunggu', (await ambil(a)).status === 'diterima');

a = await online();
await lewat(a);
gangguan.add(a);
r = await panggil(cek, { id: a }, u2.token);
cekIni('Midtrans gangguan: pesanan tidak dibatalkan', r.kode === 502 && (await ambil(a)).status === 'diterima', r);
r = await panggil(pesan, pes([item()]), u2.token);
cekIni('Midtrans gangguan: pembeli tetap bisa memesan', r.kode === 200 && (await ambil(a)).status === 'diterima', r);

// ---- pembatalan pesanan online
a = await online();
cekIni('batal tanpa token ditolak', (await panggil(batal, { id: a })).kode === 401);
cekIni('batal pesanan orang lain ditolak', (await panggil(batal, { id: a }, u1.token)).kode === 403);
r = await panggil(batal, { id: a }, u2.token);
cekIni('pemilik membatalkan, halaman bayar dimatikan', r.kode === 200 && (await ambil(a)).status === 'dibatalkan' && snapDimatikan.includes(`tok-${a}`), r);
r = await panggil(batal, { id: a }, u2.token);
cekIni('batal dua kali aman', r.kode === 200, r);

await db.doc(`promoPakai/HEMAT5_${u2.uid}`).delete().catch(() => {});
await selesaikan(u2.uid);
a = (await panggil(pesan, pes([item({ jumlah: 2 })], { bayar: 'online', kode: 'HEMAT5' }), u2.token)).isi.id;
await panggil(batal, { id: a }, u2.token);
cekIni('batal melepas kunci promo', !(await db.doc(`promoPakai/HEMAT5_${u2.uid}`).get()).exists);

a = await online();
snapBandel.add(`tok-${a}`);
r = await panggil(batal, { id: a }, u2.token);
cekIni('halaman bayar gagal dimatikan: pesanan dipertahankan', r.kode === 409 && (await ambil(a)).status === 'diterima', r);

a = await online();
bayarkan(a, 'pending');
r = await panggil(batal, { id: a }, u2.token);
cekIni('kode bayar sudah dibuat dan tak bisa dibatalkan: dipertahankan', r.kode === 409 && (await ambil(a)).status === 'diterima', r);
bolehBatalTransaksi = true;
r = await panggil(batal, { id: a }, u2.token);
cekIni('kode bayar bisa dibatalkan di Midtrans: batal', r.kode === 200 && (await ambil(a)).status === 'dibatalkan', r);

a = await online();
bayarkan(a);
r = await panggil(batal, { id: a }, u2.token);
o = await ambil(a);
cekIni('ternyata sudah dibayar: batal ditolak, jadi lunas', r.kode === 409 && o.lunas === true && o.status === 'diterima', o);

a = await online();
gangguan.add(a);
r = await panggil(batal, { id: a }, u2.token);
cekIni('batal saat Midtrans gangguan: dipertahankan', r.kode === 502 && (await ambil(a)).status === 'diterima', r);

cekIni('batal pesanan tunai lewat server ditolak', (await panggil(batal, { id: (await panggil(pesan, pes([item()]), u1.token)).isi.id }, u1.token)).kode === 404);
cekIni('id ngawur ditolak', (await panggil(batal, { id: 'a/b/c' }, u2.token)).kode === 404);
await selesaikan(u1.uid);

// ---- staf: menolak pesanan online dan memesankan di meja
const wib = new Date(Date.now() + 7 * 3600000);
const hari = `${wib.getUTCFullYear()}-${wib.getUTCMonth() + 1}-${wib.getUTCDate()}`;
const buatStaf = async (email: string, role: string, absen: boolean) => {
  const u = await daftar(email);
  await db.doc(`staff/${u.uid}`).set({ role, nama: role, shift: 'pagi' });
  if (absen) await db.doc(`absensi/${u.uid}_${hari}`).set({ uid: u.uid });
  return u;
};
const barista = await buatStaf('b@konco.app', 'barista', true);
const baristaLibur = await buatStaf('bl@konco.app', 'barista', false);
const waiter = await buatStaf('w@konco.app', 'waiter', true);

a = await online();
cekIni('waiter menolak pesanan online ditolak', (await panggil(batal, { id: a, alasan: 'x' }, waiter.token)).kode === 403);
cekIni('barista belum absen menolak ditolak', (await panggil(batal, { id: a, alasan: 'x' }, baristaLibur.token)).kode === 403);
cekIni('barista menolak tanpa alasan ditolak', (await panggil(batal, { id: a }, barista.token)).kode === 400);
r = await panggil(batal, { id: a, alasan: 'Menu habis' }, barista.token);
o = await ambil(a);
cekIni('barista menolak pesanan online', r.kode === 200 && o.status === 'dibatalkan' && o.ditolakOleh.uid === barista.uid && o.alasanTolak === 'Menu habis', o);

const meja = (x: Record<string, unknown> = {}) => ({ sumber: 'staf', meja: 5, items: [item({ jumlah: 2, harga: 1 })], ...x });
cekIni('pelanggan mengaku staf ditolak', (await panggil(pesan, meja(), u1.token)).kode === 403);
cekIni('staf belum absen memesankan ditolak', (await panggil(pesan, meja(), baristaLibur.token)).kode === 403);
r = await panggil(pesan, meja({ subtotal: 1, total: 1 }), waiter.token);
o = await ambil(r.isi.id);
cekIni('pesanan waiter dihitung server', r.kode === 200 && o.total === 45000 && o.items[0].harga === 22000 && o.sumber === 'staf' && o.dibuatOleh.uid === waiter.uid && o.namaPelanggan === 'Meja 5', o);
cekIni('pesanan waiter meja tidak sah', (await panggil(pesan, meja({ meja: 99 }), waiter.token)).kode === 400);
r = await panggil(pesan, meja({ bayar: 'online', kode: 'HEMAT5' }), waiter.token);
o = await ambil(r.isi.id);
cekIni('pesanan waiter selalu tunai tanpa promo', o.bayar === 'tunai' && o.online === undefined && o.diskon === 0, o);

// ---- kasir: bungkus, pilihan minuman, kembalian, QRIS, bayar nanti
const kasir = (x: Record<string, unknown> = {}) => ({ sumber: 'staf', metode: 'ambil', lunas: true, bayar: 'tunai', diterima: 50000, items: [item({ jumlah: 2 })], ...x });
r = await panggil(pesan, kasir({ nama: 'Budi' }), waiter.token);
o = (await db.doc(`orders/${r.isi.id}`).get()).data()!;
cekIni('kasir bungkus lunas dengan kembalian', r.kode === 200 && o.metode === 'ambil' && o.meja === undefined && o.namaPelanggan === 'Budi' && o.lunas === true && !!o.lunasAt && o.lunasOleh.uid === waiter.uid && o.uangDiterima === 50000 && o.kembalian === 50000 - o.total, o);
cekIni('kasir membalas isi struk', r.isi.pesanan?.id === r.isi.id && r.isi.pesanan.kembalian === o.kembalian && r.isi.pesanan.lunas === true, r.isi);
cekIni('kasir uang kurang ditolak', (await panggil(pesan, kasir({ diterima: 1000 }), waiter.token)).kode === 400);
cekIni('kasir uang bukan angka ditolak', (await panggil(pesan, kasir({ diterima: '50000' }), waiter.token)).kode === 400);
r = await panggil(pesan, kasir({ bayar: 'qris', diterima: undefined }), waiter.token);
o = (await db.doc(`orders/${r.isi.id}`).get()).data()!;
cekIni('kasir QRIS lunas tanpa kembalian', r.kode === 200 && o.bayar === 'qris' && o.lunas === true && o.kembalian === undefined, o);
r = await panggil(pesan, kasir({ lunas: false }), waiter.token);
o = (await db.doc(`orders/${r.isi.id}`).get()).data()!;
cekIni('kasir bayar nanti belum lunas', r.kode === 200 && o.lunas === undefined && o.lunasAt === undefined && o.kembalian === undefined && o.namaPelanggan === 'Bungkus', o);
r = await panggil(pesan, kasir({ diterima: 100000, items: [item({ jumlah: 1, besar: true })] }), waiter.token);
o = (await db.doc(`orders/${r.isi.id}`).get()).data()!;
cekIni('kasir ukuran Large menambah harga', r.kode === 200 && o.items[0].harga === 26000 && o.items[0].besar === true, o);
const adminLibur = await buatStaf('adm@konco.app', 'admin', false);
cekIni('admin boleh memakai kasir tanpa absen', (await panggil(pesan, kasir(), adminLibur.token)).kode === 200);
cekIni('pelanggan tidak bisa membuat pesanan lunas', (await panggil(pesan, kasir(), u1.token)).kode === 403);
await db.doc('settings/toko').update({ buka: false });
cekIni('waiter memesan saat kedai tutup ditolak', (await panggil(pesan, meja(), waiter.token)).kode === 403);
await db.doc('settings/toko').update({ buka: true });

// koleksi menu kosong: memakai menu bawaan aplikasi
const { MENU } = await import('../src/menu');
for (const d of (await db.collection('menu').get()).docs) await d.ref.delete();
const bawaan = MENU.find((p) => p.kategori !== 'makanan' && !p.bisaPanas && p.bentuk !== 'mug')!;
await selesaikan(u1.uid);
r = await panggil(pesan, pes([{ produkId: bawaan.id, jumlah: 1 }]), u1.token);
cekIni('menu bawaan dipakai saat Firestore kosong', r.kode === 200 && r.isi.total === bawaan.harga + 1000, r);

console.log(`api: ${lulus} lulus, ${gagal} gagal`);
palsu.close();
process.exit(gagal ? 1 : 0);
