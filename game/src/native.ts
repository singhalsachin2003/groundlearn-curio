// Messages between the game (this web page) and the Android or iOS app around it.
// In a plain browser there is no app, so ads and purchases are simulated for testing.

export type ToNative =
  | { t: 'ready' }
  | { t: 'save'; data: Record<string, string> }
  | { t: 'interstitial' }
  | { t: 'banner'; mode: 'off' | 'space' | 'ad' }
  | { t: 'rewarded'; id: number }
  | { t: 'buyAdFree' }
  | { t: 'startTrial' }
  | { t: 'restore' }
  /** Android: a promo code, typed by a grown-up in Parent Corner. */
  | { t: 'redeem'; code: string }
  /** iOS: open Apple's own sheet for an App Store offer code. */
  | { t: 'offerCode' }
  | { t: 'openUrl'; url: string }
  | { t: 'share'; text: string; png?: string }
  /** Ask the store for its own rating prompt (the system decides whether it actually shows). */
  | { t: 'review' }
  | { t: 'exit' };

export type FromNative =
  /** `until` (ms): Ad-free comes from a promo code and ends then. Missing = owned for good. */
  | { t: 'adFree'; value: boolean; price?: string; was?: string; until?: number }
  | { t: 'redeem'; ok: boolean; reason?: 'invalid' | 'expired' | 'used_up' | 'already' | 'offline' | 'error'; until?: number }
  /** `why`: the ad networks' reason when no ad came (kept for the grown-ups' problem report). `noAd`: no network had
   * an ad at all (as opposed to the child closing it early), so help the child asked for is given anyway. */
  | { t: 'rewarded'; id: number; ok: boolean; noAd?: boolean; why?: string }
  | { t: 'purchase'; ok: boolean; message?: string }
  /** The 7-day trial's end as the store reports it (0 = never started). */
  | { t: 'trial'; end: number }
  /** iOS: whether labs outside the free ones are locked. Off while a parent's approval is awaited (app/src/age/changePolicy.ts). */
  | { t: 'locks'; value: boolean }
  | { t: 'back' };

import { initWebAds, webInterstitial, webRewarded, webBanner, type WebAdsConfig } from './webads';

interface RNWebView { postMessage(s: string): void }
const rn = (window as unknown as { ReactNativeWebView?: RNWebView }).ReactNativeWebView;
export const inApp = !!rn;

// Set by the app before the page loads (App.tsx boot script).
const W = window as unknown as { __CURIO_PLATFORM?: string; __CURIO_ADS?: boolean; __CURIO_LOCKS?: boolean; __CURIO_CODES?: boolean; __CURIO_OFFER_CODES?: boolean; __CURIO_TRIAL_DAYS?: number; __CURIO_WEBADS?: WebAdsConfig };
/** Running inside the iOS app (Apple Kids Category): no ads, some labs locked. */
export const isIOS = W.__CURIO_PLATFORM === 'ios';
/** False when the app around the game has no ads (iOS): every ad offer and the Ad-free upgrade are then hidden. In a browser, ads are simulated. */
export const adsOn = W.__CURIO_ADS !== false;
/** Free version (the iOS app): 15 free labs, a 7-day trial and a one-time "whole island" unlock. Android and the browser keep every lab open. */
export let locksOn = W.__CURIO_LOCKS === true;
/** The public web version (groundlearn.com/play/curio-island/). */
export const isWeb = !rn && W.__CURIO_PLATFORM === 'web';
/** Real ads can be shown: in the app, or on the web once an ad client is set (otherwise the web shows no ad offers). */
const webAds = isWeb && adsOn && !!W.__CURIO_WEBADS?.client;
export const realAds = !!rn || webAds;
if (webAds) initWebAds(W.__CURIO_WEBADS!);
/** Promo codes (30 days of Ad-free) are on: the Android app, and a plain browser for testing. Never on iOS (App Store 3.1.1),
 * and never on the public web version, which has no purchases. */
export const codesOn = W.__CURIO_CODES === true || (!inApp && !isIOS && !isWeb && !locksOn);
/** Apple's offer-code sheet is on: the iOS app only. The code is typed into Apple's sheet, never into the game. */
export const offerCodesOn = isIOS && W.__CURIO_OFFER_CODES === true;
/** Length of the free trial a new family gets: 7 days, longer during a campaign (the app decides). */
export const trialDays = Number(W.__CURIO_TRIAL_DAYS) || 7;

const handlers: ((m: FromNative) => void)[] = [];
export function onNative(fn: (m: FromNative) => void) { handlers.push(fn); }
function deliver(m: FromNative) { if (m.t === 'locks') locksOn = m.value; handlers.forEach(h => h(m)); }

// The app calls window.curioNative.receive({...}) through injectJavaScript.
(window as unknown as { curioNative: { receive(m: FromNative): void } }).curioNative = { receive: deliver };

export function send(m: ToNative) {
  if (rn) { rn.postMessage(JSON.stringify(m)); return; }
  if (webAds) {
    if (m.t === 'interstitial') { webInterstitial(); return; }
    if (m.t === 'banner') { webBanner(m.mode); return; }
    if (m.t === 'rewarded') { webRewarded((ok, noAd) => deliver({ t: 'rewarded', id: m.id, ok, noAd })); return; }
  }
  // Browser stand-ins so every flow can be tried without a phone.
  if (m.t === 'rewarded') setTimeout(() => deliver({ t: 'rewarded', id: m.id, ok: true }), 1200);
  if (m.t === 'buyAdFree' || m.t === 'restore') setTimeout(() => { deliver({ t: 'adFree', value: m.t === 'buyAdFree' }); deliver({ t: 'purchase', ok: m.t === 'buyAdFree' }); }, 600);
  if (m.t === 'startTrial') setTimeout(() => deliver({ t: 'trial', end: Date.now() + trialDays * 86_400_000 }), 600);
  // Browser: CURIO30 works once; BAD-CODE answers 'ended'; anything else is not a code.
  if (m.t === 'redeem') setTimeout(() => {
    const code = m.code.trim().toUpperCase();
    if (code === 'CURIO30') { const until = Date.now() + 30 * 86_400_000; deliver({ t: 'adFree', value: true, until }); deliver({ t: 'redeem', ok: true, until }); }
    else deliver({ t: 'redeem', ok: false, reason: code === 'BAD-CODE' ? 'expired' : 'invalid' });
  }, 600);
  if (m.t === 'openUrl') window.open(m.url, '_blank', 'noopener');
  if (m.t === 'share') {
    // In a browser: the system share sheet if there is one, otherwise save the picture or copy the text.
    const nav = navigator as Navigator & { share?: (d: { text?: string; files?: File[] }) => Promise<void>; canShare?: (d: { files?: File[] }) => boolean };
    const file = m.png ? new File([Uint8Array.from(atob(m.png), c => c.charCodeAt(0))], 'curio-island-certificate.png', { type: 'image/png' }) : null;
    if (file && nav.canShare?.({ files: [file] })) void nav.share!({ text: m.text, files: [file] }).catch(() => {});
    else if (file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    else if (nav.share) void nav.share({ text: m.text }).catch(() => {});
    else void navigator.clipboard?.writeText(m.text).catch(() => {});
  }
}
