// No ads: used on every platform without an ads.<platform>.ts, which today means iOS (Android picks ads.android.ts;
// Metro prefers the platform file), so the iOS app holds no ad network at all.
//
// A build without ads answers every ad request "not available", so the game hides ad offers
// instead of showing dead buttons.

/** How a reward ad ended: watched to the reward, closed early, or no ad came at all ("none"). The game gives
 * help that a child asked for anyway on "none" (not the child's fault), never on "closed". */
export type RewardOutcome = 'earned' | 'closed' | 'none';

/** Whether this build can show ads at all. The game hides ad offers when false. */
export const available = false;

export async function initAds() {}

/** Nothing to show: callers carry on as if the ad was skipped. */
export function showInterstitial(_onDone?: () => void): boolean { return false; }

/** No rewarded ads in this build. */
export function showRewarded(): Promise<RewardOutcome> { return Promise.resolve('none'); }

/** Why the last ad did not come, for the grown-ups' problem report. Only the app builds record one. */
export function lastError(): string { return ''; }
