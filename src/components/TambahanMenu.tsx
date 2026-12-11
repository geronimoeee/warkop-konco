// Tambahan untuk minuman dari menu: isian, pemanis, dan topping. Daftarnya sama dengan layar Racik.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BAHAN, hargaTambahan, labelTambahan, penuhJenis, pesanBatas, type Bahan, type BahanId } from '../data';
import { getar } from '../haptics';
import { rupiah } from '../lib/format';
import { C } from '../theme';
import { Ikon } from './Ikon';
import { useToast } from './Toast';
import { Tekan } from './ui';

const BAGIAN: { jenis: Bahan['jenis']; judul: string }[] = [
  { jenis: 'isian', judul: 'Tambah isian' },
  { jenis: 'manis', judul: 'Tambah pemanis' },
  { jenis: 'topping', judul: 'Topping' },
];

export function TambahanMenu({
  kopi,
  dipilih,
  habis,
  ubah,
}: {
  kopi: boolean;
  dipilih: BahanId[];
  habis: string[];
  ubah: (ids: BahanId[]) => void;
}) {
  const [buka, setBuka] = useState<Bahan['jenis'] | null>(null);
  const tampil = useToast((s) => s.tampil);

  return (
    <View style={{ gap: 10 }}>
      {BAGIAN.map(({ jenis, judul }) => {
        // extra shot hanya untuk menu kopi
        const daftar = BAHAN.filter((b) => b.jenis === jenis && (b.id !== 'espresso' || kopi));
        const n = daftar.filter((b) => dipilih.includes(b.id)).length;
        const terbuka = buka === jenis;
        return (
          <View key={jenis} style={s.kotak}>
            <Tekan skala={0.98} onPress={() => setBuka(terbuka ? null : jenis)}>
              <View style={s.kepala}>
                <Text style={s.judul}>
                  {judul} <Text style={s.opsional}>(opsional)</Text>
                </Text>
                <Text style={[s.ringkas, n > 0 && { color: C.hijau, fontWeight: '800' }]}>
                  {n > 0 ? `${n} dipilih` : `${daftar.length} pilihan`} {terbuka ? '▲' : '▼'}
                </Text>
              </View>
            </Tekan>
            {terbuka &&
              Array.from(new Set(daftar.map((b) => b.grup))).map((grup) => (
                <View key={grup} style={{ gap: 6 }}>
                  <Text style={s.grup}>{grup}</Text>
                  <View style={s.deret}>
                    {daftar
                      .filter((b) => b.grup === grup)
                      .map((b) => {
                        const on = dipilih.includes(b.id);
                        const kosong = habis.includes(b.id);
                        return (
                          <Tekan
                            key={b.id}
                            skala={0.94}
                            onPress={() => {
                              if (kosong) {
                                getar.tolak();
                                tampil(`${labelTambahan(b)} sedang habis`);
                                return;
                              }
                              if (!on && penuhJenis(dipilih, b.id)) {
                                getar.tolak();
                                tampil(pesanBatas(b.id));
                                return;
                              }
                              getar.pilih();
                              ubah(on ? dipilih.filter((x) => x !== b.id) : [...dipilih, b.id]);
                            }}
                            style={[s.pil, on && !kosong && s.pilOn, kosong && { opacity: 0.45 }]}
                          >
                            {on && !kosong && <Ikon n="check" size={13} color={C.hijau} w={3} />}
                            <Text style={[s.pilTeks, on && !kosong && { color: C.hijau }]}>
                              {labelTambahan(b)} {kosong ? '(habis)' : `+${rupiah(hargaTambahan(b))}`}
                            </Text>
                          </Tekan>
                        );
                      })}
                  </View>
                </View>
              ))}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  kotak: { borderRadius: 16, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', padding: 12, gap: 10 },
  kepala: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  judul: { fontSize: 15, fontWeight: '800', color: C.teks },
  opsional: { fontWeight: '500', color: C.abu, fontSize: 12.5 },
  ringkas: { fontSize: 12.5, color: C.abu },
  grup: { fontSize: 12, fontWeight: '800', color: C.abu },
  deret: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 12, borderWidth: 1.5, borderColor: C.garis, backgroundColor: '#fff', paddingHorizontal: 11, paddingVertical: 8 },
  pilOn: { borderColor: C.hijauGaris, backgroundColor: C.hijauMuda },
  pilTeks: { fontSize: 12.5, fontWeight: '700', color: C.abu2 },
});
