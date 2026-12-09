import {
  User,
  UserCredential,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  EmailAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { create } from 'zustand';
import { auth, authSekunder, db } from '../firebase';
import { useCart } from './cart';
import { usePromo } from './promo';

export type Peran = 'pelanggan' | 'admin' | 'barista' | 'waiter';

type State = { user: User | null; peran: Peran; siap: boolean; namaStaf: string; shift: string };

export const useAuth = create<State>(() => ({ user: null, peran: 'pelanggan', siap: false, namaStaf: '', shift: '' }));

let sudahMulai = false;

// Dipanggil sekali dari layout utama. Peran staf dibaca dari dokumen staff/{uid}.
export function mulaiAuth() {
  if (sudahMulai) return;
  sudahMulai = true;
  onAuthStateChanged(auth, async (u) => {
    if (!u) {
      useAuth.setState({ user: null, peran: 'pelanggan', siap: true, namaStaf: '', shift: '' });
      return;
    }
    let peran: Peran = 'pelanggan';
    let namaStaf = '';
    let shift = '';
    // Gangguan koneksi sesaat jangan sampai menurunkan staf menjadi pelanggan, jadi dicoba beberapa kali.
    for (let i = 0; i < 3; i++) {
      try {
        const s = await getDoc(doc(db, 'staff', u.uid));
        if (s.exists()) {
          const d = s.data();
          peran = d.role === 'admin' ? 'admin' : d.role === 'waiter' ? 'waiter' : 'barista';
          namaStaf = d.nama ?? u.displayName ?? '';
          shift = d.shift ?? '';
        }
        break;
      } catch {
        if (i < 2) await new Promise((r) => setTimeout(r, 1500));
      }
    }
    useAuth.setState({ user: u, peran, siap: true, namaStaf, shift });
  });
}

// Boleh login dengan nama pengguna saja (mis. "admin"); disambung ke domain internal.
export const DOMAIN_INTERNAL = 'konco.app';
export const keEmail = (v: string) => {
  const t = v.trim();
  return t.includes('@') ? t : `${t.toLowerCase()}@${DOMAIN_INTERNAL}`;
};

export const masuk = (akun: string, sandi: string) =>
  signInWithEmailAndPassword(auth, keEmail(akun), sandi);

export async function daftar(nama: string, username: string, sandi: string) {
  const c = await createUserWithEmailAndPassword(auth, keEmail(username), sandi);
  await updateProfile(c.user, { displayName: nama.trim() });
  await setDoc(doc(db, 'users', c.user.uid), {
    nama: nama.trim(),
    username: username.trim().toLowerCase(),
    email: keEmail(username),
    telepon: '',
    alamat: '',
    favorit: [],
    notifikasi: true,
    dibuat: Date.now(),
  });
  return c.user;
}

export const keluar = () => {
  useCart.getState().clear();
  usePromo.getState().pakai(null);
  return signOut(auth);
};

// Admin membuat akun karyawan. Akun dibuat lewat instans kedua agar sesi admin tidak terganggu.
export async function buatAkunStaf(
  nama: string,
  username: string,
  sandi: string,
  role: 'barista' | 'waiter' | 'admin',
  shift: 'pagi' | 'sore',
) {
  const sek = authSekunder();
  let c: UserCredential;
  let baru = true;
  try {
    c = await createUserWithEmailAndPassword(sek, keEmail(username), sandi);
  } catch (e) {
    // Akun login sudah ada. Kalau belum punya peran staf (sisa pembuatan yang gagal), diambil alih
    // dengan kata sandi yang sama. Kalau sudah staf, tetap dianggap nama terpakai.
    if ((e as { code?: string })?.code !== 'auth/email-already-in-use') throw e;
    let masukLagi: UserCredential;
    try {
      masukLagi = await signInWithEmailAndPassword(sek, keEmail(username), sandi);
    } catch {
      throw e;
    }
    const ada = await getDoc(doc(db, 'staff', masukLagi.user.uid));
    if (ada.exists()) {
      await signOut(sek).catch(() => {});
      throw e;
    }
    c = masukLagi;
    baru = false;
  }
  try {
    await updateProfile(c.user, { displayName: nama.trim() });
    await setDoc(doc(db, 'staff', c.user.uid), {
      role,
      shift,
      nama: nama.trim(),
      username: username.trim().toLowerCase(),
      dibuat: Date.now(),
    });
  } catch (e) {
    // gagal menulis peran: hapus akun yang baru dibuat supaya tidak yatim
    if (baru) await deleteUser(c.user).catch(() => {});
    throw e;
  } finally {
    await signOut(sek).catch(() => {});
  }
}

// Nama asli karyawan yang tampil di aplikasi dan jejak pengerjaan. Nama pengguna untuk login tidak berubah.
export async function gantiNamaStaf(nama: string) {
  const u = auth.currentUser;
  if (!u) throw new Error('belum login');
  const bersih = nama.trim();
  await updateDoc(doc(db, 'staff', u.uid), { nama: bersih });
  await updateProfile(u, { displayName: bersih });
  useAuth.setState({ namaStaf: bersih });
}

export async function gantiSandi(lama: string, baru: string) {
  const u = auth.currentUser;
  if (!u?.email) throw new Error('belum login');
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, lama));
  await updatePassword(u, baru);
}

export function pesanGalat(e: unknown): string {
  const kode = (e as { code?: string })?.code ?? '';
  switch (kode) {
    case 'auth/invalid-email':
      return 'Nama pengguna tidak valid.';
    case 'auth/missing-password':
      return 'Isi kata sandi dulu.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.';
    case 'auth/email-already-in-use':
      return 'Nama pengguna ini sudah dipakai. Coba yang lain atau masuk.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Nama pengguna atau kata sandi salah.';
    case 'auth/requires-recent-login':
      return 'Masuk ulang dulu, lalu coba lagi.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
    case 'auth/network-request-failed':
      return 'Tidak ada koneksi internet.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Password belum diaktifkan di Firebase Console.';
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/invalid-api-key':
      return 'API key Firebase di file .env tidak valid.';
    default:
      return 'Terjadi masalah. Coba lagi.';
  }
}
