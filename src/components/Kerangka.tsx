import { useEffect, useState } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { C } from '../theme';

// Kotak abu dengan kilau yang lewat dari kiri ke kanan (skeleton shimmer).
// Kilau hanya memakai transform dan opacity.
export function Kerangka({
  lebar,
  tinggi,
  radius = 10,
  style,
}: {
  lebar?: DimensionValue;
  tinggi: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [w, setW] = useState(0);
  const t = useSharedValue(0);

  useEffect(() => {
    t.value = 0;
    t.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(t);
  }, [t]);

  const kilau = useAnimatedStyle(() => ({
    transform: [{ translateX: -w + t.value * w * 2 }, { skewX: '-18deg' }],
  }));

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[{ width: lebar, height: tinggi, borderRadius: radius, backgroundColor: '#EFEAE0', overflow: 'hidden' }, style]}
    >
      {w > 0 && <Animated.View style={[styles.kilau, { width: w * 0.55 }, kilau]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  kilau: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: 'rgba(255,255,255,0.65)' },
});

// Kerangka satu kartu menu, ukurannya sama dengan KartuMenu supaya tidak melompat saat data tiba.
export function KerangkaKartuMenu({ lebar }: { lebar?: number }) {
  return (
    <View style={[styles2.kartu, lebar ? { width: lebar } : { flex: 1 }]}>
      <Kerangka tinggi={112} radius={0} />
      <View style={{ padding: 12, gap: 8 }}>
        <Kerangka lebar="85%" tinggi={13} radius={6} />
        <Kerangka lebar="55%" tinggi={11} radius={6} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
          <Kerangka lebar={70} tinggi={15} radius={6} />
          <Kerangka lebar={30} tinggi={30} radius={15} />
        </View>
      </View>
    </View>
  );
}

const styles2 = StyleSheet.create({
  kartu: { backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.garis },
});
