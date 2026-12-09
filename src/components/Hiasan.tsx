// Topping beserta animasinya: saus, kakao, es krim, oreo, marshmallow, jelly, dan cincau.
// Koordinatnya sama dengan gelas di Gelas.tsx (lebar 200, titik tengah x = 100).
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { DASAR } from '../screens/kopi/useGelas';
import { setengah, useMasuk, type Sv } from './Topping';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const JATUH = Easing.in(Easing.quad);
const KELUAR = Easing.out(Easing.quad);
const MUNCUL = Easing.out(Easing.back(1.8));

// Apa yang sudah ada di atas minuman; menentukan tempat mendaratnya topping lain.
export type Alas = { krim: boolean; eskrim: boolean };

const JARI_ES = 30;
const pusatEs = (puncak: number, krim: boolean) => {
  'worklet';
  return puncak - (krim ? 50 : 8);
};

// Ketinggian permukaan paling atas pada posisi x: scoop es krim, kubah krim, atau minuman.
function tinggiAlas(x: number, puncak: number, alas: Alas) {
  'worklet';
  const d = Math.abs(x - 100);
  if (alas.eskrim && d < JARI_ES) return pusatEs(puncak, alas.krim) - Math.sqrt(JARI_ES * JARI_ES - d * d);
  if (alas.krim) return Math.min(puncak, puncak - 46 + d * 0.62);
  return puncak;
}

// setengah lebar daerah yang kena topping
function lebarAlas(puncak: number, alas: Alas) {
  'worklet';
  if (alas.krim) return 46;
  if (alas.eskrim) return 30;
  return setengah(puncak) - 14;
}

// ---------- es krim ----------
export const SCOOP = {
  eskrim: { isi: '#FFF0C9', garis: '#E0C285', bintik: '#8A5A2B' },
  escoklat: { isi: '#8A5438', garis: '#5F3520', bintik: '#3E1E0E' },
  esstroberi: { isi: '#F8B4C1', garis: '#DE7F92', bintik: '#B8334F' },
};

export function EsKrim({ jenis, aktif, krim, geser, sv }: { jenis: keyof typeof SCOOP; aktif: boolean; krim: boolean; geser: number; sv: Sv }) {
  const { isi, garis, bintik } = SCOOP[jenis];
  const { jalan, tampak } = useMasuk(aktif, 0, 520, JATUH);
  const penyet = useSharedValue(0);
  useEffect(() => {
    if (!aktif) return;
    // memipih saat mendarat lalu membal
    penyet.value = withDelay(
      520,
      withSequence(withTiming(1, { duration: 100 }), withTiming(-0.6, { duration: 130 }), withTiming(0.2, { duration: 120 }), withTiming(0, { duration: 110 })),
    );
  }, [aktif, penyet]);
  const style = useAnimatedStyle(() => ({
    opacity: tampak.value * Math.min(1, jalan.value * 4),
    transform: [
      { translateX: geser },
      { translateY: pusatEs(sv.puncak.value, krim) - 36 - (1 - jalan.value) * 220 },
      { scaleX: 1 + penyet.value * 0.18 },
      { scaleY: 1 - penyet.value * 0.2 },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[s.esKrim, style]}>
      <Svg width={76} height={60}>
        <Path d="M6 40 Q2 6 38 6 Q74 6 70 40 Q75 49 64 48 Q60 57 52 49 Q46 56 38 50 Q30 58 23 49 Q15 56 11 47 Q1 49 6 40 Z" fill={isi} stroke={garis} strokeWidth={1.6} strokeLinejoin="round" />
        <Path d="M16 30 Q18 15 32 12" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={5} fill="none" strokeLinecap="round" />
        <Path d="M20 38 Q38 30 58 37" stroke={garis} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Circle cx={50} cy={22} r={2} fill={bintik} />
        <Circle cx={42} cy={32} r={1.6} fill={bintik} />
        <Circle cx={58} cy={31} r={1.4} fill={bintik} />
      </Svg>
    </Animated.View>
  );
}

// ---------- saus ----------
export const SAUS = {
  karamel: { warna: '#C77F2A', kilap: '#F6C877', arah: 1, naik: 0, tetes: [-1, -0.36, 0.5, 1], label: '#FFF3DC' },
  saus: { warna: '#4A2210', kilap: '#9A6040', arah: -1, naik: 5, tetes: [-0.72, 0.06, 0.76, -0.5], label: '#F4E3D6' },
  sausstroberi: { warna: '#D8344F', kilap: '#FF9DAC', arah: 1, naik: -6, tetes: [-0.86, -0.18, 0.32, 0.88], label: '#FFE9EC' },
  sausmatcha: { warna: '#5F8F36', kilap: '#B6DB8A', arah: -1, naik: 10, tetes: [-0.58, 0.22, 0.64, -0.92], label: '#EDF6DF' },
  sausmangga: { warna: '#F2A410', kilap: '#FFDD7A', arah: 1, naik: -10, tetes: [-0.24, 0.4, 0.94, -0.64], label: '#FFF5D6' },
};
const PANJANG_TETES = [1, 0.55, 0.8, 0.45];

// titik ke-p (0..1) pada garis zig-zag saus
function titikSaus(p: number, puncak: number, alas: Alas, arah: number, naik: number) {
  'worklet';
  const lebar = lebarAlas(puncak, alas);
  const ruas = Math.min(7.999, p * 8);
  const n = Math.floor(ruas);
  const f = ruas - n;
  const diTumpukan = alas.krim || alas.eskrim;
  const titik = (i: number) => {
    const x = 100 + arah * (-lebar + (lebar * 2 * i) / 8);
    const goyang = i === 0 ? 0 : i % 2 ? -7 : 6;
    return [x, tinggiAlas(x, puncak, alas) + (diTumpukan ? 10 : 0) + goyang - naik];
  };
  const a = titik(n);
  const b = titik(n + 1);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

// Botol saus dipencet sambil bergerak zig-zag; garisnya mengikuti moncong, lalu meleleh di dinding.
export function Saus({ jenis, aktif, alas, sv }: { jenis: keyof typeof SAUS; aktif: boolean; alas: Alas; sv: Sv }) {
  const { warna, kilap, arah, naik, tetes: posisi, label } = SAUS[jenis];
  const gambar = useSharedValue(0);
  const leleh = useSharedValue(0);
  const tampak = useSharedValue(0);
  const botol = useSharedValue(0);
  useEffect(() => {
    if (aktif) {
      tampak.value = 1;
      gambar.value = 0;
      leleh.value = 0;
      botol.value = withSequence(withTiming(1, { duration: 240, easing: KELUAR }), withDelay(1050, withTiming(0, { duration: 240, easing: JATUH })));
      gambar.value = withDelay(240, withTiming(1, { duration: 1050, easing: Easing.linear }));
      leleh.value = withDelay(1000, withTiming(1, { duration: 1100, easing: KELUAR }));
    } else {
      tampak.value = withTiming(0, { duration: 160 });
      botol.value = withTiming(0, { duration: 160 });
    }
  }, [aktif, gambar, leleh, tampak, botol]);

  const garis = useAnimatedProps(() => {
    const top = sv.puncak.value;
    let d = '';
    let panjang = 0;
    let lalu = [0, 0];
    for (let i = 0; i <= 8; i++) {
      const t = titikSaus(i / 8, top, alas, arah, naik);
      d += (i === 0 ? 'M ' : ' L ') + t[0] + ' ' + t[1];
      if (i > 0) panjang += Math.hypot(t[0] - lalu[0], t[1] - lalu[1]);
      lalu = t;
    }
    return { d, strokeDashoffset: 500 - panjang * gambar.value, opacity: tampak.value * Math.min(1, gambar.value * 8) };
  });
  const alir = useAnimatedProps(() => {
    const top = sv.puncak.value;
    const h = setengah(top) - 6;
    const maks = Math.max(0, Math.min(52, DASAR - top - 14)) * leleh.value;
    let d = '';
    posisi.forEach((x, i) => (d += `M ${100 + h * x} ${top} l 0 ${maks * PANJANG_TETES[i]} `));
    return { d, opacity: tampak.value * Math.min(1, leleh.value * 5) };
  });
  // bulatan di ujung tiap tetesan
  const ujung = useAnimatedProps(() => {
    const top = sv.puncak.value;
    const h = setengah(top) - 6;
    const maks = Math.max(0, Math.min(52, DASAR - top - 14)) * leleh.value;
    let d = '';
    posisi.forEach((x, i) => (d += `M ${100 + h * x} ${top + maks * PANJANG_TETES[i]} l 0 0.1 `));
    return { d, opacity: tampak.value * Math.min(1, leleh.value * 3) };
  });

  const alat = useAnimatedStyle(() => {
    const t = titikSaus(gambar.value, sv.puncak.value, alas, arah, naik);
    return {
      opacity: Math.min(1, botol.value * 2),
      transform: [
        { translateX: t[0] - 18 },
        { translateY: t[1] - 98 - (1 - botol.value) * 60 },
        { rotate: `${-arah * 14}deg` },
        // botol "dipencet" berirama
        { scaleX: 1 - Math.abs(Math.sin(gambar.value * 22)) * 0.1 },
      ],
    };
  });
  const aliran = useAnimatedStyle(() => ({ opacity: gambar.value > 0.01 && gambar.value < 0.99 ? 1 : 0 }));

  return (
    <>
      <Svg width={200} height={300} style={[StyleSheet.absoluteFill, { overflow: 'visible' }]} pointerEvents="none">
        <AnimatedPath animatedProps={alir} stroke={warna} strokeWidth={4.5} strokeLinecap="round" fill="none" />
        <AnimatedPath animatedProps={ujung} stroke={warna} strokeWidth={8} strokeLinecap="round" fill="none" />
        <AnimatedPath animatedProps={garis} stroke={warna} strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[500, 500]} fill="none" />
        <AnimatedPath animatedProps={garis} stroke={kilap} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[500, 500]} fill="none" />
      </Svg>
      <Animated.View pointerEvents="none" style={[s.botol, alat]}>
        <Animated.View style={[s.kucur, { backgroundColor: warna }, aliran]} />
        <Svg width={36} height={86}>
          <Rect x={2} y={0} width={32} height={58} rx={11} fill={warna} />
          <Rect x={2} y={16} width={32} height={24} fill={label} />
          <Circle cx={18} cy={28} r={6} fill={warna} />
          <Rect x={7} y={4} width={4} height={48} rx={2} fill="#FFFFFF" opacity={0.35} />
          <Path d="M8 58 L28 58 L22 70 L14 70 Z" fill={warna} />
          <Path d="M14 70 L22 70 L19.5 86 L16.5 86 Z" fill="#E4574C" />
        </Svg>
      </Animated.View>
    </>
  );
}

// ---------- kakao ----------
const LAMA_AYAK = 1300;
const ayunan = (p: number) => {
  'worklet';
  return Math.sin(p * Math.PI * 8) * 36;
};

export const BUBUK = {
  bubuk: { butir: '#6F3F1F', wadah: '#7A4424', lubang: '#5A301C' },
  kayumanis: { butir: '#B4652C', wadah: '#C27434', lubang: '#8A4A1C' },
  bubukmatcha: { butir: '#6E9438', wadah: '#84AA48', lubang: '#4C6A24' },
};

function Butir({ i, aktif, alas, warna, sv }: { i: number; aktif: boolean; alas: Alas; warna: string; sv: Sv }) {
  const lahir = (i * 31) % 1000;
  const { jalan, tampak } = useMasuk(aktif, 220 + lahir, 430, JATUH);
  const ukuran = 3 + (i % 3);
  const style = useAnimatedStyle(() => {
    const top = sv.puncak.value;
    const sebar = ((i * 37) % 100) / 100 - 0.5;
    const x = 100 + sebar * 2 * lebarAlas(top, alas);
    const y = tinggiAlas(x, top, alas) + (alas.krim || alas.eskrim ? 2 + ((i * 7) % 11) : -3 + ((i * 5) % 7));
    // lahir dari saringan pada posisinya saat itu, lalu menyebar sambil jatuh
    const asal = 100 + ayunan(lahir / LAMA_AYAK);
    const j = jalan.value;
    return {
      opacity: tampak.value * Math.min(1, j * 8),
      transform: [
        { translateX: asal + (x - asal) * j },
        { translateY: top - 78 + (y - (top - 78)) * j },
        { rotate: `${i * 47 + j * 220}deg` },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[s.butir, { width: ukuran, height: ukuran * 0.8, backgroundColor: warna }, style]} />;
}

// Saringan diayun di atas gelas dan butiran kakao berjatuhan darinya.
export function Taburbubuk({ jenis, aktif, alas, sv }: { jenis: keyof typeof BUBUK; aktif: boolean; alas: Alas; sv: Sv }) {
  const { butir, wadah, lubang } = BUBUK[jenis];
  const ayak = useSharedValue(0);
  const alatMasuk = useSharedValue(0);
  useEffect(() => {
    if (aktif) {
      ayak.value = 0;
      ayak.value = withDelay(220, withTiming(1, { duration: LAMA_AYAK, easing: Easing.linear }));
      alatMasuk.value = withSequence(withTiming(1, { duration: 220, easing: KELUAR }), withDelay(LAMA_AYAK - 100, withTiming(0, { duration: 260, easing: JATUH })));
    } else {
      alatMasuk.value = withTiming(0, { duration: 160 });
    }
  }, [aktif, ayak, alatMasuk]);
  const alat = useAnimatedStyle(() => {
    const x = ayunan(ayak.value);
    return {
      opacity: Math.min(1, alatMasuk.value * 2),
      transform: [
        { translateX: 100 + x - 22 },
        { translateY: sv.puncak.value - 78 - 56 - (1 - alatMasuk.value) * 60 },
        { rotate: `${x * 0.45}deg` },
      ],
    };
  });
  return (
    <>
      {Array.from({ length: 36 }, (_, i) => (
        <Butir key={i} i={i} aktif={aktif} alas={alas} warna={butir} sv={sv} />
      ))}
      <Animated.View pointerEvents="none" style={[s.saringan, alat]}>
        <Svg width={44} height={58}>
          <Rect x={6} y={0} width={32} height={44} rx={7} fill="#C3CAD1" />
          <Rect x={6} y={10} width={32} height={22} fill={wadah} />
          <Rect x={10} y={3} width={4} height={38} rx={2} fill="#FFFFFF" opacity={0.5} />
          <Rect x={2} y={43} width={40} height={11} rx={4} fill="#9FA9B2" />
          {[10, 18, 26, 34].map((x) => (
            <Circle key={x} cx={x} cy={52} r={1.6} fill={lubang} />
          ))}
        </Svg>
      </Animated.View>
    </>
  );
}

// ---------- oreo ----------
function Biskuit({ ukuran }: { ukuran: number }) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 30 30">
      <Circle cx={15} cy={15} r={14} fill="#2A2224" />
      <Circle cx={15} cy={15} r={10} fill="none" stroke="#5A4C50" strokeWidth={1.6} strokeDasharray={[3, 3]} />
      <Rect x={1} y={13} width={28} height={4} rx={2} fill="#F7F0E2" />
    </Svg>
  );
}

function Remah({ i, aktif, alas, sv }: { i: number; aktif: boolean; alas: Alas; sv: Sv }) {
  const { jalan, tampak } = useMasuk(aktif, 430, 420, KELUAR);
  const style = useAnimatedStyle(() => {
    const top = sv.puncak.value;
    const sebar = (((i * 53) % 100) / 100 - 0.5) * 2;
    const x = 100 + sebar * lebarAlas(top, alas);
    const y = tinggiAlas(x, top, alas) - 3 + ((i * 3) % 6);
    const j = jalan.value;
    const awal = tinggiAlas(100, top, alas) - 6;
    return {
      opacity: tampak.value * Math.min(1, j * 8),
      transform: [
        { translateX: 100 + (x - 100) * j },
        { translateY: awal + (y - awal) * j - Math.sin(j * Math.PI) * (18 + (i % 4) * 7) },
        { rotate: `${i * 71 + j * 260}deg` },
      ],
    };
  });
  const u = 4 + (i % 3) * 2;
  return <Animated.View pointerEvents="none" style={[s.remah, { width: u, height: u, backgroundColor: i % 4 === 0 ? '#F7F0E2' : '#2A2224' }, style]} />;
}

// Satu keping jatuh, pecah jadi remah, lalu satu keping ditancapkan miring.
export function Oreo({ aktif, alas, sv }: { aktif: boolean; alas: Alas; sv: Sv }) {
  const jatuh = useMasuk(aktif, 0, 430, JATUH);
  const tancap = useMasuk(aktif, 620, 340, MUNCUL);
  const keping = useAnimatedStyle(() => {
    const j = jatuh.jalan.value;
    return {
      opacity: j >= 0.99 ? 0 : jatuh.tampak.value * Math.min(1, j * 5),
      transform: [{ translateX: 100 - 17 }, { translateY: tinggiAlas(100, sv.puncak.value, alas) - 24 - (1 - j) * 170 }, { rotate: `${j * 340}deg` }],
    };
  });
  const hias = useAnimatedStyle(() => ({
    opacity: tancap.tampak.value * Math.min(1, tancap.jalan.value * 4),
    transform: [
      { translateX: 100 + 14 },
      { translateY: tinggiAlas(126, sv.puncak.value, alas) - 22 },
      { rotate: '24deg' },
      { scale: tancap.jalan.value },
    ],
  }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[s.pojok, keping]}>
        <Biskuit ukuran={34} />
      </Animated.View>
      {Array.from({ length: 18 }, (_, i) => (
        <Remah key={i} i={i} aktif={aktif} alas={alas} sv={sv} />
      ))}
      <Animated.View pointerEvents="none" style={[s.pojok, hias]}>
        <Biskuit ukuran={30} />
      </Animated.View>
    </>
  );
}

// ---------- taburan ----------
const POSISI_TABUR = [-0.85, -0.52, -0.2, 0.12, 0.44, 0.78, -0.66, 0.3, -0.04];

export const TABUR = {
  mallow: { w: 16, h: 14, r: 5, warna: ['#FFFDF8', '#FFC4D0'], tepi: '#EBCBD0' },
  meses: { w: 11, h: 4, r: 2, warna: ['#7A4A9E', '#E8553F', '#F2C53D', '#3E9B52', '#3C7FC0'], tepi: 'transparent' },
  chips: { w: 9, h: 9, r: 4, warna: ['#53301C', '#6B4028'], tepi: 'transparent' },
  kacang: { w: 12, h: 8, r: 4, warna: ['#C99552', '#B67F3E'], tepi: '#8F602C' },
  keju: { w: 17, h: 4, r: 2, warna: ['#F7CF3E', '#FFE077'], tepi: '#D9A91E' },
  irisalmond: { w: 14, h: 8, r: 4, warna: ['#F4E0B8', '#E9CE9C'], tepi: '#A9733C' },
  regal: { w: 11, h: 10, r: 2, warna: ['#D6A25A', '#E6BC7C'], tepi: '#A97634' },
};

function Keping({ i, jenis, urutan, aktif, alas, sv }: { i: number; jenis: keyof typeof TABUR; urutan: number; aktif: boolean; alas: Alas; sv: Sv }) {
  const t = TABUR[jenis];
  const { jalan, tampak } = useMasuk(aktif, i * 90, 620, Easing.bounce);
  // taburan berbeda digeser sedikit supaya tidak saling menutupi persis
  const posisi = Math.max(-0.92, Math.min(0.92, POSISI_TABUR[i] + ((urutan % 3) - 1) * 0.1));
  const style = useAnimatedStyle(() => {
    const top = sv.puncak.value;
    const x = 100 + posisi * lebarAlas(top, alas);
    const y = tinggiAlas(x, top, alas) - 5 - (i > 5 ? 7 : 0) - (urutan % 4) * 2;
    return {
      opacity: tampak.value * Math.min(1, jalan.value * 5),
      transform: [{ translateX: x - t.w / 2 }, { translateY: y - (1 - jalan.value) * 150 }, { rotate: `${((i * 67 + urutan * 31) % 90) - 45}deg` }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[s.keping, { width: t.w, height: t.h, borderRadius: t.r, borderColor: t.tepi, backgroundColor: t.warna[i % t.warna.length] }, style]}
    />
  );
}

export function Taburan({ jenis, urutan, aktif, alas, sv }: { jenis: keyof typeof TABUR; urutan: number; aktif: boolean; alas: Alas; sv: Sv }) {
  return (
    <>
      {POSISI_TABUR.map((_, i) => (
        <Keping key={i} i={i} jenis={jenis} urutan={urutan} aktif={aktif} alas={alas} sv={sv} />
      ))}
    </>
  );
}

// ---------- hiasan satuan ----------
// x = posisi di gelas; `bibir` menempel di tepi gelas, bukan di permukaan minuman
export const SATUAN = {
  wafer: { w: 16, h: 92, x: 72, turun: 70, miring: -20, bibir: false },
  ceri: { w: 26, h: 32, x: 100, turun: 24, miring: 8, bibir: false },
  buahstroberi: { w: 28, h: 30, x: 70, turun: 22, miring: -18, bibir: false },
  daunmint: { w: 34, h: 24, x: 128, turun: 18, miring: 10, bibir: false },
  buahlemon: { w: 40, h: 40, x: 174, turun: 0, miring: 14, bibir: true },
};

function GambarSatuan({ jenis }: { jenis: keyof typeof SATUAN }) {
  if (jenis === 'wafer') {
    return (
      <Svg width={16} height={92}>
        <Rect x={1} y={1} width={14} height={90} rx={6} fill="#D79B50" stroke="#9C6527" strokeWidth={1.5} />
        {[10, 26, 42, 58, 74].map((y) => (
          <Path key={y} d={`M2 ${y + 9} L14 ${y}`} stroke="#7A4424" strokeWidth={4} />
        ))}
      </Svg>
    );
  }
  if (jenis === 'ceri') {
    return (
      <Svg width={26} height={32}>
        <Path d="M13 16 Q14 4 22 2" stroke="#4F7A2C" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Circle cx={12} cy={21} r={10} fill="#C71F37" />
        <Circle cx={8.5} cy={17.5} r={3} fill="#FFFFFF" opacity={0.65} />
      </Svg>
    );
  }
  if (jenis === 'buahstroberi') {
    return (
      <Svg width={28} height={30}>
        <Path d="M14 29 Q0 18 3 9 Q8 4 14 9 Q20 4 25 9 Q28 18 14 29 Z" fill="#E63946" />
        <Path d="M6 8 L11 3 L14 8 L17 3 L22 8 L14 11 Z" fill="#3E9B52" />
        {[[9, 15], [18, 15], [13, 20], [14, 13]].map(([x, y]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={1} fill="#FFE9A8" />
        ))}
      </Svg>
    );
  }
  if (jenis === 'daunmint') {
    return (
      <Svg width={34} height={24}>
        <Path d="M17 22 Q0 20 2 6 Q16 4 17 22 Z" fill="#3E9B52" />
        <Path d="M17 22 Q16 2 32 2 Q34 18 17 22 Z" fill="#55B368" />
        <Path d="M17 22 Q10 15 5 9 M17 22 Q22 13 29 6" stroke="#2C7A3E" strokeWidth={1.2} fill="none" />
      </Svg>
    );
  }
  return (
    <Svg width={40} height={40}>
      <Circle cx={20} cy={20} r={19} fill="#F2CF2E" />
      <Circle cx={20} cy={20} r={16} fill="#FFF3A8" />
      <Path d="M20 5 L20 35 M5 20 L35 20 M9.5 9.5 L30.5 30.5 M30.5 9.5 L9.5 30.5" stroke="#F2CF2E" strokeWidth={2} />
      <Circle cx={20} cy={20} r={3} fill="#FFFDE6" />
    </Svg>
  );
}

export function Satuan({ jenis, aktif, alas, sv }: { jenis: keyof typeof SATUAN; aktif: boolean; alas: Alas; sv: Sv }) {
  const t = SATUAN[jenis];
  const { jalan, tampak } = useMasuk(aktif, 80, 640, Easing.bounce);
  const style = useAnimatedStyle(() => {
    const dasar = t.bibir ? 20 : tinggiAlas(t.x, sv.puncak.value, alas);
    return {
      opacity: tampak.value * Math.min(1, jalan.value * 5),
      transform: [
        { translateX: t.x - t.w / 2 },
        { translateY: dasar - (t.bibir ? t.h / 2 : t.turun) - (1 - jalan.value) * 170 },
        { rotate: `${t.miring + (1 - jalan.value) * 90}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[s.pojok, style]}>
      <GambarSatuan jenis={jenis} />
    </Animated.View>
  );
}

// ---------- isi di dalam gelas ----------
const POSISI_KUBUS = [
  [-33, 0], [-16, 2], [1, -1], [18, 2], [34, 0], [-24, -13], [-7, -14], [10, -12], [27, -14],
];
export const DALAM_GELAS = {
  jelly: { ukuran: 14, r: 3.5, warna: ['rgba(247,169,59,0.9)', 'rgba(232,85,109,0.88)', 'rgba(108,195,106,0.88)'] },
  cincau: { ukuran: 14, r: 3.5, warna: ['rgba(28,42,28,0.94)', 'rgba(38,52,34,0.92)', 'rgba(20,32,22,0.95)'] },
  nata: { ukuran: 13, r: 3, warna: ['rgba(255,255,255,0.85)', 'rgba(233,245,224,0.88)'] },
  popping: { ukuran: 12, r: 6, warna: ['#FF6F59', '#FFC23C', '#B25DD3', '#47B7E0'] },
  pudding: { ukuran: 16, r: 5, warna: ['#FFD45C', '#FFC93C'] },
  kopijelly: { ukuran: 13, r: 3, warna: ['rgba(90,51,32,0.92)', 'rgba(120,72,42,0.9)'] },
  aloe: { ukuran: 12, r: 3, warna: ['rgba(201,230,174,0.9)', 'rgba(228,244,208,0.9)'] },
};

function Kubus({ i, jenis, aktif, angkat, sv }: { i: number; jenis: keyof typeof DALAM_GELAS; aktif: boolean; angkat: number; sv: Sv }) {
  const t = DALAM_GELAS[jenis];
  // pantulan tidak pernah melewati titik akhir, jadi tidak menembus dasar gelas
  const { jalan, tampak } = useMasuk(aktif, i * 70, 640, Easing.bounce);
  const [x, y] = POSISI_KUBUS[i];
  const style = useAnimatedStyle(() => {
    const ap = sv.kocok.value;
    const a = sv.putar.value + i * 1.1;
    return {
      opacity: tampak.value * Math.min(1, jalan.value * 4),
      transform: [
        { translateX: x * (1 - ap * 0.4) + Math.cos(a) * 22 * ap },
        { translateY: DASAR - 17 - angkat + y - (1 - jalan.value) * 300 - Math.abs(Math.sin(a)) * 38 * ap },
        { rotate: `${((i * 41) % 40) - 20 + Math.sin(sv.fase.value * 0.8 + i) * 5 + ap * Math.sin(a) * 60}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[s.kubus, { width: t.ukuran, height: t.ukuran, borderRadius: t.r, backgroundColor: t.warna[i % t.warna.length] }, style]}>
      <View style={s.kubusKilap} />
    </Animated.View>
  );
}

export function LapisanKubus({ jenis, aktif, angkat, sv }: { jenis: keyof typeof DALAM_GELAS; aktif: boolean; angkat: number; sv: Sv }) {
  return (
    <>
      {POSISI_KUBUS.map((_, i) => (
        <Kubus key={i} i={i} jenis={jenis} aktif={aktif} angkat={angkat} sv={sv} />
      ))}
    </>
  );
}

// Gambar topping baru dibuat saat pertama dipilih, supaya puluhan topping tidak membebani HP.
export function SekaliDipakai({ aktif, children }: { aktif: boolean; children: ReactNode }) {
  const [pernah, setPernah] = useState(aktif);
  if (aktif && !pernah) setPernah(true);
  return pernah ? children : null;
}

const s = StyleSheet.create({
  esKrim: { position: 'absolute', left: 62, top: 0, width: 76, height: 60, transformOrigin: 'center bottom' },
  botol: { position: 'absolute', left: 0, top: 0, width: 36, height: 86, transformOrigin: 'center bottom' },
  kucur: { position: 'absolute', left: 15.5, top: 84, width: 5, height: 14, borderRadius: 3 },
  saringan: { position: 'absolute', left: 0, top: 0, width: 44, height: 58 },
  butir: { position: 'absolute', left: 0, top: 0, borderRadius: 1.5 },
  pojok: { position: 'absolute', left: 0, top: 0 },
  remah: { position: 'absolute', left: 0, top: 0, borderRadius: 2 },
  keping: { position: 'absolute', left: 0, top: 0, borderWidth: 1 },
  kubus: { position: 'absolute', left: 93, top: 0 },
  kubusKilap: { position: 'absolute', left: 2.5, top: 2.5, width: 5, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.55)' },
});
