import { collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { create } from 'zustand';
import { db } from '../firebase';

export type Staf = {
  uid: string;
  role: 'admin' | 'barista' | 'waiter';
  nama?: string;
  username?: string;
  shift?: 'pagi' | 'sore';
};

export const useStaf = create<{ daftar: Staf[] }>(() => ({ daftar: [] }));

// Hanya admin yang boleh membaca seluruh daftar staf (diatur di Rules).
export function langgananStaf() {
  return onSnapshot(
    collection(db, 'staff'),
    (snap) =>
      useStaf.setState({
        daftar: snap.docs.map((d) => ({ ...(d.data() as Omit<Staf, 'uid'>), uid: d.id })),
      }),
    (e) => console.warn('staf:', e.message),
  );
}

export const ubahShift = (uid: string, shift: 'pagi' | 'sore') => updateDoc(doc(db, 'staff', uid), { shift });

// Mencabut hak staf. Akun loginnya tetap ada tetapi kembali menjadi akun pelanggan biasa.
export const hapusStaf = (uid: string) => deleteDoc(doc(db, 'staff', uid));
