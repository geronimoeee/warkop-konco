import { create } from 'zustand';

export const usePromo = create<{ kode: string | null; pakai: (k: string | null) => void }>((set) => ({
  kode: null,
  pakai: (kode) => set({ kode }),
}));
