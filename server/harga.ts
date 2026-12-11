// Menghitung ulang harga tiap item dari data menu di server. Harga dari HP tidak dipercaya.
import {
  BAHAN,
  SELISIH_DINGIN,
  UKURAN,
  adaIsian,
  cariBahan,
  hargaTambahan,
  hitungHarga,
  labelTambahan,
  namaMinuman,
  periksaBatas,
  type BahanId,
} from '../src/data';
import { GULA, type Produk } from '../src/menu';
import { GalatPesan } from './http';

export type ItemMasuk = {
  produkId?: unknown;
  nama?: unknown;
  besar?: unknown;
  panas?: unknown;
  gula?: unknown;
  bahan?: unknown;
  jumlah?: unknown;
  catatan?: unknown;
};

export type ItemJadi = {
  id: number;
  produkId?: string;
  nama: string;
  harga: number;
  tambahan?: number;
  ukuran: string;
  opsi: string[];
  catatan: string;
  bahan: string[];
  besar: boolean;
  panas: boolean;
  gula: number;
  jumlah: number;
};

const galat = (pesan: string) => new GalatPesan(400, pesan);
const teks = (v: unknown, maks: number) => (typeof v === 'string' ? v.trim().slice(0, maks) : '');

const idBahan = (v: unknown): BahanId[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 20) throw galat('Daftar bahan tidak sah');
  const ids = v.map((x) => BAHAN.find((b) => b.id === x)?.id);
  if (ids.some((x) => !x) || new Set(ids).size !== ids.length) throw galat('Ada bahan yang tidak dikenal');
  return ids as BahanId[];
};

export function hitungItem(
  masuk: ItemMasuk,
  nomor: number,
  menu: Map<string, Produk>,
  habisBahan: ReadonlySet<string>,
): ItemJadi {
  const jumlah = masuk.jumlah;
  if (typeof jumlah !== 'number' || !Number.isInteger(jumlah) || jumlah < 1 || jumlah > 20) throw galat('Jumlah item tidak sah');
  const besar = masuk.besar === true;
  const panas = masuk.panas === true;
  const gula = typeof masuk.gula === 'number' && Number.isInteger(masuk.gula) && masuk.gula >= 0 && masuk.gula < GULA.length ? masuk.gula : 2;
  const catatan = teks(masuk.catatan, 120);
  const ids = idBahan(masuk.bahan);

  const kosong = ids.find((id) => habisBahan.has(id));
  if (kosong) throw galat(`${cariBahan(kosong).label} sedang habis`);
  const batas = periksaBatas(ids);
  if (batas) throw galat(batas);

  const ukuran = UKURAN[besar ? 1 : 0];
  const labelUkuran = `${ukuran.label} · ${ukuran.ml} ml`;
  const labelBahan = ids.map((id) => labelTambahan(cariBahan(id)));

  if (masuk.produkId !== undefined) {
    const p = typeof masuk.produkId === 'string' ? menu.get(masuk.produkId) : undefined;
    if (!p) throw galat('Ada menu yang sudah tidak tersedia');
    if (p.habis) throw galat(`${p.nama} sedang habis`);
    const minum = p.kategori !== 'makanan';
    if (!minum && (besar || panas || ids.length > 0)) throw galat('Pilihan tidak sah untuk makanan');
    if (ids.includes('espresso') && p.kategori !== 'kopi') throw galat('Extra shot hanya untuk menu kopi');
    const dua = minum && p.bentuk !== 'mug' && !!p.bisaPanas;
    if (panas && minum && p.bentuk !== 'mug' && !p.bisaPanas) throw galat(`${p.nama} tidak tersedia panas`);
    const potong = panas && dua ? SELISIH_DINGIN : 0;
    const harga = p.harga + (minum && besar ? ukuran.tambah : 0) - potong + ids.reduce((s, id) => s + hargaTambahan(cariBahan(id)), 0);
    const suhu = p.bentuk === 'mug' || panas ? 'Panas' : 'Dingin';
    return {
      id: nomor,
      produkId: p.id,
      nama: p.nama,
      harga,
      tambahan: harga - p.harga,
      ukuran: minum ? labelUkuran : '',
      opsi: minum ? [suhu, `Gula ${GULA[gula].toLowerCase()}`, ...labelBahan] : [],
      catatan,
      bahan: ids,
      besar: minum && besar,
      panas: minum && suhu === 'Panas',
      gula,
      jumlah,
    };
  }

  // racikan sendiri: harus ada minimal satu isian
  if (!adaIsian(ids)) throw galat('Racikan harus punya isian');
  return {
    id: nomor,
    nama: namaMinuman(ids, panas),
    harga: hitungHarga(ids, besar ? 1 : 0, panas),
    ukuran: labelUkuran,
    opsi: [panas ? 'Panas' : 'Dingin', ...ids.map((id) => cariBahan(id).label)],
    catatan,
    bahan: ids,
    besar,
    panas,
    gula,
    jumlah,
  };
}
