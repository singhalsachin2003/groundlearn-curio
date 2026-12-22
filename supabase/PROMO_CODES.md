# GroundLearn launch promo codes: master reference

Set up 22 Dec 2026. All campaign codes end **31 Jan 2027** (Cornerstone's Android code: 30 Jun 2027).
(Repo copy: the single-use codes are only in the private master file.)

## 1. What each app offers

| App | Android | iPhone |
|---|---|---|
| **Curio Island** | `CURIO30` = 30 days Ad-free (up to 1000 phones), plus 25 single-use `CUR-…` codes. Enter in Parent Corner → "Have a code?" | The free trial is 30 days for trials started on or before 31 Jan 2027 (7 days after). No code. **Needs the new build.** |
| **LogiCubed** | `LOGICUBED30` = 30 days ad-free (up to 1000 phones), plus 25 single-use `LGC-…` codes. Enter on the Remove Ads screen → "Have a code?" **Needs the next build/update.** | `LOGICUBEDGIFT` = free **permanent** Remove Ads, 500 redemptions, first-time buyers. Redeem by link, or (after the next build) the "Have an offer code?" button on the Remove Ads screen. |
| **OTC Learn** | `OTCLAUNCH` = 30 days full access. **Live** (update published 22 Dec, Android 1.4.0). | `OTCLEARNGIFT` = free **permanent** unlock, 500 redemptions. **Live.** |
| **Cornerstone** | `CORNERSTONE30` = 30 days full access, valid to 30 Jun 2027. **Live** (in builds 1.3.1). | `CORNERSTONEGIFT` = free **permanent** unlock, 500 redemptions. **Live.** |

Why iPhone is different: Apple (guideline 3.1.1) does not allow an app's own unlock codes, so iPhone uses Apple offer codes. Apple has
no time limit on a one-time purchase, so an iPhone gift code is a free *permanent* unlock, not 30 days. Apple's smallest cap is 500.
Do not describe the iPhone codes as "30 days".

iPhone redeem links (tap on an iPhone; first-time buyers only):
- Cornerstone: https://apps.apple.com/redeem?ctx=offercodes&id=6839031817&code=CORNERSTONEGIFT
- OTC Learn:   https://apps.apple.com/redeem?ctx=offercodes&id=6839031693&code=OTCLEARNGIFT
- LogiCubed:   https://apps.apple.com/redeem?ctx=offercodes&id=6840308295&code=LOGICUBEDGIFT
In the app: Cornerstone and OTC Learn show "Have an offer code?" on the paywall. LogiCubed's button (Remove Ads screen) is committed and ships with the next build; until then use the link.

## 2. Single-use codes

Kept out of the repo. See `~/groundlearn-store-assets/PROMO-CODES-MASTER.md`, or query the `curio_promo_codes` table.

## 3. Where everything lives

**Curio Island and LogiCubed (Android codes)**: Supabase project **OTCLearn** (`sdomtcctsxtynglmxriu`)
- Edge function `promo-redeem` (no JWT check). Source: `groundlearn-curio/supabase/functions/promo-redeem/index.ts`.
  The old `curio-redeem` function is unused: delete it in the dashboard.
- Tables `curio_promo_codes` (has an `app` column: `curio` / `logicubed`) and `curio_promo_redemptions`. SQL: `groundlearn-curio/supabase/curio_promo_codes.sql`.
- Secrets (Edge Functions → Secrets): `RC_SECRET_KEY_CURIO`, `RC_SECRET_KEY_LOGICUBED`.
- RevenueCat secret keys (v1), both named "supabase promo codes": Curio Island project `1ce8bff8`, LogiCubed project `a486a3fa` (API keys page). Entitlement granted: `ad_free`.
- Dashboard: https://supabase.com/dashboard/project/sdomtcctsxtynglmxriu/functions

**OTC Learn / Cornerstone (Android codes)**: bundled in the app, changed by an update (no store build).
- OTC Learn: `otc-learning-app/src/data/promoCodes.ts` (commit 772e4e4, branch expo-58). Publish: set `version` to the live Android
  version in `app.json` temporarily, then `eas update --channel production --environment production --platform android`, then restore it.
- Cornerstone: `CornerStone/src/content/promoCodes.ts`.

**Apple offer codes** (App Store Connect → app → Distribution → In-App Purchases → the unlock product → Offer Codes → "Launch gift Jan 2027"):
- Cornerstone `cornerstone_unlock` (Apple ID 6839032646), OTC Learn `otc_learn_unlock` (6839032426), LogiCubed `logicubed_ad_free` (6840308241).
- Deactivate a code or the whole offer there to stop it early.

## 4. How to

Add more codes for an app (run in Supabase SQL editor; `app` = `curio` or `logicubed`):
```sql
insert into public.curio_promo_codes (code, days, valid_until, max_uses, note, app)
values ('NEWCODE30', 30, '2027-02-28 23:59:59+05:30', 500, 'note', 'logicubed');
```
See how codes are used:
```sql
select app, code, uses, max_uses, valid_until from public.curio_promo_codes order by app, code;
```
Stop a code: `update public.curio_promo_codes set valid_until = now() where code = 'CURIO30';`
Add a new app: add it to `APPS` in the function (secret name + entitlement), set its secret, insert its codes with that `app`, redeploy.
Test a redeem without a phone: register a throwaway id with the app's public RevenueCat key (GET /v1/subscribers/<id>), POST to the
function, then delete the test row from `curio_promo_redemptions` and lower `uses` by 1.

## 5. Still to do (nothing below is built or published yet)

1. **LogiCubed**: code is committed on branch `promo-codes` (worktree `~/LogiCubed-promo`, commits 6a029fa and 23ae831), not pushed. Ship with the next build/update.
   Android code box plus an iPhone "Have an offer code?" button (commit after 6a029fa). Add the promo-code lines to LogiCubed's privacy page and Play Data safety.
2. **Curio Island**: committed on `store-assets-android-ipad` (a66074f), not built. Next Android + iOS builds. Then rename the 7-day trial product in
   App Store Connect, and publish the privacy page / Play Data safety wording (`supabase/privacy-and-data-safety-wording.md`).
3. Redeeming needs the updated app on the phone: until then the Android codes for Curio and LogiCubed do nothing.
4. The campaign ends 31 Jan 2027: check usage, deactivate the Apple offers, retire codes.
5. Privacy note: the app sends only the typed code and the anonymous RevenueCat ID to the function.
