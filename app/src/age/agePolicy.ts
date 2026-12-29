// The age check the US state laws ask for (Texas, California), kept pure so tests cover it
// without a device. `ageCheck.ts` runs it at launch with the real Apple and Google modules.
//
// Only people the store says the law covers are asked. Everyone else, and anyone whose answer
// is missing (declined, offline, not verified yet, an older phone), uses the app as before.

/** `pending` until the check ends. The age range itself is never kept, only this. */
export type AgeStatus = 'pending' | 'under13' | 'unrestricted';

export const CHILD_AGE = 13;

/** The parts of expo-age-range used on iPhone and iPad. */
export interface AppleAge {
  getRequiredRegulatoryFeaturesAsync(): Promise<readonly string[] | null>;
  isEligibleForAgeFeaturesAsync(): Promise<boolean | null>;
  requestAgeRangeAsync(options: {
    threshold1: number;
  }): Promise<{ lowerBound?: number | null; upperBound?: number | null }>;
}

/** modules/age-signals, on Android. `requestRange` gives [lower, upper], or null if not shared. */
export interface PlayAge {
  isSharingRequired(): Promise<boolean>;
  requestRange(): Promise<readonly (number | null)[] | null>;
}

/** Apple calls the group below 13 "up to 13" and Google calls it "0 to 12", so both ends count. */
export function isUnder13(lower: number | null | undefined, upper: number | null | undefined) {
  if (typeof lower === 'number' && lower >= CHILD_AGE) return false;
  return typeof upper === 'number' && upper <= CHILD_AGE;
}

/**
 * Only for the "does the law apply?" question. A question on screen may take as long as it takes.
 * Generous, because Apple fetches the answer and took over 6 seconds on a cold start. Giving up
 * early would miss a child; waiting only keeps adverts and new accounts off a little longer.
 */
export const APPLIES_TIMEOUT_MS = 20_000;

function orAfter<T>(ask: Promise<T>, fallback: T, ms: number): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    const end = (value: T) => {
      clearTimeout(timer);
      resolve(value);
    };
    ask.then(end, () => end(fallback));
  });
}

async function appleApplies(apple: AppleAge): Promise<boolean> {
  const required = await apple.getRequiredRegulatoryFeaturesAsync().catch(() => null);
  if (required !== null) return required.includes('declaredAgeRangeRequired');
  // Before iOS 26.4 there is only this. Null (older still) and errors are not a yes.
  return (await apple.isEligibleForAgeFeaturesAsync()) === true;
}

export async function checkApple(apple: AppleAge, ms = APPLIES_TIMEOUT_MS): Promise<AgeStatus> {
  try {
    if (!(await orAfter(appleApplies(apple), false, ms))) return 'unrestricted';
    const range = await apple.requestAgeRangeAsync({ threshold1: CHILD_AGE });
    return isUnder13(range.lowerBound, range.upperBound) ? 'under13' : 'unrestricted';
  } catch {
    return 'unrestricted';
  }
}

export async function checkPlay(play: PlayAge, ms = APPLIES_TIMEOUT_MS): Promise<AgeStatus> {
  try {
    if (!(await orAfter(play.isSharingRequired(), false, ms))) return 'unrestricted';
    const range = await play.requestRange();
    return range !== null && isUnder13(range[0], range[1]) ? 'under13' : 'unrestricted';
  } catch {
    return 'unrestricted';
  }
}
