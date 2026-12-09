export const rupiah = (n: number) =>
  'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const jam = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
};

export const tanggal = (t: number) =>
  new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const mmss = (detik: number) =>
  `${Math.floor(detik / 60)}:${String(detik % 60).padStart(2, '0')}`;

export const ONGKIR = 8000;
export const LAYANAN = 1000;

