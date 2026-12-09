import { collection, doc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { create } from 'zustand';
import { db } from '../firebase';
import type { Lokasi } from '../lib/lokasi';
import { useAuth } from './auth';

export type Absen = {
  id: string;
  uid: string;
  nama: string;
  shift: string;
  tanggal: string; // yyyy-m-d (WIB, tanpa nol di depan; sama dengan hitungan Rules)
  bulan: string; // yyyy-m
  jadwalMulai: string; // HH:MM saat absen
  jadwalSelesai: string;
  masukAt?: unknown;
  masukJarak?: number;
  keluarAt?: unknown;
  keluarJarak?: number;
};

// Tanggal WIB (UTC+7). Rules menghitung hal yang sama dari jam server, jadi jam HP yang salah membuat absen ditolak.
export function kunciHari(t = Date.now()) {
  const d = new Date(t + 7 * 3600000);
  const bulan = `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`;
  return { tanggal: `${bulan}-${d.getUTCDate()}`, bulan };
}
export const idAbsen = (uid: string, t?: number) => `${uid}_${kunciHari(t).tanggal}`;

// Milidetik untuk jam HH:MM pada tanggal yyyy-m-d (WIB).
export function msJam(tanggal: string, hhmm: string) {
  const [y, m, d] = tanggal.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  return Date.UTC(y, m - 1, d, h - 7, mi);
}

export const TOLERANSI_MENIT = 5;

export const menitTelat = (a: Absen, masukMs: number) =>
  Math.max(0, Math.floor((masukMs - msJam(a.tanggal, a.jadwalMulai)) / 60000));

export const useAbsensi = create<{ riwayat: Absen[] }>(() => ({ riwayat: [] }));

const dariDok = (id: string, d: Record<string, unknown>) => ({ ...d, id }) as Absen;

// Absensi milik sendiri (tanpa orderBy supaya tidak butuh indeks gabungan).
export function langgananAbsenSaya(uid: string) {
  return onSnapshot(
    query(collection(db, 'absensi'), where('uid', '==', uid)),
    (snap) => {
      const riwayat = snap.docs
        .map((d) => dariDok(d.id, d.data()))
        .sort((a, b) => msJam(b.tanggal, '00:00') - msJam(a.tanggal, '00:00'));
      useAbsensi.setState({ riwayat });
    },
    (e) => console.warn('absensi:', e.message),
  );
}

export function langgananAbsenBulan(bulan: string, selesai: (daftar: Absen[]) => void) {
  return onSnapshot(
    query(collection(db, 'absensi'), where('bulan', '==', bulan)),
    (snap) => selesai(snap.docs.map((d) => dariDok(d.id, d.data()))),
    (e) => console.warn('rekap:', e.message),
  );
}

export async function catatMasuk(
  p: { uid: string; nama: string; shift: string; jadwalMulai: string; jadwalSelesai: string },
  lok: Lokasi,
  jarak: number,
) {
  await setDoc(doc(db, 'absensi', idAbsen(p.uid)), {
    ...p,
    ...kunciHari(),
    masukAt: serverTimestamp(),
    masukLat: lok.lat,
    masukLng: lok.lng,
    masukJarak: Math.round(jarak),
    masukAkurasi: Math.round(lok.akurasi),
  });
}

export async function catatPulang(uid: string, lok: Lokasi, jarak: number) {
  await updateDoc(doc(db, 'absensi', idAbsen(uid)), {
    keluarAt: serverTimestamp(),
    keluarLat: lok.lat,
    keluarLng: lok.lng,
    keluarJarak: Math.round(jarak),
  });
}

// Sudah absen masuk hari ini dan belum pulang.
export function useSudahAbsen() {
  const uid = useAuth((s) => s.user?.uid);
  const riwayat = useAbsensi((s) => s.riwayat);
  if (!uid) return false;
  const hariIni = riwayat.find((a) => a.id === idAbsen(uid));
  return !!hariIni && !hariIni.keluarAt;
}
