// The one-time purchase through Google Play Billing (Ad-free) or Apple in-app purchase (the whole island, plus the
// free 7-day trial), via RevenueCat.
import Purchases, { PRODUCT_CATEGORY, type CustomerInfo, type PurchasesStoreProduct } from 'react-native-purchases';
import { CONFIG, trialDaysAt } from './config';

let configured = false;
const entitlement = (info: CustomerInfo) => info.entitlements.active[CONFIG.adFreeEntitlement];
const owns = (info: CustomerInfo) => !!entitlement(info);
/** 0 = owned for good (a purchase). Otherwise when a granted promo (a code) ends, in ms: the entitlement has an end date. */
export const promoEnd = (info: CustomerInfo) => { const e = entitlement(info); return e?.expirationDate ? Date.parse(e.expirationDate) : 0; };
/** When the free trial ends, from the date the store recorded for the trial "purchase" (0 = never taken). The campaign makes
 * a trial taken during it longer (see CONFIG.campaignUntil). */
export function trialEnd(info: CustomerInfo): number {
  if (!CONFIG.trialProductId) return 0;
  const taken = info.nonSubscriptionTransactions.filter(x => x.productIdentifier === CONFIG.trialProductId).map(x => Date.parse(x.purchaseDate)).filter(n => n > 0);
  if (!taken.length) return 0;
  const first = Math.min(...taken);
  return first + trialDaysAt(first) * 86_400_000;
}

/** What the app sells right now: the unlock in RevenueCat's current offering (the sale product during a sale, otherwise
 * the regular one), plus the regular price to strike through when the sale price is lower. Both prices come from the
 * store, so they are in the buyer's own currency. Without offerings it sells the regular product. */
async function forSale(): Promise<{ product: PurchasesStoreProduct | null; was?: string }> {
  const [regular] = await Purchases.getProducts([CONFIG.adFreeProductId], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  let sell: PurchasesStoreProduct | null = regular ?? null;
  try {
    const cur = (await Purchases.getOfferings()).current;
    const p = cur?.lifetime?.product ?? cur?.availablePackages[0]?.product;
    if (p && (p.identifier === CONFIG.adFreeProductId || p.identifier === CONFIG.saleProductId)) sell = p;
  } catch { /* no offerings: sell the regular product */ }
  const was = sell && regular && sell.identifier !== regular.identifier && sell.currencyCode === regular.currencyCode && sell.price < regular.price ? regular.priceString : undefined;
  return { product: sell, was };
}

/** Set up billing. Calls back with the unlock state now and whenever it changes, and with the price to show
 * (and the struck-through regular price during a sale). */
export async function initPurchases(onChange: (adFree: boolean, price?: string, was?: string, until?: number) => void, onTrial?: (end: number) => void) {
  if (!CONFIG.revenueCatKey) return; // not set up yet (development build)
  Purchases.configure({ apiKey: CONFIG.revenueCatKey });
  configured = true;
  Purchases.addCustomerInfoUpdateListener(info => { onChange(owns(info), undefined, undefined, promoEnd(info)); onTrial?.(trialEnd(info)); });
  try {
    const [info, sale] = await Promise.all([Purchases.getCustomerInfo(), forSale()]);
    onChange(owns(info), sale.product?.priceString, sale.was, promoEnd(info)); onTrial?.(trialEnd(info));
  } catch { /* offline: keep the last known state */ }
}

export async function buyAdFree(): Promise<{ ok: boolean; message?: string; until?: number }> {
  if (!configured) return { ok: false, message: 'Purchases are not set up in this build.' };
  try {
    const { product } = await forSale(); // the sale product during a sale, so the charge matches the price shown
    if (!product) return { ok: false, message: 'This purchase is not available right now.' };
    const { customerInfo } = await Purchases.purchaseStoreProduct(product);
    if (owns(customerInfo)) return { ok: true, until: promoEnd(customerInfo) };
    // Paid, but the entitlement has not reached this device yet: ask RevenueCat once more.
    const again = await Purchases.getCustomerInfo().catch(() => customerInfo);
    return owns(again) ? { ok: true, until: promoEnd(again) } : { ok: false, message: `Thanks! Your purchase is being confirmed. ${CONFIG.unlockReady} in a moment.` };
  } catch (e) {
    const err = e as { userCancelled?: boolean; code?: string; message?: string };
    const C = Purchases.PURCHASES_ERROR_CODE;
    if (err.userCancelled) return { ok: false };
    // UPI and some cards in India confirm later: the payment is pending, not failed.
    // The customer-info listener switches Ad-free on as soon as Google confirms it.
    if (err.code === C.PAYMENT_PENDING_ERROR) return { ok: false, message: `Payment is being processed. ${CONFIG.unlockReady} as soon as ${CONFIG.storeName} confirms it.` };
    // Already bought on this Google account (for example on another phone): restore it.
    if (err.code === C.PRODUCT_ALREADY_PURCHASED_ERROR) {
      const back = await restoreAdFree();
      return back.ok ? { ok: true, until: back.until } : { ok: false, message: `This purchase is already on your ${CONFIG.storeAccount}. Try Restore purchase.` };
    }
    return { ok: false, message: 'The purchase did not go through. Please try again.' };
  }
}

/** Take the free trial (iOS; 7 days, 30 during the campaign). Apple shows its own sheet with the price "Free"; nothing is charged and nothing renews.
 * Resolves with the trial's end as the store recorded it. */
export async function startTrial(): Promise<{ ok: boolean; end: number; message?: string }> {
  if (!configured || !CONFIG.trialProductId) return { ok: false, end: 0, message: 'The free trial is not set up in this build.' };
  try {
    const [product] = await Purchases.getProducts([CONFIG.trialProductId], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
    if (!product) return { ok: false, end: 0, message: 'The free trial is not available right now.' };
    const { customerInfo } = await Purchases.purchaseStoreProduct(product);
    const end = trialEnd(customerInfo) || Date.now() + trialDaysAt(Date.now()) * 86_400_000;
    return { ok: true, end };
  } catch (e) {
    const err = e as { userCancelled?: boolean; code?: string };
    if (err.userCancelled) return { ok: false, end: 0 };
    // Taken before on this Apple Account (another device, or before a reinstall): its original date stands.
    if (err.code === Purchases.PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) {
      const info = await Purchases.restorePurchases().catch(() => null);
      const end = info ? trialEnd(info) : 0;
      return { ok: end > Date.now(), end, message: end > Date.now() ? undefined : `The free trial was already used on this ${CONFIG.storeAccount}.` };
    }
    return { ok: false, end: 0, message: 'The free trial did not start. Please try again.' };
  }
}

export async function restoreAdFree(): Promise<{ ok: boolean; until?: number }> {
  if (!configured) return { ok: false };
  try { const info = await Purchases.restorePurchases(); return { ok: owns(info), until: promoEnd(info) }; } catch { return { ok: false }; }
}

/** iOS only: opens Apple's sheet for redeeming an App Store offer code. True when it was shown; the unlock itself then arrives
 * through the customer-info listener once Apple confirms the redemption. */
export async function presentOfferCode(): Promise<boolean> {
  if (!configured || !CONFIG.offerCodesOn) return false;
  try { await Purchases.presentCodeRedemptionSheet(); return true; } catch { return false; }
}

export type RedeemResult = { ok: true; until: number } | { ok: false; reason: 'invalid' | 'expired' | 'used_up' | 'already' | 'offline' | 'error' };

/** Android only. Sends the code and this install's anonymous RevenueCat id to the `promo-redeem` function, which checks the code
 * and grants 30 days of Ad-free at RevenueCat; then reads the new entitlement back. Nothing personal is sent. */
export async function redeemCode(code: string): Promise<RedeemResult> {
  if (!configured || !CONFIG.codesOn) return { ok: false, reason: 'error' };
  let j: { ok?: boolean; reason?: string; until?: number };
  try {
    await Purchases.getCustomerInfo(); // makes sure RevenueCat knows this install before the server grants anything
    const r = await fetch(CONFIG.redeemUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CONFIG.redeemKey, Authorization: `Bearer ${CONFIG.redeemKey}` },
      body: JSON.stringify({ app: 'curio', code, appUserId: await Purchases.getAppUserID() }),
    });
    j = await r.json();
  } catch { return { ok: false, reason: 'offline' }; }
  if (!j.ok) return { ok: false, reason: (['invalid', 'expired', 'used_up', 'already'] as const).find(x => x === j.reason) ?? 'error' };
  try {
    await Purchases.invalidateCustomerInfoCache();
    const info = await Purchases.getCustomerInfo();
    return { ok: true, until: (owns(info) && promoEnd(info)) || j.until || 0 };
  } catch { return { ok: true, until: j.until || 0 }; }
}
