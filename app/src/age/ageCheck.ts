// Runs the age check once per launch and holds the result in memory only. It is never saved,
// logged or sent anywhere, and must not be: the stores allow it for age-appropriate features,
// not for adverts, statistics or profiles. Use it to switch something off, never as data.
import { requireOptionalNativeModule } from 'expo';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { checkApple, checkPlay, type AgeStatus, type AppleAge, type PlayAge } from './agePolicy';

let status: AgeStatus = Platform.OS === 'web' ? 'unrestricted' : 'pending';
let running: Promise<AgeStatus> | null = null;
const listeners = new Set<() => void>();

export const ageStatus = (): AgeStatus => status;

/** Exported for tests; the app itself only sets it from `startAgeCheck`. */
export function setAgeStatus(next: AgeStatus): void {
  status = next;
  listeners.forEach((tell) => tell());
}

async function ask(): Promise<AgeStatus> {
  try {
    if (Platform.OS === 'ios') {
      // Loaded here because the package throws on import when its native half is missing.
      // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
      return await checkApple(require('expo-age-range') as AppleAge);
    }
    const play = Platform.OS === 'android' ? requireOptionalNativeModule<PlayAge>('AgeSignals') : null;
    return play ? await checkPlay(play) : 'unrestricted';
  } catch {
    return 'unrestricted';
  }
}

/** Safe to call from several places: the first call starts the check, the rest wait for it. */
export function startAgeCheck(): Promise<AgeStatus> {
  if (status !== 'pending') return Promise.resolve(status);
  running ??= ask().then((result) => {
    setAgeStatus(result);
    return result;
  });
  return running;
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

export const useAgeStatus = (): AgeStatus => useSyncExternalStore(subscribe, ageStatus, ageStatus);
