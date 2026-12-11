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
const db = dbAdmin();

// ---- Midtrans palsu
const status = new Map<string, Record<string, string>>();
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
    const id = decodeURIComponent((q.url ?? '').split('/')[2] ?? '');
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
await db.doc(`orders/${idLewat}`).update({ 'midtrans.kadaluarsa': Date.now() - 1000 });
await panggil(cek, { id: idLewat }, u2.token);
cekIni('masa bayar lewat membatalkan', (await ambil(idLewat)).status === 'dibatalkan');

// pesanan baru menyapu pesanan online kedaluwarsa milik sendiri
r = await panggil(pesan, pes([item()], { bayar: 'online' }), u2.token);
const idSapu = r.isi.id as string;
await db.doc(`orders/${idSapu}`).update({ 'midtrans.kadaluarsa': Date.now() - 1000 });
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
