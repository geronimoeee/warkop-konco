// Gambar kecil untuk satu item keranjang: menu jadi maupun racikan sendiri.
import { View } from 'react-native';
import { BAHAN, warnaCampur, type BahanId } from '../data';
import type { Produk } from '../menu';
import type { ItemKeranjang } from '../store/cart';
import { C } from '../theme';
import { Ilustrasi } from './Ilustrasi';

const WARNA_BAWAAN = '#C79A6B';

export function GambarItem({ item, menu }: { item: ItemKeranjang; menu: Produk[] }) {
  const p = menu.find((m) => m.id === item.produkId);
  const ids = (item.bahan ?? []).filter((id): id is BahanId => BAHAN.some((b) => b.id === id));
  const panas = item.opsi.includes('Panas');
  const makanan = p ? p.bentuk === 'piring' : !!item.produkId && !item.ukuran;
  const bentuk = makanan ? 'piring' : panas || p?.bentuk === 'mug' ? 'mug' : 'gelas';
  // racikan: isian dan pemanis sudah menjadi warna campuran, yang digambar tinggal toppingnya
  const racik = !item.produkId;
  const warna = racik ? (ids.length ? warnaCampur(ids) : WARNA_BAWAAN) : (p?.warna ?? WARNA_BAWAAN);
  const topping = racik ? ids.filter((id) => BAHAN.find((b) => b.id === id)?.jenis === 'topping') : ids;

  return (
    <View style={{ width: 64, height: 78, borderRadius: 14, backgroundColor: C.krem, alignItems: 'center', justifyContent: 'center' }}>
      <Ilustrasi bentuk={bentuk} warna={warna} lebar={58} topping={topping} diam />
    </View>
  );
}
