// Firebase Admin untuk fungsi server Vercel. Kunci akun layanan dibaca dari
// FIREBASE_SERVICE_ACCOUNT (JSON, atau JSON yang di-base64). Jangan pernah dimasukkan ke Git.
import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { Firestore, getFirestore } from 'firebase-admin/firestore';

function kredensial() {
  const mentah = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!mentah) return undefined;
  const teks = mentah.trim().startsWith('{') ? mentah : Buffer.from(mentah, 'base64').toString('utf8');
  return cert(JSON.parse(teks));
}

function aplikasi(): App {
  const ada = getApps()[0];
  if (ada) return ada;
  const credential = kredensial();
  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
  return initializeApp(credential ? { credential, projectId } : { projectId });
}

let basisData: Firestore | undefined;
export function dbAdmin(): Firestore {
  if (!basisData) {
    basisData = getFirestore(aplikasi());
    basisData.settings({ ignoreUndefinedProperties: true });
  }
  return basisData;
}

export const authAdmin = () => getAuth(aplikasi());

export type Pengguna = { uid: string; nama: string };

// Pengguna dari token login Firebase yang dikirim aplikasi (header Authorization: Bearer ...).
export async function pengguna(authorization: string | undefined): Promise<Pengguna | null> {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return null;
  try {
    const d = await authAdmin().verifyIdToken(token);
    return { uid: d.uid, nama: typeof d.name === 'string' ? d.name : '' };
  } catch {
    return null;
  }
}
