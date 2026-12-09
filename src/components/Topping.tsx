// Gambar dan animasi topping racikan, serta tutup gelas. Koordinatnya sama dengan gelas di Gelas.tsx.
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  type EasingFunction,
  type EasingFunctionFactory,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import { DASAR, type Gelas as GelasState } from '../screens/kopi/useGelas';

export type Sv = GelasState['sv'];

// 0 saat tidak dipakai, 1 saat sudah terpasang. `tampak` memudar cepat saat dilepas
// supaya topping tidak "terbang balik" ke atas.
export function useMasuk(aktif: boolean, tunda: number, durasi: number, easing: EasingFunction | EasingFunctionFactory) {
  const jalan = useSharedValue(0);
  const tampak = useSharedValue(0);
  useEffect(() => {
    if (aktif) {
      tampak.value = 1;
      jalan.value = 0;
      jalan.value = withDelay(tunda, withTiming(1, { duration: durasi, easing }));
    } else {
      tampak.value = withTiming(0, { duration: 160 });
    }
  }, [aktif, tunda, durasi, easing, jalan, tampak]);
  return { jalan, tampak };
}

const POSISI_BOBA = [
  [-39, 0], [-23, 3], [-7, 0], [9, 3], [25, 0], [39, 2],
  [-31, -13], [-14, -12], [2, -14], [18, -12], [33, -13], [-5, -26],
];

// Boba jatuh satu per satu lalu menumpuk di dasar; ikut berputar saat diaduk.
function Boba({ i, aktif, sv }: { i: number; aktif: boolean; sv: Sv }) {
  // pantulan ini tidak pernah melewati titik akhir, jadi boba tidak menembus dasar gelas
  const { jalan, tampak } = useMasuk(aktif, i * 65, 620, Easing.bounce);
  const [x, y] = POSISI_BOBA[i];
  const style = useAnimatedStyle(() => {
    const ap = sv.kocok.value;
    const a = sv.putar.value + i * 0.9;
    return {
      opacity: tampak.value * Math.min(1, jalan.value * 4),
      transform: [
        { translateX: x * (1 - ap * 0.4) + Math.cos(a) * 20 * ap },
        { translateY: DASAR - 17 + y - (1 - jalan.value) * 300 - Math.abs(Math.sin(a)) * 34 * ap },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[s.boba, style]} />;
}

export function LapisanBoba({ aktif, sv }: { aktif: boolean; sv: Sv }) {
  return (
    <>
      {POSISI_BOBA.map((_, i) => (
        <Boba key={i} i={i} aktif={aktif} sv={sv} />
      ))}
    </>
  );
}

// lebar setengah bagian dalam gelas pada ketinggian y
export function setengah(y: number) {
  'worklet';
  return 81 - 0.104 * (Math.max(22, y) - 22);
}

export const LAMA_SEMPROT = 1500;

// Tingkat krim dari bawah ke atas; `mulai` = saat tingkat itu mulai disemprot (0..1).
const TINGKAT = [
  {
    mulai: 0.04, w: 160, h: 28, top: 34,
    badan: 'M4 24 Q-1 11 20 11 Q22 1 46 5 Q62 -1 80 5 Q100 -1 116 5 Q138 1 140 11 Q161 11 156 24 Q120 31 80 27 Q40 31 4 24 Z',
    alur: 'M18 18 Q50 9 82 18 Q112 25 144 15',
  },
  {
    mulai: 0.27, w: 122, h: 26, top: 20,
    badan: 'M4 21 Q0 10 19 10 Q22 1 42 5 Q60 -2 78 4 Q99 0 103 10 Q122 10 118 21 Q92 28 61 24 Q30 28 4 21 Z',
    alur: 'M16 16 Q40 7 66 16 Q88 21 108 12',
  },
  {
    mulai: 0.5, w: 82, h: 24, top: 8,
    badan: 'M4 19 Q1 9 16 9 Q20 0 38 4 Q58 -1 64 9 Q82 9 78 19 Q60 26 41 22 Q22 26 4 19 Z',
    alur: 'M13 14 Q28 6 46 14 Q59 18 70 11',
  },
  {
    mulai: 0.72, w: 40, h: 24, top: -6,
    badan: 'M3 20 Q4 10 15 9 Q22 7 20 0 Q33 4 30 11 Q39 12 37 20 Q20 27 3 20 Z',
    alur: 'M11 17 Q20 12 28 16',
  },
];

// mengembang sedikit melewati ukuran akhir lalu kembali
function kembang(x: number) {
  'worklet';
  const t = x - 1;
  return 1 + 3.2 * t * t * t + 2.2 * t * t;
}

function Tingkat({ i, semprot, tampak, goyah }: { i: number; semprot: SharedValue<number>; tampak: SharedValue<number>; goyah: SharedValue<number> }) {
  const t = TINGKAT[i];
  const style = useAnimatedStyle(() => {
    const l = Math.max(0, Math.min(1, (semprot.value - t.mulai) / 0.26));
    const e = kembang(l);
    const g = goyah.value * (i + 1) * 0.35;
    return {
      opacity: tampak.value * Math.min(1, l * 5),
      transform: [
        { translateY: (1 - l) * -10 },
        { translateX: g * 5 },
        { rotate: `${g * 3}deg` },
        { scaleX: 0.35 + 0.65 * e },
        { scaleY: e },
      ],
    };
  });
  return (
    <Animated.View style={[s.tingkat, { left: 80 - t.w / 2, top: t.top, width: t.w, height: t.h }, style]}>
      <Svg width={t.w} height={t.h}>
        <Path d={t.badan} fill="#FFF8EB" stroke="#E6CFA6" strokeWidth={1.6} strokeLinejoin="round" />
        <Path d={t.alur} stroke="#EBDAB6" strokeWidth={2.6} fill="none" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

// Tabung krim turun, bergerak memutar sambil menyemprot, makin ke atas makin sempit, lalu pergi.
export function Krim({ aktif, sv }: { aktif: boolean; sv: Sv }) {
  const semprot = useSharedValue(0);
  const tampak = useSharedValue(0);
  const tabung = useSharedValue(0);
  const goyah = useSharedValue(0);
  useEffect(() => {
    if (aktif) {
      tampak.value = 1;
      semprot.value = 0;
      tabung.value = withSequence(
        withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }),
        withDelay(LAMA_SEMPROT - 200, withTiming(0, { duration: 260, easing: Easing.in(Easing.cubic) })),
      );
      semprot.value = withDelay(180, withTiming(1, { duration: LAMA_SEMPROT - 200, easing: Easing.linear }));
      // tumpukan bergoyang sebentar setelah selesai
      goyah.value = withDelay(
        LAMA_SEMPROT,
        withSequence(
          withTiming(1, { duration: 110 }),
          withTiming(-0.7, { duration: 150 }),
          withTiming(0.35, { duration: 140 }),
          withTiming(0, { duration: 130 }),
        ),
      );
    } else {
      tampak.value = withTiming(0, { duration: 160 });
      tabung.value = withTiming(0, { duration: 160 });
    }
  }, [aktif, semprot, tampak, tabung, goyah]);

  const badan = useAnimatedStyle(() => ({
    transform: [{ translateY: sv.puncak.value - 50 }, { scale: setengah(sv.puncak.value) / 80 }],
  }));
  const alat = useAnimatedStyle(() => {
    const p = semprot.value;
    const x = Math.sin(p * Math.PI * 7) * 56 * (1 - p);
    return {
      opacity: Math.min(1, tabung.value * 2),
      transform: [
        { translateX: 100 + x - 22 },
        { translateY: sv.puncak.value - 4 - p * 52 - 92 - (1 - tabung.value) * 60 },
        { rotate: `${x * 0.16}deg` },
      ],
    };
  });
  const pancar = useAnimatedStyle(() => ({
    opacity: semprot.value > 0.02 && semprot.value < 0.97 ? 1 : 0,
    transform: [{ scaleY: 1 + Math.sin(semprot.value * 90) * 0.25 }],
  }));

  return (
    <>
      <Animated.View pointerEvents="none" style={[s.krim, badan]}>
        {TINGKAT.map((_, i) => (
          <Tingkat key={i} i={i} semprot={semprot} tampak={tampak} goyah={goyah} />
        ))}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[s.alat, alat]}>
        <Animated.View style={[s.pancar, pancar]} />
        <Svg width={44} height={92}>
          <Rect x={5} y={0} width={34} height={60} rx={9} fill="#E4574C" />
          <Rect x={5} y={18} width={34} height={22} fill="#FFF8EB" />
          <Rect x={9} y={4} width={5} height={52} rx={2.5} fill="#FFFFFF" opacity={0.45} />
          <Rect x={11} y={58} width={22} height={10} rx={3} fill="#C3CAD1" />
          <Path d="M15 68 L29 68 L26 90 L22 84 L18 90 Z" fill="#9FA9B2" />
        </Svg>
      </Animated.View>
    </>
  );
}

// Selama sesuatu sedang ditaruh (krim disemprot, es krim jatuh), hiasan lain menunggu
// supaya tidak menempel di udara.
export function useJeda(ada: boolean, lama: number) {
  const [menunggu, setMenunggu] = useState(false);
  useEffect(() => {
    if (!ada) {
      setMenunggu(false);
      return;
    }
    setMenunggu(true);
    const t = setTimeout(() => setMenunggu(false), lama);
    return () => clearTimeout(t);
  }, [ada, lama]);
  return menunggu;
}

// Uap minuman panas naik dari bibir gelas.
function Asap({ i, sv }: { i: number; sv: Sv }) {
  const style = useAnimatedStyle(() => {
    const t = (sv.fase.value * 0.12 + i * 0.33) % 1;
    return {
      opacity: sv.uap.value * Math.sin(t * Math.PI) * 0.8 * (1 - Math.min(1, sv.tutup.value)),
      transform: [{ translateY: -t * 30 }, { translateX: Math.sin(sv.fase.value * 0.6 + i * 2) * 5 }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[s.asap, { left: 52 + i * 38 }, style]}>
      <Svg width={22} height={44}>
        <Path d="M11 42 C1 32 21 24 11 14 C6 9 9 4 12 2" stroke="#BDB4A6" strokeWidth={4} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

export function Uap({ sv }: { sv: Sv }) {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <Asap key={i} i={i} sv={sv} />
      ))}
    </>
  );
}

// Tutup kubah turun menutup gelas sebelum dikirim ke keranjang.
export function Tutup({ sv }: { sv: Sv }) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, sv.tutup.value * 3),
    transform: [{ translateY: (1 - sv.tutup.value) * -90 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[s.tutup, style]}>
      <Svg width={200} height={76}>
        <Path d="M18 62 Q22 12 100 10 Q178 12 182 62 Z" fill="#FFFFFF" fillOpacity={0.5} stroke="#AEB8C1" strokeWidth={2} />
        <Path d="M38 50 Q46 26 82 20" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" />
        <Rect x={8} y={60} width={184} height={13} rx={6} fill="#2F7D32" />
        <Ellipse cx={95} cy={13} rx={10} ry={3.4} fill="#8F9AA4" />
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  boba: { position: 'absolute', left: 93, top: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: '#2B1A14', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.28)' },
  krim: { position: 'absolute', left: 20, top: 0, width: 160, height: 62, transformOrigin: 'center bottom' },
  tingkat: { position: 'absolute', transformOrigin: 'center bottom' },
  alat: { position: 'absolute', left: 0, top: 0, width: 44, height: 92 },
  pancar: { position: 'absolute', left: 18, top: 86, width: 8, height: 16, borderRadius: 4, backgroundColor: '#FFF8EB', borderWidth: 1, borderColor: '#E6CFA6' },
  tutup: { position: 'absolute', left: 0, top: -46, width: 200, height: 76 },
  asap: { position: 'absolute', top: -24, width: 22, height: 44 },
});
