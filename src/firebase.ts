import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { Firestore, getFirestore, initializeFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

const konfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// false kalau file .env belum diisi; aplikasi menampilkan petunjuk, tidak crash.
export const firebaseSiap = Boolean(konfig.apiKey && konfig.projectId && konfig.appId);

function buatAuth(app: ReturnType<typeof initializeApp>): Auth {
  if (Platform.OS === 'web') return FirebaseAuth.getAuth(app);
  try {
    // getReactNativePersistence hanya ada di build React Native; tipenya tidak selalu terlihat.
    const rn = (FirebaseAuth as unknown as { getReactNativePersistence: (s: typeof AsyncStorage) => never })
      .getReactNativePersistence;
    return FirebaseAuth.initializeAuth(app, { persistence: rn(AsyncStorage) });
  } catch {
    return FirebaseAuth.getAuth(app);
  }
}

function buatDb(app: ReturnType<typeof initializeApp>): Firestore {
  try {
    return initializeFirestore(app, { ignoreUndefinedProperties: true });
  } catch {
    return getFirestore(app);
  }
}

let auth: Auth = null as unknown as Auth;
let db: Firestore = null as unknown as Firestore;
if (firebaseSiap) {
  const app = getApps().length ? getApp() : initializeApp(konfig);
  auth = buatAuth(app);
  db = buatDb(app);
}

// Instans kedua khusus membuat akun staf, supaya admin yang sedang login tidak ikut berganti akun.
export function authSekunder(): Auth {
  const nama = 'sekunder';
  const app = getApps().find((a) => a.name === nama) ?? initializeApp(konfig, nama);
  return FirebaseAuth.getAuth(app);
}

export { auth, db };
