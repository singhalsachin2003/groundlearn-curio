// Store and billing settings. The RevenueCat SDK key is public (it ships inside every
// copy of the app), so it lives here. AdMob ad unit ids are Android-only: see adUnits.ts.
import { Platform } from 'react-native';

/** iOS free version (2 levels per lab, 7-day trial, whole-island unlock). Off for launch: Sachin (2026-12-08) wants iOS to
 * match Android first (every level open, ads, a one-time purchase that removes them) to build traction, and to switch
 * this on later. Turning it back on needs no other code change; the App Store products already exist. */
const IOS_FREE_VERSION = false;
const ios = Platform.OS === 'ios';

export const CONFIG = {
  // Each store has its own RevenueCat key (project Curio Island: "Curio Island (App Store)" and "(Play Store)").
  revenueCatKey: Platform.OS === 'ios' ? 'appl_etwMWxmcmrvKzllsmyJOWosqryZ' : 'goog_PEVLLGaTqOfSxQyoSfZOqeSQkoV',
  /** How the store and the buyer's account read in a sentence. */
  storeAccount: Platform.OS === 'ios' ? 'Apple Account' : 'Google account',
  storeName: Platform.OS === 'ios' ? 'Apple' : 'Google',
  /** With IOS_FREE_VERSION, iOS is the free version: the first 2 levels of every lab, a 7-day trial and a one-time
   * "whole island" unlock. Otherwise every level is open, with ads and the one-time purchase that removes them. */
  locked: ios && IOS_FREE_VERSION,
  /** Store product id of the one-time purchase (a non-consumable): Ad-free on Play, the whole island on the App Store
   * (which also keeps the island ad-free, so the game treats both alike). */
  adFreeProductId: Platform.OS === 'ios' ? 'curio_full_island' : 'curio_ad_free',
  /** The same unlock at the sale price (₹99), on the same entitlement. Selling it is switched on in RevenueCat, not in
   * the app: make the "sale" offering (one Lifetime package with this product) the current offering, and switch back
   * to "default" (the regular product) when the sale ends. The app then shows the regular price struck through. */
  saleProductId: Platform.OS === 'ios' ? 'curio_full_island_sale' : 'curio_ad_free_sale',
  /** RevenueCat entitlement unlocked by that product. */
  adFreeEntitlement: Platform.OS === 'ios' ? 'full_island' : 'ad_free',
  /** What switches on once that purchase goes through, for messages. */
  unlockReady: ios && IOS_FREE_VERSION ? 'The whole island will open' : 'Ad-free will switch on',
  /** iOS only: the free "7-day Trial", a free non-consumable (App Store guideline 3.1.1 allows time-based trials this way).
   * The store records when it was taken, so the trial cannot restart by reinstalling. Empty on Android. */
  trialProductId: ios && IOS_FREE_VERSION ? 'curio_trial_7day' : '',
  trialDays: 7,
  /** Starting campaign: a trial taken on or before this moment runs `campaignTrialDays` instead of `trialDays`. The store
   * records when each trial was taken, so earlier and later trials keep their own length. Set 0 to end the campaign. */
  campaignUntil: Date.parse('2027-01-31T23:59:59+05:30'),
  campaignTrialDays: 30,
  /** Android only: promo codes (30 days of Ad-free) are checked by the Supabase function `promo-redeem` (supabase/functions).
   * iOS has none: App Store guideline 3.1.1 does not allow an app's own codes to unlock content. */
  codesOn: Platform.OS === 'android',
  /** iOS only: Apple's own sheet for App Store offer codes (App Store Connect > the unlock product > Offer Codes), which 3.1.1 does allow. */
  offerCodesOn: ios,
  redeemUrl: 'https://sdomtcctsxtynglmxriu.supabase.co/functions/v1/promo-redeem',
  redeemKey: 'sb_publishable_ehjKPBQNhkFnBVRCawIjAA_vLyVADVI', // the same public key as the parent-email form
  /** Kidoz, the kids-certified ad network: the only network on iOS (Apple Kids Category), and tried before AdMob on
   * Android (both are on Google Play's Families self-certified ads SDK list). Publisher 15962 is GroundLearn's
   * account at accounts.kidoz.net; the token is the SDK token from that account's page, and ships in the app
   * like Kidoz's own sample. Lighter ads than Android: full-screen only after a finished level, rewarded ads
   * only when a child chooses one, no banner. */
  kidoz: Platform.OS === 'ios' || Platform.OS === 'android' ? { publisherId: '15962', securityToken: 'ELBXRBIS0XTApV7MVI9RQsHl1dnsqwHV' } : null,
  /** iOS only: SuperAwesome (AwesomeAds), the second kids-safe network, asked only when Kidoz has no ad (Kidoz answered
   * "No offers" for India in Dec 2026). AdMob cannot be the backup on iOS: Apple's Kids Category (guideline 1.3) needs
   * every ad creative reviewed by people, which SuperAwesome does and AdMob does not. Placement ids come from
   * GroundLearn's SuperAwesome publisher account (one video placement for rewarded ads, one interstitial placement).
   * 0 = not set up yet: that format simply has no backup. `testMode` shows SuperAwesome's test ads, for trying a build. */
  superAwesome: Platform.OS === 'ios' ? { videoPlacementId: 0, interstitialPlacementId: 0, testMode: false } : null,
};
/** Length of a free trial taken at this moment, in days. */
export const trialDaysAt = (ms: number) => (ms <= CONFIG.campaignUntil ? CONFIG.campaignTrialDays : CONFIG.trialDays);
