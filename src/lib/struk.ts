// Struk untuk printer kasir (lebar 58 mm). Dicetak lewat dialog cetak peramban, jadi bisa ke printer
// struk USB/Bluetooth yang terpasang di perangkat, atau disimpan sebagai PDF.
import { Platform } from 'react-native';
import type { Pesanan } from '../store/pesanan';
import { rupiah, tanggal, jam } from './format';

const aman = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const NAMA_BAYAR = { qris: 'QRIS', ewallet: 'E-Wallet', transfer: 'Transfer', online: 'Online', tunai: 'Tunai' };
const baris = (kiri: string, kanan: string, tebal = false) =>
  `<div class="b${tebal ? ' t' : ''}"><span>${aman(kiri)}</span><span>${aman(kanan)}</span></div>`;

export function isiStruk(o: Pesanan, alamatToko: string) {
  const tujuan = o.metode === 'meja' ? `Meja ${o.meja ?? '?'}` : o.metode === 'antar' ? 'Diantar' : 'Bungkus / ambil';
  const items = o.items
    .map(
      (i) =>
        `<div>${aman(i.nama)}</div>` +
        (i.opsi.length ? `<div class="k">${aman([i.ukuran, ...i.opsi].filter(Boolean).join(', '))}</div>` : '') +
        (i.catatan ? `<div class="k">"${aman(i.catatan)}"</div>` : '') +
        baris(`${i.jumlah} x ${rupiah(i.harga)}`, rupiah(i.harga * i.jumlah)),
    )
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Struk ${aman(o.id)}</title><style>
@page { margin: 0; }
body { width: 54mm; margin: 0 auto; padding: 3mm 0 8mm; background: #fff; font: 11px/1.35 monospace; color: #000; }
h1 { font-size: 14px; margin: 0; text-align: center; }
.c { text-align: center; }
.k { font-size: 10px; }
.b { display: flex; justify-content: space-between; gap: 6px; }
.t { font-weight: bold; font-size: 13px; }
hr { border: 0; border-top: 1px dashed #000; margin: 5px 0; }
</style></head><body>
<h1>Warkop Konco</h1>
<div class="c k">${aman(alamatToko)}</div>
<hr>
${baris(o.id, `${tanggal(o.dibuat)} ${jam(o.dibuat)}`)}
${baris(tujuan, ['Bungkus', `Meja ${o.meja}`].includes(o.namaPelanggan) ? '' : o.namaPelanggan)}
${o.dibuatOleh ? baris('Kasir', o.dibuatOleh.nama) : ''}
<hr>
${items}
<hr>
${baris('Subtotal', rupiah(o.subtotal))}
${o.diskon ? baris('Diskon', `-${rupiah(o.diskon)}`) : ''}
${o.layanan ? baris('Layanan', rupiah(o.layanan)) : ''}
${o.ongkir ? baris('Ongkir', rupiah(o.ongkir)) : ''}
${baris('TOTAL', rupiah(o.total), true)}
${o.uangDiterima !== undefined ? baris('Diterima', rupiah(o.uangDiterima)) + baris('Kembali', rupiah(o.kembalian ?? 0)) : ''}
${baris(`Bayar ${NAMA_BAYAR[o.bayar]}`, o.lunas ? 'LUNAS' : 'BELUM BAYAR')}
<hr>
<div class="c">Terima kasih</div>
</body></html>`;
}

export function cetakStruk(o: Pesanan, alamatToko: string): boolean {
  if (Platform.OS !== 'web') return false;
  // bingkai tersembunyi, supaya tidak kena pemblokir pop-up dan aplikasinya tidak ikut tercetak
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  if (!d) return false;
  d.open();
  d.write(isiStruk(o, alamatToko));
  d.close();
  setTimeout(() => {
    f.contentWindow?.focus();
    f.contentWindow?.print();
    setTimeout(() => f.remove(), 60000);
  }, 150);
  return true;
}
