import { useEffect, useState } from 'react';

// Jam yang berdetak tiap detik, hanya saat `aktif`.
export function useSekarang(aktif = true) {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    setT(Date.now());
    if (!aktif) return;
    const i = setInterval(() => setT(Date.now()), 1000);
    return () => clearInterval(i);
  }, [aktif]);
  return t;
}

export const sapa = () => {
  const j = new Date().getHours();
  if (j < 11) return 'Selamat pagi';
  if (j < 15) return 'Selamat siang';
  if (j < 18) return 'Selamat sore';
  return 'Selamat malam';
};
