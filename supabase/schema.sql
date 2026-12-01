-- MyanNet V3 database schema for Supabase.
-- Run once in Supabase: SQL Editor -> New query -> paste this file -> Run.

-- ---------- Profiles (one per signed-in person) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default '',
  avatar_url text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update using (auth.uid() = id);
-- People may change their name and photo, never their admin flag.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name',
             new.phone, split_part(coalesce(new.email, ''), '@', 1), 'Member'),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Listings (businesses, jobs, rooms, agents, carry offers, items) ----------
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pillar text not null check (pillar in ('jobs','services','rent','cargo','goods','biz','events')),
  kind text not null default 'offer',
  title text not null check (char_length(title) between 3 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  country text not null default '',
  city text not null default '',
  price text check (char_length(price) <= 60),
  contact jsonb not null default '{}'::jsonb,
  author_name text not null default '',
  status text not null default 'active' check (status in ('active','closed')),
  created_at timestamptz not null default now()
);
create index if not exists listings_pillar_created on public.listings (pillar, created_at desc);
alter table public.listings enable row level security;
drop policy if exists "read listings" on public.listings;
create policy "read listings" on public.listings for select
  using (status = 'active' or user_id = auth.uid() or public.is_admin());
drop policy if exists "post own listings" on public.listings;
create policy "post own listings" on public.listings for insert with check (user_id = auth.uid());
drop policy if exists "edit own listings" on public.listings;
create policy "edit own listings" on public.listings for update using (user_id = auth.uid());
drop policy if exists "delete own or admin" on public.listings;
create policy "delete own or admin" on public.listings for delete
  using (user_id = auth.uid() or public.is_admin());

-- Spam guard: at most 5 new listings per person per day.
create or replace function public.limit_listings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.listings
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Daily post limit reached (5 per day)';
  end if;
  return new;
end $$;
drop trigger if exists listings_limit on public.listings;
create trigger listings_limit before insert on public.listings
  for each row execute function public.limit_listings();

-- ---------- Reviews: comments with optional 1-5 star rating ----------
-- listing_id is text so the built-in sample listings can be reviewed too.
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null default '',
  stars smallint check (stars between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists reviews_listing on public.reviews (listing_id, created_at desc);
-- One star rating per person per listing (comments without stars are unlimited).
create unique index if not exists one_rating_per_person
  on public.reviews (listing_id, user_id) where stars is not null;
alter table public.reviews enable row level security;
drop policy if exists "read reviews" on public.reviews;
create policy "read reviews" on public.reviews for select using (true);
drop policy if exists "write own reviews" on public.reviews;
create policy "write own reviews" on public.reviews for insert with check (user_id = auth.uid());
drop policy if exists "delete own review or admin" on public.reviews;
create policy "delete own review or admin" on public.reviews for delete
  using (user_id = auth.uid() or public.is_admin());

-- ---------- Reports (the Report button) ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null,
  review_id uuid,
  reason text not null default '' check (char_length(reason) <= 500),
  reporter uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists "anyone signed in can report" on public.reports;
create policy "anyone signed in can report" on public.reports for insert
  with check (auth.uid() is not null);
drop policy if exists "admins read reports" on public.reports;
create policy "admins read reports" on public.reports for select using (public.is_admin());
drop policy if exists "admins clear reports" on public.reports;
create policy "admins clear reports" on public.reports for delete using (public.is_admin());

-- ---------- "Register interest" email list ----------
create table if not exists public.interest_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) <= 200),
  role text,
  country text,
  created_at timestamptz not null default now()
);
alter table public.interest_signups enable row level security;
drop policy if exists "anyone can sign up" on public.interest_signups;
create policy "anyone can sign up" on public.interest_signups for insert with check (true);
drop policy if exists "admins read signups" on public.interest_signups;
create policy "admins read signups" on public.interest_signups for select using (public.is_admin());

-- ---------- After you sign in for the first time, make yourself admin ----------
-- update public.profiles set is_admin = true where id = (
--   select id from auth.users order by created_at limit 1);

-- ---------- v3.1: what each person came for (offer / seek / browse) ----------
alter table public.profiles add column if not exists intent text check (intent in ('offer','seek','browse'));
grant update (intent) on public.profiles to authenticated;

-- ---------- v3.2: MyanNet Zayat (ဇရပ်) community discussion ----------
-- Topics live here; replies reuse the reviews table with listing_id = 'z-<topic id>' (no stars),
-- so reporting and admin removal work the same way as for listings.
create table if not exists public.zayat_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null default '',
  category text not null default 'general' check (category in ('ask','business','city','help','announce','general')),
  title text not null check (char_length(title) between 3 and 140),
  body text not null default '' check (char_length(body) <= 3000),
  city text not null default '' check (char_length(city) <= 80),
  reply_count int not null default 0,
  last_activity timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists zayat_recent on public.zayat_topics (last_activity desc);
alter table public.zayat_topics enable row level security;
drop policy if exists "read zayat" on public.zayat_topics;
create policy "read zayat" on public.zayat_topics for select using (true);
drop policy if exists "start own topic" on public.zayat_topics;
create policy "start own topic" on public.zayat_topics for insert with check (user_id = auth.uid());
drop policy if exists "delete own topic or admin" on public.zayat_topics;
create policy "delete own topic or admin" on public.zayat_topics for delete using (user_id = auth.uid() or public.is_admin());
revoke update on public.zayat_topics from anon, authenticated;

-- Spam guard: at most 5 new topics per person per day.
create or replace function public.limit_topics() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.zayat_topics
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Daily topic limit reached (5 per day)';
  end if;
  return new;
end $$;
drop trigger if exists zayat_limit on public.zayat_topics;
create trigger zayat_limit before insert on public.zayat_topics
  for each row execute function public.limit_topics();

-- Keep reply counts and "last activity" up to date.
create or replace function public.zayat_reply_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.listing_id like 'z-%' then
    update public.zayat_topics set reply_count = reply_count + 1, last_activity = now()
      where id::text = substr(new.listing_id, 3);
  elsif tg_op = 'DELETE' and old.listing_id like 'z-%' then
    update public.zayat_topics set reply_count = greatest(reply_count - 1, 0)
      where id::text = substr(old.listing_id, 3);
  end if;
  return null;
end $$;
drop trigger if exists reviews_zayat_count on public.reviews;
create trigger reviews_zayat_count after insert or delete on public.reviews
  for each row execute function public.zayat_reply_count();

-- When a topic is removed, remove its replies too.
create or replace function public.zayat_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.reviews where listing_id = 'z-' || old.id::text;
  return old;
end $$;
drop trigger if exists zayat_cleanup on public.zayat_topics;
create trigger zayat_cleanup after delete on public.zayat_topics
  for each row execute function public.zayat_cleanup();

-- Spam guard for comments and replies: at most 30 per person per day.
create or replace function public.limit_reviews() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reviews
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Daily comment limit reached (30 per day)';
  end if;
  return new;
end $$;
drop trigger if exists reviews_limit on public.reviews;
create trigger reviews_limit before insert on public.reviews
  for each row execute function public.limit_reviews();

-- ---------- v3.3: choose your public name (and hide your photo) ----------
-- Names go through this function only, so "Admin"/"MyanNet" names stay reserved for admins,
-- and the new name is applied to everything the person has already posted.
revoke update (display_name, avatar_url) on public.profiles from authenticated;
create or replace function public.set_my_name(new_name text, show_photo boolean) returns void
language plpgsql security definer set search_path = public as $$
declare n text := btrim(coalesce(new_name, ''));
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if char_length(n) < 2 or char_length(n) > 40 then raise exception 'Name must be 2 to 40 characters'; end if;
  if not public.is_admin() and n ~* '(admin|myannet|moderator|မြန်နက်)' then
    raise exception 'This name is reserved. Please choose another.';
  end if;
  update public.profiles p set display_name = n,
    avatar_url = case when show_photo then coalesce(nullif(p.avatar_url, ''),
        (select coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') from auth.users u where u.id = auth.uid()))
      else '' end
    where p.id = auth.uid();
  update public.listings set author_name = n where user_id = auth.uid();
  update public.reviews set author_name = n where user_id = auth.uid();
  update public.zayat_topics set author_name = n where user_id = auth.uid();
end $$;
revoke all on function public.set_my_name(text, boolean) from public, anon;
grant execute on function public.set_my_name(text, boolean) to authenticated;

-- ---------- v3.4: kyat exchange rates (hundi + open market, set by admins) ----------
create table if not exists public.fx_settings (
  id int primary key default 1 check (id = 1),
  usd_mmk_market numeric,
  usd_mmk_hundi numeric,
  note text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.fx_settings enable row level security;
drop policy if exists "read fx" on public.fx_settings;
create policy "read fx" on public.fx_settings for select using (true);
drop policy if exists "admins set fx" on public.fx_settings;
create policy "admins set fx" on public.fx_settings for update using (public.is_admin()) with check (public.is_admin());

-- ---------- v3.5: visitor counter (no names, no IP addresses stored) ----------
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor text not null default '',   -- random id kept in the visitor's browser, not linked to a person
  section text not null default '',
  country text not null default '',
  city text not null default '',
  source text not null default '',
  referrer text not null default '',
  device text not null default ''
);
create index if not exists page_views_time on public.page_views (created_at desc);
alter table public.page_views enable row level security;
drop policy if exists "admins read views" on public.page_views;
create policy "admins read views" on public.page_views for select using (public.is_admin());

create or replace function public.track_visit(p_visitor text, p_section text, p_country text, p_city text, p_source text, p_referrer text, p_device text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.page_views (visitor, section, country, city, source, referrer, device)
  values (left(coalesce(p_visitor,''),40), left(coalesce(p_section,''),30), left(coalesce(p_country,''),4),
          left(coalesce(p_city,''),60), left(coalesce(p_source,''),20), left(coalesce(p_referrer,''),200), left(coalesce(p_device,''),10));
end $$;
revoke all on function public.track_visit(text,text,text,text,text,text,text) from public;
grant execute on function public.track_visit(text,text,text,text,text,text,text) to anon, authenticated;

create or replace function public.admin_stats(p_days int default 7)
returns json language plpgsql security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return json_build_object(
    'views', (select count(*) from page_views where created_at >= since),
    'visitors', (select count(distinct visitor) from page_views where created_at >= since),
    'members', (select count(*) from profiles),
    'new_members', (select count(*) from profiles where created_at >= since),
    'listings', (select count(*) from listings),
    'new_listings', (select count(*) from listings where created_at >= since),
    'daily', (select coalesce(json_agg(x order by x.day), '[]') from (
        select (created_at at time zone 'America/New_York')::date as day, count(*) as views, count(distinct visitor) as visitors
        from page_views where created_at >= since group by 1) x),
    'countries', (select coalesce(json_agg(x order by x.visitors desc), '[]') from (
        select nullif(country,'') as country, count(distinct visitor) as visitors, count(*) as views
        from page_views where created_at >= since group by 1 order by 2 desc limit 15) x),
    'cities', (select coalesce(json_agg(x order by x.visitors desc), '[]') from (
        select nullif(city,'') as city, nullif(country,'') as country, count(distinct visitor) as visitors
        from page_views where created_at >= since and city <> '' group by 1,2 order by 3 desc limit 15) x),
    'sources', (select coalesce(json_agg(x order by x.visitors desc), '[]') from (
        select nullif(source,'') as source, count(distinct visitor) as visitors, count(*) as views
        from page_views where created_at >= since group by 1 order by 2 desc) x),
    'sections', (select coalesce(json_agg(x order by x.views desc), '[]') from (
        select nullif(section,'') as section, count(*) as views
        from page_views where created_at >= since group by 1 order by 2 desc) x),
    'devices', (select coalesce(json_agg(x order by x.visitors desc), '[]') from (
        select nullif(device,'') as device, count(distinct visitor) as visitors
        from page_views where created_at >= since group by 1) x)
  );
end $$;
revoke all on function public.admin_stats(int) from public, anon;
grant execute on function public.admin_stats(int) to authenticated;

-- Nov 29, 2026: link to the original public post for listings shared by MyanNet Admin
alter table listings add column if not exists source_url text check (source_url is null or source_url ~ '^https://');
-- ---------- v4: Business Directory (Dec 1, 2026) ----------
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  category text not null default 'other' check (category in ('restaurant','grocery','shop','beauty','services','cargo','other')),
  city text not null default '' check (char_length(city) <= 80),
  country text not null default '' check (char_length(country) <= 60),
  hours text not null default '' check (char_length(hours) <= 160),
  description text not null default '' check (char_length(description) <= 2000),
  contact jsonb not null default '{}'::jsonb,
  social_url text check (social_url is null or social_url ~ '^https://'),
  owner_id uuid references auth.users on delete set null,
  verified_owner boolean not null default false,
  verified_at timestamptz,
  source_listing_id uuid,
  source_url text check (source_url is null or source_url ~ '^https://'),
  status text not null default 'active' check (status in ('active','hidden')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists businesses_place on public.businesses (country, city);
create unique index if not exists businesses_from_listing on public.businesses (source_listing_id) where source_listing_id is not null;
alter table public.businesses enable row level security;
drop policy if exists "read businesses" on public.businesses;
create policy "read businesses" on public.businesses for select using (status = 'active' or owner_id = auth.uid() or public.is_admin());
drop policy if exists "register business" on public.businesses;
create policy "register business" on public.businesses for insert with check (auth.uid() is not null and (owner_id = auth.uid() or public.is_admin()) and verified_owner = false);
drop policy if exists "owner or admin edits business" on public.businesses;
create policy "owner or admin edits business" on public.businesses for update using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "admin deletes business" on public.businesses;
create policy "admin deletes business" on public.businesses for delete using (public.is_admin());

-- Owners may edit their page but never their own badge or ownership.
create or replace function public.guard_business() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or current_setting('myannet.verifying', true) = 'on' then return new; end if;
  if new.verified_owner is distinct from old.verified_owner or new.verified_at is distinct from old.verified_at
     or new.owner_id is distinct from old.owner_id or new.status is distinct from old.status then
    raise exception 'Only an admin can change ownership, badges or status';
  end if;
  return new;
end $$;
drop trigger if exists businesses_guard on public.businesses;
create trigger businesses_guard before update on public.businesses for each row execute function public.guard_business();

-- Claims: the code is only visible to admins, who send it to the business's own Facebook page or phone.
create table if not exists public.business_claims (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  claimant_name text not null default '',
  note text not null default '' check (char_length(note) <= 500),
  code text not null default lpad((floor(random()*1000000))::int::text, 6, '0'),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  attempts int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists one_open_claim on public.business_claims (business_id, user_id) where status = 'pending';
alter table public.business_claims enable row level security;
revoke select on public.business_claims from anon, authenticated;
grant select (id, business_id, user_id, claimant_name, note, status, attempts, created_at) on public.business_claims to authenticated;
drop policy if exists "see own claims or admin" on public.business_claims;
create policy "see own claims or admin" on public.business_claims for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "make own claim" on public.business_claims;
create policy "make own claim" on public.business_claims for insert with check (user_id = auth.uid() and status = 'pending' and attempts = 0);
drop policy if exists "admin updates claims" on public.business_claims;
create policy "admin updates claims" on public.business_claims for update using (public.is_admin());

-- Admins read codes through this function only.
create or replace function public.admin_pending_claims()
returns table (claim_id uuid, business_id uuid, business_name text, social_url text, contact jsonb, claimant_name text, note text, code text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query select c.id, b.id, b.name, b.social_url, b.contact, c.claimant_name, c.note, c.code, c.created_at
    from public.business_claims c join public.businesses b on b.id = c.business_id
    where c.status = 'pending' order by c.created_at;
end $$;

-- The owner enters the code they received; 5 tries per claim.
create or replace function public.verify_business_claim(p_business uuid, p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare c public.business_claims;
begin
  select * into c from public.business_claims where business_id = p_business and user_id = auth.uid() and status = 'pending' order by created_at desc limit 1;
  if c.id is null then raise exception 'No pending claim for this business'; end if;
  if c.attempts >= 5 then raise exception 'Too many tries. Ask MyanNet for a new code.'; end if;
  if c.code <> regexp_replace(coalesce(p_code,''), '\D', '', 'g') then
    update public.business_claims set attempts = attempts + 1 where id = c.id;
    return false;
  end if;
  perform set_config('myannet.verifying', 'on', true);
  update public.businesses set owner_id = auth.uid(), verified_owner = true, verified_at = now() where id = p_business;
  update public.business_claims set status = 'verified' where id = c.id;
  update public.business_claims set status = 'rejected' where business_id = p_business and id <> c.id and status = 'pending';
  return true;
end $$;

-- Seed: existing business listings become unclaimed pages.
insert into public.businesses (name, category, city, country, description, contact, source_listing_id, source_url, created_by, created_at)
select left(trim(split_part(split_part(l.title, ' / ', 1), ' — ', 1)), 120),
  case when l.title ~* '(restaurant|sushi|food|kitchen|cafe|tea|snack|bakery|မုန့်|စားသောက်)' then 'restaurant'
       when l.title ~* '(grocery|market|mart)' then 'grocery'
       when l.title ~* '(salon|beauty|spa|nail|hair)' then 'beauty'
       when l.title ~* '(cargo|parcel|ship|ကုန်)' then 'cargo'
       when l.title ~* '(boutique|dress|clothes|shop|store|ဆိုင်)' then 'shop' else 'other' end,
  l.city, l.country, left(l.description, 2000), l.contact, l.id, case when l.source_url ~ '^https://' then l.source_url end, l.user_id, l.created_at
from public.listings l
where l.pillar = 'biz' and l.kind = 'biz' and l.status = 'active'
on conflict do nothing;
