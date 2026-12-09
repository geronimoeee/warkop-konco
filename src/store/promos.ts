import { collection, onSnapshot } from 'firebase/firestore';
import { create } from 'zustand';
import { db } from '../firebase';
import { rupiah } from '../lib/format';

export type Promo = {
  kode: string;
  tipe: 'persen' | 'nominal';
  nilai: number;
  min: number;
  maks: number; // batas diskon untuk tipe persen; 0 berarti tanpa batas
  aktif: boolean;
  sekali?: boolean; // bawaan true: satu akun hanya boleh memakai satu kali
};

export const PROMO_AWAL: Promo[] = [
  { kode: 'KONCO10', tipe: 'persen', nilai: 10, min: 20000, maks: 15000, aktif: true },
  { kode: 'HEMAT5', tipe: 'nominal', nilai: 5000, min: 25000, maks: 0, aktif: true },
  { kode: 'KOPIGRATIS', tipe: 'nominal', nilai: 10000, min: 40000, maks: 0, aktif: true },
];

type State = { daftar: Promo[] };
export const usePromoStore = create<State>(() => ({ daftar: [] }));

export function langgananPromo() {
  return onSnapshot(
    collection(db, 'promos'),
    (snap) =>
      usePromoStore.setState({
        daftar: snap.docs.map((d) => ({ ...(d.data() as Omit<Promo, 'kode'>), kode: d.id })),
      }),
    (e) => console.warn('promo:', e.message),
  );
}

// Semua promo (termasuk nonaktif) untuk admin; pelanggan memakai usePromoList.
export const useSemuaPromo = () => usePromoStore((s) => s.daftar);

export function usePromoList(): Promo[] {
  const daftar = usePromoStore((s) => s.daftar);
  return (daftar.length > 0 ? daftar : PROMO_AWAL).filter((p) => p.aktif);
}

export function hitungDiskon(p: Promo | undefined, sub: number) {
  if (!p || !p.aktif || sub < p.min) return 0;
  const d = p.tipe === 'persen' ? Math.round((sub * p.nilai) / 100) : p.nilai;
  const batas = p.tipe === 'persen' && p.maks > 0 ? Math.min(d, p.maks) : d;
  return Math.min(sub, batas);
}

export const judulPromo = (p: Promo) => (p.tipe === 'persen' ? `Diskon ${p.nilai}%` : `Potongan ${rupiah(p.nilai)}`);

export const labelPromo = (p: Promo) =>
  p.tipe === 'persen' && p.maks > 0 ? `${judulPromo(p)} (maks. ${rupiah(p.maks)})` : judulPromo(p);
