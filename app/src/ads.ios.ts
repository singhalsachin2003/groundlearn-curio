// iPhone and iPad (Metro picks this over ads.ts): kid-safe ads through Kidoz, a network certified
// for children's apps that documents Apple Kids Category compliance (human-reviewed, contextual
// ads, no tracking). Lighter than Android: the game asks for a full-screen ad only after a
// finished level and never in the first minutes, a rewarded ad only when a child chooses one,
// and never a banner. Without the native module (Expo Go) the build simply has no ads.
import Kidoz from '../modules/kidoz-ads';
import { CONFIG } from './config';

/** Whether this build can show ads at all. The game hides ad offers when false. */
export const available = !!Kidoz && !!CONFIG.kidoz;

let ready = false;
let starting: Promise<boolean> | null = null;
let why = '';

/** Start Kidoz. If it could not start at launch (for example no internet yet), the next ad request tries again. */
export async function initAds() {
  if (!available || ready) return;
  if (!starting) starting = Kidoz!.initialize(CONFIG.kidoz!.publisherId, CONFIG.kidoz!.securityToken)
    .catch(e => { why = `start-up: ${String(e)}`; return false; })
    .finally(() => { starting = null; });
  ready = await starting;
}

/** Why the last ad did not come, for the grown-ups' problem report ('' if nothing went wrong). */
export function lastError(): string {
  if (!available) return 'ads module missing';
  try { return Kidoz!.lastError() || why; } catch { return why; }
}

/** Show the waiting full-screen ad if one is ready; `onDone` runs when it closes or if there was none. */
export function showInterstitial(onDone?: () => void): boolean {
  if (!ready) { void initAds(); return false; }
  Kidoz!.showInterstitial().then(() => onDone?.(), () => onDone?.());
  return true;
}

/** Load and show a rewarded ad. Resolves true only if the child watched it to the reward. */
export async function showRewarded(): Promise<boolean> {
  if (!ready) await initAds();
  if (!ready) return false;
  return Kidoz!.showRewarded().catch(e => { why = `reward ad: ${String(e)}`; return false; });
}
