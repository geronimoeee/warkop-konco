import { Platform } from 'react-native';

type Pembuat = { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
let ctx: AudioContext | null = null;

function konteks() {
  if (Platform.OS !== 'web') return null;
  if (ctx) return ctx;
  const g = globalThis as unknown as Pembuat;
  const Ctx = g.AudioContext ?? g.webkitAudioContext;
  if (Ctx) ctx = new Ctx();
  return ctx;
}

// Peramban baru mengizinkan suara sesudah layar diketuk, jadi dibuka pada ketukan.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => {
    konteks()?.resume().catch(() => {});
  });
}

// Tiga nada pendek untuk pesanan baru. Hanya di web; di HP dipakai getaran.
export function bunyi() {
  try {
    const c = konteks();
    if (!c) return;
    c.resume().catch(() => {});
    [0, 0.22, 0.44].forEach((jeda, i) => {
      const mulai = c.currentTime + jeda;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.connect(gain);
      gain.connect(c.destination);
      osc.frequency.value = i === 1 ? 1175 : 880;
      gain.gain.setValueAtTime(0.35, mulai);
      gain.gain.exponentialRampToValueAtTime(0.001, mulai + 0.2);
      osc.start(mulai);
      osc.stop(mulai + 0.2);
    });
  } catch {
    // peramban memblokir audio sebelum ada interaksi
  }
}
