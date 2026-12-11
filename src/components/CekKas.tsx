// Cek kas per shift. Admin menghitung uang di laci; minus dibagi ke staf yang hadir.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getar } from '../haptics';
import { jam, rupiah } from '../lib/format';
import { Absen, kunciHari, msJam } from '../store/absensi';
import { useAuth } from '../store/auth';
import {
  CatatanKas,
  awalHari,
  bagiRata,
  hapusKas,
  langgananHadir,
  langgananKas,
  langgananLunasSejak,
  simpanKas,
  tandaiGanti,
} from '../store/kas';
import { Pesanan, usePesanan, waktuDari } from '../store/pesanan';
import { useStaf } from '../store/staf';
import { useToko } from '../store/toko';
import { C } from '../theme';
import { Ikon } from './Ikon';
import { KepalaSub } from './KepalaStaf';
import { useToast } from './Toast';
import { Baris, Kartu, Tombol } from './ui';

const angka = (t: string) => parseInt(t.replace(/\D/g, ''), 10) || 0;
const namaShift = (s: string) => (s === 'sore' ? 'Sore' : 'Pagi');
const tglPendek = (t: string) => t.split('-').reverse().join('/');

// Shift yang kemungkinan sedang ditutup, dilihat dari jam sekarang (WIB).
function dugaShift(pagiMulai: string, soreMulai: string) {
  const sekarang = Date.now();
  const hari = kunciHari(sekarang).tanggal;
  if (sekarang < msJam(hari, pagiMulai)) return { kemarin: true, shift: 'sore' as const };
  return { kemarin: false, shift: sekarang < msJam(hari, soreMulai) + 2 * 3600000 ? ('pagi' as const) : ('sore' as const) };
}

function Isian({ label, nilai, ubah, contoh }: { label: string; nilai: string; ubah: (v: string) => void; contoh: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput value={nilai} onChangeText={ubah} keyboardType="number-pad" placeholder={contoh} placeholderTextColor={C.abu} style={s.input} />
    </View>
  );
}

function Segmen<T extends string>({ daftar, nilai, ubah }: { daftar: [T, string][]; nilai: T; ubah: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {daftar.map(([id, label]) => (
        <Pressable key={id} onPress={() => ubah(id)} style={[s.pilih, nilai === id && s.pilihAktif]}>
          <Text style={[s.pilihTeks, nilai === id && { color: '#fff' }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function FormHitung({ terakhir }: { terakhir?: CatatanKas }) {
  const toko = useToko();
  const staf = useStaf((st) => st.daftar);
  const uid = useAuth((st) => st.user?.uid) ?? '';
  const nama = useAuth((st) => st.namaStaf);
  const tampil = useToast((st) => st.tampil);

  const [duga] = useState(() => dugaShift(toko.pagiMulai, toko.soreMulai));
  const [kini] = useState(() => Date.now());
  const [hari, setHari] = useState<'ini' | 'kemarin'>(duga.kemarin ? 'kemarin' : 'ini');
  const [shift, setShift] = useState<'pagi' | 'sore'>(duga.shift);
  const [modal, setModal] = useState(terakhir ? String(terakhir.modal) : '');
  const [keluar, setKeluar] = useState('');
  const [fisik, setFisik] = useState('');
  const [catatan, setCatatan] = useState('');
  const [lepas, setLepas] = useState<string[]>([]);
  const [lunas, setLunas] = useState<Pesanan[] | null>(null);
  const [hadir, setHadir] = useState<Absen[]>([]);
  const [yakin, setYakin] = useState(false);
  const [simpan, setSimpan] = useState(false);

  const tanggal = kunciHari(kini - (hari === 'kemarin' ? 86400000 : 0)).tanggal;
  const hariIni = kunciHari().tanggal;
  const sejak = useMemo(() => terakhir?.sampai ?? awalHari(hariIni), [terakhir?.sampai, hariIni]);

  useEffect(() => langgananLunasSejak(sejak, setLunas), [sejak]);
  useEffect(() => langgananHadir(tanggal, setHadir), [tanggal]);

  // pesanan yang jam server pelunasannya belum sampai belum ikut dihitung
  const pasti = (lunas ?? []).filter((o) => waktuDari(o.lunasAt) !== undefined);
  const tunaiDaftar = pasti.filter((o) => o.bayar === 'tunai' && o.status !== 'dibatalkan');
  const tunai = tunaiDaftar.reduce((n, o) => n + o.total, 0);
  const seharusnya = angka(modal) + tunai - angka(keluar);
  // pesanan tunai yang sudah selesai tetapi lupa ditandai lunas membuat kas terbaca lebih
  const semua = usePesanan((st) => st.daftar);
  const lupa = semua.filter((o) => o.bayar === 'tunai' && o.status === 'selesai' && !o.lunas && (waktuDari(o.selesaiAt) ?? 0) > sejak.toMillis());
  const uangLupa = lupa.reduce((n, o) => n + o.total, 0);
  const terisi = fisik.replace(/\D/g, '') !== '';
  const selisih = terisi ? angka(fisik) - seharusnya : 0;

  const orang = hadir.filter((a) => a.shift === shift && staf.find((x) => x.uid === a.uid)?.role !== 'admin');
  const ikut = orang.filter((a) => !lepas.includes(a.uid));
  const bagian = bagiRata(-selisih, ikut);

  const kirim = async () => {
    if (!terisi) return tampil('Isi uang yang dihitung di laci');
    if (!yakin) {
      setYakin(true);
      setTimeout(() => setYakin(false), 3000);
      return;
    }
    setYakin(false);
    setSimpan(true);
    try {
      const sampai = pasti.reduce((t, o) => {
        const x = o.lunasAt as typeof sejak;
        return x.seconds > t.seconds || (x.seconds === t.seconds && x.nanoseconds > t.nanoseconds) ? x : t;
      }, sejak);
      await simpanKas({
        dibuatOleh: { uid, nama: nama || 'Admin' },
        tanggal,
        shift,
        modal: angka(modal),
        tunai,
        jumlahPesanan: tunaiDaftar.length,
        keluar: angka(keluar),
        fisik: angka(fisik),
        selisih,
        catatan: catatan.trim(),
        sampai,
        tanggungan: bagian,
      });
      setFisik('');
      setKeluar('');
      setCatatan('');
      setLepas([]);
      getar.selesai();
      tampil('Hitungan kas disimpan');
    } catch {
      getar.tolak();
      tampil('Gagal menyimpan. Rules sudah dipublikasikan?');
    } finally {
      setSimpan(false);
    }
  };

  return (
    <Kartu style={{ gap: 12 }}>
      <Text style={s.judul}>Hitung laci sekarang</Text>
      <Segmen daftar={[['ini', 'Hari ini'], ['kemarin', 'Kemarin']]} nilai={hari} ubah={setHari} />
      <Segmen daftar={[['pagi', 'Shift Pagi'], ['sore', 'Shift Sore']]} nilai={shift} ubah={setShift} />
      <Isian label="Modal awal di laci (Rp)" nilai={modal} ubah={setModal} contoh="200000" />
      <Isian label="Pengeluaran dari laci: belanja, refund (Rp)" nilai={keluar} ubah={setKeluar} contoh="0" />
      <Isian label="Uang yang dihitung sekarang (Rp)" nilai={fisik} ubah={setFisik} contoh="Hitung lembar per lembar" />

      <View style={s.ringkas}>
        <Baris l={`Tunai tercatat (${tunaiDaftar.length} pesanan)`} r={lunas ? rupiah(tunai) : 'Memuat...'} />
        <Baris l="Seharusnya ada di laci" r={rupiah(seharusnya)} />
        {terisi && (
          <Text style={[s.selisih, { color: selisih < 0 ? C.merah : C.hijau }]}>
            {selisih === 0 ? 'Pas' : selisih < 0 ? `Minus ${rupiah(-selisih)}` : `Lebih ${rupiah(selisih)}`}
          </Text>
        )}
        {lupa.length > 0 && (
          <Text style={[s.kecil, { color: C.merah, fontWeight: '700' }]}>
            {lupa.length} pesanan tunai ({rupiah(uangLupa)}) sudah selesai tapi belum ditandai lunas. Tandai dulu di Antrean supaya hitungan pas.
          </Text>
        )}
        <Text style={s.kecil}>
          Dihitung sejak {terakhir ? `cek kas terakhir (${tglPendek(terakhir.tanggal)} ${namaShift(terakhir.shift)})` : 'pukul 00.00 hari ini'}. Hanya
          pesanan Tunai yang sudah ditandai lunas.
        </Text>
      </View>

      {selisih < 0 && (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Patungan: staf yang absen di shift ini</Text>
          {orang.length === 0 && <Text style={s.kecil}>Belum ada yang absen di shift ini, minus disimpan tanpa penanggung.</Text>}
          {orang.map((a) => {
            const on = !lepas.includes(a.uid);
            return (
              <Pressable key={a.uid} onPress={() => setLepas(on ? [...lepas, a.uid] : lepas.filter((x) => x !== a.uid))} style={[s.orang, on && s.orangOn]}>
                <View style={[s.centang, on && s.centangOn]}>{on && <Ikon n="check" size={12} color="#fff" w={3.5} />}</View>
                <Text style={s.orangNama}>{a.nama}</Text>
                <Text style={s.orangPeran}>{staf.find((x) => x.uid === a.uid)?.role ?? ''}</Text>
                <Text style={s.orangUang}>{rupiah(bagian.find((b) => b.uid === a.uid)?.jumlah ?? 0)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <TextInput value={catatan} onChangeText={setCatatan} placeholder="Catatan (opsional)" placeholderTextColor={C.abu} style={s.input} />
      <Tombol label={simpan ? 'Menyimpan...' : yakin ? 'Ketuk lagi untuk menyimpan' : 'Simpan hitungan'} onPress={kirim} disabled={simpan || !lunas} />
    </Kartu>
  );
}

export function CekKas({ tutup }: { tutup: () => void }) {
  const uid = useAuth((st) => st.user?.uid) ?? '';
  const admin = useAuth((st) => st.peran) === 'admin';
  const tampil = useToast((st) => st.tampil);
  const [data, setData] = useState<CatatanKas[] | null>(null);
  const [gagal, setGagal] = useState(false);
  const [hapus, setHapus] = useState('');

  useEffect(() => langgananKas(uid, admin, setData, () => setGagal(true)), [uid, admin]);

  const utang = (data ?? []).reduce(
    (n, k) => n + (k.sudahBayar.includes(uid) ? 0 : (k.tanggungan.find((t) => t.uid === uid)?.jumlah ?? 0)),
    0,
  );

  const ganti = async (k: CatatanKas, orang: string) => {
    try {
      await tandaiGanti(k.id, orang, !k.sudahBayar.includes(orang));
    } catch {
      tampil('Gagal mengubah status.');
    }
  };

  const buang = async (id: string) => {
    if (hapus !== id) {
      setHapus(id);
      setTimeout(() => setHapus(''), 3000);
      return;
    }
    try {
      await hapusKas(id);
      tampil('Hitungan dihapus');
    } catch {
      tampil('Gagal menghapus.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
      <KepalaSub judul="Cek kas" kembali={tutup} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {gagal && <Text style={s.kosong}>Data kas tidak bisa dibaca. Publikasikan dulu firestore.rules yang baru.</Text>}
        {/* form menunggu catatan terakhir terbaca supaya awal hitungannya benar */}
        {admin && data && <FormHitung key={data[0]?.id ?? 'awal'} terakhir={data[0]} />}

        {!admin && data && (
          <Kartu style={{ gap: 4 }}>
            <Text style={s.label}>Bagianmu yang belum diganti</Text>
            <Text style={[s.selisih, { color: utang > 0 ? C.merah : C.hijau, textAlign: 'left' }]}>{rupiah(utang)}</Text>
          </Kartu>
        )}

        {data && data.length === 0 && <Text style={s.kosong}>{admin ? 'Belum ada hitungan kas.' : 'Kamu belum pernah kena minus.'}</Text>}

        {(data ?? []).map((k, i) => (
          <Kartu key={k.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={s.judul}>
                {tglPendek(k.tanggal)} · {namaShift(k.shift)}
              </Text>
              <Text style={[s.status, { color: k.selisih < 0 ? C.merah : C.hijau }]}>
                {k.selisih === 0 ? 'Pas' : k.selisih < 0 ? `Minus ${rupiah(-k.selisih)}` : `Lebih ${rupiah(k.selisih)}`}
              </Text>
            </View>
            <Text style={s.kecil}>
              Dihitung {k.dibuatOleh.nama}
              {waktuDari(k.dibuat) ? ` pukul ${jam(waktuDari(k.dibuat)!)}` : ''}. Modal {rupiah(k.modal)} + tunai {rupiah(k.tunai)}
              {k.keluar ? ` - keluar ${rupiah(k.keluar)}` : ''}, di laci {rupiah(k.fisik)}.
            </Text>
            {!!k.catatan && <Text style={[s.kecil, { fontStyle: 'italic' }]}>{`"${k.catatan}"`}</Text>}
            {k.tanggungan.map((t) => {
              const sudah = k.sudahBayar.includes(t.uid);
              return (
                <View key={t.uid} style={s.orang}>
                  <Text style={s.orangNama}>
                    {t.nama}
                    {t.uid === uid ? ' (kamu)' : ''}
                  </Text>
                  <Text style={s.orangUang}>{rupiah(t.jumlah)}</Text>
                  <Pressable disabled={!admin} onPress={() => ganti(k, t.uid)} style={[s.pil, { backgroundColor: sudah ? C.hijauMuda : '#F7DDD8' }]}>
                    <Text style={[s.pilTeks, { color: sudah ? C.hijau : C.merah }]}>{sudah ? 'Sudah ganti' : 'Belum ganti'}</Text>
                  </Pressable>
                </View>
              );
            })}
            {admin && i === 0 && (
              <Pressable onPress={() => buang(k.id)} hitSlop={8}>
                <Text style={s.hapus}>{hapus === k.id ? 'Ketuk lagi untuk menghapus' : 'Salah hitung? Hapus'}</Text>
              </Pressable>
            )}
          </Kartu>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  judul: { fontSize: 15, fontWeight: '900', color: C.teks },
  label: { fontSize: 13, fontWeight: '700', color: C.abu2 },
  input: { backgroundColor: C.bg, borderRadius: 12, borderWidth: 1, borderColor: C.garis, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5, color: C.teks, outlineStyle: 'none' } as never,
  pilih: { flex: 1, alignItems: 'center', borderRadius: 18, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', paddingVertical: 9 },
  pilihAktif: { backgroundColor: C.hijau, borderColor: C.hijau },
  pilihTeks: { fontSize: 13, fontWeight: '800', color: C.abu2 },
  ringkas: { backgroundColor: '#F7F4EC', borderRadius: 14, padding: 12, gap: 6 },
  selisih: { fontSize: 22, fontWeight: '900', textAlign: 'center' },
  kecil: { fontSize: 12, color: C.abu, lineHeight: 17 },
  orang: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: C.garis, backgroundColor: '#fff', padding: 10 },
  orangOn: { borderColor: C.hijauGaris },
  centang: { width: 18, height: 18, borderRadius: 6, borderWidth: 1.5, borderColor: C.garis, alignItems: 'center', justifyContent: 'center' },
  centangOn: { backgroundColor: C.hijau, borderColor: C.hijau },
  orangNama: { flex: 1, fontSize: 13.5, fontWeight: '800', color: C.teks },
  orangPeran: { fontSize: 11.5, color: C.abu },
  orangUang: { fontSize: 13.5, fontWeight: '800', color: C.teks },
  status: { fontSize: 14, fontWeight: '900' },
  pil: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  pilTeks: { fontSize: 11.5, fontWeight: '800' },
  hapus: { fontSize: 12, fontWeight: '700', color: C.abu2, textAlign: 'right' },
  kosong: { textAlign: 'center', color: C.abu, paddingVertical: 24 },
});
