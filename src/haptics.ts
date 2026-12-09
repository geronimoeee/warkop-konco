import * as Haptics from 'expo-haptics';

const aman = (fn: () => Promise<void>) => {
  try {
    fn().catch(() => {});
  } catch {
    // perangkat tanpa haptics (web, emulator)
  }
};

export const getar = {
  pilih: () => aman(() => Haptics.selectionAsync()),
  tuang: () => aman(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  aduk: () => aman(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  selesai: () => aman(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  tolak: () => aman(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
