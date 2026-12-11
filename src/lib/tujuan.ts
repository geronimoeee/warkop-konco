// Halaman yang dituju sesudah tamu selesai masuk. Tanpa ini, pembeli yang masuk dari keranjang
// terlempar ke Beranda karena layar masuk ditutup oleh penjaga rute.
let tujuan: '/keranjang' | null = null;

export const ingatTujuan = (t: typeof tujuan) => {
  tujuan = t;
};

export const ambilTujuan = () => {
  const t = tujuan;
  tujuan = null;
  return t;
};
