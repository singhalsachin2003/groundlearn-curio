// Android only (Metro picks this over ads.ts). Child-directed AdMob: non-personalised, G-rated. When an ad may appear is
// decided by the game alone (natural breaks, never at launch, reward ads only when a child chooses one).
import mobileAds, { AdEventType, AgeRestrictedTreatment, InterstitialAd, MaxAdContentRating, RewardedAd, RewardedAdEventType } from 'react-native-google-mobile-ads';
import { AD_UNITS } from './adUnits';
import type { RewardOutcome } from './ads';

/** Whether this build can show ads at all (the iOS build in ads.ts says false). */
export const available = true;

const REQUEST = { requestNonPersonalizedAdsOnly: true };
let ready = false;
let interstitial: InterstitialAd | null = null;
let interstitialLoaded = false;
let why = '';

export async function initAds() {
  if (ready) return;
  await mobileAds().setRequestConfiguration({
    maxAdContentRating: MaxAdContentRating.G,
    ageRestrictedTreatment: AgeRestrictedTreatment.CHILD,
  });
  await mobileAds().initialize();
  ready = true;
  loadInterstitial();
}

function loadInterstitial() {
  interstitial = InterstitialAd.createForAdRequest(AD_UNITS.interstitial, REQUEST);
  interstitialLoaded = false;
  interstitial.addAdEventListener(AdEventType.LOADED, () => { interstitialLoaded = true; });
  interstitial.addAdEventListener(AdEventType.CLOSED, () => loadInterstitial());
  interstitial.addAdEventListener(AdEventType.ERROR, () => { interstitialLoaded = false; setTimeout(loadInterstitial, 60_000); });
  interstitial.load();
}

/** Show the waiting full-screen ad; if none is ready, skip quietly. */
export function showInterstitial(onDone?: () => void): boolean {
  if (!ready || !interstitial || !interstitialLoaded) return false;
  interstitialLoaded = false;
  const ad = interstitial, off = ad.addAdEventListener(AdEventType.CLOSED, () => { off(); onDone?.(); });
  ad.show().catch(() => { off(); onDone?.(); loadInterstitial(); });
  return true;
}

/** Load and show a reward ad. 'earned' only if the child watched it to the reward; 'none' means no ad came (see hintAsk in
 * game/src/app.ts). */
export function showRewarded(): Promise<RewardOutcome> {
  why = '';
  return new Promise(resolve => {
    if (!ready) { why = 'AdMob reward ad: not started yet'; resolve('none'); return; }
    const ad = RewardedAd.createForAdRequest(AD_UNITS.rewarded, REQUEST);
    let earned = false, done = false;
    const finish = (r: RewardOutcome) => { if (done) return; done = true; clearTimeout(timer); unsub.forEach(u => u()); resolve(r); };
    const timer = setTimeout(() => { why = 'AdMob reward ad: none arrived within 12 seconds'; finish('none'); }, 12_000); // no fill: give up rather than keep the child waiting
    const unsub = [
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => { clearTimeout(timer); ad.show().catch(() => finish('none')); }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; }),
      ad.addAdEventListener(AdEventType.CLOSED, () => finish(earned ? 'earned' : 'closed')),
      ad.addAdEventListener(AdEventType.ERROR, e => { why = `AdMob reward ad: ${String((e as { message?: string })?.message || e)}`; finish('none'); }),
    ];
    ad.load();
  });
}

/** Why the last ad did not come, for the grown-ups' problem report. */
export function lastError(): string { return why; }
