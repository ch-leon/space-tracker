-- BAK-338 · Foundation schema + family-scoped RLS
-- Spec: docs/superpowers/specs/2026-07-01-foundation-design.md
--
-- Every table carries family_id (family itself is the root). Child / join tables
-- get their OWN RLS policies — never rely on FK alone.
-- app_settings.parent_pin_* is shaped for a salted KDF (not client hashStr).

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.weekday as enum ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun');
create type public.time_block as enum ('MORNING', 'AFTERNOON', 'BEDTIME');
create type public.activity_type as enum ('TASK', 'EVENT');
create type public.bonus_source as enum ('FOCUS', 'DAYS');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.family (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

-- Resolves the signed-in user's family. SECURITY INVOKER so the caller's
-- family RLS applies (no definer privilege escalation via RPC).
create or replace function public.current_family_id()
returns uuid
language sql
stable
security invoker
set search_path = public
as $$
  select id from public.family where auth_user_id = auth.uid()
$$;

revoke all on function public.current_family_id() from public;
revoke all on function public.current_family_id() from anon;
grant execute on function public.current_family_id() to authenticated;

-- Stamp family_id on join / child rows from the parent activity when omitted.
-- Trigger-only — revoke EXECUTE from API roles below after create.
create or replace function public.set_family_id_from_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.family_id is null then
    select a.family_id into new.family_id
    from public.activity a
    where a.id = new.activity_id;
  end if;
  return new;
end;
$$;

revoke all on function public.set_family_id_from_activity() from public;
revoke all on function public.set_family_id_from_activity() from anon;
revoke all on function public.set_family_id_from_activity() from authenticated;

create table public.child (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  name text not null,
  avatar text not null default 'hero-1',
  color text not null default '#5b8def',
  created_at timestamptz not null default now()
);

create index child_family_id_idx on public.child (family_id);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  type public.activity_type not null,
  title text not null,
  description text,
  time_block public.time_block not null,
  days public.weekday[] not null default '{}',
  icon text not null default '⭐',
  stars integer check (stars is null or stars >= 0),
  time text,
  created_at timestamptz not null default now(),
  constraint activity_task_stars_chk check (
    (type = 'TASK' and stars is not null) or (type = 'EVENT')
  )
);

create index activity_family_id_idx on public.activity (family_id);

create table public.activity_assignee (
  activity_id uuid not null references public.activity (id) on delete cascade,
  child_id uuid not null references public.child (id) on delete cascade,
  family_id uuid not null references public.family (id) on delete cascade,
  primary key (activity_id, child_id)
);

create index activity_assignee_family_id_idx on public.activity_assignee (family_id);
create index activity_assignee_child_id_idx on public.activity_assignee (child_id);

create trigger activity_assignee_set_family
  before insert or update of activity_id on public.activity_assignee
  for each row execute function public.set_family_id_from_activity();

create table public.completion (
  activity_id uuid not null references public.activity (id) on delete cascade,
  child_id uuid not null references public.child (id) on delete cascade,
  date date not null,
  family_id uuid not null references public.family (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (activity_id, child_id, date)
);

create index completion_family_id_idx on public.completion (family_id);
create index completion_date_idx on public.completion (family_id, date);

create trigger completion_set_family
  before insert or update of activity_id on public.completion
  for each row execute function public.set_family_id_from_activity();

create table public.bonus_star_event (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  child_id uuid not null references public.child (id) on delete cascade,
  source public.bonus_source not null,
  stars integer not null check (stars > 0),
  date date not null,
  meta text,
  created_at timestamptz not null default now()
);

create index bonus_star_event_family_id_idx on public.bonus_star_event (family_id);

-- Days: at most one win per child per calendar day. Focus: many rows/day OK.
create unique index bonus_star_event_days_unique
  on public.bonus_star_event (family_id, child_id, date)
  where source = 'DAYS';

create table public.purchase (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.family (id) on delete cascade,
  reward_id text not null,
  cost integer not null check (cost >= 0),
  created_at timestamptz not null default now()
);

create index purchase_family_id_idx on public.purchase (family_id);

create table public.daily_progress (
  family_id uuid not null references public.family (id) on delete cascade,
  date date not null,
  pct numeric(5, 2) not null check (pct >= 0 and pct <= 100),
  completed_at timestamptz,
  primary key (family_id, date)
);

create table public.daily_variety (
  family_id uuid not null references public.family (id) on delete cascade,
  date date not null,
  is_lucky boolean not null default false,
  goal_multiplier numeric(6, 3) not null default 1,
  bonus_multiplier numeric(6, 3) not null default 1,
  primary key (family_id, date)
);

-- parent_pin_hash + parent_pin_salt: store output of a real salted KDF
-- (e.g. Argon2id / scrypt). Do NOT put client hashStr() numbers here.
create table public.app_settings (
  family_id uuid primary key references public.family (id) on delete cascade,
  parent_pin_hash text,
  parent_pin_salt text,
  sound_enabled boolean not null default true,
  enabled_mini_apps text[] not null default array['quests', 'focus', 'days', 'creature']::text[],
  updated_at timestamptz not null default now(),
  constraint app_settings_pin_pair_chk check (
    (parent_pin_hash is null and parent_pin_salt is null)
    or (parent_pin_hash is not null and parent_pin_salt is not null)
  )
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.family enable row level security;
alter table public.child enable row level security;
alter table public.activity enable row level security;
alter table public.activity_assignee enable row level security;
alter table public.completion enable row level security;
alter table public.bonus_star_event enable row level security;
alter table public.purchase enable row level security;
alter table public.daily_progress enable row level security;
alter table public.daily_variety enable row level security;
alter table public.app_settings enable row level security;

-- family (root): own auth user only
create policy family_select on public.family
  for select to authenticated
  using (auth_user_id = auth.uid());

create policy family_insert on public.family
  for insert to authenticated
  with check (auth_user_id = auth.uid());

create policy family_update on public.family
  for update to authenticated
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid());

create policy family_delete on public.family
  for delete to authenticated
  using (auth_user_id = auth.uid());

-- Generic family_id policies for the rest
create policy child_select on public.child
  for select to authenticated
  using (family_id = public.current_family_id());
create policy child_insert on public.child
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy child_update on public.child
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy child_delete on public.child
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy activity_select on public.activity
  for select to authenticated
  using (family_id = public.current_family_id());
create policy activity_insert on public.activity
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy activity_update on public.activity
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy activity_delete on public.activity
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy activity_assignee_select on public.activity_assignee
  for select to authenticated
  using (family_id = public.current_family_id());
create policy activity_assignee_insert on public.activity_assignee
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy activity_assignee_update on public.activity_assignee
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy activity_assignee_delete on public.activity_assignee
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy completion_select on public.completion
  for select to authenticated
  using (family_id = public.current_family_id());
create policy completion_insert on public.completion
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy completion_update on public.completion
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy completion_delete on public.completion
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy bonus_star_event_select on public.bonus_star_event
  for select to authenticated
  using (family_id = public.current_family_id());
create policy bonus_star_event_insert on public.bonus_star_event
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy bonus_star_event_update on public.bonus_star_event
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy bonus_star_event_delete on public.bonus_star_event
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy purchase_select on public.purchase
  for select to authenticated
  using (family_id = public.current_family_id());
create policy purchase_insert on public.purchase
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy purchase_update on public.purchase
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy purchase_delete on public.purchase
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy daily_progress_select on public.daily_progress
  for select to authenticated
  using (family_id = public.current_family_id());
create policy daily_progress_insert on public.daily_progress
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy daily_progress_update on public.daily_progress
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy daily_progress_delete on public.daily_progress
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy daily_variety_select on public.daily_variety
  for select to authenticated
  using (family_id = public.current_family_id());
create policy daily_variety_insert on public.daily_variety
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy daily_variety_update on public.daily_variety
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy daily_variety_delete on public.daily_variety
  for delete to authenticated
  using (family_id = public.current_family_id());

create policy app_settings_select on public.app_settings
  for select to authenticated
  using (family_id = public.current_family_id());
create policy app_settings_insert on public.app_settings
  for insert to authenticated
  with check (family_id = public.current_family_id());
create policy app_settings_update on public.app_settings
  for update to authenticated
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());
create policy app_settings_delete on public.app_settings
  for delete to authenticated
  using (family_id = public.current_family_id());

-- Authenticated clients may CRUD; RLS still enforces family isolation.
-- anon gets nothing — family account auth is required.
grant select, insert, update, delete on
  public.family,
  public.child,
  public.activity,
  public.activity_assignee,
  public.completion,
  public.bonus_star_event,
  public.purchase,
  public.daily_progress,
  public.daily_variety,
  public.app_settings
to authenticated;

-- Realtime (multi-device sync later). Tables must be in the publication.
alter publication supabase_realtime add table
  public.family,
  public.child,
  public.activity,
  public.activity_assignee,
  public.completion,
  public.bonus_star_event,
  public.purchase,
  public.daily_progress,
  public.daily_variety,
  public.app_settings;
