export type BahanId =
  | 'espresso' | 'susu' | 'oat' | 'almond' | 'kedelai' | 'yogurt' | 'cokelat' | 'matcha'
  | 'taro' | 'redvelvet' | 'teh' | 'thaitea' | 'tehhijau' | 'kelapa' | 'soda' | 'lemon'
  | 'jeruk' | 'mangga' | 'stroberi' | 'alpukat' | 'aren' | 'gula' | 'kental' | 'madu'
  | 'krimer' | 'vanila' | 'hazelnut' | 'butterscotch' | 'pandan' | 'mint' | 'leci' | 'rose'
  | 'boba' | 'jelly' | 'cincau' | 'nata' | 'popping' | 'pudding' | 'kopijelly' | 'aloe'
  | 'krim' | 'eskrim' | 'escoklat' | 'esstroberi' | 'karamel' | 'saus' | 'sausstroberi' | 'sausmatcha'
  | 'sausmangga' | 'bubuk' | 'kayumanis' | 'bubukmatcha' | 'oreo' | 'mallow' | 'meses' | 'chips'
  | 'kacang' | 'keju' | 'irisalmond' | 'regal' | 'ceri' | 'buahstroberi' | 'buahlemon' | 'wafer'
  | 'daunmint';

export type Bahan = {
  id: BahanId;
  label: string;
  harga: number;
  warna: string;
  // isian: mengisi gelas; manis: lapisan tipis di dasar; topping: tab Topping
  jenis: 'isian' | 'manis' | 'topping';
  grup: string; // judul kelompok di daftar pilihan
  porsi?: number; // perbandingan isian saat berbagi tempat di gelas
  warnaAduk?: string; // warna yang dipakai saat dicampur
  kuat?: number; // seberapa kuat mewarnai campuran
  perluCairan?: boolean; // hanya bisa ditaruh di atas minuman
};

export const BAHAN: Bahan[] = [
  { id: 'espresso', label: 'Espresso', jenis: 'isian', grup: 'Kopi & susu', harga: 8000, warna: '#35201A', porsi: 2, warnaAduk: '#6A3A1E', kuat: 2.2 },
  { id: 'susu', label: 'Susu', jenis: 'isian', grup: 'Kopi & susu', harga: 5000, warna: '#F3E6D0', porsi: 3 },
  { id: 'oat', label: 'Susu Oat', jenis: 'isian', grup: 'Kopi & susu', harga: 8000, warna: '#E2CFA6', porsi: 3 },
  { id: 'almond', label: 'Susu Almond', jenis: 'isian', grup: 'Kopi & susu', harga: 8000, warna: '#EAD8BC', porsi: 3 },
  { id: 'kedelai', label: 'Susu Kedelai', jenis: 'isian', grup: 'Kopi & susu', harga: 6000, warna: '#EFE6C4', porsi: 3 },
  { id: 'yogurt', label: 'Yogurt', jenis: 'isian', grup: 'Kopi & susu', harga: 6000, warna: '#FBF3EC', porsi: 3 },
  { id: 'cokelat', label: 'Cokelat', jenis: 'isian', grup: 'Teh & rasa', harga: 6000, warna: '#6B3A22', porsi: 2, kuat: 2.2 },
  { id: 'matcha', label: 'Matcha', jenis: 'isian', grup: 'Teh & rasa', harga: 7000, warna: '#8DB36B', porsi: 2, kuat: 2 },
  { id: 'taro', label: 'Taro', jenis: 'isian', grup: 'Teh & rasa', harga: 6000, warna: '#B497CF', porsi: 2, kuat: 1.8 },
  { id: 'redvelvet', label: 'Red Velvet', jenis: 'isian', grup: 'Teh & rasa', harga: 7000, warna: '#B8404C', porsi: 2, kuat: 2 },
  { id: 'teh', label: 'Teh', jenis: 'isian', grup: 'Teh & rasa', harga: 3000, warna: '#B8651F', porsi: 3, kuat: 1.2 },
  { id: 'thaitea', label: 'Thai Tea', jenis: 'isian', grup: 'Teh & rasa', harga: 6000, warna: '#E5822F', porsi: 3, kuat: 1.6 },
  { id: 'tehhijau', label: 'Teh Hijau', jenis: 'isian', grup: 'Teh & rasa', harga: 4000, warna: '#C2CE6E', porsi: 3 },
  { id: 'kelapa', label: 'Air Kelapa', jenis: 'isian', grup: 'Segar & buah', harga: 5000, warna: '#E3EDD8', porsi: 3, kuat: 0.6 },
  { id: 'soda', label: 'Soda', jenis: 'isian', grup: 'Segar & buah', harga: 4000, warna: '#D3EAF2', porsi: 3, kuat: 0.5 },
  { id: 'lemon', label: 'Lemon', jenis: 'isian', grup: 'Segar & buah', harga: 5000, warna: '#F3DD52', porsi: 2, kuat: 1.4 },
  { id: 'jeruk', label: 'Jeruk', jenis: 'isian', grup: 'Segar & buah', harga: 5000, warna: '#F59A2A', porsi: 3, kuat: 1.5 },
  { id: 'mangga', label: 'Mangga', jenis: 'isian', grup: 'Segar & buah', harga: 7000, warna: '#FFB52B', porsi: 3, kuat: 1.5 },
  { id: 'stroberi', label: 'Stroberi', jenis: 'isian', grup: 'Segar & buah', harga: 7000, warna: '#E9657A', porsi: 3, kuat: 1.7 },
  { id: 'alpukat', label: 'Alpukat', jenis: 'isian', grup: 'Segar & buah', harga: 8000, warna: '#A7C265', porsi: 3, kuat: 1.5 },
  { id: 'aren', label: 'Gula Aren', jenis: 'manis', grup: 'Gula & susu manis', harga: 3000, warna: '#5A2D19', warnaAduk: '#8A4A24', kuat: 2.5 },
  { id: 'gula', label: 'Gula Cair', jenis: 'manis', grup: 'Gula & susu manis', harga: 2000, warna: '#EFE2B8' },
  { id: 'kental', label: 'Kental Manis', jenis: 'manis', grup: 'Gula & susu manis', harga: 3000, warna: '#F6E7B4', kuat: 1.8 },
  { id: 'madu', label: 'Madu', jenis: 'manis', grup: 'Gula & susu manis', harga: 4000, warna: '#E0A11E', kuat: 2.5 },
  { id: 'krimer', label: 'Krimer', jenis: 'manis', grup: 'Gula & susu manis', harga: 3000, warna: '#FBF1D3', warnaAduk: '#FFFBEF', kuat: 2.5 },
  { id: 'vanila', label: 'Vanila', jenis: 'manis', grup: 'Sirup', harga: 3000, warna: '#EBC670', warnaAduk: '#E5A92E', kuat: 3 },
  { id: 'hazelnut', label: 'Hazelnut', jenis: 'manis', grup: 'Sirup', harga: 3000, warna: '#9B6B3F', warnaAduk: '#7E4A1E', kuat: 3 },
  { id: 'butterscotch', label: 'Butter Scotch', jenis: 'manis', grup: 'Sirup', harga: 3000, warna: '#D79A3C', kuat: 3 },
  { id: 'pandan', label: 'Pandan', jenis: 'manis', grup: 'Sirup', harga: 3000, warna: '#5DAA4A', kuat: 2.5 },
  { id: 'mint', label: 'Mint', jenis: 'manis', grup: 'Sirup', harga: 3000, warna: '#6FD0B4', kuat: 2.5 },
  { id: 'leci', label: 'Leci', jenis: 'manis', grup: 'Sirup', harga: 3000, warna: '#F2CFD2', kuat: 2 },
  { id: 'rose', label: 'Mawar', jenis: 'manis', grup: 'Sirup', harga: 3000, warna: '#E2527E', kuat: 2.5 },
  { id: 'boba', label: 'Boba', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 4000, warna: '#2B1A14', kuat: 0.4 },
  { id: 'jelly', label: 'Jelly', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 3000, warna: '#F7A93B', kuat: 0.3 },
  { id: 'cincau', label: 'Cincau', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 3000, warna: '#1C2A1C', kuat: 0.5 },
  { id: 'nata', label: 'Nata de Coco', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 3000, warna: '#EDF4E4', kuat: 0.2 },
  { id: 'popping', label: 'Popping Boba', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 5000, warna: '#FF6F59', kuat: 0.3 },
  { id: 'pudding', label: 'Puding', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 4000, warna: '#FFD45C', kuat: 0.4 },
  { id: 'kopijelly', label: 'Jelly Kopi', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 4000, warna: '#5A3320', kuat: 0.4 },
  { id: 'aloe', label: 'Lidah Buaya', jenis: 'topping', grup: 'Isi di dalam gelas', harga: 3000, warna: '#C9E6AE', kuat: 0.2 },
  { id: 'krim', label: 'Krim Kocok', jenis: 'topping', grup: 'Krim & es krim', harga: 3000, warna: '#FFF3DF', warnaAduk: '#FFF6E4', kuat: 1.8, perluCairan: true },
  { id: 'eskrim', label: 'Es Krim Vanila', jenis: 'topping', grup: 'Krim & es krim', harga: 6000, warna: '#FFE7AE', warnaAduk: '#FFF0C9', kuat: 2.2, perluCairan: true },
  { id: 'escoklat', label: 'Es Krim Coklat', jenis: 'topping', grup: 'Krim & es krim', harga: 6000, warna: '#8A5438', kuat: 2.4, perluCairan: true },
  { id: 'esstroberi', label: 'Es Krim Stroberi', jenis: 'topping', grup: 'Krim & es krim', harga: 6000, warna: '#F6A4B4', kuat: 2.2, perluCairan: true },
  { id: 'karamel', label: 'Karamel', jenis: 'topping', grup: 'Saus', harga: 3000, warna: '#C77F2A', kuat: 2.2, perluCairan: true },
  { id: 'saus', label: 'Saus Coklat', jenis: 'topping', grup: 'Saus', harga: 3000, warna: '#4A2210', kuat: 2.6, perluCairan: true },
  { id: 'sausstroberi', label: 'Saus Stroberi', jenis: 'topping', grup: 'Saus', harga: 3000, warna: '#D8344F', kuat: 2.2, perluCairan: true },
  { id: 'sausmatcha', label: 'Saus Matcha', jenis: 'topping', grup: 'Saus', harga: 4000, warna: '#5F8F36', kuat: 2.2, perluCairan: true },
  { id: 'sausmangga', label: 'Saus Mangga', jenis: 'topping', grup: 'Saus', harga: 3000, warna: '#F2A410', kuat: 2, perluCairan: true },
  { id: 'bubuk', label: 'Kakao', jenis: 'topping', grup: 'Bubuk', harga: 2000, warna: '#6F3F1F', warnaAduk: '#4E2812', kuat: 2.5, perluCairan: true },
  { id: 'kayumanis', label: 'Kayu Manis', jenis: 'topping', grup: 'Bubuk', harga: 2000, warna: '#B4652C', kuat: 2, perluCairan: true },
  { id: 'bubukmatcha', label: 'Bubuk Matcha', jenis: 'topping', grup: 'Bubuk', harga: 3000, warna: '#7BA23F', kuat: 2, perluCairan: true },
  { id: 'oreo', label: 'Oreo', jenis: 'topping', grup: 'Taburan', harga: 4000, warna: '#2A2224', warnaAduk: '#3A3234', kuat: 2, perluCairan: true },
  { id: 'mallow', label: 'Mallow', jenis: 'topping', grup: 'Taburan', harga: 3000, warna: '#FFC4D0', kuat: 1.2, perluCairan: true },
  { id: 'meses', label: 'Meses', jenis: 'topping', grup: 'Taburan', harga: 2000, warna: '#7A4A9E', kuat: 1, perluCairan: true },
  { id: 'chips', label: 'Choco Chips', jenis: 'topping', grup: 'Taburan', harga: 3000, warna: '#53301C', kuat: 1.6, perluCairan: true },
  { id: 'kacang', label: 'Kacang', jenis: 'topping', grup: 'Taburan', harga: 3000, warna: '#C99552', kuat: 1, perluCairan: true },
  { id: 'keju', label: 'Keju Parut', jenis: 'topping', grup: 'Taburan', harga: 4000, warna: '#F7CF3E', kuat: 1, perluCairan: true },
  { id: 'irisalmond', label: 'Iris Almond', jenis: 'topping', grup: 'Taburan', harga: 4000, warna: '#E9CE9C', kuat: 0.8, perluCairan: true },
  { id: 'regal', label: 'Biskuit Regal', jenis: 'topping', grup: 'Taburan', harga: 3000, warna: '#D6A25A', kuat: 1.4, perluCairan: true },
  { id: 'ceri', label: 'Ceri', jenis: 'topping', grup: 'Hiasan', harga: 3000, warna: '#C71F37', kuat: 0.3, perluCairan: true },
  { id: 'buahstroberi', label: 'Buah Stroberi', jenis: 'topping', grup: 'Hiasan', harga: 4000, warna: '#E63946', kuat: 0.3, perluCairan: true },
  { id: 'buahlemon', label: 'Iris Lemon', jenis: 'topping', grup: 'Hiasan', harga: 2000, warna: '#F6E05E', kuat: 0.3, perluCairan: true },
  { id: 'wafer', label: 'Wafer Stick', jenis: 'topping', grup: 'Hiasan', harga: 3000, warna: '#C8893F', kuat: 0.3, perluCairan: true },
  { id: 'daunmint', label: 'Daun Mint', jenis: 'topping', grup: 'Hiasan', harga: 1000, warna: '#3E9B52', kuat: 0.3, perluCairan: true },
];

export const cariBahan = (id: BahanId) => BAHAN.find((b) => b.id === id)!;
// Sebagai tambahan di menu, porsinya lebih kecil daripada isian racik.
const HARGA_TAMBAHAN: Partial<Record<BahanId, number>> = { espresso: 5000, oat: 6000 };
export const hargaTambahan = (b: Bahan) => HARGA_TAMBAHAN[b.id] ?? b.harga;
export const labelTambahan = (b: Bahan) => (b.id === 'espresso' ? 'Extra shot' : b.label);

// Batas per gelas, dipakai layar Racik, halaman menu, dan server yang menghitung pesanan.
export const BATAS_BAHAN = { isian: 3, manis: 3, topping: 5 } as const;
const NAMA_JENIS = { isian: 'isian', manis: 'pemanis', topping: 'topping' } as const;
export const penuhJenis = (ids: BahanId[], baru: BahanId) => {
  const j = cariBahan(baru).jenis;
  return ids.filter((x) => cariBahan(x).jenis === j).length >= BATAS_BAHAN[j];
};
export const pesanBatas = (baru: BahanId) => `Maksimal ${BATAS_BAHAN[cariBahan(baru).jenis]} ${NAMA_JENIS[cariBahan(baru).jenis]} per gelas`;
// null kalau boleh; kalau tidak, kalimat untuk pengguna
export const periksaBatas = (ids: BahanId[]) => {
  for (const id of ids) {
    const j = cariBahan(id).jenis;
    if (ids.filter((x) => cariBahan(x).jenis === j).length > BATAS_BAHAN[j]) return pesanBatas(id);
  }
  return null;
};

export const adaIsian = (ids: BahanId[]) => ids.some((id) => cariBahan(id).jenis === 'isian');

// Bahan cair, urut dari dasar gelas ke atas.
export const LAPISAN: BahanId[] = [
  'aren', 'gula', 'kental', 'madu', 'krimer', 'vanila', 'hazelnut', 'butterscotch', 'pandan', 'mint', 'leci', 'rose',
  'alpukat', 'mangga', 'stroberi', 'cokelat', 'redvelvet', 'taro', 'matcha', 'yogurt', 'susu', 'kedelai',
  'almond', 'oat', 'jeruk', 'lemon', 'thaitea', 'tehhijau', 'teh', 'kelapa', 'soda', 'espresso',
];

// Tinggi cairan saat gelas penuh dan tinggi satu lapisan pemanis (px, koordinat gelas).
export const PENUH = 215;
const TEBAL_MANIS = 26;
const MAKS_MANIS = 100;

// Tinggi tiap lapisan, urut seperti LAPISAN. Pemanis selalu tipis, lalu semua isian berbagi
// sisa gelas, jadi satu isian saja sudah memenuhi gelas.
export const tinggiLapisan = (ids: BahanId[]) => {
  const dipakai = LAPISAN.filter((id) => ids.includes(id)).map(cariBahan);
  const jumlahManis = dipakai.filter((b) => b.jenis === 'manis').length;
  const tebalManis = Math.min(TEBAL_MANIS, MAKS_MANIS / Math.max(1, jumlahManis));
  const sisa = PENUH - jumlahManis * tebalManis;
  const porsi = dipakai.reduce((s, b) => s + (b.porsi ?? 0), 0);
  return LAPISAN.map((id) => {
    if (!ids.includes(id)) return 0;
    const b = cariBahan(id);
    return b.jenis === 'manis' ? tebalManis : (sisa * (b.porsi ?? 0)) / porsi;
  });
};

export const SELISIH_DINGIN = 3000; // minuman dingin lebih mahal daripada panas

export const UKURAN = [
  { label: 'Reguler', ml: 350, tambah: 0 },
  { label: 'Large', ml: 500, tambah: 4000 },
];

export const rupiah = (n: number) =>
  'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Harga persis jumlah yang tertulis di layar. Gelas yang masih kosong Rp0.
export const hitungHarga = (ids: BahanId[], ukuran = 0, panas = false) =>
  ids.length === 0
    ? 0
    : UKURAN[ukuran].tambah +
      (panas ? 0 : SELISIH_DINGIN) +
      BAHAN.filter((b) => ids.includes(b.id)).reduce((s, b) => s + b.harga, 0);

const SEBUTAN: Partial<Record<BahanId, string>> = { espresso: 'Kopi' };

// Nama mengikuti isi gelas: tanpa espresso tidak disebut kopi. Racikan ramai disingkat.
export const namaMinuman = (ids: BahanId[], panas = false) => {
  const kata = BAHAN.filter((b) => ids.includes(b.id)).map((b) => SEBUTAN[b.id] ?? b.label);
  const isi = kata.length > 4 ? `${kata.slice(0, 3).join(' ')} Spesial` : kata.join(' ');
  return panas ? `${isi} Panas` : `Es ${isi}`;
};

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (v: number[]) =>
  '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');

// Warna akhir setelah diaduk: rata-rata semua bahan dan topping di gelas, ditimbang
// banyaknya dan kekuatan warnanya.
const TAKARAN_TOPPING = 30;
export const warnaCampur = (ids: BahanId[]) => {
  const tinggi = tinggiLapisan(ids);
  let total = 0;
  const sum = [0, 0, 0];
  ids.forEach((id) => {
    const b = cariBahan(id);
    const banyak = b.jenis === 'topping' ? TAKARAN_TOPPING : tinggi[LAPISAN.indexOf(id)];
    const w = banyak * (b.kuat ?? 1);
    const c = hex(b.warnaAduk ?? b.warna);
    total += w;
    for (let k = 0; k < 3; k++) sum[k] += c[k] * w;
  });
  return total === 0 ? '#B87A4E' : toHex(sum.map((s) => s / total));
};

// Versi lebih terang untuk buih di permukaan.
export const terangkan = (warna: string, p = 0.42) => toHex(hex(warna).map((v) => v + (255 - v) * p));
