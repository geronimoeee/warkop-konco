export type Kategori = 'kopi' | 'nonkopi' | 'makanan';
export type Bentuk = 'gelas' | 'mug' | 'piring';

export type Produk = {
  id: string;
  nama: string;
  kategori: Kategori;
  harga: number;
  deskripsi: string;
  rating: number;
  terjual: number;
  warna: string;
  bentuk: Bentuk;
  populer?: boolean;
  baru?: boolean;
  bisaPanas?: boolean;
  habis?: boolean;
  ratingTotal?: number;
  ratingJumlah?: number;
};

export const KATEGORI: { id: Kategori | 'semua'; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'kopi', label: 'Kopi' },
  { id: 'nonkopi', label: 'Non-Kopi' },
  { id: 'makanan', label: 'Makanan' },
];

const MENU_RAW: Produk[] = [
  { id: 'kopi-susu-aren', nama: 'Es Kopi Susu Gula Aren', kategori: 'kopi', harga: 18000, deskripsi: 'Espresso, susu segar, dan gula aren asli. Manis legit, cocok untuk teman sore.', rating: 4.9, terjual: 2380, warna: '#A8754F', bentuk: 'gelas', populer: true },
  { id: 'americano', nama: 'Americano', kategori: 'kopi', harga: 16000, deskripsi: 'Double shot espresso dengan air. Bersih, pahit yang seimbang.', rating: 4.6, terjual: 980, warna: '#3B2418', bentuk: 'gelas', bisaPanas: true },
  { id: 'latte', nama: 'Caffe Latte', kategori: 'kopi', harga: 22000, deskripsi: 'Espresso dengan susu steam yang lembut dan creamy.', rating: 4.8, terjual: 1560, warna: '#C79A6B', bentuk: 'gelas', populer: true, bisaPanas: true },
  { id: 'cappuccino', nama: 'Cappuccino', kategori: 'kopi', harga: 24000, deskripsi: 'Espresso, susu, dan foam tebal. Klasik yang tidak pernah salah.', rating: 4.7, terjual: 870, warna: '#B88A5E', bentuk: 'mug' },
  { id: 'caramel-macchiato', nama: 'Caramel Macchiato', kategori: 'kopi', harga: 26000, deskripsi: 'Susu vanila, espresso, dan saus karamel di atasnya.', rating: 4.8, terjual: 1210, warna: '#C98B4B', bentuk: 'gelas', baru: true, bisaPanas: true },
  { id: 'espresso', nama: 'Espresso', kategori: 'kopi', harga: 14000, deskripsi: 'Satu shot pekat dengan crema tebal. Untuk yang serius.', rating: 4.5, terjual: 540, warna: '#2E1C14', bentuk: 'mug' },
  { id: 'tubruk', nama: 'Kopi Tubruk Konco', kategori: 'kopi', harga: 12000, deskripsi: 'Kopi tubruk lokal, diseduh panas dengan gula pasir.', rating: 4.6, terjual: 760, warna: '#2C1B13', bentuk: 'mug' },
  { id: 'matcha', nama: 'Matcha Latte', kategori: 'nonkopi', harga: 24000, deskripsi: 'Matcha Jepang dengan susu. Hijau, segar, dan lembut.', rating: 4.7, terjual: 1090, warna: '#8DB36B', bentuk: 'gelas', populer: true, bisaPanas: true },
  { id: 'choco-hazelnut', nama: 'Choco Hazelnut', kategori: 'nonkopi', harga: 22000, deskripsi: 'Coklat pekat dengan sirup hazelnut dan susu.', rating: 4.6, terjual: 830, warna: '#6B3E2A', bentuk: 'gelas', bisaPanas: true },
  { id: 'teh-tarik', nama: 'Teh Tarik', kategori: 'nonkopi', harga: 15000, deskripsi: 'Teh hitam pekat dengan susu kental manis, ditarik sampai berbusa.', rating: 4.5, terjual: 650, warna: '#C9894E', bentuk: 'mug' },
  { id: 'lemon-tea', nama: 'Lemon Tea', kategori: 'nonkopi', harga: 15000, deskripsi: 'Teh dingin dengan perasan lemon segar.', rating: 4.4, terjual: 710, warna: '#E8C547', bentuk: 'gelas' },
  { id: 'red-velvet', nama: 'Red Velvet Latte', kategori: 'nonkopi', harga: 23000, deskripsi: 'Susu red velvet dengan topping krim keju tipis.', rating: 4.7, terjual: 920, warna: '#B5303B', bentuk: 'gelas', baru: true },
  { id: 'roti-bakar', nama: 'Roti Bakar Coklat Keju', kategori: 'makanan', harga: 18000, deskripsi: 'Roti tebal dipanggang, isi coklat leleh dan parutan keju.', rating: 4.8, terjual: 1420, warna: '#D9A441', bentuk: 'piring', populer: true },
  { id: 'croissant', nama: 'Butter Croissant', kategori: 'makanan', harga: 20000, deskripsi: 'Croissant berlapis dengan mentega, renyah di luar, lembut di dalam.', rating: 4.6, terjual: 690, warna: '#E0A44A', bentuk: 'piring' },
  { id: 'kentang', nama: 'French Fries', kategori: 'makanan', harga: 16000, deskripsi: 'Kentang goreng renyah dengan bumbu asin dan saus sambal.', rating: 4.4, terjual: 860, warna: '#F0C050', bentuk: 'piring' },
  { id: 'nasi-goreng', nama: 'Nasi Goreng Konco', kategori: 'makanan', harga: 25000, deskripsi: 'Nasi goreng kampung, telur mata sapi, dan kerupuk.', rating: 4.7, terjual: 1100, warna: '#C9772E', bentuk: 'piring' },
];

// Menu bawaan dimulai dari nol; rating dan terjual hanya dari pesanan dan ulasan nyata.
export const MENU: Produk[] = MENU_RAW.map((p) => ({ ...p, rating: 0, terjual: 0 }));

export const cariProduk = (id: string) => MENU.find((p) => p.id === id);

export const adaOpsiMinuman = (p: Produk) => p.kategori !== 'makanan';

export const UKURAN_PRODUK = [
  { label: 'Reguler', ml: 350, tambah: 0 },
  { label: 'Large', ml: 500, tambah: 4000 },
];
export const GULA = ['Tanpa gula', 'Sedikit', 'Normal', 'Manis'];
