-- Promo codes for Curio Island (Android): a code gives 30 days of Ad-free.
-- Run once in the Supabase SQL editor of the project that holds curio_parents.
-- The app never touches these tables. Only the `promo-redeem` edge function (service role) reads or writes them.

create table if not exists public.curio_promo_codes (
  code        text primary key check (code ~ '^[A-Z0-9-]{4,24}$'),   -- stored in capitals
  days        int  not null default 30 check (days between 1 and 365),
  valid_from  timestamptz not null default now(),
  valid_until timestamptz,                                           -- last moment the code can be redeemed (null = no end)
  max_uses    int check (max_uses is null or max_uses > 0),          -- null = unlimited
  uses        int  not null default 0,
  note        text,                                                  -- which campaign or person it was for
  created_at  timestamptz not null default now()
);

-- One row per code and RevenueCat anonymous user id. No email, name or other personal data.
create table if not exists public.curio_promo_redemptions (
  code        text not null references public.curio_promo_codes (code) on delete cascade,
  rc_user_id  text not null check (length(rc_user_id) <= 200),
  redeemed_at timestamptz not null default now(),
  ends_at     timestamptz not null,
  primary key (code, rc_user_id)
);

-- Row level security on with no policies: the public (anon) key can do nothing here.
alter table public.curio_promo_codes enable row level security;
alter table public.curio_promo_redemptions enable row level security;
revoke all on public.curio_promo_codes, public.curio_promo_redemptions from anon, authenticated;

-- Take one use of a code for a user, atomically. Returns status 'ok' | 'invalid' | 'expired' | 'used_up' | 'already'.
create or replace function public.curio_promo_reserve(p_code text, p_user text)
returns table (status text, days int, ends_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare c public.curio_promo_codes; r public.curio_promo_redemptions;
begin
  select * into c from public.curio_promo_codes where code = upper(trim(p_code)) for update;
  if not found then return query select 'invalid'::text, 0, null::timestamptz; return; end if;
  if now() < c.valid_from or (c.valid_until is not null and now() > c.valid_until) then
    return query select 'expired'::text, 0, null::timestamptz; return;
  end if;
  select * into r from public.curio_promo_redemptions where code = c.code and rc_user_id = p_user;
  if found then return query select 'already'::text, c.days, r.ends_at; return; end if;
  if c.max_uses is not null and c.uses >= c.max_uses then
    return query select 'used_up'::text, 0, null::timestamptz; return;
  end if;
  insert into public.curio_promo_redemptions (code, rc_user_id, ends_at) values (c.code, p_user, now() + make_interval(days => c.days));
  update public.curio_promo_codes set uses = uses + 1 where code = c.code;
  return query select 'ok'::text, c.days, now() + make_interval(days => c.days);
end $$;

-- Give the use back when the grant at RevenueCat failed, so the family can try again.
create or replace function public.curio_promo_release(p_code text, p_user text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.curio_promo_redemptions where code = upper(trim(p_code)) and rc_user_id = p_user;
  if found then update public.curio_promo_codes set uses = greatest(uses - 1, 0) where code = upper(trim(p_code)); end if;
end $$;

revoke all on function public.curio_promo_reserve(text, text), public.curio_promo_release(text, text) from public, anon, authenticated;
grant execute on function public.curio_promo_reserve(text, text), public.curio_promo_release(text, text) to service_role;

-- ---------------------------------------------------------------------------------------------
-- The starting campaign. Edit the dates and limits, then run these.
--
-- 1) One public code for posts, WhatsApp and the website (works for many families until it ends):
-- insert into public.curio_promo_codes (code, days, valid_until, max_uses, note)
-- values ('CURIO30', 30, '2027-01-31 23:59:59+05:30', 1000, 'launch campaign: public code');
--
-- 2) 25 single-use codes to hand out one by one (influencers, schools, friends). Then read them with the select below:
-- insert into public.curio_promo_codes (code, days, valid_until, max_uses, note)
-- select 'CUR-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)), 30, '2027-01-31 23:59:59+05:30', 1, 'launch campaign: single use'
-- from generate_series(1, 25);
-- select code from public.curio_promo_codes where note = 'launch campaign: single use' and uses = 0 order by created_at;
--
-- Switch a code off at any time:   update public.curio_promo_codes set valid_until = now() where code = 'CURIO30';
-- How a campaign is doing:         select code, uses, max_uses, valid_until from public.curio_promo_codes order by created_at desc;


-- ---------------------------------------------------------------------------------------------
-- Per-app codes (applied as migration "promo_codes_per_app"). The same tables serve every app that sells a
-- RevenueCat entitlement through the `promo-redeem` function: Curio Island ('curio') and LogiCubed ('logicubed').
-- A code only works in the app it was made for. New app: add it to APPS in the function, set its secret, insert codes with that app.
alter table public.curio_promo_codes add column if not exists app text not null default 'curio' check (app ~ '^[a-z0-9_]{2,24}$');

drop function if exists public.curio_promo_reserve(text, text);
create or replace function public.curio_promo_reserve(p_code text, p_user text, p_app text default 'curio')
returns table (status text, days int, ends_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare c public.curio_promo_codes; r public.curio_promo_redemptions;
begin
  select * into c from public.curio_promo_codes where code = upper(trim(p_code)) and app = p_app for update;
  if not found then return query select 'invalid'::text, 0, null::timestamptz; return; end if;
  if now() < c.valid_from or (c.valid_until is not null and now() > c.valid_until) then
    return query select 'expired'::text, 0, null::timestamptz; return;
  end if;
  select * into r from public.curio_promo_redemptions where code = c.code and rc_user_id = p_user;
  if found then return query select 'already'::text, c.days, r.ends_at; return; end if;
  if c.max_uses is not null and c.uses >= c.max_uses then
    return query select 'used_up'::text, 0, null::timestamptz; return;
  end if;
  insert into public.curio_promo_redemptions (code, rc_user_id, ends_at) values (c.code, p_user, now() + make_interval(days => c.days));
  update public.curio_promo_codes set uses = uses + 1 where code = c.code;
  return query select 'ok'::text, c.days, now() + make_interval(days => c.days);
end $$;
revoke all on function public.curio_promo_reserve(text, text, text) from public, anon, authenticated;
grant execute on function public.curio_promo_reserve(text, text, text) to service_role;

drop function if exists public.curio_promo_release(text, text);
create or replace function public.curio_promo_release(p_code text, p_user text, p_app text default 'curio')
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.curio_promo_redemptions r using public.curio_promo_codes c
   where c.code = r.code and c.app = p_app and r.code = upper(trim(p_code)) and r.rc_user_id = p_user;
  if found then update public.curio_promo_codes set uses = greatest(uses - 1, 0) where code = upper(trim(p_code)) and app = p_app; end if;
end $$;
revoke all on function public.curio_promo_release(text, text, text) from public, anon, authenticated;
grant execute on function public.curio_promo_release(text, text, text) to service_role;
