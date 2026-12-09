import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { Ikon } from './Ikon';

type T = { pesan: string | null; id: number; tampil: (p: string) => void; sembunyi: () => void };
export const useToast = create<T>((set) => ({
  pesan: null,
  id: 0,
  tampil: (pesan) => set((s) => ({ pesan, id: s.id + 1 })),
  sembunyi: () => set({ pesan: null }),
}));

export function ToastHost() {
  const { pesan, id, sembunyi } = useToast();
  const { top } = useSafeAreaInsets();
  useEffect(() => {
    if (!pesan) return;
    const t = setTimeout(sembunyi, 2000);
    return () => clearTimeout(t);
  }, [pesan, id, sembunyi]);
  if (!pesan) return null;
  return (
    <Animated.View
      key={id}
      pointerEvents="none"
      entering={FadeInUp.duration(200)}
      exiting={FadeOutUp.duration(200)}
      style={[styles.toast, { top: top + 10 }]}
    >
      <View style={styles.ikon}>
        <Ikon n="check" size={13} color="#fff" w={3.2} />
      </View>
      <Text style={styles.teks} numberOfLines={1}>
        {pesan}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '86%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1F2A1E',
    borderRadius: 22,
    paddingVertical: 10,
    paddingHorizontal: 14,
    zIndex: 100,
    elevation: 10,
  },
  ikon: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#5BA84C', alignItems: 'center', justifyContent: 'center' },
  teks: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
