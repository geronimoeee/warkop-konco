import { Redirect } from 'expo-router';

// Hanya tempat untuk tombol "Menu" di tab bawah; ketukannya membuka jendela menu.
// Kalau alamat ini dibuka langsung, kembali ke Beranda.
export default function Lainnya() {
  return <Redirect href="/admin" />;
}
