import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '../components/Toast';
import { firebaseSiap } from '../firebase';
import { useSinkron } from '../lib/sinkron';
import { ambilTujuan } from '../lib/tujuan';
import { mulaiAuth, useAuth } from '../store/auth';
import { C } from '../theme';

function Bingkai({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider style={{ backgroundColor: '#F1EDE5' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: C.bg }}>
        {children}
      </View>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

function BelumSiap() {
  return (
    <Bingkai>
      <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 12 }}>
        <Text style={{ fontSize: 22, fontWeight: '900', color: C.teks }}>Firebase belum dikonfigurasi</Text>
        <Text style={{ fontSize: 14.5, color: C.abu2, lineHeight: 22 }}>
          Isi file .env di folder proyek dengan nilai firebaseConfig (EXPO_PUBLIC_FIREBASE_API_KEY, _AUTH_DOMAIN,
          _PROJECT_ID, _STORAGE_BUCKET, _MESSAGING_SENDER_ID, _APP_ID), lalu jalankan ulang dengan: npx expo start
          --clear
        </Text>
      </View>
    </Bingkai>
  );
}

export default function RootLayout() {
  const user = useAuth((s) => s.user);
  const peran = useAuth((s) => s.peran);
  const siap = useAuth((s) => s.siap);

  useEffect(() => {
    if (firebaseSiap) mulaiAuth();
  }, []);
  useSinkron();

  useEffect(() => {
    if (!user || peran !== 'pelanggan') return;
    const t = ambilTujuan();
    if (t) setTimeout(() => router.push(t), 0);
  }, [user, peran]);

  if (!firebaseSiap) return <BelumSiap />;
  if (!siap) {
    return (
      <Bingkai>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={C.hijau} />
        </View>
      </Bingkai>
    );
  }

  const pelanggan = !!user && peran === 'pelanggan';
  const staf = !!user && peran !== 'pelanggan';

  return (
    <Bingkai>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.bg },
          animation: 'slide_from_right',
        }}
      >
        {/* tamu dan pembeli boleh melihat menu; urutan ini membuat tamu mendarat di beranda */}
        <Stack.Protected guard={!staf}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="produk/[id]" />
          <Stack.Screen name="keranjang" />
          <Stack.Screen name="racik" />
        </Stack.Protected>
        <Stack.Protected guard={pelanggan}>
          <Stack.Screen name="checkout" />
          <Stack.Screen name="pesanan/[id]" />
          <Stack.Screen name="favorit" />
        </Stack.Protected>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="masuk" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={staf}>
          <Stack.Screen name="admin" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
      <ToastHost />
    </Bingkai>
  );
}
