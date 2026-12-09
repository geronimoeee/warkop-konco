import { create } from 'zustand';

export type HalamanStaf = 'staf' | 'promo' | 'rekap' | 'kas';

// Jendela menu staf dan halaman yang dibuka darinya, dipakai oleh tab bawah dan Beranda.
export const useMenuStaf = create<{
  sheet: boolean;
  halaman: HalamanStaf | null;
  bukaSheet: () => void;
  tutupSheet: () => void;
  buka: (halaman: HalamanStaf) => void;
  tutup: () => void;
}>((set) => ({
  sheet: false,
  halaman: null,
  bukaSheet: () => set({ sheet: true }),
  tutupSheet: () => set({ sheet: false }),
  buka: (halaman) => set({ halaman }),
  tutup: () => set({ halaman: null }),
}));
