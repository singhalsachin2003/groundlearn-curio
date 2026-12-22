// Android only (Metro picks this over ads.ts). Two kids-certified networks, both on Google Play's Families
// self-certified ads SDK list: Kidoz is asked first, and child-directed AdMob (non-personalised, G-rated) fills in
// whenever Kidoz has nothing. When an ad may appear is still decided by the game alone (natural breaks, never at
// launch, reward ads only when a child chooses one); this file only picks which network shows it.
import mobileAds, { AdEventType, AgeRestrictedTreatment, InterstitialAd, MaxAdContentRating, RewardedAd, RewardedAdEventType } from 'react-native-google-mobile-ads';
import Kidoz from '../modules/kidoz-ads';
import { AD_UNITS } from './adUnits';
import { CONFIG } from './config';
import type { RewardOutcome } from './ads';

/** Whether this build can show ads at all (the iOS build in ads.ts says false). */
export const available = true;

const REQUEST = { requestNonPersonalizedAdsOnly: true };
let ready = false;
let interstitial: InterstitialAd | null = null;
let interstitialLoaded = false;

/** Kidoz is optional: if its module is missing or it cannot start, AdMob alone serves every ad, as before. */
const kidoz = Kidoz && CONFIG.kidoz && Kidoz.rewarded && Kidoz.isInterstitialReady ? Kidoz : null;
let kidozReady = false;
let kidozStarting: Promise<void> | null = null;
let why = '';

function startKidoz(): Promise<void> {
  if (!kidoz || kidozReady) return Promise.resolve();
  if (!kidozStarting) kidozStarting = kidoz.initialize(CONFIG.kidoz!.publisherId, CONFIG.kidoz!.securityToken)
    .then(ok => { kidozReady = ok; }, e => { why = `Kidoz start-up: ${String(e)}`; })
    .finally(() => { kidozStarting = null; });
  return kidozStarting;
}

export async function initAds() {
  void startKidoz(); // in parallel: AdMob never waits for Kidoz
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

/** Show the waiting full-screen ad: Kidoz's if one is loaded, otherwise AdMob's; if neither is ready, skip quietly. */
export function showInterstitial(onDone?: () => void): boolean {
  if (kidoz && kidozReady && kidoz.isInterstitialReady!()) {
    kidoz.showInterstitial().then(() => onDone?.(), () => onDone?.());
    return true;
  }
  if (!kidozReady) void startKidoz(); // it could not start at launch (no internet yet): try again for next time
  return showAdMobInterstitial(onDone);
}

function showAdMobInterstitial(onDone?: () => void): boolean {
  if (!ready || !interstitial || !interstitialLoaded) return false;
  interstitialLoaded = false;
  const ad = interstitial, off = ad.addAdEventListener(AdEventType.CLOSED, () => { off(); onDone?.(); });
  ad.show().catch(() => { off(); onDone?.(); loadInterstitial(); });
  return true;
}

/** Load and show a reward ad: Kidoz first (up to 8 seconds), then AdMob if Kidoz had none. 'earned' only if the child
 * watched it to the reward. A child who closes a Kidoz ad early is not shown a second ad from AdMob. 'none' means
 * neither network had an ad (see hintAsk in game/src/app.ts). */
export async function showRewarded(): Promise<RewardOutcome> {
  why = '';
  if (kidoz) {
    if (!kidozReady) await startKidoz();
    if (kidozReady) {
      const r = await kidoz.rewarded!(8).catch(e => { why = `Kidoz reward ad: ${String(e)}`; return 'none' as const; });
      if (r !== 'none') return r;
    }
  }
  return showAdMobRewarded();
}

function showAdMobRewarded(): Promise<RewardOutcome> {
  return new Promise(resolve => {
    if (!ready) { resolve('none'); return; }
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

/** Why the last ad did not come, for the grown-ups' problem report: Kidoz's reason and, if AdMob also failed, AdMob's. */
export function lastError(): string {
  let k = '';
  try { k = kidoz?.lastError() || ''; } catch { /* module gone */ }
  return [k && `Kidoz: ${k}`, why].filter(Boolean).join(' · ');
}
