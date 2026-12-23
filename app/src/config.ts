// Store and billing settings. The RevenueCat SDK key is public (it ships inside every
// copy of the app), so it lives here. AdMob ad unit ids are Android-only: see adUnits.ts.
import { Platform } from 'react-native';

const ios = Platform.OS === 'ios';

export const CONFIG = {
  // Each store has its own RevenueCat key (project Curio Island: "Curio Island (App Store)" and "(Play Store)").
  revenueCatKey: Platform.OS === 'ios' ? 'appl_etwMWxmcmrvKzllsmyJOWosqryZ' : 'goog_PEVLLGaTqOfSxQyoSfZOqeSQkoV',
  /** How the store and the buyer's account read in a sentence. */
  storeAccount: Platform.OS === 'ios' ? 'Apple Account' : 'Google account',
  storeName: Platform.OS === 'ios' ? 'Apple' : 'Google',
  /** iOS has no ads: 15 labs are free (FREE_LABS in game/src/labs.ts), and a 7-day trial or the one-time "whole island"
   * unlock opens the rest (Vrinda, 2026-12-23: no kids' ad network fills reliably on iPhone). Android keeps every lab
   * open, with ads and the one-time purchase that removes them. */
  locked: ios,
  /** Store product id of the one-time purchase (a non-consumable): Ad-free on Play, the whole island on the App Store
   * (the game treats both alike). Families who bought it as "Remove Ads" before 0.2.3 own the same product, so they
   * have the whole island. */
  adFreeProductId: Platform.OS === 'ios' ? 'curio_full_island' : 'curio_ad_free',
  /** The same unlock at the sale price (₹99), on the same entitlement. Selling it is switched on in RevenueCat, not in
   * the app: make the "sale" offering (one Lifetime package with this product) the current offering, and switch back
   * to "default" (the regular product) when the sale ends. The app then shows the regular price struck through. */
  saleProductId: Platform.OS === 'ios' ? 'curio_full_island_sale' : 'curio_ad_free_sale',
  /** RevenueCat entitlement unlocked by that product. */
  adFreeEntitlement: Platform.OS === 'ios' ? 'full_island' : 'ad_free',
  /** What switches on once that purchase goes through, for messages. */
  unlockReady: ios ? 'The whole island will open' : 'Ad-free will switch on',
  /** iOS only: the free "7-day Trial", a free non-consumable (App Store guideline 3.1.1 allows time-based trials this way).
   * The store records when it was taken, so the trial cannot restart by reinstalling. Empty on Android. */
  trialProductId: ios ? 'curio_trial_7day' : '',
  trialDays: 7,
  /** Android only: promo codes (30 days of Ad-free) are checked by the Supabase function `promo-redeem` (supabase/functions).
   * iOS has none: App Store guideline 3.1.1 does not allow an app's own codes to unlock content. */
  codesOn: Platform.OS === 'android',
  /** iOS only: Apple's own sheet for App Store offer codes (App Store Connect > the unlock product > Offer Codes), which 3.1.1 does allow. */
  offerCodesOn: ios,
  redeemUrl: 'https://sdomtcctsxtynglmxriu.supabase.co/functions/v1/promo-redeem',
  redeemKey: 'sb_publishable_ehjKPBQNhkFnBVRCawIjAA_vLyVADVI', // the same public key as the parent-email form
  /** Android only: Kidoz, the kids-certified ad network, tried before AdMob (both are on Google Play's Families
   * self-certified ads SDK list). Publisher 15962 is GroundLearn's account at accounts.kidoz.net; the token is the SDK
   * token from that account's page, and ships in the app like Kidoz's own sample. */
  kidoz: Platform.OS === 'android' ? { publisherId: '15962', securityToken: 'ELBXRBIS0XTApV7MVI9RQsHl1dnsqwHV' } : null,
};
