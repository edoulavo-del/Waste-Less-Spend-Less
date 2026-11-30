-- ============================================================================
-- Waste Less. Spend Less.  ·  database setup for accounts, cloud save and verified purchases
--
-- How to use: in your Supabase project open  SQL Editor  ->  New query,
-- paste this whole file, and press Run. It is safe to run more than once.
-- Nothing secret is in this file.
-- ============================================================================

-- 1) Saved progress: one row per signed-in person ---------------------------
create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null default '{}'::jsonb,
  rev        integer     not null default 1,
  updated_at timestamptz not null default now(),
  constraint progress_size check (octet_length(data::text) < 250000)
);

alter table public.progress enable row level security;

drop policy if exists "progress: read own"   on public.progress;
drop policy if exists "progress: insert own" on public.progress;
drop policy if exists "progress: update own" on public.progress;

create policy "progress: read own"   on public.progress for select to authenticated
  using (user_id = (select auth.uid()));
create policy "progress: insert own" on public.progress for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "progress: update own" on public.progress for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- No delete policy on purpose: a person removes their save with delete_my_account() below.

revoke all on public.progress from anon, authenticated;
grant select, insert, update on public.progress to authenticated;

create or replace function public.touch_progress() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists progress_touch on public.progress;
create trigger progress_touch before update on public.progress
  for each row execute function public.touch_progress();

-- 2) Purchases ledger: written ONLY by the Stripe webhook (service role) ------
create table if not exists public.purchases (
  id             uuid primary key default gen_random_uuid(),
  session_id     text        not null unique,          -- Stripe Checkout Session id (makes the webhook safe to repeat)
  payment_intent text,
  user_id        uuid references auth.users (id) on delete set null,
  email          text,
  product        text        not null,                 -- coach | toolkit | pack5 | pack15 | pack40
  spins          integer     not null default 0,
  amount         integer,                              -- in cents, taxes included
  currency       text,
  status         text        not null default 'paid' check (status in ('paid', 'refunded')),
  claimed_at     timestamptz,                          -- set once the spins were added to the account
  created_at     timestamptz not null default now()
);

create index if not exists purchases_user_idx    on public.purchases (user_id);
create index if not exists purchases_email_idx   on public.purchases (lower(email));
create index if not exists purchases_payment_idx on public.purchases (payment_intent);

alter table public.purchases enable row level security;

drop policy if exists "purchases: read own" on public.purchases;
create policy "purchases: read own" on public.purchases for select to authenticated
  using (user_id = (select auth.uid()));
-- No insert / update / delete policies: only the webhook (service role, which skips RLS) can write.

revoke all on public.purchases from anon, authenticated;
grant select on public.purchases to authenticated;

-- 3) Small, safe functions the site may call -----------------------------------

-- Marks purchases as "spins already added" (only your own, only once).
create or replace function public.ack_purchases(ids uuid[]) returns integer
language sql security definer set search_path = public as $$
  with u as (
    update public.purchases
       set claimed_at = now()
     where id = any (ids) and user_id = auth.uid() and claimed_at is null
    returning 1)
  select count(*)::integer from u;
$$;

-- A purchase made before signing in is matched by the verified email of the account.
create or replace function public.claim_by_email() returns integer
language sql security definer set search_path = public as $$
  with u as (
    update public.purchases
       set user_id = auth.uid()
     where user_id is null
       and email is not null
       and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    returning 1)
  select count(*)::integer from u;
$$;

-- "Delete my account": removes the login and the cloud save. Purchase rows stay (unlinked) for tax records.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.ack_purchases(uuid[]) from public, anon;
revoke all on function public.claim_by_email()      from public, anon;
revoke all on function public.delete_my_account()   from public, anon;
grant execute on function public.ack_purchases(uuid[]) to authenticated;
grant execute on function public.claim_by_email()      to authenticated;
grant execute on function public.delete_my_account()   to authenticated;
