// iPhone and iPad (Metro picks this over ads.ts): kid-safe ads from two networks certified for children's apps,
// both allowed in Apple's Kids Category (guideline 1.3: contextual ads, every creative reviewed by people, no
// tracking). Kidoz is asked first; SuperAwesome fills in when Kidoz has no ad. Lighter than Android: the game asks
// for a full-screen ad only after a finished level and never in the first minutes, a rewarded ad only when a child
// chooses one, and never a banner. Without the native modules (Expo Go) the build simply has no ads.
import Kidoz from '../modules/kidoz-ads';
import SuperAwesome from '../modules/superawesome-ads';
import { CONFIG } from './config';
import type { RewardOutcome } from './ads';

const kidoz = Kidoz && CONFIG.kidoz ? Kidoz : null;
const sa = SuperAwesome && CONFIG.superAwesome ? SuperAwesome : null;
const saVideo = CONFIG.superAwesome?.videoPlacementId || 0;
const saInterstitial = CONFIG.superAwesome?.interstitialPlacementId || 0;

/** Whether this build can show ads at all. The game hides ad offers when false. */
export const available = !!kidoz || (!!sa && (saVideo > 0 || saInterstitial > 0));

let kidozReady = false, saReady = false;
let kidozStarting: Promise<void> | null = null, saStarting: Promise<void> | null = null;
let why = '';

function startKidoz(): Promise<void> {
  if (!kidoz || kidozReady) return Promise.resolve();
  if (!kidozStarting) kidozStarting = kidoz.initialize(CONFIG.kidoz!.publisherId, CONFIG.kidoz!.securityToken)
    .then(ok => { kidozReady = ok; }, e => { why = `Kidoz start-up: ${String(e)}`; })
    .finally(() => { kidozStarting = null; });
  return kidozStarting;
}

function startSuperAwesome(): Promise<void> {
  if (!sa || saReady || !(saVideo > 0 || saInterstitial > 0)) return Promise.resolve();
  if (!saStarting) saStarting = sa.initialize(!!CONFIG.superAwesome?.testMode)
    .then(ok => { saReady = ok; if (ok && saInterstitial > 0) void sa.loadInterstitial(saInterstitial); }, e => { why = `SuperAwesome start-up: ${String(e)}`; })
    .finally(() => { saStarting = null; });
  return saStarting;
}

/** Start both networks side by side. If one could not start (for example no internet yet), the next ad request tries again. */
export async function initAds() {
  await Promise.all([startKidoz(), startSuperAwesome()]);
}

/** Why the last ad did not come, for the grown-ups' problem report ('' if nothing went wrong). */
export function lastError(): string {
  if (!available) return 'ads module missing';
  let k = '', s = '';
  try { k = kidoz?.lastError() || ''; } catch { /* module gone */ }
  try { s = sa?.lastError() || ''; } catch { /* module gone */ }
  return [k && `Kidoz: ${k}`, s && `SuperAwesome: ${s}`, why].filter(Boolean).join(' · ');
}

/** Show the waiting full-screen ad: Kidoz's if one is loaded, otherwise SuperAwesome's; if neither is ready, skip
 * quietly. `onDone` runs when it closes. */
export function showInterstitial(onDone?: () => void): boolean {
  const kidozHas = kidoz && kidozReady && (kidoz.isInterstitialReady ? kidoz.isInterstitialReady() : true);
  if (kidozHas) { kidoz!.showInterstitial().then(() => onDone?.(), () => onDone?.()); return true; }
  if (sa && saReady && saInterstitial > 0 && sa.isInterstitialReady()) {
    sa.showInterstitial(saInterstitial).then(() => onDone?.(), () => onDone?.());
    return true;
  }
  void initAds(); // a network that could not start at launch gets another try for next time
  return false;
}

/** Load and show a reward ad: Kidoz first (up to 8 seconds), then SuperAwesome if Kidoz had none. A child who closes
 * a Kidoz ad early is not shown a second one. 'none' means neither network had an ad, which the game treats as
 * "not the child's fault" (see hintAsk in game/src/app.ts). */
export async function showRewarded(): Promise<RewardOutcome> {
  why = '';
  if (kidoz) {
    if (!kidozReady) await startKidoz();
    if (kidozReady) {
      const r = await (kidoz.rewarded ? kidoz.rewarded(8) : kidoz.showRewarded().then(ok => (ok ? 'earned' : 'none') as RewardOutcome))
        .catch(e => { why = `Kidoz reward ad: ${String(e)}`; return 'none' as const; });
      if (r !== 'none') return r;
    }
  }
  if (sa && saVideo > 0) {
    if (!saReady) await startSuperAwesome();
    if (saReady) return sa.rewarded(saVideo, 10).catch(e => { why = `SuperAwesome reward ad: ${String(e)}`; return 'none' as const; });
  }
  return 'none';
}
