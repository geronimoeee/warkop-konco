import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { create } from 'zustand';
import { db } from '../firebase';
import type { ItemKeranjang } from './cart';
import { useMenuStore } from './menu';

export type Metode = 'ambil' | 'antar' | 'meja';
export type Bayar = 'qris' | 'ewallet' | 'transfer' | 'online' | 'tunai';
export type Status = 'diterima' | 'diracik' | 'siap' | 'diantar' | 'selesai' | 'dibatalkan';

// Siapa yang mengerjakan sebuah langkah, dicatat saat status berubah.
export type Aktor = { uid: string; nama: string; shift?: string };

export type Pesanan = {
  id: string;
  uid: string;
  namaPelanggan: string;
  telepon: string;
  dibuat: number; // dibaca dari jam server (waktu); jam perangkat hanya cadangan
  waktu?: unknown;
  items: ItemKeranjang[];
  subtotal: number;
  diskon: number;
  ongkir: number;
  layanan: number;
  total: number;
  metode: Metode;
  alamat: string;
  jadwal: string;
  jadwalAt?: number; // target pesanan siap (ms)
  bayar: Bayar;
  catatan: string;
  kode?: string;
  promoKunci?: boolean; // pemakaian promo dikunci satu kali per akun
  status: Status;
  rating?: number;
  poin: number;
  meja?: number;
  sumber?: 'pelanggan' | 'staf'; // staf: dipesankan waiter di meja
  dibuatOleh?: Aktor;
  alasanTolak?: string;
  lunas?: boolean; // uang sudah diterima, dicatat staf
  lunasOleh?: Aktor;
  lunasAt?: unknown;
  online?: boolean; // dibayar lewat Midtrans; lunasnya dicatat server
  midtrans?: { orderId: string; redirectUrl: string; kadaluarsa: number; status?: string };
  dikonfirmasiOleh?: Aktor; // waiter sudah mengecek meja
  dikonfirmasiAt?: unknown;
  diracikOleh?: Aktor;
  siapOleh?: Aktor;
  diantarOleh?: Aktor;
  selesaiOleh?: Aktor;
  ditolakOleh?: Aktor;
  diracikAt?: unknown;
  siapAt?: unknown;
  diantarAt?: unknown;
  selesaiAt?: unknown;
  ditolakAt?: unknown;
  // dihitung dari status, tidak disimpan di Firestore
  dibatalkan?: boolean;
};

type State = { daftar: Pesanan[] };
export const usePesanan = create<State>(() => ({ daftar: [] }));

export const dariDok = (id: string, d: Record<string, unknown>): Pesanan => {
  const p = { ...(d as Omit<Pesanan, 'id'>), id } as Pesanan;
  const w = d.waktu as { toMillis?: () => number } | null | undefined;
  if (w && typeof w.toMillis === 'function') p.dibuat = w.toMillis();
  p.dibatalkan = p.status === 'dibatalkan';
  return p;
};

export function langgananPesananPelanggan(uid: string) {
  // tanpa orderBy supaya tidak butuh indeks gabungan; diurutkan di sini
  return onSnapshot(
    query(collection(db, 'orders'), where('uid', '==', uid)),
    (snap) => {
      const daftar = snap.docs.map((x) => dariDok(x.id, x.data())).sort((a, b) => b.dibuat - a.dibuat);
      usePesanan.setState({ daftar });
    },
    (e) => console.warn('pesanan:', e.message),
  );
}

export function langgananSemuaPesanan() {
  return onSnapshot(
    query(collection(db, 'orders'), orderBy('waktu', 'desc'), limit(300)),
    (snap) => usePesanan.setState({ daftar: snap.docs.map((x) => dariDok(x.id, x.data())) }),
    (e) => console.warn('pesanan:', e.message),
  );
}

const buatId = () =>
  `WK-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;

const kunciPromo = (kode: string, uid: string) => doc(db, 'promoPakai', `${kode}_${uid}`);

// Pesanan dan penanda pemakaian promo ditulis dalam satu batch; Rules memastikan keduanya ada.
export async function buatPesanan(p: Omit<Pesanan, 'id' | 'status' | 'dibuat' | 'waktu' | 'dibatalkan'>) {
  const id = buatId();
  const b = writeBatch(db);
  b.set(doc(db, 'orders', id), { ...p, status: 'diterima', dibuat: Date.now(), waktu: serverTimestamp() });
  if (p.kode && p.promoKunci) {
    b.set(kunciPromo(p.kode, p.uid), { uid: p.uid, kode: p.kode, orderId: id, dibuat: Date.now() });
  }
  await b.commit();
  return id;
}

// Pembatalan oleh pelanggan: promo yang terkunci dilepas lagi.
export async function batalkan(o: Pesanan) {
  const b = writeBatch(db);
  b.update(doc(db, 'orders', o.id), { status: 'dibatalkan' });
  if (o.kode && o.promoKunci) b.delete(kunciPromo(o.kode, o.uid));
  await b.commit();
}

// Dipakai staf. Saat selesai, jumlah terjual menu bertambah; saat dibatalkan, promo dilepas.
const KUNCI_JEJAK: Partial<Record<Status, string>> = {
  diracik: 'diracikOleh',
  siap: 'siapOleh',
  diantar: 'diantarOleh',
  selesai: 'selesaiOleh',
  dibatalkan: 'ditolakOleh',
};

// Dipakai staf. Setiap langkah mencatat pelaku dan jam server. Rules memastikan pelaku = akun yang login.
// Saat selesai, jumlah terjual menu bertambah; saat dibatalkan, promo dilepas.
export async function ubahStatus(o: Pesanan, status: Status, aktor: Aktor, alasan?: string) {
  const b = writeBatch(db);
  const kunci = KUNCI_JEJAK[status];
  const data: Record<string, unknown> = { status };
  if (kunci) {
    data[kunci] = aktor;
    data[kunci.replace('Oleh', 'At')] = serverTimestamp();
  }
  if (status === 'dibatalkan') data.alasanTolak = alasan ?? '';
  b.update(doc(db, 'orders', o.id), data);
  if (status === 'dibatalkan' && o.kode && o.promoKunci) b.delete(kunciPromo(o.kode, o.uid));
  if (status === 'selesai') {
    const adaDiMenu = new Set(useMenuStore.getState().daftar.map((m) => m.id));
    const qty = new Map<string, number>();
    o.items.forEach((i) => {
      if (i.produkId && adaDiMenu.has(i.produkId)) qty.set(i.produkId, (qty.get(i.produkId) ?? 0) + i.jumlah);
    });
    qty.forEach((n, id) => b.update(doc(db, 'menu', id), { terjual: increment(n) }));
  }
  await b.commit();
}

// Pesanan meja, dan antar yang belum lunas, menunggu waiter mengonfirmasi dulu (sama dengan Rules).
export const perluKonfirmasi = (o: Pesanan) =>
  (o.metode === 'meja' || (o.metode === 'antar' && !o.lunas && !o.online)) &&
  o.sumber !== 'staf' &&
  !o.dikonfirmasiOleh &&
  o.status === 'diterima';

// Pesanan bayar online yang uangnya belum masuk: belum boleh diracik.
export const menungguBayar = (o: Pesanan) => !!o.online && !o.lunas && o.status === 'diterima';

export const belumBayar = (o: Pesanan) => !o.lunas && o.status !== 'dibatalkan';

export const konfirmasiMeja = (o: Pesanan, aktor: Aktor) =>
  updateDoc(doc(db, 'orders', o.id), { dikonfirmasiOleh: aktor, dikonfirmasiAt: serverTimestamp() });

export const tandaiLunas = (o: Pesanan, aktor: Aktor) =>
  updateDoc(doc(db, 'orders', o.id), { lunas: true, lunasOleh: aktor, lunasAt: serverTimestamp() });

// Mengubah Timestamp Firestore (atau angka) menjadi milidetik.
export const waktuDari = (x: unknown): number | undefined => {
  const t = x as { toMillis?: () => number } | number | null | undefined;
  if (typeof t === 'number') return t;
  return t && typeof t.toMillis === 'function' ? t.toMillis() : undefined;
};

export const labelMetode = (o: Pesanan) =>
  o.metode === 'ambil' ? 'Ambil di kedai' : o.metode === 'meja' ? `Di tempat · Meja ${o.meja ?? '?'}` : 'Diantar';

// Poin hanya dihitung dari pesanan yang benar-benar selesai, jadi tidak bisa diubah dari sisi pelanggan.
export const hitungPoin = (daftar: Pesanan[]) =>
  daftar.reduce((n, o) => (o.status === 'selesai' ? n + (o.poin ?? 0) : n), 0);

export const TAHAP_AMBIL = ['Diterima', 'Diracik', 'Siap diambil', 'Selesai'];
export const TAHAP_ANTAR = ['Diterima', 'Diracik', 'Diantar', 'Selesai'];
export const TAHAP_MEJA = ['Diterima', 'Diracik', 'Disajikan', 'Selesai'];
export const tahapDari = (o: Pesanan) =>
  o.metode === 'ambil' ? TAHAP_AMBIL : o.metode === 'meja' ? TAHAP_MEJA : TAHAP_ANTAR;

// Parameter kedua dipertahankan supaya pemanggil lama tetap jalan; status kini dari staf.
// Bagi pelanggan ada empat langkah; Siap dan Diantar sama-sama langkah ketiga.
const INDEKS: Record<Status, number> = { diterima: 0, diracik: 1, siap: 2, diantar: 2, selesai: 3, dibatalkan: 0 };
export const indeksStatus = (o: Pesanan, _sekarang?: number) => INDEKS[o.status] ?? 0;

export const masihAktif = (o: Pesanan, _sekarang?: number) =>
  o.status !== 'dibatalkan' && o.status !== 'selesai';

// Perkiraan sisa waktu: sampai target jadwal, atau 12 menit (ambil) dan 25 menit (antar) sejak dipesan.
export const sisaDetik = (o: Pesanan, sekarang: number) => {
  const target = o.jadwalAt ?? o.dibuat + (o.metode === 'antar' ? 25 : 12) * 60000;
  return Math.max(0, Math.ceil((target - sekarang) / 1000));
};
