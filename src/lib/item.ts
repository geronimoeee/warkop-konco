import { SELISIH_DINGIN, cariBahan, hargaTambahan, labelTambahan, type BahanId } from '../data';
import { GULA, UKURAN_PRODUK, type Produk } from '../menu';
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

export type PilihanMinum = { besar: boolean; panas: boolean; gula: number; bahan: BahanId[] };

// Item dengan ukuran, suhu, gula, dan tambahan pilihan. Hitungannya sama dengan server/harga.ts.
export function itemPilihan(p: Produk, x: PilihanMinum): ItemBaru {
  const minum = p.kategori !== 'makanan';
  const dua = duaSuhu(p);
  const panas = minum && (p.bentuk === 'mug' || (dua && x.panas));
  const besar = minum && x.besar;
  const bahan = minum ? x.bahan : [];
  const u = UKURAN_PRODUK[besar ? 1 : 0];
  const tambahan = (besar ? u.tambah : 0) - (panas && dua ? SELISIH_DINGIN : 0) + bahan.reduce((n, id) => n + hargaTambahan(cariBahan(id)), 0);
  return {
    produkId: p.id,
    nama: p.nama,
    harga: p.harga + tambahan,
    tambahan,
    ukuran: minum ? `${u.label} · ${u.ml} ml` : '',
    opsi: minum ? [panas ? 'Panas' : 'Dingin', `Gula ${GULA[x.gula].toLowerCase()}`, ...bahan.map((id) => labelTambahan(cariBahan(id)))] : [],
    catatan: '',
    bahan,
    besar,
    panas,
    gula: x.gula,
  };
}

// Harga satuan mengikuti harga menu terbaru, ditambah selisih ukuran dan topping saat dipilih.
export function hargaSekarang(i: ItemKeranjang, menu: Produk[]) {
  if (!i.produkId || i.tambahan === undefined) return i.harga;
  const p = menu.find((m) => m.id === i.produkId);
  return p ? p.harga + i.tambahan : i.harga;
}
