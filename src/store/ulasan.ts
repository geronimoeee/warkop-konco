import { doc, increment, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { useMenuStore } from './menu';
import type { Pesanan } from './pesanan';

// Satu pesanan hanya bisa dinilai satu kali. Nilai langsung ditambahkan ke dokumen menu
// (ratingTotal dan ratingJumlah), jadi pelanggan tidak perlu membaca ribuan ulasan.
// Rules memastikan tambahannya persis sama dengan nilai ulasan, dan hanya sekali per pesanan.
export async function kirimUlasan(o: Pesanan, rating: number) {
  const produkIds = Array.from(new Set(o.items.map((i) => i.produkId).filter((x): x is string => !!x)));
  const adaDiMenu = new Set(useMenuStore.getState().daftar.map((m) => m.id));
  const b = writeBatch(db);
  b.update(doc(db, 'orders', o.id), { rating });
  b.set(doc(db, 'reviews', o.id), { uid: o.uid, orderId: o.id, rating, produkIds, dibuat: Date.now() });
  produkIds
    .filter((id) => adaDiMenu.has(id))
    .forEach((id) => b.update(doc(db, 'menu', id), { ratingTotal: increment(rating), ratingJumlah: increment(1), ratingOrderId: o.id }));
  await b.commit();
}
