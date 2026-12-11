import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Easing,
  cancelAnimation,
  useAnimatedReaction,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  LAPISAN,
  UKURAN,
  adaIsian,
  cariBahan,
  hitungHarga,
  namaMinuman,
  tinggiLapisan,
  warnaCampur,
  type BahanId,
} from '../../data';
import { getar } from '../../haptics';
import { useCart } from '../../store/cart';

// Koordinat gelas (px): dasar cairan dan seberapa naik permukaan saat ada es.
export const DASAR = 288;
export const ES_NAIK = 14;
// sedotan turun tanpa memantul supaya tidak menembus dasar gelas
const TURUN = { duration: 420, easing: Easing.out(Easing.cubic) };

export type Penuang = {
  p: SharedValue<number>; // wadah masuk/miring
  s: SharedValue<number>; // aliran tumbuh
  c: SharedValue<number>; // aliran terputus
};

const usePenuang = (): Penuang => ({
  p: useSharedValue(0),
  s: useSharedValue(0),
  c: useSharedValue(0),
});

// Semua state dan animasi gelas ada di sini; komponen cuma menggambar.
export function useGelas() {
  const [dipilih, setDipilih] = useState<BahanId[]>([]);
  const [sedangAduk, setSedangAduk] = useState(false);
  const [sudahAduk, setSudahAduk] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [ukuran, setUkuran] = useState(0);
  const [panas, setPanas] = useState(false);
  const [menuang, setMenuang] = useState<BahanId | null>(null);
  const [pernah, setPernah] = useState<BahanId[]>([]); // lapisan yang perlu digambar
  const [ronde, setRonde] = useState(0); // naik tiap gelas diganti
  const [hargaTampil, setHargaTampil] = useState(hitungHarga([]));

  const add = useCart((s) => s.add);

  // tinggi tiap lapisan cair (px) berpindah dari `dari` ke `ke` mengikuti `maju`
  const dari = useSharedValue(LAPISAN.map(() => 0));
  const ke = useSharedValue(LAPISAN.map(() => 0));
  const maju = useSharedValue(1);
  const isi = useDerivedValue(() => ke.value.map((v, k) => dari.value[k] + (v - dari.value[k]) * maju.value));
  const es = useSharedValue(0);
  const uap = useSharedValue(0);
  const sendok = useSharedValue(0);
  const kilau = useSharedValue(0); // bintang saat minuman jadi

  const fase = useSharedValue(0); // gelombang jalan terus
  const goyang = useSharedValue(0); // besar guncangan permukaan
  const aduk = useSharedValue(0); // 0 berlapis -> 1 tercampur
  const kocok = useSharedValue(0); // es ikut berputar saat diaduk
  const putar = useSharedValue(0);
  const sedotan = useSharedValue(0);
  const terbang = useSharedValue(0);
  const muncul = useSharedValue(0);
  const besar = useSharedValue(0);
  const hargaPulse = useSharedValue(1);
  const [warnaMix, setWarnaMix] = useState('#B87A4E');
  const harga = useSharedValue(hitungHarga([]));
  const bump = useSharedValue(1);
  const tutup = useSharedValue(0); // tutup gelas turun sebelum dikirim
  const kenyal = useSharedValue(0); // gelas mengenyal saat ditutup
  const tujuanX = useSharedValue(0); // posisi tombol keranjang dari tengah panggung
  const tujuanY = useSharedValue(-300);
  const ledak = useSharedValue(0); // percikan di tombol keranjang

  const penuang = usePenuang();

  // Permukaan teratas (koordinat gelas) dari seluruh cairan.
  const puncak = useDerivedValue(() => {
    const total = isi.value.reduce((s, v) => s + v, 0);
    const naik = es.value * ES_NAIK * Math.min(1, total / 20);
    return DASAR - total - naik;
  });

  useFrameCallback((f) => {
    fase.value = (f.timeSinceFirstFrame ?? 0) / 330;
  });

  // harga naik pelan, teks diperbarui dari UI thread
  useAnimatedReaction(
    () => Math.round(harga.value),
    (cur, prev) => {
      if (cur !== prev) scheduleOnRN(setHargaTampil, cur);
    },
  );

  useEffect(() => {
    muncul.value = withDelay(250, withSpring(1, { damping: 9, stiffness: 100 }));
  }, [muncul]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hapusTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => hapusTimer, []);

  const lepasAduk = useCallback(() => {
    hapusTimer();
    cancelAnimation(putar);
    setSedangAduk(false);
    setSudahAduk(false);
    kocok.value = withTiming(0, { duration: 200 });
    aduk.value = withTiming(0, { duration: 500 });
    sedotan.value = withTiming(0, { duration: 350 });
    sendok.value = withTiming(0, { duration: 250 });
    kilau.value = 0;
  }, [aduk, kocok, putar, sedotan, sendok, kilau]);

  const ubahTinggi = (target: number[], tunda: number, durasi: number, easing: typeof Easing.linear) => {
    dari.value = ke.value.map((v, k) => dari.value[k] + (v - dari.value[k]) * maju.value);
    ke.value = target;
    maju.value = 0;
    maju.value = withDelay(tunda, withTiming(1, { duration: durasi, easing }));
  };

  const tuang = (id: BahanId, target: number[]) => {
    const pn = penuang;
    getar.tuang();
    setMenuang(id);
    pn.s.value = 0;
    pn.c.value = 0;
    pn.p.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) });
    pn.s.value = withDelay(260, withTiming(1, { duration: 160 }));
    ubahTinggi(target, 380, 1150, Easing.out(Easing.quad));
    goyang.value = withDelay(
      380,
      withSequence(withTiming(1, { duration: 250 }), withTiming(0, { duration: 1500 })),
    );
    pn.c.value = withDelay(1520, withTiming(1, { duration: 180 }));
    pn.p.value = withDelay(
      1680,
      withTiming(0, { duration: 380, easing: Easing.in(Easing.cubic) }),
    );
  };

  // es batu untuk minuman dingin, uap untuk panas; keduanya baru ada kalau gelas sudah berisi
  const aturSuhu = (ids: BahanId[], hangat: boolean) => {
    const berisi = adaIsian(ids);
    es.value = withTiming(berisi && !hangat ? 1 : 0, { duration: 420 });
    uap.value = withTiming(berisi && hangat ? 1 : 0, { duration: 600 });
  };

  const denyut = () => {
    hargaPulse.value = withSequence(
      withTiming(1.16, { duration: 90 }),
      withSpring(1, { damping: 6, stiffness: 240 }),
    );
  };

  const pilihUkuran = () => {
    if (sibuk || sedangAduk) return getar.tolak();
    const baru = ukuran === 0 ? 1 : 0;
    setUkuran(baru);
    getar.pilih();
    besar.value = withSpring(baru, { damping: 7, stiffness: 140 });
    harga.value = withTiming(hitungHarga(dipilih, baru, panas), { duration: 420, easing: Easing.out(Easing.cubic) });
    denyut();
  };

  const pilihSuhu = (baru: boolean) => {
    if (baru === panas) return;
    if (sibuk || sedangAduk) return getar.tolak();
    setPanas(baru);
    getar.pilih();
    aturSuhu(dipilih, baru);
    // sedotan hanya untuk minuman dingin
    if (sudahAduk) sedotan.value = baru ? withTiming(0, { duration: 260 }) : withTiming(1, TURUN);
    harga.value = withTiming(hitungHarga(dipilih, ukuran, baru), { duration: 420, easing: Easing.out(Easing.cubic) });
    denyut();
  };

  // mengembalikan false kalau topping belum bisa dipakai karena belum ada minuman
  const pilih = (id: BahanId): boolean => {
    if (sibuk || sedangAduk) {
      getar.tolak();
      return true;
    }
    const ada = dipilih.includes(id);
    const info = cariBahan(id);
    if (!ada && info.perluCairan && !adaIsian(dipilih)) {
      getar.tolak();
      return false;
    }
    let baru = ada ? dipilih.filter((x) => x !== id) : [...dipilih, id];
    // isian terakhir dibuang: topping atas ikut hilang
    if (!adaIsian(baru)) baru = baru.filter((x) => !cariBahan(x).perluCairan);
    setDipilih(baru);
    // topping atas boleh ditambah sesudah diaduk tanpa mengaduk ulang
    if (sudahAduk && (!info.perluCairan || baru.length === 0)) lepasAduk();
    getar.pilih();
    harga.value = withTiming(hitungHarga(baru, ukuran, panas), { duration: 520, easing: Easing.out(Easing.cubic) });
    denyut();
    aturSuhu(baru, panas);

    if (info.jenis === 'topping') {
      // topping digambar sendiri oleh komponennya; di sini cukup permukaan ikut bergoyang
      if (!ada) goyang.value = withDelay(350, withSequence(withTiming(0.7, { duration: 150 }), withTiming(0, { duration: 1000 })));
      return true;
    }
    if (ada) {
      if (menuang === id) {
        [penuang.p, penuang.s, penuang.c].forEach(cancelAnimation);
        setMenuang(null);
      }
      ubahTinggi(tinggiLapisan(baru), 0, 650, Easing.inOut(Easing.quad));
      goyang.value = withSequence(withTiming(0.6, { duration: 150 }), withTiming(0, { duration: 900 }));
    } else {
      setPernah((p) => (p.includes(id) ? p : [...p, id]));
      tuang(id, tinggiLapisan(baru));
    }
    return true;
  };

  const mulaiAduk = () => {
    if (sibuk || sedangAduk || sudahAduk || !adaIsian(dipilih)) return;
    setSedangAduk(true);
    getar.aduk();
    setWarnaMix(warnaCampur(dipilih));
    // sendok masuk, mengaduk enam putaran, lalu diganti sedotan (minuman dingin)
    sedotan.value = withTiming(0, { duration: 200 });
    sendok.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.back(1.2)) });
    kilau.value = 0;
    putar.value = 0;
    putar.value = withDelay(
      300,
      withTiming(Math.PI * 2 * 6, { duration: 2200, easing: Easing.inOut(Easing.quad) }),
    );
    kocok.value = withDelay(
      300,
      withSequence(withTiming(1, { duration: 260 }), withDelay(1650, withTiming(0, { duration: 300 }))),
    );
    goyang.value = withDelay(
      300,
      withSequence(withTiming(1.3, { duration: 300 }), withTiming(0, { duration: 2100 })),
    );
    aduk.value = withDelay(
      600,
      withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.cubic) }),
    );
    hapusTimer();
    timer.current = setTimeout(() => {
      setSedangAduk(false);
      setSudahAduk(true);
      getar.selesai();
      sendok.value = withTiming(0, { duration: 280, easing: Easing.in(Easing.cubic) });
      if (!panas) sedotan.value = withDelay(220, withTiming(1, TURUN));
      kilau.value = withTiming(1, { duration: 1300, easing: Easing.linear });
      kenyal.value = withSequence(withTiming(0.8, { duration: 110 }), withTiming(-0.5, { duration: 130 }), withTiming(0, { duration: 130 }));
    }, 2600);
  };

  const kosongkan = () => {
    [es, uap, aduk, kocok, putar, sedotan, sendok, kilau, penuang.p, penuang.s, penuang.c].forEach((sv) => {
      cancelAnimation(sv);
      sv.value = 0;
    });
    cancelAnimation(maju);
    dari.value = LAPISAN.map(() => 0);
    ke.value = LAPISAN.map(() => 0);
    maju.value = 1;
    setMenuang(null);
    setPernah([]);
    setRonde((r) => r + 1);
    cancelAnimation(goyang);
    goyang.value = 0;
    harga.value = hitungHarga([], ukuran, panas);
    setDipilih([]);
    setSudahAduk(false);
    setSedangAduk(false);
  };

  const tambah = (tujuan?: { x: number; y: number }) => {
    if (sibuk || !sudahAduk) return;
    if (tujuan) {
      tujuanX.value = tujuan.x;
      tujuanY.value = tujuan.y;
    }
    setSibuk(true);
    getar.selesai();
    add({
      nama: namaMinuman(dipilih, panas),
      harga: hitungHarga(dipilih, ukuran, panas),
      ukuran: `${UKURAN[ukuran].label} · ${UKURAN[ukuran].ml} ml`,
      opsi: [panas ? 'Panas' : 'Dingin', ...dipilih.map((id) => cariBahan(id).label)],
      catatan: '',
      bahan: dipilih,
      besar: ukuran === 1,
      panas,
      gula: 2,
    });
    // urutan: tutup turun, gelas mengenyal, melayang melengkung ke keranjang, lalu percikan
    tutup.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.back(1.3)) });
    kenyal.value = withDelay(
      180,
      withSequence(withTiming(1, { duration: 130 }), withTiming(-0.7, { duration: 150 }), withTiming(0, { duration: 120 })),
    );
    terbang.value = withDelay(520, withTiming(1, { duration: 700, easing: Easing.bezier(0.45, 0, 0.7, 0.6) }));
    bump.value = withDelay(
      1180,
      withSequence(withTiming(1.4, { duration: 120 }), withSpring(1, { damping: 5, stiffness: 220 })),
    );
    ledak.value = 0;
    ledak.value = withDelay(1180, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
    hapusTimer();
    timer.current = setTimeout(() => {
      kosongkan();
      terbang.value = 0;
      tutup.value = 0;
      muncul.value = 0;
      muncul.value = withSpring(1, { damping: 9, stiffness: 120 });
      setSibuk(false);
      getar.selesai();
    }, 1230);
  };

  return {
    dipilih,
    sedangAduk,
    sudahAduk,
    sibuk,
    hargaTampil,
    warnaMix,
    ukuran,
    pilihUkuran,
    panas,
    pilihSuhu,
    berisi: adaIsian(dipilih),
    menuang,
    pernah,
    ronde,
    mode: !adaIsian(dipilih) ? 0 : sudahAduk ? 2 : 1,
    pilih,
    mulaiAduk,
    tambah,
    sv: {
      isi, es, uap, sendok, kilau, fase, goyang, aduk, kocok, putar, sedotan,
      terbang, muncul, puncak, bump, besar, hargaPulse, tutup, kenyal, tujuanX, tujuanY, ledak,
    },
    penuang,
  };
}

export type Gelas = ReturnType<typeof useGelas>;
