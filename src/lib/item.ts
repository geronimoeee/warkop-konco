import { SELISIH_DINGIN } from '../data';
import type { Produk } from '../menu';
import type { ItemBaru, ItemKeranjang } from '../store/cart';

// Minuman yang bisa dipesan dingin maupun panas. Harga menu adalah harga dinginnya.
export const duaSuhu = (p: Produk) => p.kategori !== 'makanan' && p.bentuk !== 'mug' && !!p.bisaPanas;

export function itemDefault(p: Produk, panas = false): ItemBaru {
  const minum = p.kategori !== 'makanan';
  const tambahan = panas && duaSuhu(p) ? -SELISIH_DINGIN : 0;
  return {
    produkId: p.id,
    nama: p.nama,
    harga: p.harga + tambahan,
    tambahan,
    ukuran: minum ? 'Reguler · 350 ml' : '',
    opsi: minum ? [p.bentuk === 'mug' || (panas && duaSuhu(p)) ? 'Panas' : 'Dingin', 'Gula normal'] : [],
    catatan: '',
    bahan: [],
    besar: false,
    panas: minum && (p.bentuk === 'mug' || (panas && duaSuhu(p))),
    gula: 2,
  };
}

// Harga satuan mengikuti harga menu terbaru, ditambah selisih ukuran dan topping saat dipilih.
export function hargaSekarang(i: ItemKeranjang, menu: Produk[]) {
  if (!i.produkId || i.tambahan === undefined) return i.harga;
  const p = menu.find((m) => m.id === i.produkId);
  return p ? p.harga + i.tambahan : i.harga;
}
