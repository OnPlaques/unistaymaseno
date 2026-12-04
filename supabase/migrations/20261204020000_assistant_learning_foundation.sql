-- UniStay Assistant: structured search patterns, explicit feedback, and reviewed knowledge/alias tables.
-- Already applied to the live project; kept here so the repo matches the database.
create table if not exists public.assistant_search_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  campus_code text check (campus_code in ('main','kisumu','yala')),
  room_type text,
  max_budget integer check (max_budget is null or max_budget >= 0),
  amenity_filters text[] not null default '{}',
  location_query text,
  result_count integer not null default 0 check (result_count >= 0)
);
create table if not exists public.assistant_feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  rating text not null check (rating in ('helpful','not_helpful')),
  reason text,
  question text,
  answer text,
  session_id text
);
create table if not exists public.assistant_knowledge (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  topic text not null,
  question_patterns text[] not null default '{}',
  answer text not null,
  source_note text,
  approved boolean not null default false
);
create table if not exists public.assistant_location_aliases (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  campus_code text not null check (campus_code in ('main','kisumu','yala')),
  canonical_location text not null,
  aliases text[] not null default '{}',
  source_note text,
  approved boolean not null default false
);
alter table public.assistant_search_events enable row level security;
alter table public.assistant_feedback enable row level security;
alter table public.assistant_knowledge enable row level security;
alter table public.assistant_location_aliases enable row level security;

create policy "assistant_search_events_insert_anon" on public.assistant_search_events
  for insert to anon, authenticated with check (result_count >= 0 and (campus_code is null or campus_code in ('main','kisumu','yala')));
create policy "assistant_feedback_insert_anon" on public.assistant_feedback
  for insert to anon, authenticated with check (rating in ('helpful','not_helpful'));
create policy "assistant_search_events_admin_read" on public.assistant_search_events
  for select to authenticated using (public.has_role(auth.uid(), 'admin'::app_role));
create policy "assistant_feedback_admin_read" on public.assistant_feedback
  for select to authenticated using (public.has_role(auth.uid(), 'admin'::app_role));

revoke all on public.assistant_search_events from anon, authenticated;
grant insert on public.assistant_search_events to anon, authenticated;
grant select on public.assistant_search_events to authenticated;
revoke all on public.assistant_feedback from anon, authenticated;
grant insert on public.assistant_feedback to anon, authenticated;
grant select on public.assistant_feedback to authenticated;
revoke all on public.assistant_knowledge from anon, authenticated;
revoke all on public.assistant_location_aliases from anon, authenticated;
