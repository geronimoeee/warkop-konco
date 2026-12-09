import { ReactNode, useEffect, useMemo } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, SlideInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';

// Lembar dari bawah. Garis di atasnya bisa ditarik ke bawah untuk menutup; mengetuk latar juga menutup.
export function Lembar({ tampil, tutup, children }: { tampil: boolean; tutup: () => void; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(0);

  useEffect(() => {
    if (tampil) y.value = 0;
  }, [tampil, y]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_, g) => {
          y.value = Math.max(0, g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 90 || g.vy > 0.8) {
            y.value = withTiming(height, { duration: 180 });
            setTimeout(tutup, 170);
          } else {
            y.value = withTiming(0, { duration: 200 });
          }
        },
        onPanResponderTerminate: () => {
          y.value = withTiming(0, { duration: 200 });
        },
      }),
    [height, tutup, y],
  );

  const geser = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Modal visible={tampil} transparent animationType="none" onRequestClose={tutup}>
      <View style={s.akar}>
        <Animated.View entering={FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
          <Pressable style={s.latar} onPress={tutup} />
        </Animated.View>
        <Animated.View entering={SlideInDown.duration(200)} style={[s.lembar, { paddingBottom: bottom + 16 }, geser]}>
          <View {...pan.panHandlers} style={s.zonaTarik}>
            <View style={s.pegangan} />
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  akar: { flex: 1, justifyContent: 'flex-end' },
  latar: { flex: 1, backgroundColor: 'rgba(20,16,10,0.4)' },
  lembar: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 4,
    gap: 14,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  // zona sentuh lebar supaya mudah ditarik, garisnya sendiri tipis
  zonaTarik: { alignItems: 'center', paddingTop: 8, paddingBottom: 10, marginHorizontal: -18, cursor: 'grab' } as never,
  pegangan: { width: 44, height: 5, borderRadius: 3, backgroundColor: '#CFC9BE' },
});
