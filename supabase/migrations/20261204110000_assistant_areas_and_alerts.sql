-- UniStay Assistant: verified areas ("near Lela") and "notify me" alerts.
-- Already applied to the live project; kept here so the repo matches the database.

-- Verified areas: no duplicate locations per campus, and no alias shared between locations.
create unique index if not exists assistant_location_aliases_campus_loc_uniq
  on public.assistant_location_aliases (campus_code, lower(canonical_location));

create or replace function public.assistant_aliases_no_overlap()
returns trigger language plpgsql set search_path = public as $$
declare clash text;
begin
  new.canonical_location := btrim(new.canonical_location);
  new.aliases := coalesce((select array_agg(distinct lower(btrim(a))) from unnest(new.aliases) a where btrim(a) <> ''), '{}');
  if not (lower(new.canonical_location) = any(new.aliases)) then
    new.aliases := array_append(new.aliases, lower(new.canonical_location));
  end if;
  select r.canonical_location into clash
    from public.assistant_location_aliases r
    where r.id is distinct from new.id
      and exists (select 1 from unnest(r.aliases) x where x = any(new.aliases))
    limit 1;
  if clash is not null then
    raise exception 'An alias is already used by the location "%"', clash;
  end if;
  return new;
end $$;
drop trigger if exists trg_assistant_aliases_no_overlap on public.assistant_location_aliases;
create trigger trg_assistant_aliases_no_overlap before insert or update on public.assistant_location_aliases
  for each row execute function public.assistant_aliases_no_overlap();

create policy "assistant_aliases_admin_all" on public.assistant_location_aliases
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role))
  with check (public.has_role(auth.uid(), 'admin'::app_role));
grant select, insert, update, delete on public.assistant_location_aliases to authenticated;

-- The assistant (public) reads ONLY approved areas, through this function.
create or replace function public.assistant_approved_aliases()
returns table (campus_code text, canonical_location text, aliases text[])
language sql stable security definer set search_path = public as $$
  select campus_code, canonical_location, aliases from public.assistant_location_aliases where approved = true;
$$;
revoke all on function public.assistant_approved_aliases() from public;
grant execute on function public.assistant_approved_aliases() to anon, authenticated;

-- Seed: the only area the owner has named so far. Confirm it and add the rest in Admin > Assistant.
insert into public.assistant_location_aliases (campus_code, canonical_location, aliases, source_note, approved)
values ('main', 'Lela', array['lela'], 'Named by the UniStay owner as an area at Maseno Main Campus (Dec 2026). Please confirm.', true)
on conflict do nothing;

-- Followed places ("notify me")
create table if not exists public.assistant_location_follows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  campus_code text not null check (campus_code in ('main','kisumu','yala')),
  location_label text,
  location_terms text[] not null default '{}',
  room_type text,
  max_budget integer check (max_budget is null or max_budget >= 0),
  location_key text generated always as (coalesce(lower(location_label), '')) stored,
  created_at timestamptz not null default now(),
  unique (user_id, campus_code, location_key)
);
alter table public.assistant_location_follows enable row level security;
create policy "follows_select_own" on public.assistant_location_follows for select to authenticated using (auth.uid() = user_id);
create policy "follows_insert_own" on public.assistant_location_follows for insert to authenticated with check (auth.uid() = user_id);
create policy "follows_delete_own" on public.assistant_location_follows for delete to authenticated using (auth.uid() = user_id);
revoke all on public.assistant_location_follows from anon, authenticated;
grant select, insert, delete on public.assistant_location_follows to authenticated;

create or replace function public.assistant_follow_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.assistant_location_follows where user_id = new.user_id) >= 10 then
    raise exception 'You can follow up to 10 places. Remove one first.';
  end if;
  return new;
end $$;
drop trigger if exists trg_assistant_follow_limit on public.assistant_location_follows;
create trigger trg_assistant_follow_limit before insert on public.assistant_location_follows
  for each row execute function public.assistant_follow_limit();

-- When a listing is approved, notify students who follow a matching place (in-app notification).
create or replace function public.notify_followers_new_listing()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.approval_status = 'approved' and coalesce(new.is_full, false) = false
     and (tg_op = 'INSERT' or old.approval_status is distinct from 'approved') then
    insert into public.notifications (user_id, title, body, link)
    select f.user_id,
           'New house in ' || coalesce(f.location_label, case f.campus_code when 'main' then 'Maseno Main Campus' when 'kisumu' then 'Kisumu City Campus' else 'Odera Akang’o Campus' end),
           coalesce(new.title, 'A new listing') || ' is now available' || case when new.rent is not null then ' from KSh ' || new.rent else '' end || '.',
           '/hostels/' || new.id
    from public.assistant_location_follows f
    where f.campus_code = new.campus::text
      and (f.max_budget is null or new.rent <= f.max_budget)
      and (f.room_type is null or coalesce(new.room_type, '') ilike '%' || f.room_type || '%')
      and (f.location_label is null
           or exists (select 1 from unnest(f.location_terms) t where coalesce(new.location_text, '') ilike '%' || t || '%'))
      and not exists (select 1 from public.notifications n where n.user_id = f.user_id and n.link = '/hostels/' || new.id);
  end if;
  return new;
end $$;
revoke all on function public.notify_followers_new_listing() from public, anon, authenticated;
drop trigger if exists trg_notify_followers on public.hostels;
create trigger trg_notify_followers after insert or update of approval_status on public.hostels
  for each row execute function public.notify_followers_new_listing();

do $$ begin
  begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
end $$;
