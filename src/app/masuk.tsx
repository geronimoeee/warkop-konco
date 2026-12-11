import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ilustrasi } from '../components/Ilustrasi';
import { Tombol } from '../components/ui';
import { ingatTujuan } from '../lib/tujuan';
import { daftar, masuk, pesanGalat } from '../store/auth';
import { C } from '../theme';

export default function Masuk() {
  const { top, bottom } = useSafeAreaInsets();
  const [mode, setMode] = useState<'masuk' | 'daftar'>('masuk');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [sandi, setSandi] = useState('');
  const [galat, setGalat] = useState('');
  const [info, setInfo] = useState('');
  const [proses, setProses] = useState(false);
  const [bentrok, setBentrok] = useState(false);

  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withSequence(withTiming(1, { duration: 1800 }), withTiming(0, { duration: 1800 })), -1);
  }, [t]);
  const melayang = useAnimatedStyle(() => ({ transform: [{ translateY: -t.value * 7 }, { rotate: `${-3 + t.value * 6}deg` }] }));

  const kirim = async () => {
    setGalat('');
    setInfo('');
    setBentrok(false);
    if (mode === 'daftar' && nama.trim().length < 2) return setGalat('Isi nama dulu.');
    if (!email.trim()) return setGalat('Isi nama pengguna dulu.');
    if (mode === 'daftar' && !/^[a-z0-9._-]{3,20}$/.test(email.trim().toLowerCase())) {
      return setGalat('Nama pengguna 3-20 karakter: huruf, angka, titik, garis bawah, atau strip.');
    }
    setProses(true);
    try {
      if (mode === 'masuk') await masuk(email, sandi);
      else await daftar(nama, email, sandi);
    } catch (e) {
      setGalat(pesanGalat(e));
      setBentrok(mode === 'daftar' && (e as { code?: string })?.code === 'auth/email-already-in-use');
    } finally {
      setProses(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ paddingTop: top + 24, paddingBottom: bottom + 24, paddingHorizontal: 22, gap: 18 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(500)} style={styles.hero}>
          <View style={styles.heroHias} />
          <Animated.View style={melayang}>
            <Ilustrasi bentuk="gelas" warna="#A8754F" lebar={110} topping={['krim']} />
          </Animated.View>
          <Text style={styles.merek}>Warkop Konco</Text>
          <Text style={styles.slogan}>Pesan kopi tanpa antre.</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(200)} style={styles.kartu}>
          <View style={styles.seg}>
            {(['masuk', 'daftar'] as const).map((m) => (
              <Pressable key={m} style={[styles.segTab, mode === m && styles.segAktif]} onPress={() => { setMode(m); setGalat(''); setInfo(''); }}>
                <Text style={[styles.segTeks, mode === m && { color: C.teks }]}>{m === 'masuk' ? 'Masuk' : 'Daftar'}</Text>
              </Pressable>
            ))}
          </View>

          {mode === 'daftar' && (
            <Animated.View entering={FadeInDown.duration(200)} style={styles.grup}>
              <Text style={styles.label}>Nama</Text>
              <TextInput value={nama} onChangeText={setNama} placeholder="Nama panggilanmu" placeholderTextColor={C.abu} style={styles.input} autoCapitalize="words" />
            </Animated.View>
          )}
          <View style={styles.grup}>
            <Text style={styles.label}>Nama pengguna</Text>
            <TextInput
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setBentrok(false);
              }}
              placeholder="contoh: budi"
              placeholderTextColor={C.abu}
              style={[styles.input, bentrok && { borderColor: C.merah }]}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <View style={styles.grup}>
            <Text style={styles.label}>Kata sandi</Text>
            <TextInput value={sandi} onChangeText={setSandi} placeholder="Minimal 6 karakter" placeholderTextColor={C.abu} style={styles.input} secureTextEntry autoCapitalize="none" onSubmitEditing={kirim} />
          </View>

          {!!galat && (
            <Animated.View entering={FadeInDown.duration(180)} style={styles.galat}>
              <Text style={styles.galatTeks}>{galat}</Text>
            </Animated.View>
          )}
          {bentrok && (
            <Animated.View entering={FadeInDown.duration(180)} style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Text style={styles.label}>Coba:</Text>
              {[2, 7, 21].map((n) => {
                const saran = `${email.trim().toLowerCase()}${n}`;
                return (
                  <Pressable
                    key={n}
                    onPress={() => {
                      setEmail(saran);
                      setBentrok(false);
                      setGalat('');
                    }}
                    style={styles.saran}
                  >
                    <Text style={styles.saranTeks}>{saran}</Text>
                  </Pressable>
                );
              })}
            </Animated.View>
          )}
          {!!info && (
            <Animated.View entering={FadeInDown.duration(180)} style={styles.info}>
              <Text style={styles.infoTeks}>{info}</Text>
            </Animated.View>
          )}

          <Tombol label={proses ? 'Memproses...' : mode === 'masuk' ? 'Masuk' : 'Buat akun'} onPress={kirim} disabled={proses} />
          {mode === 'masuk' && <Text style={styles.lupa}>Lupa kata sandi? Hubungi kasir atau admin.</Text>}
        </Animated.View>
        <Pressable
          onPress={() => {
            ingatTujuan(null);
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
          hitSlop={8}
        >
          <Text style={styles.lupa}>Lihat menu dulu</Text>
        </Pressable>
        <Text style={styles.kaki}>Staf warkop masuk dengan akun yang sama.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, backgroundColor: C.hijau, borderRadius: 28, paddingVertical: 22, overflow: 'hidden' },
  heroHias: { position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -70, top: -90, backgroundColor: 'rgba(255,255,255,0.09)' },
  merek: { fontSize: 28, fontWeight: '900', color: '#fff' },
  slogan: { fontSize: 14, color: 'rgba(255,255,255,0.85)' },
  kartu: { backgroundColor: '#fff', borderRadius: 24, padding: 18, gap: 14, borderWidth: 1, borderColor: C.garis },
  seg: { flexDirection: 'row', backgroundColor: '#EFEBE3', borderRadius: 14, padding: 4 },
  segTab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  segAktif: { backgroundColor: '#fff' },
  segTeks: { fontSize: 14, fontWeight: '800', color: C.abu },
  grup: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  input: { backgroundColor: C.bg, borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 12, fontSize: 15, color: C.teks, outlineStyle: 'none' } as never,
  galat: { backgroundColor: '#F7DDD8', borderRadius: 12, padding: 10 },
  galatTeks: { color: C.merah, fontSize: 13, fontWeight: '600' },
  info: { backgroundColor: C.hijauMuda, borderRadius: 12, padding: 10 },
  infoTeks: { color: C.hijau, fontSize: 13, fontWeight: '600' },
  lupa: { textAlign: 'center', color: C.hijau, fontWeight: '700', fontSize: 13.5 },
  saran: { borderRadius: 12, borderWidth: 1.5, borderColor: C.hijauGaris, backgroundColor: C.hijauMuda, paddingHorizontal: 12, paddingVertical: 6 },
  saranTeks: { fontSize: 13, fontWeight: '800', color: C.hijau },
  kaki: { textAlign: 'center', fontSize: 12, color: C.abu },
});
