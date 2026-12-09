import { doc, onSnapshot } from 'firebase/firestore';
import { create } from 'zustand';
import { db } from '../firebase';

export type Toko = {
  buka: boolean;
  ongkir: number;
  layanan: number;
  jumlahMeja: number;
  lat?: number;
  lng?: number;
  radius: number;
  pagiMulai: string;
  pagiSelesai: string;
  soreMulai: string;
  soreSelesai: string;
  alamat: string;
  jam: string;
};

export const TOKO_AWAL: Toko = {
  buka: true,
  ongkir: 8000,
  layanan: 1000,
  jumlahMeja: 20,
  radius: 60,
  pagiMulai: '08:00',
  pagiSelesai: '15:00',
  soreMulai: '15:00',
  soreSelesai: '22:00',
  alamat: 'Jl. Merdeka No. 7',
  jam: '08.00 - 22.00',
};

export const useToko = create<Toko>(() => TOKO_AWAL);

export function langgananToko() {
  return onSnapshot(
    doc(db, 'settings', 'toko'),
    (snap) => useToko.setState({ ...TOKO_AWAL, ...(snap.data() as Partial<Toko> | undefined) }),
    (e) => console.warn('toko:', e.message),
  );
}
