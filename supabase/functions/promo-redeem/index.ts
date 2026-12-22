// Promo codes for the GroundLearn apps that sell a RevenueCat entitlement (Curio Island, LogiCubed), Android only
// (Apple guideline 3.1.1 does not allow an iOS app to unlock things with its own codes).
// The app sends { app, code, appUserId } (appUserId = the RevenueCat anonymous id). This function checks the code
// (table curio_promo_codes, see supabase/curio_promo_codes.sql), then grants the entitlement at RevenueCat until the
// code's number of days from now. Each app's RevenueCat *secret* key lives only here, as an edge-function secret.
//
// Secrets (never put them in an app):  RC_SECRET_KEY_CURIO, RC_SECRET_KEY_LOGICUBED   (RevenueCat v1 secret keys, sk_...)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// Deploy WITHOUT the JWT check (apps call with the publishable key, which is not a JWT):
//   supabase functions deploy promo-redeem --no-verify-jwt
// RevenueCat docs: POST /v1/subscribers/{app_user_id}/entitlements/{entitlement_identifier}/promotional with end_time_ms.
// To add an app: add it to APPS, set its secret, and insert its codes with that app name.
import { createClient } from 'npm:@supabase/supabase-js@2';

const APPS: Record<string, { secret: string; entitlement: string }> = {
  curio: { secret: 'RC_SECRET_KEY_CURIO', entitlement: 'ad_free' },
  logicubed: { secret: 'RC_SECRET_KEY_LOGICUBED', entitlement: 'ad_free' },
};

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
const DAY = 86_400_000;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, reason: 'error' }, 405);
  let body: { app?: unknown; code?: unknown; appUserId?: unknown };
  try { body = await req.json(); } catch { return json({ ok: false, reason: 'error' }, 400); }

  const appName = typeof body.app === 'string' ? body.app : 'curio';
  const app = Object.prototype.hasOwnProperty.call(APPS, appName) ? APPS[appName] : null;
  if (!app) return json({ ok: false, reason: 'error' }, 400);

  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  const user = typeof body.appUserId === 'string' ? body.appUserId : '';
  if (!/^[A-Z0-9-]{4,24}$/.test(code)) return json({ ok: false, reason: 'invalid' });
  // Only RevenueCat anonymous ids: these apps never sign anyone in.
  if (!/^\$RCAnonymousID:[A-Za-z0-9]{8,64}$/.test(user)) return json({ ok: false, reason: 'error' }, 400);

  const key = Deno.env.get(app.secret);
  if (!key) { console.error(`${app.secret} is not set`); return json({ ok: false, reason: 'error' }, 500); }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const { data, error } = await db.rpc('curio_promo_reserve', { p_code: code, p_user: user, p_app: appName });
  if (error || !data?.[0]) { console.error('reserve failed', error); return json({ ok: false, reason: 'error' }, 500); }
  const { status, days, ends_at } = data[0] as { status: string; days: number; ends_at: string | null };
  if (status !== 'ok' && status !== 'already') return json({ ok: false, reason: status });

  // 'already': this phone redeemed it before. Report the same end time, and ask RevenueCat again in case the first grant never landed.
  const until = status === 'ok' ? Date.now() + days * DAY : Date.parse(ends_at!);
  if (until <= Date.now()) return json({ ok: false, reason: 'already' });

  const url = `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(user)}/entitlements/${encodeURIComponent(app.entitlement)}/promotional`;
  let granted = false;
  try {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ end_time_ms: until }) });
    granted = r.ok;
    if (!r.ok) console.error('RevenueCat grant failed', r.status, await r.text());
  } catch (e) { console.error('RevenueCat grant error', e); }

  if (!granted) {
    if (status === 'ok') await db.rpc('curio_promo_release', { p_code: code, p_user: user, p_app: appName }); // give the use back so they can try again
    return json({ ok: false, reason: 'error' }, 502);
  }
  return json({ ok: true, until, already: status === 'already' });
});
