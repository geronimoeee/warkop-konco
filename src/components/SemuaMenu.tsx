import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { C } from '../theme';
import { Ikon, NamaIkon } from './Ikon';
import { Lembar } from './Lembar';
import { Tekan } from './ui';

export type Kelompok = { judul: string; isi: { ikon: NamaIkon; label: string; buka: () => void }[] };

// Jendela dari bawah berisi semua menu, dikelompokkan.
export function SemuaMenu({ tampil, tutup, kelompok }: { tampil: boolean; tutup: () => void; kelompok: Kelompok[] }) {
  return (
    <Lembar tampil={tampil} tutup={tutup}>
      <Text style={s.judul}>Menu</Text>
      {kelompok.map((k, i) => (
        <Animated.View key={k.judul} entering={FadeInDown.delay(60 + i * 60).duration(200)} style={{ gap: 10, marginBottom: 14 }}>
          <Text style={s.kelompok}>{k.judul}</Text>
          <View style={s.grid}>
            {k.isi.map((m) => (
              <View key={m.label} style={s.kotak}>
                <Tekan
                  skala={0.9}
                  onPress={() => {
                    tutup();
                    // tunggu jendela ini tertutup supaya tidak bertumpuk dengan jendela berikutnya
                    setTimeout(m.buka, 250);
                  }}
                  style={s.tombol}
                >
                  <View style={s.ikon}>
                    <Ikon n={m.ikon} size={24} color={C.hijau} />
                  </View>
                  <Text style={s.label} numberOfLines={2}>{m.label}</Text>
                </Tekan>
              </View>
            ))}
          </View>
        </Animated.View>
      ))}
    </Lembar>
  );
}

const s = StyleSheet.create({
  judul: { fontSize: 20, fontWeight: '900', color: C.teks, marginBottom: 12 },
  kelompok: { fontSize: 13, fontWeight: '800', color: C.abu },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  kotak: { width: '25%' },
  tombol: { alignItems: 'center', gap: 6 },
  ikon: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.hijauMuda, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '600', color: C.teks, textAlign: 'center' },
});
