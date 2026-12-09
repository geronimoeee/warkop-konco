import { Fragment, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Polygon, Rect, Stop, Ellipse } from 'react-native-svg';
import { LAPISAN, cariBahan, terangkan, type BahanId } from '../data';
import { DASAR, ES_NAIK, type Gelas as GelasState, type Penuang } from '../screens/kopi/useGelas';
import { Kilau, Riak, Sendok } from './Efek';
import {
  BUBUK, DALAM_GELAS, EsKrim, LapisanKubus, Oreo, SATUAN, SAUS, SCOOP, SekaliDipakai, Satuan,
  Saus, TABUR, Taburan, Taburbubuk,
} from './Hiasan';
import { Krim, LAMA_SEMPROT, LapisanBoba, Tutup, Uap, useJeda } from './Topping';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export const GELAS_W = 200;
export const GELAS_H = 300;
const STAGE_W = 320;
const STAGE_H = 360;
const GX = (STAGE_W - GELAS_W) / 2;
const GY = 52;

const BADAN = 'M14 20 L186 20 L158 281 Q157 292 146 292 L54 292 Q43 292 42 281 Z';
const DALAM = 'M19 22 L181 22 L154 283 Q153 288 146 288 L54 288 Q47 288 46 283 Z';

const WARNA_LAPISAN = LAPISAN.map((id) => cariBahan(id).warna);

function permukaan(y: number, fase: number, amp: number, off: number, tilt: number, cekung = 0) {
  'worklet';
  let d = `M 0 ${y}`;
  for (let x = 0; x <= 200; x += 8) {
    d += ` L ${x} ${y + Math.sin(x / 22 + fase + off) * amp + ((x - 100) / 100) * tilt + cekung * Math.exp(-((x - 100) * (x - 100)) / 1800)}`;
  }
  return d + ' L 200 300 L 0 300 Z';
}

type Sv = GelasState['sv'];

function Lapisan({ k, sv }: { k: number; sv: Sv }) {
  const props = useAnimatedProps(() => {
    const l = sv.isi.value;
    let cum = 0;
    let total = 0;
    for (let j = 0; j < l.length; j++) {
      total += l[j];
      if (j <= k) cum += l[j];
    }
    const naik = sv.es.value * ES_NAIK * Math.min(1, total / 20);
    const tebal = l[k];
    // lapisan kosong tidak digambar supaya warnanya tidak mengintip di sela gelombang
    if (tebal < 0.5) return { d: 'M 0 300 Z', strokeOpacity: 0 };
    const y = DASAR - cum - naik;
    const amp = (1.8 + sv.goyang.value * 6) * Math.min(1, tebal / 8);
    return {
      d: permukaan(y, sv.fase.value + k * 0.9, amp, k, Math.sin(sv.putar.value) * sv.kocok.value * 10 * Math.min(1, tebal / 8), sv.kocok.value * 18 * Math.min(1, tebal / 20)),
      strokeOpacity: 0.28 * Math.min(1, tebal / 10),
    };
  });
  return (
    <AnimatedPath
      animatedProps={props}
      fill={WARNA_LAPISAN[k]}
      stroke={WARNA_LAPISAN[k]}
      strokeWidth={14}
      strokeLinejoin="round"
    />
  );
}

// Lapisan campuran: satu permukaan berwarna rata-rata, makin tampak saat diaduk.
function Campuran({ sv, warna }: { sv: Sv; warna: string }) {
  const props = useAnimatedProps(() => ({ d: permukaan(sv.puncak.value, sv.fase.value + 0.9, 1.8 + sv.goyang.value * 6, 1, Math.sin(sv.putar.value) * sv.kocok.value * 10, sv.kocok.value * 18) }));
  // garis tepi yang lebih terang menjadi buih tipis di permukaan
  return <AnimatedPath animatedProps={props} fill={warna} stroke={terangkan(warna)} strokeWidth={13} strokeLinejoin="round" />;
}

function BatuEs({ i, aktif, sv }: { i: number; aktif: boolean; sv: Sv }) {
  const UKURAN = 31;
  const POS = [
    { x: -40, y: 6, r: -12 },
    { x: -4, y: 10, r: 9 },
    { x: 32, y: 4, r: -5 },
    { x: -22, y: -22, r: 16 },
  ][i];
  const jatuh = useSharedValue(0);
  useEffect(() => {
    if (aktif) {
      jatuh.value = withDelay(120 + i * 110, withSpring(1, { damping: 7, stiffness: 85, mass: 0.9 }));
    } else {
      jatuh.value = withTiming(0, { duration: 260 });
    }
  }, [aktif, i, jatuh]);

  const style = useAnimatedStyle(() => {
    const total = sv.isi.value.reduce((s, v) => s + v, 0);
    const naik = sv.es.value * ES_NAIK * Math.min(1, total / 20);
    const permukaanY = Math.min(DASAR - total - naik, DASAR - 6);
    const t = sv.fase.value;
    const ap = sv.kocok.value;
    const ang = sv.putar.value + i * 1.7;
    const dx = POS.x + Math.sin(t * 0.8 + i * 2) * 2.5 + Math.cos(ang) * 22 * ap;
    const dy =
      permukaanY - UKURAN * 0.55 + POS.y + Math.sin(t + i * 1.3) * 2 + Math.sin(ang) * 6 * ap;
    return {
      opacity: Math.min(1, jatuh.value * 3),
      transform: [
        { translateX: dx },
        { translateY: dy + (1 - jatuh.value) * -330 },
        { rotate: `${POS.r + Math.sin(t + i) * 4 + ap * Math.sin(ang) * 25}deg` },
      ],
    };
  });

  return (
    <Animated.View style={[styles.batu, { left: GELAS_W / 2 - UKURAN / 2, width: UKURAN, height: UKURAN }, style]}>
      <View style={styles.batuKilap} />
    </Animated.View>
  );
}

function Sedotan({ sv }: { sv: Sv }) {
  const style = useAnimatedStyle(() => {
    const ap = sv.kocok.value;
    const a = sv.putar.value;
    return {
      opacity: Math.min(1, sv.sedotan.value * 2.5),
      transform: [
        { translateX: Math.sin(a) * 4 * ap },
        { translateY: (1 - sv.sedotan.value) * -300 },
        { rotate: `${-8 + Math.cos(a) * 2.8 * ap}deg` },
      ],
    };
  });
  const garis = [];
  for (let y = -20; y < 340; y += 26) {
    garis.push(<Polygon key={y} points={`0,${y} 10,${y - 8} 10,${y + 5} 0,${y + 13}`} fill="#3E9B3F" />);
  }
  return (
    <Animated.View style={[styles.sedotan, style]} pointerEvents="none">
      <Svg width={10} height={330}>
        <Rect width={10} height={330} fill="#FFFFFF" />
        {garis}
      </Svg>
    </Animated.View>
  );
}

// Wadah yang menuang. Bentuk menentukan ukuran dan kemiringannya.
const BENTUK = {
  kotak: { sx: 92, sy: -22, tilt: 38, w: 62, h: 74, atasLabel: 33 },
  teko: { sx: 108, sy: -22, tilt: 30, w: 58, h: 66, atasLabel: 28 },
  seduh: { sx: 100, sy: -22, tilt: 34, w: 60, h: 62, atasLabel: 26 },
  botol: { sx: 96, sy: -22, tilt: 24, w: 52, h: 84, atasLabel: 24 },
};

type Kemasan = { bentuk: keyof typeof BENTUK; badan: string; garis: string; teks: string; tulisan: string };

const KEMASAN: Partial<Record<BahanId, Kemasan>> = {
  aren: { bentuk: 'kotak', badan: '#7B4A2A', garis: '#93603A', teks: '#5A2D19', tulisan: 'GULA\nAREN' },
  krimer: { bentuk: 'kotak', badan: '#E7D5A4', garis: '#F4E8C4', teks: '#7A6330', tulisan: 'KRIMER' },
  susu: { bentuk: 'teko', badan: '#FFFFFF', garis: '#D6DCE2', teks: '#6A5A4A', tulisan: 'SUSU' },
  oat: { bentuk: 'teko', badan: '#F4E9D2', garis: '#D8C49A', teks: '#6A5530', tulisan: 'OAT' },
  espresso: { bentuk: 'seduh', badan: '#5B3A2E', garis: '#3B2218', teks: '#F2E4D4', tulisan: 'ESPRESSO' },
  cokelat: { bentuk: 'seduh', badan: '#8A5236', garis: '#5A301C', teks: '#FBEBDD', tulisan: 'COKELAT' },
  matcha: { bentuk: 'seduh', badan: '#9DC27C', garis: '#5F8A45', teks: '#234015', tulisan: 'MATCHA' },
  teh: { bentuk: 'seduh', badan: '#D9893C', garis: '#8F4E17', teks: '#FFF3E2', tulisan: 'TEH' },
  vanila: { bentuk: 'botol', badan: '#EBC670', garis: '#B8913F', teks: '#5C4310', tulisan: 'VANILA' },
  hazelnut: { bentuk: 'botol', badan: '#9B6B3F', garis: '#6B4524', teks: '#6B4524', tulisan: 'HAZEL\nNUT' },
  almond: { bentuk: 'teko', badan: '#F1E2CB', garis: '#CBB088', teks: '#6A5030', tulisan: 'ALMOND' },
  kedelai: { bentuk: 'teko', badan: '#F4EDD2', garis: '#D3C390', teks: '#645424', tulisan: 'KEDELAI' },
  yogurt: { bentuk: 'teko', badan: '#FFF8F3', garis: '#E4CFC2', teks: '#7A5A4A', tulisan: 'YOGURT' },
  kelapa: { bentuk: 'teko', badan: '#E8F1DE', garis: '#A9C48C', teks: '#3F5C24', tulisan: 'KELAPA' },
  taro: { bentuk: 'seduh', badan: '#BCA1D6', garis: '#7E5FA0', teks: '#33194E', tulisan: 'TARO' },
  redvelvet: { bentuk: 'seduh', badan: '#C14B57', garis: '#82222E', teks: '#FFECEE', tulisan: 'RED\nVELVET' },
  thaitea: { bentuk: 'seduh', badan: '#EC9341', garis: '#A85A14', teks: '#3E1E00', tulisan: 'THAI TEA' },
  tehhijau: { bentuk: 'seduh', badan: '#CBD67E', garis: '#8A9638', teks: '#3A4408', tulisan: 'TEH\nHIJAU' },
  mangga: { bentuk: 'seduh', badan: '#FFC04A', garis: '#C47F00', teks: '#4A2E00', tulisan: 'MANGGA' },
  stroberi: { bentuk: 'seduh', badan: '#EE7A8C', garis: '#B0304A', teks: '#4C0414', tulisan: 'STROBERI' },
  alpukat: { bentuk: 'seduh', badan: '#B4CC78', garis: '#6E8A30', teks: '#2A3A04', tulisan: 'ALPUKAT' },
  soda: { bentuk: 'botol', badan: '#CDE8F4', garis: '#7FB4CC', teks: '#1C5470', tulisan: 'SODA' },
  lemon: { bentuk: 'botol', badan: '#F4E064', garis: '#BCA414', teks: '#5A4C00', tulisan: 'LEMON' },
  jeruk: { bentuk: 'botol', badan: '#F7A33C', garis: '#B86A0A', teks: '#5A2E00', tulisan: 'JERUK' },
  gula: { bentuk: 'botol', badan: '#F3E9C8', garis: '#C4B270', teks: '#6A5A20', tulisan: 'GULA' },
  kental: { bentuk: 'kotak', badan: '#3C6FB4', garis: '#5C8FD0', teks: '#1E3E6A', tulisan: 'KENTAL\nMANIS' },
  madu: { bentuk: 'botol', badan: '#E5AC30', garis: '#9C6C00', teks: '#5A3C00', tulisan: 'MADU' },
  butterscotch: { bentuk: 'botol', badan: '#DDA44A', garis: '#9A6614', teks: '#5A3800', tulisan: 'BUTTER\nSCOTCH' },
  pandan: { bentuk: 'botol', badan: '#6CB85A', garis: '#337A24', teks: '#14440A', tulisan: 'PANDAN' },
  mint: { bentuk: 'botol', badan: '#80D8BE', garis: '#2E9A7C', teks: '#06503C', tulisan: 'MINT' },
  leci: { bentuk: 'botol', badan: '#F4D6D9', garis: '#CC8F96', teks: '#7A343C', tulisan: 'LECI' },
  rose: { bentuk: 'botol', badan: '#E6658C', garis: '#A8204C', teks: '#6A0828', tulisan: 'MAWAR' },
};

function Wadah({ id, pn, sv }: { id: BahanId; pn: Penuang; sv: Sv }) {
  const kemas = KEMASAN[id]!; // hanya dipakai untuk bahan di LAPISAN
  const cfg = BENTUK[kemas.bentuk];
  const warna = cariBahan(id).warna;

  const wrap = useAnimatedStyle(() => ({
    opacity: Math.min(1, pn.p.value * 3),
    transform: [
      { translateY: (1 - pn.p.value) * -90 },
      { rotate: `${pn.p.value * cfg.tilt}deg` },
    ],
  }));

  const aliran = useAnimatedStyle(() => {
    const panjang = Math.max(0, sv.puncak.value - cfg.sy);
    return {
      opacity: pn.s.value > 0 ? 1 : 0,
      top: cfg.sy + pn.c.value * panjang,
      height: panjang * pn.s.value * (1 - pn.c.value),
    };
  });

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.aliran,
          { left: cfg.sx - 2.5, backgroundColor: warna },
          aliran,
        ]}
      />
      {[0, 1].map((i) => (
        <Riak key={i} i={i} sx={cfg.sx} pn={pn} sv={sv} />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <Titik key={i} i={i} sx={cfg.sx} warna={warna} pn={pn} sv={sv} />
      ))}
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: cfg.sx, top: cfg.sy, width: 0, height: 0 }, wrap]}
      >
        <View style={{ position: 'absolute', left: 0, top: -cfg.h }}>
          {kemas.bentuk === 'kotak' && (
            <Svg width={cfg.w} height={cfg.h}>
              <Path d={`M0 12 L${cfg.w} 12 L${cfg.w} ${cfg.h} L0 ${cfg.h} Z`} fill={kemas.badan} />
              <Path d={`M0 12 L${cfg.w / 2} 0 L${cfg.w} 12 Z`} fill={kemas.garis} />
              <Rect x={8} y={30} width={cfg.w - 16} height={30} rx={4} fill="#FFF8EA" />
              <Rect x={0} y={cfg.h - 5} width={cfg.w} height={5} fill={warna} />
            </Svg>
          )}
          {kemas.bentuk === 'teko' && (
            <Svg width={cfg.w + 14} height={cfg.h}>
              <Path
                d={`M2 14 L${cfg.w - 2} 6 L${cfg.w - 8} ${cfg.h} L8 ${cfg.h} Q2 ${cfg.h} 3 ${cfg.h - 8} Z`}
                fill={kemas.badan}
                stroke={kemas.garis}
                strokeWidth={2}
              />
              <Path
                d={`M${cfg.w - 4} 20 Q${cfg.w + 12} 24 ${cfg.w + 8} ${cfg.h - 18} Q${cfg.w + 6} ${cfg.h - 8} ${cfg.w - 10} ${cfg.h - 14}`}
                fill="none"
                stroke={kemas.garis}
                strokeWidth={5}
              />
            </Svg>
          )}
          {kemas.bentuk === 'seduh' && (
            <Svg width={cfg.w + 14} height={cfg.h}>
              <Path
                d={`M2 12 L${cfg.w - 4} 12 L${cfg.w - 8} ${cfg.h} L8 ${cfg.h} Z`}
                fill={kemas.badan}
                stroke={kemas.garis}
                strokeWidth={2}
              />
              <Rect x={4} y={9} width={cfg.w - 10} height={6} rx={3} fill={kemas.garis} />
              <Path
                d={`M${cfg.w - 6} 22 Q${cfg.w + 12} 24 ${cfg.w + 8} ${cfg.h - 20} Q${cfg.w + 6} ${cfg.h - 10} ${cfg.w - 10} ${cfg.h - 16}`}
                fill="none"
                stroke={kemas.garis}
                strokeWidth={5}
              />
            </Svg>
          )}
          {kemas.bentuk === 'botol' && (
            // botol sirup dibalik: moncong di kiri bawah, tepat di atas aliran
            <Svg width={cfg.w} height={cfg.h}>
              <Rect x={2} y={2} width={cfg.w - 4} height={cfg.h - 22} rx={12} fill={kemas.badan} stroke={kemas.garis} strokeWidth={2} />
              <Path d={`M4 ${cfg.h - 26} L22 ${cfg.h - 20} L8 ${cfg.h - 8} Z`} fill={kemas.badan} />
              <Rect x={0} y={cfg.h - 12} width={12} height={12} rx={3} fill={kemas.garis} />
              <Rect x={8} y={18} width={cfg.w - 16} height={32} rx={5} fill="#FFF8EA" />
            </Svg>
          )}
          <Animated.Text style={[styles.labelWadah, { width: cfg.w, top: cfg.atasLabel, color: kemas.teks }]}>
            {kemas.tulisan}
          </Animated.Text>
        </View>
      </Animated.View>
    </>
  );
}

// Satu pita warna berbentuk spiral; warnanya diambil dari bahan di gelas.
function Cincin({ j, jumlah, warna, sv }: { j: number; jumlah: number; warna: string; sv: Sv }) {
  const props = useAnimatedProps(() => {
    const top = sv.puncak.value;
    const y = top + (DASAR - top) * (0.16 + (0.7 * j) / Math.max(1, jumlah - 1));
    const half = 81 - 0.104 * (y - 22);
    const r = Math.max(8, half - 10);
    const a0 = sv.putar.value * (1.3 - j * 0.11) + j * 2.2;
    let d = '';
    for (let n = 0; n <= 24; n++) {
      const a = a0 + (n / 24) * Math.PI * 2.1;
      const rr = r * (1 - (n / 24) * 0.5);
      d += (n === 0 ? 'M ' : ' L ') + (100 + Math.cos(a) * rr) + ' ' + (y + Math.sin(a) * rr * 0.26 + (n / 24) * 14);
    }
    return { d };
  });
  return (
    <AnimatedPath
      animatedProps={props}
      fill="none"
      stroke={warna}
      strokeOpacity={0.8}
      strokeWidth={6}
      strokeLinecap="round"
    />
  );
}

// Pusaran warna bahan yang berputar di dalam cairan saat diaduk.
function Pusaran({ sv, warna }: { sv: Sv; warna: string[] }) {
  const style = useAnimatedStyle(() => ({
    opacity: sv.kocok.value * Math.min(1, Math.max(0, (DASAR - sv.puncak.value - 20) / 20)),
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Svg width={GELAS_W} height={GELAS_H} viewBox={`0 0 ${GELAS_W} ${GELAS_H}`}>
        <Defs>
          <ClipPath id="gelas4">
            <Path d={DALAM} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#gelas4)">
          {warna.map((w, j) => (
            <Cincin key={j} j={j} jumlah={warna.length} warna={w} sv={sv} />
          ))}
        </G>
      </Svg>
    </Animated.View>
  );
}

function Gelembung({ i, sv }: { i: number; sv: Sv }) {
  const ukuran = 4 + (i % 3) * 2;
  const style = useAnimatedStyle(() => {
    const tinggi = DASAR - sv.puncak.value;
    const t = (sv.fase.value * 0.22 + i * 0.143) % 1;
    const y = DASAR - 8 - t * Math.max(0, tinggi - 14);
    const x = 66 + ((i * 37) % 70) + Math.sin(sv.fase.value * 1.3 + i * 2) * 4;
    const sedia = Math.min(1, Math.max(0, (tinggi - 16) / 20));
    const intens = Math.min(1, sv.goyang.value * 1.4 + sv.kocok.value);
    return {
      opacity: sedia * intens * 0.6 * (1 - t * 0.5),
      transform: [{ translateX: x }, { translateY: y }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.gelembung, { width: ukuran, height: ukuran, borderRadius: ukuran / 2 }, style]}
    />
  );
}

function Titik({ i, sx, warna, pn, sv }: { i: number; sx: number; warna: string; pn: Penuang; sv: Sv }) {
  const style = useAnimatedStyle(() => {
    const aktif = pn.s.value * (1 - pn.c.value);
    const t = (sv.fase.value * 0.75 + i * 0.2) % 1;
    const dir = (i - 2) / 2;
    return {
      opacity: aktif > 0.6 ? 1 - t : 0,
      transform: [
        { translateX: sx + dir * 20 * t - 2.5 },
        { translateY: sv.puncak.value - (60 * t - 70 * t * t) - 2.5 },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.titik, { backgroundColor: warna }, style]}
    />
  );
}

export function GelasKopi({ g, fit = 1 }: { g: GelasState; fit?: number }) {
  const sv = g.sv;
  const ada = (id: BahanId) => g.dipilih.includes(id);
  const tungguKrim = useJeda(ada('krim'), LAMA_SEMPROT + 100);
  const kunciDari = <K extends BahanId>(peta: Record<K, unknown>) => Object.keys(peta) as K[];
  const scoop = kunciDari(SCOOP).filter(ada);
  const tungguEs = useJeda(scoop.length > 0, 700);
  const tunggu = tungguKrim || tungguEs;
  const alas = { krim: ada('krim'), eskrim: scoop.length > 0 };
  // beberapa scoop dibagi tempat; satu scoop tetap di tengah
  const geserScoop = scoop.length === 3 ? [-30, 30, 0] : scoop.length === 2 ? [-22, 22] : [0];
  // isi dalam gelas ditumpuk; makin banyak jenisnya makin rapat
  // boba selalu paling bawah, isi lain ditumpuk di atasnya
  const isiDalam = g.dipilih
    .filter((id) => id === 'boba' || id in DALAM_GELAS)
    .sort((x, y) => Number(y === 'boba') - Number(x === 'boba'));
  const rapat = Math.min(28, 150 / Math.max(1, isiDalam.length));
  const angkat = (id: BahanId) => Math.max(0, isiDalam.indexOf(id)) * rapat;

  const stage = useAnimatedStyle(() => {
    const t = sv.terbang.value;
    const m = sv.muncul.value;
    const k = sv.kenyal.value;
    const skala = (1 - Math.pow(t, 0.65) * 0.9) * interpolate(m, [0, 1], [0.6, 1]) * (1 + sv.besar.value * 0.08) * fit;
    const bob = Math.sin(sv.fase.value * 0.45) * 3 * (1 - t);
    // lintasan melengkung: naik dulu, baru membelok masuk ke tombol keranjang
    const tx = sv.tujuanX.value;
    const ty = sv.tujuanY.value;
    const x = 2 * (1 - t) * t * (tx * 0.08) + t * t * tx;
    const y = 2 * (1 - t) * t * (ty - 80) + t * t * ty;
    return {
      opacity: interpolate(t, [0, 0.86, 1], [1, 1, 0]) * Math.min(1, Math.max(0, m)),
      transform: [
        { translateX: x },
        { translateY: y + bob - (1 - m) * 46 },
        { rotate: `${Math.sin(t * Math.PI * 0.75) * 26}deg` },
        { scaleX: skala * (1 + k * 0.08) },
        { scaleY: skala * (1 - k * 0.09) },
      ],
    };
  });

  const campur = useAnimatedStyle(() => ({ opacity: sv.aduk.value }));
  // pita pusaran: warna bahan yang dipilih, diselingi putih
  const warnaBahan = g.dipilih.filter((id) => id !== 'boba' && !(id in DALAM_GELAS)).map((id) => cariBahan(id).warna);
  const pita = [...warnaBahan.slice(0, 4), '#FFFFFF', ...(warnaBahan.length < 2 ? ['#FFFFFF', '#FFFFFF'] : [])];

  return (
    <Animated.View style={[{ width: STAGE_W, height: STAGE_H, alignSelf: 'center' }, stage]}>
      <View style={{ position: 'absolute', left: GX, top: GY, width: GELAS_W, height: GELAS_H }}>
        <Svg width={GELAS_W} height={GELAS_H} viewBox={`0 0 ${GELAS_W} ${GELAS_H}`}>
          <Defs>
            <ClipPath id="gelas">
              <Path d={DALAM} />
            </ClipPath>
            <LinearGradient id="kaca" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.75} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.15} />
              <Stop offset="1" stopColor="#E7ECF0" stopOpacity={0.55} />
            </LinearGradient>
          </Defs>
          <Ellipse cx={100} cy={296} rx={66} ry={5} fill="#000000" opacity={0.09} />
          <Path d={BADAN} fill="url(#kaca)" />
          <G clipPath="url(#gelas)">
            {/* digambar dari atas ke bawah: lapisan bawah menimpa lapisan di atasnya */}
            {LAPISAN.map((id, k) => ({ id, k }))
              .filter(({ id }) => g.pernah.includes(id))
              .reverse()
              .map(({ id, k }) => (
                <Lapisan key={id} k={k} sv={sv} />
              ))}
          </G>
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, campur]} pointerEvents="none">
          <Svg width={GELAS_W} height={GELAS_H} viewBox={`0 0 ${GELAS_W} ${GELAS_H}`}>
            <Defs>
              <ClipPath id="gelas2">
                <Path d={DALAM} />
              </ClipPath>
            </Defs>
            <G clipPath="url(#gelas2)">
              <Campuran sv={sv} warna={g.warnaMix} />
            </G>
          </Svg>
        </Animated.View>
        <Pusaran sv={sv} warna={pita} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <Gelembung key={i} i={i} sv={sv} />
        ))}
        <Fragment key={`dalam-${g.ronde}`}>
          <SekaliDipakai aktif={ada('boba')}>
            <LapisanBoba aktif={ada('boba')} sv={sv} />
          </SekaliDipakai>
          {kunciDari(DALAM_GELAS).map((id) => (
            <SekaliDipakai key={id} aktif={ada(id)}>
              <LapisanKubus jenis={id} aktif={ada(id)} angkat={angkat(id)} sv={sv} />
            </SekaliDipakai>
          ))}
        </Fragment>
        <Svg width={GELAS_W} height={GELAS_H} viewBox={`0 0 ${GELAS_W} ${GELAS_H}`} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <ClipPath id="gelas3">
              <Path d={DALAM} />
            </ClipPath>
            <LinearGradient id="isi2" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.22} />
              <Stop offset="0.28" stopColor="#FFFFFF" stopOpacity={0.0} />
              <Stop offset="0.8" stopColor="#000000" stopOpacity={0.0} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0.14} />
            </LinearGradient>
          </Defs>
          <G clipPath="url(#gelas3)">
            <Rect x={0} y={0} width={200} height={300} fill="url(#isi2)" />
          </G>
          <Path d={BADAN} fill="none" stroke="#C9D1D8" strokeWidth={2.5} strokeLinejoin="round" />
          <Path d="M26 34 L48 262" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.7} />
          <Path d="M30 270 L31.5 282" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.7} />
          <Path d="M14 20 L186 20" stroke="#B8C1C9" strokeWidth={3} strokeLinecap="round" />
        </Svg>

        {[0, 1, 2, 3].map((i) => (
          <BatuEs key={i} i={i} aktif={g.berisi && !g.panas} sv={sv} />
        ))}
        <Fragment key={`atas-${g.ronde}`}>
          <SekaliDipakai aktif={ada('krim')}>
            <Krim aktif={ada('krim')} sv={sv} />
          </SekaliDipakai>
          {kunciDari(SCOOP).map((id) => (
            <SekaliDipakai key={id} aktif={ada(id) && !tungguKrim}>
              <EsKrim jenis={id} aktif={ada(id) && !tungguKrim} krim={ada('krim')} geser={geserScoop[Math.max(0, scoop.indexOf(id))] ?? 0} sv={sv} />
            </SekaliDipakai>
          ))}
          {kunciDari(SAUS).map((id) => (
            <SekaliDipakai key={id} aktif={ada(id) && !tunggu}>
              <Saus jenis={id} aktif={ada(id) && !tunggu} alas={alas} sv={sv} />
            </SekaliDipakai>
          ))}
          <SekaliDipakai aktif={ada('oreo') && !tunggu}>
            <Oreo aktif={ada('oreo') && !tunggu} alas={alas} sv={sv} />
          </SekaliDipakai>
          {kunciDari(TABUR).map((id, urutan) => (
            <SekaliDipakai key={id} aktif={ada(id) && !tunggu}>
              <Taburan jenis={id} urutan={urutan} aktif={ada(id) && !tunggu} alas={alas} sv={sv} />
            </SekaliDipakai>
          ))}
          {kunciDari(BUBUK).map((id) => (
            <SekaliDipakai key={id} aktif={ada(id) && !tunggu}>
              <Taburbubuk jenis={id} aktif={ada(id) && !tunggu} alas={alas} sv={sv} />
            </SekaliDipakai>
          ))}
          {kunciDari(SATUAN).map((id) => (
            <SekaliDipakai key={id} aktif={ada(id) && !tunggu}>
              <Satuan jenis={id} aktif={ada(id) && !tunggu} alas={alas} sv={sv} />
            </SekaliDipakai>
          ))}
        </Fragment>
        <Uap sv={sv} />
        <Tutup sv={sv} />
        <Sedotan sv={sv} />
        <Sendok sv={sv} />
        <Kilau sv={sv} />
        {g.menuang && <Wadah key={g.menuang} id={g.menuang} pn={g.penuang} sv={sv} />}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  batu: {
    position: 'absolute',
    top: 0,
    borderRadius: 7,
    backgroundColor: 'rgba(196,228,247,0.78)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  batuKilap: {
    position: 'absolute',
    left: 4,
    top: 4,
    width: 11,
    height: 11,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  sedotan: {
    position: 'absolute',
    left: 92,
    top: -34,
    width: 10,
    height: 330,
    borderRadius: 5,
    overflow: 'hidden',
    transformOrigin: 'center top',
  },
  gelembung: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  titik: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  aliran: {
    position: 'absolute',
    width: 5,
    borderRadius: 3,
  },
  labelWadah: {
    position: 'absolute',
    left: 0,
    textAlign: 'center',
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
});
