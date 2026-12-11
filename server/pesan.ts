// Membuat pesanan pelanggan di server: harga, ongkir, diskon, dan poin dihitung ulang dari data resmi.
import { FieldValue, Firestore } from 'firebase-admin/firestore';
import { MENU, type Produk } from '../src/menu';
import { GalatPesan } from './http';
import { hitungItem, type ItemMasuk } from './harga';
import { buatSnap, midtransSiap, selaraskan } from './midtrans';
import { dataStaf } from './staf';
import type { Pengguna } from './firebase';

// Sama dengan TOKO_AWAL di aplikasi dan bawaan di firestore.rules.
const TOKO_AWAL = { buka: true, ongkir: 8000, layanan: 1000, jumlahMeja: 20, alamat: 'Jl. Merdeka No. 7', bayarOnline: false };
const JADWAL = ['Sekarang', '15 menit', '30 menit', '1 jam'];
const MENIT = [0, 15, 30, 60];
const BATAS_PESANAN_MENUNGGU = 4;
const MASA_BAYAR_MS = 60 * 60000;

const galat = (pesan: string, kode = 400) => new GalatPesan(kode, pesan);
const teks = (v: unknown, maks: number) => (typeof v === 'string' ? v.trim().slice(0, maks) : '');

const buatId = () =>
  `WK-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;

// Pesanan online yang tidak pernah dibayar dibatalkan setelah masa bayarnya lewat.
export async function bersihkanKadaluarsa(db: Firestore, uid: string) {
  const snap = await db.collection('orders').where('uid', '==', uid).where('status', '==', 'diterima').get();
  for (const d of snap.docs) {
    const o = d.data();
    if (o.online === true && o.lunas !== true && (o.midtrans?.kadaluarsa ?? Infinity) < Date.now()) {
      // Midtrans gangguan jangan sampai menghalangi pembeli memesan lagi
      await selaraskan(db, d.id).catch((e) => console.error('selaraskan', d.id, e));
    }
  }
}

export type HasilPesan = { id: string; total: number; redirectUrl?: string; pesanan?: Record<string, unknown> };

// Pengaturan toko dan item yang harganya sudah dihitung ulang dari menu resmi.
async function siapkanItem(db: Firestore, mentah: unknown) {
  const [tokoDoc, bahanDoc, menuSnap] = await Promise.all([
    db.doc('settings/toko').get(),
    db.doc('settings/bahan').get(),
    db.collection('menu').get(),
  ]);
  const toko = { ...TOKO_AWAL, ...(tokoDoc.data() ?? {}) };
  if (toko.buka === false) throw galat('Kedai sedang tutup', 403);

  // Firestore kosong: aplikasi memakai menu bawaan, jadi server juga (sama dengan useMenu).
  const menu = new Map<string, Produk>(
    menuSnap.empty ? MENU.map((p) => [p.id, p]) : menuSnap.docs.map((d) => [d.id, { ...(d.data() as Omit<Produk, 'id'>), id: d.id }]),
  );
  const habisBahan = new Set<string>(Array.isArray(bahanDoc.data()?.habis) ? (bahanDoc.data()!.habis as string[]) : []);

  if (!Array.isArray(mentah) || mentah.length < 1 || mentah.length > 30) throw galat('Keranjang kosong atau terlalu besar');
  const items = mentah.map((x, i) => hitungItem((x ?? {}) as ItemMasuk, i + 1, menu, habisBahan));
  const subtotal = items.reduce((s, i) => s + i.harga * i.jumlah, 0);
  if (subtotal <= 0) throw galat('Total pesanan tidak sah');
  return { toko, items, subtotal };
}

async function idBaru(db: Firestore) {
  const id = buatId();
  if ((await db.doc(`orders/${id}`).get()).exists) throw galat('Coba kirim sekali lagi', 409);
  return id;
}

// Pesanan yang diketik staf di kasir: di meja atau dibungkus, tanpa promo. Bisa langsung dicatat
// lunas kalau uangnya diterima saat itu juga.
async function buatPesananStaf(db: Firestore, user: Pengguna, body: Record<string, unknown>): Promise<HasilPesan> {
  const staf = await dataStaf(db, user.uid);
  if (!staf) throw galat('Hanya staf yang bisa memesankan', 403);
  if (staf.role !== 'admin' && !staf.absen) throw galat('Absen masuk dulu di menu Absen', 403);
  const { toko, items, subtotal } = await siapkanItem(db, body.items);
  const metode = body.metode === 'ambil' ? 'ambil' : 'meja';
  const meja = body.meja;
  if (metode === 'meja' && !(typeof meja === 'number' && Number.isInteger(meja) && meja >= 1 && meja <= toko.jumlahMeja)) throw galat('Nomor meja tidak sah');
  const total = subtotal + toko.layanan;
  const bayar = body.bayar === 'qris' ? 'qris' : 'tunai';
  const lunas = body.lunas === true;
  let uang: { uangDiterima?: number; kembalian?: number } = {};
  if (lunas && bayar === 'tunai') {
    const d = body.diterima === undefined ? total : body.diterima;
    if (typeof d !== 'number' || !Number.isInteger(d) || d < total || d > total + 10_000_000) throw galat('Uang diterima tidak sah');
    uang = { uangDiterima: d, kembalian: d - total };
  }
  const aktor = { uid: user.uid, nama: staf.nama || user.nama || 'Staf', ...(staf.shift ? { shift: staf.shift } : {}) };
  const id = await idBaru(db);
  const sekarang = Date.now();
  const pesanan = {
    uid: user.uid,
    namaPelanggan: teks(body.nama, 40) || (metode === 'meja' ? `Meja ${meja}` : 'Bungkus'),
    telepon: '',
    items,
    subtotal,
    diskon: 0,
    ongkir: 0,
    layanan: toko.layanan,
    total,
    metode,
    ...(metode === 'meja' ? { meja: meja as number } : {}),
    alamat: metode === 'meja' ? `Meja ${meja}` : 'Dibungkus',
    jadwal: JADWAL[0],
    jadwalAt: sekarang,
    bayar,
    catatan: teks(body.catatan, 200),
    status: 'diterima',
    poin: Math.floor(total / 1000),
    dibuat: sekarang,
    sumber: 'staf',
    dibuatOleh: aktor,
    ...uang,
  };
  await db.doc(`orders/${id}`).create({
    ...pesanan,
    waktu: FieldValue.serverTimestamp(),
    ...(lunas ? { lunas: true, lunasOleh: aktor, lunasAt: FieldValue.serverTimestamp() } : {}),
  });
  // isi pesanan dikembalikan supaya kasir bisa langsung mencetak struk
  return { id, total, pesanan: { ...pesanan, id, lunas } };
}

export async function buatPesananServer(
  db: Firestore,
  user: Pengguna,
  body: Record<string, unknown>,
  situs: string,
): Promise<HasilPesan> {
  if (body.sumber === 'staf') return buatPesananStaf(db, user, body);
  const [{ toko, items, subtotal }, profilDoc] = await Promise.all([siapkanItem(db, body.items), db.doc(`users/${user.uid}`).get()]);

  const metode = body.metode;
  if (metode !== 'ambil' && metode !== 'antar' && metode !== 'meja') throw galat('Cara menerima pesanan tidak sah');
  const meja = body.meja;
  if (metode === 'meja' && !(typeof meja === 'number' && Number.isInteger(meja) && meja >= 1 && meja <= toko.jumlahMeja)) throw galat('Nomor meja tidak sah');
  const telepon = teks(body.telepon, 20);
  const alamatAntar = teks(body.alamat, 200);
  if (metode === 'antar') {
    if (alamatAntar.length < 8) throw galat('Alamat pengantaran minimal 8 karakter');
    if (!/^[+]?[0-9]{9,15}$/.test(telepon)) throw galat('Nomor HP tidak sah');
  }
  const jadwal = typeof body.jadwal === 'number' && Number.isInteger(body.jadwal) && body.jadwal >= 0 && body.jadwal < JADWAL.length ? body.jadwal : 0;

  const bayar = body.bayar;
  if (bayar !== 'tunai' && bayar !== 'online') throw galat('Cara bayar tidak sah');
  if (bayar === 'online' && (toko.bayarOnline !== true || !midtransSiap())) throw galat('Pembayaran online belum dibuka. Pilih bayar tunai.', 503);

  // diskon dari data promo resmi
  const kode = typeof body.kode === 'string' && body.kode ? body.kode.trim().toUpperCase().slice(0, 30) : '';
  let diskon = 0;
  let kunciPromo = false;
  if (kode) {
    if (kode.includes('/')) throw galat('Kode promo tidak berlaku');
    const p = (await db.doc(`promos/${kode}`).get()).data();
    if (!p || p.aktif !== true) throw galat(`Kode ${kode} tidak berlaku`);
    if (subtotal < (p.min ?? 0)) throw galat(`Minimal belanja untuk ${kode} belum terpenuhi`);
    const mentahDiskon = p.tipe === 'persen' ? Math.round((subtotal * p.nilai) / 100) : p.nilai;
    const batas = p.tipe === 'persen' && (p.maks ?? 0) > 0 ? Math.min(mentahDiskon, p.maks) : mentahDiskon;
    diskon = Math.min(subtotal, batas);
    kunciPromo = p.sekali !== false;
    if (kunciPromo && (await db.doc(`promoPakai/${kode}_${user.uid}`).get()).exists) throw galat(`Kode ${kode} sudah pernah kamu pakai`);
  }

  const ongkir = metode === 'antar' ? toko.ongkir : 0;
  const total = subtotal - diskon + toko.layanan + ongkir;

  // pembatas: pesanan yang menunggu diproses per akun
  await bersihkanKadaluarsa(db, user.uid);
  const menunggu = await db.collection('orders').where('uid', '==', user.uid).where('status', '==', 'diterima').get();
  if (menunggu.size >= BATAS_PESANAN_MENUNGGU) throw galat('Masih ada beberapa pesananmu yang belum diproses. Tunggu atau batalkan dulu.', 429);

  const profil = profilDoc.data() ?? {};
  const namaPelanggan = teks(profil.nama, 60) || user.nama || 'Pelanggan';
  const id = await idBaru(db);

  let midtrans: { orderId: string; token: string; redirectUrl: string; kadaluarsa: number } | undefined;
  if (bayar === 'online') {
    const snap = await buatSnap({ orderId: id, jumlah: total, nama: namaPelanggan, telepon: metode === 'antar' ? telepon : teks(profil.telepon, 20), kembali: `${situs}/pesanan/${id}?baru=1` });
    midtrans = { orderId: id, ...snap, kadaluarsa: Date.now() + MASA_BAYAR_MS };
  }

  const sekarang = Date.now();
  const batch = db.batch();
  batch.create(db.doc(`orders/${id}`), {
    uid: user.uid,
    namaPelanggan,
    telepon: metode === 'antar' ? telepon : teks(profil.telepon, 20),
    items,
    subtotal,
    diskon,
    ongkir,
    layanan: toko.layanan,
    total,
    metode,
    ...(metode === 'meja' ? { meja } : {}),
    alamat: metode === 'antar' ? alamatAntar : metode === 'meja' ? `Meja ${meja}` : `Ambil di Warkop Konco, ${toko.alamat}`,
    jadwal: JADWAL[jadwal],
    jadwalAt: sekarang + MENIT[jadwal] * 60000,
    bayar,
    catatan: teks(body.catatan, 200),
    ...(diskon > 0 ? { kode } : {}),
    promoKunci: diskon > 0 && kunciPromo,
    status: 'diterima',
    poin: Math.floor(total / 1000),
    dibuat: sekarang,
    waktu: FieldValue.serverTimestamp(),
    ...(midtrans ? { online: true, midtrans } : {}),
  });
  if (diskon > 0 && kunciPromo) batch.create(db.doc(`promoPakai/${kode}_${user.uid}`), { uid: user.uid, kode, orderId: id, dibuat: sekarang });
  await batch.commit();
  return { id, total, ...(midtrans ? { redirectUrl: midtrans.redirectUrl } : {}) };
}
