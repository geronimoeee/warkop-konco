// Cek kas: uang di laci dibandingkan dengan penjualan tunai yang tercatat.
// Hanya admin yang menghitung; staf hanya membaca catatan yang menyebut dirinya.
import {
  Timestamp,
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { msJam, type Absen } from './absensi';
import { dariDok, type Aktor, type Pesanan } from './pesanan';

export type Tanggungan = { uid: string; nama: string; jumlah: number };

export type CatatanKas = {
  id: string;
  dibuat?: unknown;
  dibuatOleh: Aktor;
  tanggal: string; // yyyy-m-d, tanggal shift yang dihitung
  shift: 'pagi' | 'sore';
  modal: number;
  tunai: number;
  jumlahPesanan: number;
  keluar: number;
  fisik: number;
  selisih: number; // negatif berarti minus
  catatan: string;
  sampai: Timestamp; // pelunasan terakhir yang sudah ikut dihitung
  tanggungan: Tanggungan[];
  uids: string[];
  sudahBayar: string[];
};

const waktu = (x: unknown) => (x as Timestamp | null | undefined)?.toMillis?.() ?? Date.now();

// Admin: semua catatan terbaru. Staf: hanya yang menyebut dirinya (tanpa indeks gabungan).
export function langgananKas(uid: string, admin: boolean, selesai: (d: CatatanKas[]) => void, gagal: () => void) {
  const q = admin
    ? query(collection(db, 'kas'), orderBy('dibuat', 'desc'), limit(30))
    : query(collection(db, 'kas'), where('uids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snap) =>
      selesai(
        snap.docs
          .map((d) => ({ ...(d.data() as Omit<CatatanKas, 'id'>), id: d.id }))
          .sort((a, b) => waktu(b.dibuat) - waktu(a.dibuat)),
      ),
    (e) => {
      console.warn('kas:', e.message);
      gagal();
    },
  );
}

// Awal hitungan pertama: pukul 00.00 WIB hari ini.
export const awalHari = (tanggal: string) => Timestamp.fromMillis(msJam(tanggal, '00:00'));

// Semua pesanan yang dilunasi sesudah hitungan sebelumnya. Memakai jam server, bukan jam HP.
export function langgananLunasSejak(sejak: Timestamp, selesai: (d: Pesanan[]) => void) {
  return onSnapshot(
    query(collection(db, 'orders'), where('lunasAt', '>', sejak)),
    (snap) => selesai(snap.docs.map((d) => dariDok(d.id, d.data()))),
    (e) => console.warn('kas pesanan:', e.message),
  );
}

export function langgananHadir(tanggal: string, selesai: (d: Absen[]) => void) {
  return onSnapshot(
    query(collection(db, 'absensi'), where('tanggal', '==', tanggal)),
    (snap) => selesai(snap.docs.map((d) => ({ ...(d.data() as Omit<Absen, 'id'>), id: d.id }))),
    (e) => console.warn('kas hadir:', e.message),
  );
}

// Minus dibagi rata; sisa rupiah yang tidak habis dibagi ditanggung orang-orang pertama.
export function bagiRata(minus: number, orang: { uid: string; nama: string }[]): Tanggungan[] {
  if (minus <= 0 || orang.length === 0) return [];
  const dasar = Math.floor(minus / orang.length);
  const sisa = minus - dasar * orang.length;
  return orang.map((o, i) => ({ uid: o.uid, nama: o.nama, jumlah: dasar + (i < sisa ? 1 : 0) }));
}

export const simpanKas = (k: Omit<CatatanKas, 'id' | 'dibuat' | 'uids' | 'sudahBayar'>) =>
  addDoc(collection(db, 'kas'), {
    ...k,
    uids: k.tanggungan.map((t) => t.uid),
    sudahBayar: [],
    dibuat: serverTimestamp(),
  });

export const tandaiGanti = (id: string, uid: string, sudah: boolean) =>
  updateDoc(doc(db, 'kas', id), { sudahBayar: sudah ? arrayUnion(uid) : arrayRemove(uid) });

export const hapusKas = (id: string) => deleteDoc(doc(db, 'kas', id));
