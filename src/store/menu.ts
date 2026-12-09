import { collection, onSnapshot } from 'firebase/firestore';
import { useMemo } from 'react';
import { create } from 'zustand';
import { db } from '../firebase';
import { MENU, type Produk } from '../menu';

type State = { daftar: Produk[]; siap: boolean };
export const useMenuStore = create<State>(() => ({ daftar: [], siap: false }));

export function langgananMenu() {
  return onSnapshot(
    collection(db, 'menu'),
    (snap) => {
      const daftar = snap.docs
        .map((d) => ({ ...(d.data() as Omit<Produk, 'id'>), id: d.id }) as Produk)
        .sort((a, b) => (b.terjual ?? 0) - (a.terjual ?? 0));
      useMenuStore.setState({ daftar, siap: true });
    },
    (e) => console.warn('menu:', e.message),
  );
}

// Menu dari Firestore; kalau admin belum mengisi, dipakai menu bawaan agar aplikasi tetap terisi.
// Rating adalah rata-rata dari ratingTotal dan ratingJumlah di dokumen menu.
export function useMenu(): Produk[] {
  const daftar = useMenuStore((s) => s.daftar);
  return useMemo(
    () =>
      (daftar.length > 0 ? daftar : MENU).map((p) => {
        const n = p.ratingJumlah ?? 0;
        return { ...p, rating: n > 0 ? (p.ratingTotal ?? 0) / n : 0, ratingJumlah: n, terjual: p.terjual ?? 0 };
      }),
    [daftar],
  );
}
