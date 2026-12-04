import AsyncStorage from '@react-native-async-storage/async-storage';
import { AccessibilityInfo } from 'react-native';

/** Set after the full animation was shown once. Delete it to see the full one again. */
export const SPLASH_SEEN_KEY = 'splashSeen';

export type SplashVariant = 'full' | 'short';

/** Pure rule: the full story only on the very first launch, never with "reduce motion". */
export function chooseVariant(seenBefore: boolean, reduceMotion: boolean): SplashVariant {
  return seenBefore || reduceMotion ? 'short' : 'full';
}

/** Reads the flag and the phone's "reduce motion" setting. Errors mean "short" (safe). */
export async function loadSplashVariant(): Promise<SplashVariant> {
  try {
    const [seen, reduceMotion] = await Promise.all([
      AsyncStorage.getItem(SPLASH_SEEN_KEY),
      AccessibilityInfo.isReduceMotionEnabled(),
    ]);
    return chooseVariant(seen === '1', reduceMotion);
  } catch {
    return 'short';
  }
}

/** Remember that the full animation was shown (called when it ends or the user skips it). */
export async function markSplashSeen(): Promise<void> {
  await AsyncStorage.setItem(SPLASH_SEEN_KEY, '1').catch(() => undefined);
}

/** Test builds: forget the flag, so the next launch shows the full animation again. */
export async function resetSplashSeen(): Promise<void> {
  await AsyncStorage.removeItem(SPLASH_SEEN_KEY).catch(() => undefined);
}
