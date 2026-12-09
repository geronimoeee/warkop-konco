import { arrayRemove, arrayUnion, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { create } from 'zustand';
import { db } from '../firebase';
import type { BahanId } from '../data';

// Bahan racik dan tambahan yang sedang habis, disimpan di settings/bahan.
// Rules: semua orang boleh membaca, hanya admin yang boleh menulis.
export const useBahanHabis = create<{ habis: string[] }>(() => ({ habis: [] }));

export function langgananBahan() {
  return onSnapshot(
    doc(db, 'settings', 'bahan'),
    (snap) => useBahanHabis.setState({ habis: snap.data()?.habis ?? [] }),
    (e) => console.warn('bahan:', e.message),
  );
}

export const tandaiBahan = (id: BahanId, habis: boolean) =>
  setDoc(doc(db, 'settings', 'bahan'), { habis: habis ? arrayUnion(id) : arrayRemove(id) }, { merge: true });
