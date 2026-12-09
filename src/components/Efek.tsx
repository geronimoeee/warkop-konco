// Efek saat meracik: sendok pengaduk, riak di titik tuang, dan kilau saat minuman jadi.
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import type { Gelas as GelasState, Penuang } from '../screens/kopi/useGelas';

type Sv = GelasState['sv'];

// Sendok panjang berputar mengelilingi gelas; ujungnya bergerak lebih jauh daripada gagangnya.
export function Sendok({ sv }: { sv: Sv }) {
  const style = useAnimatedStyle(() => {
    const a = sv.putar.value;
    const ap = sv.kocok.value;
    return {
      opacity: Math.min(1, sv.sendok.value * 2.5),
      transform: [
        { translateX: -Math.sin(a) * 14 * ap },
        { translateY: (1 - sv.sendok.value) * -250 + Math.cos(a) * 7 * ap },
        { rotate: `${-Math.sin(a) * 9 * ap}deg` },
        { scale: 1 + Math.cos(a) * 0.05 * ap },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[s.sendok, style]}>
      <Svg width={30} height={300}>
        <Rect x={12} y={8} width={6} height={252} rx={3} fill="#C3CAD1" />
        <Rect x={13.5} y={12} width={1.8} height={244} rx={0.9} fill="#FFFFFF" opacity={0.8} />
        <Circle cx={15} cy={8} r={7} fill="#AEB7BF" />
        <Ellipse cx={15} cy={275} rx={13} ry={22} fill="#D5DBE1" stroke="#9FA9B2" strokeWidth={1.5} />
        <Ellipse cx={11} cy={269} rx={4} ry={10} fill="#FFFFFF" opacity={0.7} />
      </Svg>
    </Animated.View>
  );
}

// Dua riak melebar di tempat aliran menyentuh permukaan.
export function Riak({ i, sx, pn, sv }: { i: number; sx: number; pn: Penuang; sv: Sv }) {
  const style = useAnimatedStyle(() => {
    const aktif = pn.s.value * (1 - pn.c.value);
    const t = (sv.fase.value * 0.45 + i * 0.5) % 1;
    return {
      opacity: aktif > 0.6 ? (1 - t) * 0.9 : 0,
      transform: [{ translateX: sx - 20 }, { translateY: sv.puncak.value - 6 }, { scale: 0.3 + t * 1.3 }],
    };
  });
  return <Animated.View pointerEvents="none" style={[s.riak, style]} />;
}

const BINTANG = [
  [-12, 44], [196, 62], [4, 146], [190, 168], [26, -8], [158, -14], [-4, 238], [186, 258], [94, -34],
];

function Bintang({ i, sv }: { i: number; sv: Sv }) {
  const [x, y] = BINTANG[i];
  const style = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, sv.kilau.value * 1.6 - i * 0.07));
    const besar = Math.sin(p * Math.PI);
    return {
      opacity: besar,
      transform: [{ translateX: x }, { translateY: y - p * 14 }, { scale: besar * (i % 2 ? 1 : 1.4) }, { rotate: `${p * 90}deg` }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[s.bintang, style]}>
      <Svg width={18} height={18}>
        <Path d="M9 0 L11 7 L18 9 L11 11 L9 18 L7 11 L0 9 L7 7 Z" fill={i % 3 === 0 ? '#5BA84C' : '#F2B33D'} />
      </Svg>
    </Animated.View>
  );
}

export function Kilau({ sv }: { sv: Sv }) {
  return (
    <>
      {BINTANG.map((_, i) => (
        <Bintang key={i} i={i} sv={sv} />
      ))}
    </>
  );
}

const s = StyleSheet.create({
  sendok: { position: 'absolute', left: 85, top: -40, width: 30, height: 300, transformOrigin: 'center top' },
  riak: { position: 'absolute', left: 0, top: 0, width: 40, height: 12, borderRadius: 20, borderWidth: 2, borderColor: 'rgba(255,255,255,0.95)' },
  bintang: { position: 'absolute', left: 0, top: 0, width: 18, height: 18 },
});
