import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { create } from 'zustand';
import { auth, db } from '../firebase';

type State = {
  nama: string;
  telepon: string;
  alamat: string;
  notifikasi: boolean;
  favorit: string[];
  setProfil: (p: Partial<Pick<State, 'nama' | 'telepon' | 'alamat'>>) => void;
  setNotifikasi: (v: boolean) => void;
  toggleFavorit: (id: string) => void;
  reset: () => void;
};

const awal = {
  nama: '',
  telepon: '',
  alamat: '',
  notifikasi: true,
  favorit: [] as string[],
};

const simpan = (data: Record<string, unknown>) => {
  const u = auth?.currentUser;
  if (u) setDoc(doc(db, 'users', u.uid), data, { merge: true }).catch(() => {});
};

export const useProfil = create<State>()((set, get) => ({
  ...awal,
  setProfil: (p) => {
    set(p);
    simpan(p);
  },
  setNotifikasi: (v) => {
    set({ notifikasi: v });
    simpan({ notifikasi: v });
  },
  toggleFavorit: (id) => {
    const f = get().favorit;
    const baru = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
    set({ favorit: baru });
    simpan({ favorit: baru });
  },
  reset: () => set(awal),
}));

// Menyalin dokumen users/{uid} ke store dan terus mengikuti perubahannya.
export function langgananProfil(uid: string, namaAkun: string) {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      const d = snap.data();
      if (!d) {
        useProfil.setState({ ...awal, nama: namaAkun });
        return;
      }
      useProfil.setState({
        nama: d.nama ?? namaAkun,
        telepon: d.telepon ?? '',
        alamat: d.alamat ?? '',
        notifikasi: d.notifikasi ?? true,
        favorit: d.favorit ?? [],
      });
    },
    (e) => console.warn('profil:', e.message),
  );
}

export const LEVEL = [
  { nama: 'Silver', min: 0 },
  { nama: 'Gold', min: 300 },
  { nama: 'Platinum', min: 800 },
];
export const levelDari = (poin: number) => {
  let i = 0;
  LEVEL.forEach((l, k) => {
    if (poin >= l.min) i = k;
  });
  const sekarang = LEVEL[i];
  const berikut = LEVEL[i + 1];
  return {
    nama: sekarang.nama,
    berikut: berikut?.nama,
    kurang: berikut ? berikut.min - poin : 0,
    progres: berikut ? (poin - sekarang.min) / (berikut.min - sekarang.min) : 1,
  };
};
