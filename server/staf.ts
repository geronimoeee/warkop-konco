// Data staf dan status absennya hari ini, dipakai fungsi server (sama dengan hitungan di firestore.rules).
import type { Firestore } from 'firebase-admin/firestore';

export type Staf = { role: string; nama: string; shift: string; absen: boolean };

export async function dataStaf(db: Firestore, uid: string): Promise<Staf | null> {
  const d = (await db.doc(`staff/${uid}`).get()).data();
  if (!d) return null;
  const wib = new Date(Date.now() + 7 * 3600000);
  const hari = `${wib.getUTCFullYear()}-${wib.getUTCMonth() + 1}-${wib.getUTCDate()}`;
  const a = (await db.doc(`absensi/${uid}_${hari}`).get()).data();
  return { role: d.role ?? '', nama: d.nama ?? '', shift: d.shift ?? '', absen: !!a && !a.keluarAt };
}
