import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ItemKeranjang = {
  id: number;
  produkId?: string;
  nama: string;
  harga: number; // harga satuan, sudah termasuk ukuran dan topping
  ukuran: string;
  opsi: string[];
  catatan: string;
  tambahan?: number; // selisih harga dari harga menu (ukuran dan topping)
  bahan?: string[]; // id bahan dan topping; server menghitung harganya dari sini
  besar?: boolean;
  panas?: boolean;
  gula?: number;
  jumlah: number;
};

export type ItemBaru = Omit<ItemKeranjang, 'id' | 'jumlah'> & { jumlah?: number };

type CartState = {
  items: ItemKeranjang[];
  next: number;
  add: (item: ItemBaru) => void;
  ubah: (id: number, delta: number) => void;
  remove: (id: number) => void;
  clear: () => void;
};

const kunci = (i: ItemBaru) => [i.produkId ?? i.nama, i.ukuran, i.opsi.join(','), i.catatan].join('|');

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      next: 1,
      add: (item) =>
        set((s) => {
          const ada = s.items.find((i) => kunci(i) === kunci(item));
          if (ada) {
            return {
              items: s.items.map((i) =>
                i.id === ada.id ? { ...i, jumlah: i.jumlah + (item.jumlah ?? 1) } : i,
              ),
            };
          }
          return {
            items: [...s.items, { ...item, id: s.next, jumlah: item.jumlah ?? 1 }],
            next: s.next + 1,
          };
        }),
      ubah: (id, delta) =>
        set((s) => ({
          items: s.items
            .map((i) => (i.id === id ? { ...i, jumlah: i.jumlah + delta } : i))
            .filter((i) => i.jumlah > 0),
        })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'ks-cart', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export const hitungSubtotal = (items: ItemKeranjang[]) =>
  items.reduce((s, i) => s + i.harga * i.jumlah, 0);
export const hitungJumlah = (items: ItemKeranjang[]) => items.reduce((s, i) => s + i.jumlah, 0);
