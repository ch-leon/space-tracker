-- BAK-341 · Stars / goals / creature tables + family-scoped RLS
-- Star balances stay derived (earned − spent); never store a balance counter.

-- ---------------------------------------------------------------------------
-- Goals + ledger
-- ---------------------------------------------------------------------------

create table public.family_goal (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  title text not null,
  description text,
  icon text not null default '⭐',
  cost integer not null check (cost >= 0),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz
);

create index family_goal_family_id_idx on public.family_goal (family_id);

create table public.star_spend (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  kind text not null check (kind in ('PURCHASE', 'PLEDGE', 'CARE')),
  ref_id text not null,
  cost integer not null check (cost >= 0),
  date date not null,
  child_id uuid references public.child (id) on delete set null,
  created_at timestamptz not null default now()
);

create index star_spend_family_id_idx on public.star_spend (family_id);

-- Runtime star stats (streaks / history) — earned totals are also mirrored here
-- for fast UI; spendable balance is still derived vs star_spend.
create table public.star_stats (
  family_id uuid primary key references public.family (id) on delete cascade,
  total_stars_earned integer not null default 0 check (total_stars_earned >= 0),
  completion_history jsonb not null default '{}'::jsonb,
  streak_awarded_dates jsonb not null default '{}'::jsonb,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  bonus_by_date jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Creatures
-- ---------------------------------------------------------------------------

create table public.creature (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  child_id uuid not null references public.child (id) on delete cascade,
  species_key text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (child_id)
);

create index creature_family_id_idx on public.creature (family_id);

create table public.creature_care_event (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  creature_id uuid not null references public.creature (id) on delete cascade,
  action text not null check (action in ('feed', 'clean', 'train')),
  at timestamptz not null default now()
);

create index creature_care_event_family_id_idx on public.creature_care_event (family_id);
create index creature_care_event_creature_id_idx on public.creature_care_event (creature_id);

create table public.creature_adventure (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  creature_id uuid not null references public.creature (id) on delete cascade,
  destination_key text not null,
  departed_at timestamptz not null,
  duration_hours numeric not null check (duration_hours > 0),
  seed text not null
);

create index creature_adventure_family_id_idx on public.creature_adventure (family_id);
create index creature_adventure_creature_id_idx on public.creature_adventure (creature_id);

create table public.creature_postcard_seen (
  family_id uuid not null references public.family (id) on delete cascade,
  adventure_id uuid not null references public.creature_adventure (id) on delete cascade,
  primary key (family_id, adventure_id)
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.family_goal enable row level security;
alter table public.star_spend enable row level security;
alter table public.star_stats enable row level security;
alter table public.creature enable row level security;
alter table public.creature_care_event enable row level security;
alter table public.creature_adventure enable row level security;
alter table public.creature_postcard_seen enable row level security;

create policy family_goal_select on public.family_goal for select to authenticated
  using (family_id = public.current_family_id());
create policy family_goal_insert on public.family_goal for insert to authenticated
  with check (family_id = public.current_family_id());
create policy family_goal_update on public.family_goal for update to authenticated
  using (family_id = public.current_family_id()) with check (family_id = public.current_family_id());
create policy family_goal_delete on public.family_goal for delete to authenticated
  using (family_id = public.current_family_id());

create policy star_spend_select on public.star_spend for select to authenticated
  using (family_id = public.current_family_id());
create policy star_spend_insert on public.star_spend for insert to authenticated
  with check (family_id = public.current_family_id());
create policy star_spend_update on public.star_spend for update to authenticated
  using (family_id = public.current_family_id()) with check (family_id = public.current_family_id());
create policy star_spend_delete on public.star_spend for delete to authenticated
  using (family_id = public.current_family_id());

create policy star_stats_select on public.star_stats for select to authenticated
  using (family_id = public.current_family_id());
create policy star_stats_insert on public.star_stats for insert to authenticated
  with check (family_id = public.current_family_id());
create policy star_stats_update on public.star_stats for update to authenticated
  using (family_id = public.current_family_id()) with check (family_id = public.current_family_id());
create policy star_stats_delete on public.star_stats for delete to authenticated
  using (family_id = public.current_family_id());

create policy creature_select on public.creature for select to authenticated
  using (family_id = public.current_family_id());
create policy creature_insert on public.creature for insert to authenticated
  with check (family_id = public.current_family_id());
create policy creature_update on public.creature for update to authenticated
  using (family_id = public.current_family_id()) with check (family_id = public.current_family_id());
create policy creature_delete on public.creature for delete to authenticated
  using (family_id = public.current_family_id());

create policy creature_care_event_select on public.creature_care_event for select to authenticated
  using (family_id = public.current_family_id());
create policy creature_care_event_insert on public.creature_care_event for insert to authenticated
  with check (family_id = public.current_family_id());
create policy creature_care_event_update on public.creature_care_event for update to authenticated
  using (family_id = public.current_family_id()) with check (family_id = public.current_family_id());
create policy creature_care_event_delete on public.creature_care_event for delete to authenticated
  using (family_id = public.current_family_id());

create policy creature_adventure_select on public.creature_adventure for select to authenticated
  using (family_id = public.current_family_id());
create policy creature_adventure_insert on public.creature_adventure for insert to authenticated
  with check (family_id = public.current_family_id());
create policy creature_adventure_update on public.creature_adventure for update to authenticated
  using (family_id = public.current_family_id()) with check (family_id = public.current_family_id());
create policy creature_adventure_delete on public.creature_adventure for delete to authenticated
  using (family_id = public.current_family_id());

create policy creature_postcard_seen_select on public.creature_postcard_seen for select to authenticated
  using (family_id = public.current_family_id());
create policy creature_postcard_seen_insert on public.creature_postcard_seen for insert to authenticated
  with check (family_id = public.current_family_id());
create policy creature_postcard_seen_delete on public.creature_postcard_seen for delete to authenticated
  using (family_id = public.current_family_id());

grant select, insert, update, delete on
  public.family_goal,
  public.star_spend,
  public.star_stats,
  public.creature,
  public.creature_care_event,
  public.creature_adventure,
  public.creature_postcard_seen
to authenticated;

alter publication supabase_realtime add table
  public.family_goal,
  public.star_spend,
  public.star_stats,
  public.creature,
  public.creature_care_event,
  public.creature_adventure,
  public.creature_postcard_seen;
