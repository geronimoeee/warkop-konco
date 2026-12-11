import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ikon, NamaIkon } from '../../components/Ikon';
import { MenuStaf } from '../../components/MenuStaf';
import { useAuth } from '../../store/auth';
import { useMenuStaf } from '../../store/menuStaf';
import { menungguBayar, perluKonfirmasi, usePesanan } from '../../store/pesanan';
import { C } from '../../theme';

const ikon = (n: NamaIkon) =>
  function TabIkon({ focused }: { focused: boolean }) {
    return <Ikon n={n} size={23} color={focused ? C.hijau : C.abu} w={focused ? 2.4 : 2} />;
  };

// Tombol tengah yang menonjol untuk pekerjaan utama tiap peran.
const ikonTengah = (n: NamaIkon) =>
  function TabTengah({ focused }: { focused: boolean }) {
    return (
      <View style={[gaya.tengah, focused && { backgroundColor: C.coklat }]}>
        <Ikon n={n} size={24} color="#fff" w={2.3} />
      </View>
    );
  };

type Layar = 'index' | 'lainnya' | 'antrean' | 'menu' | 'pesan' | 'promo' | 'laporan' | 'absen' | 'toko';

export default function AdminLayout() {
  const { bottom } = useSafeAreaInsets();
  const peran = useAuth((s) => s.peran);
  const admin = peran === 'admin';
  const waiter = peran === 'waiter';
  const bukaSheet = useMenuStaf((s) => s.bukaSheet);
  // barista melihat pesanan baru; waiter melihat yang siap diantar atau perlu dikonfirmasi
  const baru = usePesanan((s) =>
    s.daftar.filter((o) => (waiter ? o.status === 'siap' || perluKonfirmasi(o) : o.status === 'diterima' && !menungguBayar(o))).length,
  );

  // Urutan menu bawah per peran; yang di tengah (urutan ketiga) menonjol.
  const urutan: Layar[] = admin
    ? ['index', 'lainnya', 'laporan', 'antrean', 'toko']
    : waiter
      ? ['index', 'lainnya', 'pesan', 'antrean', 'toko']
      : ['index', 'lainnya', 'absen', 'antrean', 'toko'];
  const tengah = urutan[2];
  // tidak punya tombol di bawah, tetapi tetap bisa dibuka dari jendela Menu dan Beranda
  const lewatMenu: Layar[] = waiter ? ['absen'] : ['menu'];

  const info: Record<Layar, { title: string; n: NamaIkon }> = {
    index: { title: 'Beranda', n: 'home' },
    lainnya: { title: 'Menu', n: 'grid' },
    antrean: { title: waiter ? 'Antar' : 'Antrean', n: 'receipt' },
    menu: { title: admin ? 'Menu' : 'Stok', n: 'cup' },
    pesan: { title: 'Pesan', n: 'bag' },
    promo: { title: 'Promo', n: 'tag' },
    laporan: { title: 'Laporan', n: 'chart' },
    absen: { title: 'Absen', n: 'clock' },
    toko: { title: admin ? 'Toko' : 'Akun', n: admin ? 'store' : 'user' },
  };
  const semua = Object.keys(info) as Layar[];
  // layar yang tidak dipakai peran ini ditutup sama sekali
  const tersembunyi = semua.filter((x) => !urutan.includes(x) && !lewatMenu.includes(x));

  return (
    <>
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.hijau,
        tabBarInactiveTintColor: C.abu,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
        tabBarStyle: {
          height: 62 + bottom,
          paddingTop: 6,
          paddingBottom: bottom + 4,
          backgroundColor: '#fff',
          borderTopColor: C.garis,
          borderTopWidth: StyleSheet.hairlineWidth,
          overflow: 'visible',
        },
        tabBarBadgeStyle: { backgroundColor: C.merah, color: '#fff', fontWeight: '800' },
      }}
    >
      {urutan.map((x) => (
        <Tabs.Screen
          key={x}
          name={x}
          listeners={
            x === 'lainnya'
              ? {
                  tabPress: (e) => {
                    e.preventDefault();
                    bukaSheet();
                  },
                }
              : undefined
          }
          options={{
            title: info[x].title,
            tabBarIcon: x === tengah ? ikonTengah(info[x].n) : ikon(info[x].n),
            tabBarBadge: x === 'antrean' && baru > 0 ? baru : undefined,
          }}
        />
      ))}
      {lewatMenu.map((x) => (
        <Tabs.Screen key={x} name={x} options={{ title: info[x].title, tabBarItemStyle: { display: 'none' } }} />
      ))}
      {tersembunyi.map((x) => (
        <Tabs.Screen key={x} name={x} options={{ href: null }} />
      ))}
    </Tabs>
    <MenuStaf />
    </>
  );
}

const gaya = StyleSheet.create({
  tengah: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginTop: -24,
    backgroundColor: C.hijau,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
