import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { BAHAN } from '../data';
import type { Bentuk } from '../menu';

function Uap({ delay }: { delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2200 }), -1));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.2 ? t.value * 3 : 0.6 * (1 - t.value),
    transform: [{ translateY: -t.value * 14 }, { translateX: Math.sin(t.value * 6) * 2 }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Svg width={12} height={24} viewBox="0 0 12 24">
        <Path d="M6 22 C1 17 11 12 6 7 C4 5 5 3 6 2" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

const PEARL = [
  [36, 103], [45, 105], [54, 104], [63, 103], [40, 96], [50, 97], [59, 96], [45, 89], [55, 90],
];

const BUTIR_ATAS = [[36, 44], [43, 41], [50, 45], [57, 40], [64, 44], [47, 38]];

// Gambar umum untuk tambahan lain: warnanya dari bahan, bentuknya dari kelompoknya.
function LapisLain({ id, uid, gelas }: { id: string; uid: string; gelas: boolean }) {
  const urut = BAHAN.findIndex((b) => b.id === id);
  if (urut < 0) return null;
  const { jenis, grup, warna } = BAHAN[urut];
  const geser = (urut % 5) - 2;
  if (jenis !== 'topping') {
    if (!gelas) return <Ellipse cx={46 + geser * 4} cy={50.5} rx={11} ry={2.8} fill={warna} />;
    const y = jenis === 'manis' ? 96 - (urut % 3) * 6 : 54 + (urut % 4) * 9;
    return (
      <G clipPath={`url(#ct-${uid}-${id})`}>
        <Path d={`M20 ${y} Q35 ${y + 5} 50 ${y} T80 ${y} V${y + 8} Q65 ${y + 13} 50 ${y + 8} T20 ${y + 8} Z`} fill={warna} opacity={0.92} />
      </G>
    );
  }
  if (grup === 'Isi di dalam gelas') {
    const posisi = gelas ? PEARL : [[36, 49], [44, 52], [52, 49], [58, 52], [46, 47.5]];
    return (
      <G>
        {posisi.map(([x, y], i) => (
          <Rect key={i} x={x - 3.4 + geser} y={y - 3.4 - (gelas ? (urut % 3) * 7 : 0)} width={6.8} height={6.8} rx={2} fill={warna} stroke="#00000022" />
        ))}
      </G>
    );
  }
  const turun = gelas ? 0 : 6;
  if (grup === 'Saus') {
    return <Path d={`M32 ${43 + turun + geser} L39 ${39 + turun + geser} L46 ${45 + turun + geser} L54 ${39 + turun + geser} L61 ${45 + turun + geser} L68 ${40 + turun + geser}`} stroke={warna} strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  }
  if (grup === 'Krim & es krim') {
    return <Ellipse cx={50 + geser * 7} cy={36 + turun} rx={13} ry={11} fill={warna} stroke="#00000022" />;
  }
  return (
    <G>
      {BUTIR_ATAS.map(([x, y], i) => (
        <Ellipse key={i} cx={x + geser} cy={y + turun - (urut % 3) * 3} rx={2.8} ry={2.4} fill={warna} stroke="#00000022" />
      ))}
    </G>
  );
}

// Satu lapisan topping. Dijatuhkan dari atas saat dipilih.
function LapisTopping({ id, uid, bentuk, lebar, diam }: { id: string; uid: string; bentuk: 'gelas' | 'mug'; lebar: number; diam?: boolean }) {
  const s = lebar / 100;
  const gelas = bentuk === 'gelas';
  return (
    <Animated.View
      pointerEvents="none"
      entering={diam ? undefined : FadeInDown.duration(200)}
      exiting={diam ? undefined : FadeOut.duration(160)}
      style={StyleSheet.absoluteFill}
    >
      <Svg width={lebar} height={120 * s} viewBox="0 0 100 120">
        <Defs>
          <ClipPath id={`ct-${uid}-${id}`}>
            <Path d="M24 20 L76 20 L71 105 Q70.5 110 65 110 L35 110 Q29.5 110 29 105 Z" />
          </ClipPath>
        </Defs>
        {!['espresso', 'oat', 'boba', 'krim'].includes(id) && <LapisLain id={id} uid={uid} gelas={gelas} />}
        {id === 'espresso' && (
          <G>
            {gelas ? (
              <G clipPath={`url(#ct-${uid}-${id})`}>
                <Rect x={20} y={47} width={60} height={9} fill="#2A170F" opacity={0.92} />
                <Path d="M20 56 Q35 62 50 56 T80 56 V60 Q65 66 50 60 T20 60 Z" fill="#2A170F" opacity={0.55} />
              </G>
            ) : (
              <Path d="M33 50 Q46 45 59 50 Q46 55 33 50 Z" fill="#2A170F" opacity={0.92} />
            )}
          </G>
        )}
        {id === 'oat' && (
          <G>
            {gelas ? (
              <G clipPath={`url(#ct-${uid}-${id})`}>
                <Rect x={20} y={58} width={60} height={11} fill="#F1E2C8" opacity={0.93} />
                <Path d="M20 69 Q35 75 50 69 T80 69 V72 Q65 78 50 72 T20 72 Z" fill="#F1E2C8" opacity={0.5} />
              </G>
            ) : (
              <Ellipse cx={46} cy={50.5} rx={13} ry={3.2} fill="#F1E2C8" opacity={0.95} />
            )}
          </G>
        )}
        {id === 'boba' && (
          <G>
            {gelas
              ? PEARL.map(([x, y], i) => (
                  <G key={i}>
                    <Ellipse cx={x} cy={y} rx={4.2} ry={4.2} fill="#2B1B14" />
                    <Ellipse cx={x - 1.3} cy={y - 1.4} rx={1.1} ry={1.1} fill="#fff" opacity={0.45} />
                  </G>
                ))
              : [[36, 49], [44, 52], [52, 49], [58, 52], [46, 47.5]].map(([x, y], i) => (
                  <G key={i}>
                    <Ellipse cx={x} cy={y} rx={3.4} ry={3} fill="#2B1B14" />
                    <Ellipse cx={x - 1} cy={y - 1} rx={0.9} ry={0.8} fill="#fff" opacity={0.45} />
                  </G>
                ))}
          </G>
        )}
        {id === 'krim' && (
          <G>
            {gelas ? (
              <G>
                <Path d="M26 47 Q23 36 34 36 Q35 26 46 26 Q50 17 56 24 Q66 22 66 33 Q76 36 73 47 Z" fill="#FFFFFF" stroke="#E6DFD2" strokeWidth={1.6} strokeLinejoin="round" />
                <Path d="M34 36 Q42 40 50 35 Q58 40 66 33" stroke="#E6DFD2" strokeWidth={1.4} fill="none" strokeLinecap="round" />
                <Path d="M32 43 Q44 38 52 43 T70 42" stroke="#6B3E2A" strokeWidth={2.2} fill="none" strokeLinecap="round" />
              </G>
            ) : (
              <G>
                <Path d="M28 52 Q25 41 36 41 Q37 31 47 31 Q51 22 57 29 Q67 27 66 38 Q75 41 65 52 Z" fill="#FFFFFF" stroke="#E6DFD2" strokeWidth={1.6} strokeLinejoin="round" />
                <Path d="M34 46 Q44 41 52 46 T66 45" stroke="#6B3E2A" strokeWidth={2.2} fill="none" strokeLinecap="round" />
              </G>
            )}
          </G>
        )}
      </Svg>
    </Animated.View>
  );
}

// Ilustrasi sederhana tiap produk, digambar dengan SVG.
export function Ilustrasi({
  bentuk,
  warna,
  lebar = 100,
  panas = false,
  topping = [],
  diam = false,
}: {
  bentuk: Bentuk;
  warna: string;
  lebar?: number;
  panas?: boolean;
  topping?: string[];
  diam?: boolean; // tanpa gerak, untuk gambar kecil
}) {
  const s = lebar / 100;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={{ width: lebar, height: 120 * s }}>
      <Svg width={lebar} height={120 * s} viewBox="0 0 100 120">
        <Defs>
          <ClipPath id={`k-${uid}-${bentuk}`}>
            <Path d="M24 20 L76 20 L71 105 Q70.5 110 65 110 L35 110 Q29.5 110 29 105 Z" />
          </ClipPath>
        </Defs>
        {bentuk === 'gelas' && (
          <G>
            <Ellipse cx={50} cy={113} rx={26} ry={3.5} fill="#000" opacity={0.08} />
            <Path d="M22 18 L78 18 L72 106 Q71.5 112 65 112 L35 112 Q28.5 112 28 106 Z" fill="#fff" opacity={0.75} />
            <G clipPath={`url(#k-${uid}-${bentuk})`}>
              <Rect x={20} y={46} width={60} height={70} fill={warna} />
              <Rect x={20} y={46} width={60} height={9} fill="#fff" opacity={0.22} />
              <Rect x={26} y={46} width={7} height={70} fill="#fff" opacity={0.18} />
            </G>
            <Rect x={34} y={38} width={13} height={13} rx={3} fill="#C8E6F7" opacity={0.85} transform="rotate(-10 40 44)" />
            <Rect x={52} y={40} width={13} height={13} rx={3} fill="#C8E6F7" opacity={0.85} transform="rotate(8 58 46)" />
            <Path d="M22 18 L78 18 L72 106 Q71.5 112 65 112 L35 112 Q28.5 112 28 106 Z" stroke="#C9D1D8" strokeWidth={2} fill="none" strokeLinejoin="round" />
            <Path d="M58 4 L51 70" stroke="#3E9B3F" strokeWidth={4} strokeLinecap="round" />
            <Path d="M58 4 L51 70" stroke="#fff" strokeWidth={4} strokeDasharray="4 6" strokeLinecap="round" />
          </G>
        )}
        {bentuk === 'mug' && (
          <G>
            <Ellipse cx={46} cy={108} rx={36} ry={5} fill="#000" opacity={0.08} />
            <Ellipse cx={46} cy={104} rx={34} ry={6} fill="#fff" stroke="#E2DED6" strokeWidth={1.5} />
            <Path d="M70 56 Q92 54 90 74 Q88 92 66 92" stroke="#F4F1EA" strokeWidth={7} strokeLinecap="round" fill="none" />
            <Path d="M22 50 H70 V86 Q70 102 54 102 H38 Q22 102 22 86 Z" fill="#FBFAF7" stroke="#E2DED6" strokeWidth={1.5} />
            <Ellipse cx={46} cy={50} rx={24} ry={6} fill="#fff" stroke="#E2DED6" strokeWidth={1.5} />
            <Ellipse cx={46} cy={50.5} rx={20.5} ry={4.5} fill={warna} />
            <Ellipse cx={42} cy={49.5} rx={9} ry={1.8} fill="#fff" opacity={0.28} />
          </G>
        )}
        {bentuk === 'piring' && (
          <G>
            <Ellipse cx={50} cy={104} rx={42} ry={7} fill="#000" opacity={0.08} />
            <Ellipse cx={50} cy={98} rx={42} ry={13} fill="#fff" stroke="#E2DED6" strokeWidth={1.5} />
            <Ellipse cx={50} cy={97} rx={30} ry={8.5} fill="#F6F3EC" />
            <Path d="M24 92 Q24 66 50 64 Q76 66 76 92 Q76 100 50 100 Q24 100 24 92 Z" fill={warna} />
            <Path d="M30 84 Q38 72 50 71 Q62 72 70 84" stroke="#fff" strokeWidth={4} opacity={0.3} strokeLinecap="round" fill="none" />
            <Path d="M36 90 H44 M52 92 H64" stroke="#000" strokeWidth={2.4} opacity={0.14} strokeLinecap="round" />
          </G>
        )}
      </Svg>
      {bentuk !== 'piring' &&
        topping.map((t) => <LapisTopping key={t} id={t} uid={uid} bentuk={bentuk} lebar={lebar} diam={diam} />)}
      {!diam && (bentuk === 'mug' || panas) && (
        <View style={[StyleSheet.absoluteFill, { left: 28 * s, top: 14 * s }]} pointerEvents="none">
          <View style={{ position: 'absolute', left: 0, top: 18 }}>
            <Uap delay={0} />
          </View>
          <View style={{ position: 'absolute', left: 16 * s, top: 12 }}>
            <Uap delay={700} />
          </View>
          <View style={{ position: 'absolute', left: 32 * s, top: 20 }}>
            <Uap delay={1400} />
          </View>
        </View>
      )}
    </View>
  );
}
