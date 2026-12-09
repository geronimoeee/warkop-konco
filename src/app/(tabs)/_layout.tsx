import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ikon, NamaIkon } from '../../components/Ikon';
import { useSekarang } from '../../lib/waktu';
import { masihAktif, usePesanan } from '../../store/pesanan';
import { C } from '../../theme';

function IkonTab({ n, fokus }: { n: NamaIkon; fokus: boolean }) {
  const t = useSharedValue(1);
  useEffect(() => {
    if (fokus) t.value = withSequence(withTiming(1.1, { duration: 110 }), withTiming(1, { duration: 200 }));
  }, [fokus, t]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: t.value }, { translateY: fokus ? -1 : 0 }] }));
  return (
    <Animated.View style={st}>
      <Ikon n={n} size={23} color={fokus ? C.hijau : C.abu} w={fokus ? 2.4 : 2} />
    </Animated.View>
  );
}

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  const daftar = usePesanan((s) => s.daftar);
  const sekarang = useSekarang(daftar.some((o) => !o.dibatalkan));
  const aktif = daftar.filter((o) => masihAktif(o, sekarang)).length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.hijau,
        tabBarInactiveTintColor: C.abu,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
        tabBarStyle: {
          height: 62 + bottom,
          paddingTop: 6,
          paddingBottom: bottom + 4,
          backgroundColor: '#fff',
          borderTopColor: C.garis,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        tabBarBadgeStyle: { backgroundColor: C.hijau, color: '#fff', fontWeight: '800' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Beranda', tabBarIcon: ({ focused }) => <IkonTab n="home" fokus={focused} /> }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu', tabBarIcon: ({ focused }) => <IkonTab n="cup" fokus={focused} /> }} />
      <Tabs.Screen
        name="pesanan"
        options={{
          title: 'Pesanan',
          tabBarBadge: aktif > 0 ? aktif : undefined,
          tabBarIcon: ({ focused }) => <IkonTab n="receipt" fokus={focused} />,
        }}
      />
      <Tabs.Screen name="profil" options={{ title: 'Profil', tabBarIcon: ({ focused }) => <IkonTab n="user" fokus={focused} /> }} />
    </Tabs>
  );
}
