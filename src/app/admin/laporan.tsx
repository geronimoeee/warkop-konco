import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Kartu } from '../../components/ui';
import { KepalaStaf } from '../../components/KepalaStaf';
import { rupiah } from '../../lib/format';
import { Timestamp, collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { dariDok, type Pesanan } from '../../store/pesanan';
import { C } from '../../theme';

const PERIODE = [
  { id: 1, label: 'Hari ini' },
  { id: 7, label: '7 hari' },
  { id: 30, label: '30 hari' },
] as const;

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const awalHari = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

function Batang({ nilai, maks, label, i }: { nilai: number; maks: number; label: string; i: number }) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = withDelay(i * 60, withTiming(maks > 0 ? nilai / maks : 0, { duration: 600 }));
  }, [nilai, maks, i, h]);
  const st = useAnimatedStyle(() => ({ height: `${Math.max(h.value * 100, h.value > 0 ? 4 : 0)}%` as never }));
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <View style={s.batangLatar}>
        <Animated.View style={[s.batang, st]} />
      </View>
      <Text style={s.batangLabel}>{label}</Text>
    </View>
  );
}

export default function Laporan() {
  const [daftar, setDaftar] = useState<Pesanan[]>([]);
  const [periode, setPeriode] = useState<1 | 7 | 30>(7);

  // Mengambil semua pesanan pada rentang periode, tidak dibatasi 300 terbaru, memakai jam server.
  useEffect(() => {
    const hari = Math.max(periode, 7);
    const mulai = awalHari(Date.now()) - (hari - 1) * 86400000;
    return onSnapshot(
      query(collection(db, 'orders'), where('waktu', '>=', Timestamp.fromMillis(mulai))),
      (snap) => setDaftar(snap.docs.map((d) => dariDok(d.id, d.data()))),
      (e) => console.warn('laporan:', e.message),
    );
  }, [periode]);

  const data = useMemo(() => {
    const sekarang = Date.now();
    const mulai = awalHari(sekarang) - (periode - 1) * 86400000;
    const dalam = daftar.filter((o) => o.dibuat >= mulai);
    const selesai = dalam.filter((o) => o.status === 'selesai');
    const proses = dalam.filter((o) => o.status === 'diterima' || o.status === 'diracik' || o.status === 'siap' || o.status === 'diantar');
    const batal = dalam.filter((o) => o.status === 'dibatalkan');
    const omzet = selesai.reduce((n, o) => n + o.total, 0);

    const menu = new Map<string, { qty: number; uang: number }>();
    selesai.forEach((o) =>
      o.items.forEach((i) => {
        const m = menu.get(i.nama) ?? { qty: 0, uang: 0 };
        m.qty += i.jumlah;
        m.uang += i.harga * i.jumlah;
        menu.set(i.nama, m);
      }),
    );
    const terlaris = [...menu.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);

    const hari7 = Array.from({ length: 7 }, (_, k) => {
      const t0 = awalHari(sekarang) - (6 - k) * 86400000;
      const uang = daftar.filter((o) => o.status === 'selesai' && o.dibuat >= t0 && o.dibuat < t0 + 86400000).reduce((n, o) => n + o.total, 0);
      return { label: HARI[new Date(t0).getDay()], uang };
    });

    const diterima = dalam.filter((o) => o.lunas && o.status !== 'dibatalkan').reduce((n, o) => n + o.total, 0);
    const piutang = selesai.filter((o) => !o.lunas).reduce((n, o) => n + o.total, 0);

    const kembalikan = batal.filter((o) => o.lunas).reduce((n, o) => n + o.total, 0);

    return {
      kembalikan,
      diterima,
      piutang,
      selesai: selesai.length,
      proses: proses.length,
      batal: batal.length,
      omzet,
      rata: selesai.length ? Math.round(omzet / selesai.length) : 0,
      terlaris,
      hari7,
      maks: Math.max(...hari7.map((h) => h.uang)),
    };
  }, [daftar, periode]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    <KepalaStaf judul="Laporan" />
    <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 30, gap: 14 }} showsVerticalScrollIndicator={false}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {PERIODE.map((p) => (
          <Pressable key={p.id} onPress={() => setPeriode(p.id)} style={[s.chip, periode === p.id && s.chipOn]}>
            <Text style={[s.chipTeks, periode === p.id && { color: '#fff' }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      <Animated.View entering={FadeInDown.duration(200)}>
        <View style={s.hero}>
          <View style={s.heroHias} />
          <Text style={s.omzetLabel}>Omzet (pesanan selesai)</Text>
          <Text style={s.omzet}>{rupiah(data.omzet)}</Text>
          <Text style={s.omzetSub}>Rata-rata {rupiah(data.rata)} per pesanan</Text>
          <Text style={s.omzetSub}>Uang sudah diterima {rupiah(data.diterima)}</Text>
          {data.piutang > 0 && <Text style={s.omzetSub}>Selesai tapi belum dibayar {rupiah(data.piutang)}</Text>}
          {data.kembalikan > 0 && <Text style={s.omzetSub}>Dibatalkan padahal sudah dibayar {rupiah(data.kembalikan)}</Text>}
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(80).duration(200)} style={[s.daftar, s.angkaBaris]}>
        {[
          ['Selesai', data.selesai, C.hijau],
          ['Diproses', data.proses, C.coklat],
          ['Dibatalkan', data.batal, C.merah],
        ].map(([l, n, w], i) => (
          <View key={l as string} style={[s.angkaKolom, i > 0 && s.angkaSekat]}>
            <Text style={[s.angka, { color: w as string }]}>{n as number}</Text>
            <Text style={s.angkaLabel}>{l as string}</Text>
          </View>
        ))}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(150).duration(200)}>
        <Kartu style={{ gap: 12, borderRadius: 20, borderWidth: 1, borderColor: C.garis }}>
          <Text style={s.bagian}>Omzet 7 hari terakhir</Text>
          <View style={{ flexDirection: 'row', gap: 6, height: 130 }}>
            {data.hari7.map((h, i) => (
              <Batang key={i} i={i} nilai={h.uang} maks={data.maks} label={h.label} />
            ))}
          </View>
        </Kartu>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(220).duration(200)} style={s.daftar}>
        <View style={s.daftarKepala}>
          <Text style={s.bagian}>Menu terlaris</Text>
        </View>
        {data.terlaris.length === 0 ? (
          <Text style={[s.kosong, s.barisDaftar]}>Belum ada pesanan selesai di periode ini.</Text>
        ) : (
          data.terlaris.map(([nama, m], i) => (
            <View key={nama} style={s.barisDaftar}>
              <View style={s.urut}>
                <Text style={s.urutTeks}>{i + 1}</Text>
              </View>
              <Text style={s.menuNama} numberOfLines={1}>{nama}</Text>
              <Text style={s.menuQty}>{m.qty}x</Text>
              <Text style={s.menuUang}>{rupiah(m.uang)}</Text>
            </View>
          ))
        )}
      </Animated.View>
    </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: C.hijau, borderRadius: 26, padding: 18, gap: 4, overflow: 'hidden' },
  heroHias: { position: 'absolute', width: 170, height: 170, borderRadius: 85, right: -50, top: -70, backgroundColor: 'rgba(255,255,255,0.09)' },
  daftar: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.garis, overflow: 'hidden' },
  daftarKepala: { padding: 14 },
  barisDaftar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderTopWidth: 1, borderTopColor: C.garis },
  angkaBaris: { flexDirection: 'row', paddingVertical: 12 },
  angkaKolom: { flex: 1, alignItems: 'center', gap: 2 },
  angkaSekat: { borderLeftWidth: 1, borderLeftColor: C.garis },
  chip: { flex: 1, alignItems: 'center', borderRadius: 22, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', paddingVertical: 9 },
  chipOn: { backgroundColor: C.hijau, borderColor: C.hijau },
  chipTeks: { fontSize: 13, fontWeight: '800', color: C.abu2 },
  omzetLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '700' },
  omzet: { color: '#fff', fontSize: 32, fontWeight: '900' },
  omzetSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  angka: { fontSize: 26, fontWeight: '900' },
  angkaLabel: { fontSize: 12, color: C.abu2, fontWeight: '700' },
  bagian: { fontSize: 15, fontWeight: '800', color: C.teks },
  batangLatar: { flex: 1, width: '70%', justifyContent: 'flex-end', backgroundColor: '#F4F0E8', borderRadius: 8, overflow: 'hidden' },
  batang: { width: '100%', backgroundColor: C.hijau, borderRadius: 8 },
  batangLabel: { fontSize: 11, color: C.abu, fontWeight: '700' },
  kosong: { fontSize: 13, color: C.abu },
  urut: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.hijauMuda, alignItems: 'center', justifyContent: 'center' },
  urutTeks: { fontSize: 12, fontWeight: '900', color: C.hijau },
  menuNama: { flex: 1, fontSize: 14, fontWeight: '700', color: C.teks },
  menuQty: { fontSize: 13, fontWeight: '800', color: C.hijau },
  menuUang: { fontSize: 13, color: C.abu2, minWidth: 80, textAlign: 'right' },
  catatan: { textAlign: 'center', fontSize: 12, color: C.abu },
});
