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
