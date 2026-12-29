-- Deletes Curio Island's server data when the time in the retention policy is up:
--   parent emails                24 months after they were given
--   promo code use (Curio only)  12 months after the offer ended
-- Run once in the Supabase SQL editor of the project that holds curio_parents, after curio_promo_codes.sql.
-- LogiCubed's codes are in the same tables and are left alone. The codes themselves stay: they hold nothing about a person.

create or replace function public.curio_retention_cleanup()
returns table (emails_deleted bigint, redemptions_deleted bigint)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.curio_parents where created_at < now() - interval '24 months';
  get diagnostics emails_deleted = row_count;

  -- A code with no end date never "ends", so there the family's own free month counts.
  delete from public.curio_promo_redemptions r using public.curio_promo_codes c
   where c.code = r.code and c.app = 'curio'
     and coalesce(c.valid_until, r.ends_at) < now() - interval '12 months';
  get diagnostics redemptions_deleted = row_count;
  return next;
end $$;
-- Only the database owner (and so the schedule below) may run it, never the app's public key.
revoke all on function public.curio_retention_cleanup() from public, anon, authenticated, service_role;

-- What it would delete today, without deleting anything. Run this first:
-- select (select count(*) from public.curio_parents where created_at < now() - interval '24 months') as emails,
--        (select count(*) from public.curio_promo_redemptions r join public.curio_promo_codes c using (code)
--          where c.app = 'curio' and coalesce(c.valid_until, r.ends_at) < now() - interval '12 months') as redemptions;

-- ---------------------------------------------------------------------------------------------
-- The schedule: every day at 03:20 UTC. Scheduling the same name again replaces it.
create extension if not exists pg_cron;
select cron.schedule('curio-retention-cleanup', '20 3 * * *', 'select public.curio_retention_cleanup()');

-- Did it run:   select status, return_message, start_time from cron.job_run_details
--                where jobid = (select jobid from cron.job where jobname = 'curio-retention-cleanup') order by start_time desc limit 5;
-- Switch off:   select cron.unschedule('curio-retention-cleanup');
