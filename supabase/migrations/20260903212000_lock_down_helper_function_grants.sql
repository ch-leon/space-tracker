-- BAK-338 follow-up: shrink SECURITY DEFINER surface (advisor WARN).
-- Applied to Space tracker after foundation_schema_rls.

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

revoke all on function public.set_family_id_from_activity() from public;
revoke all on function public.set_family_id_from_activity() from anon;
revoke all on function public.set_family_id_from_activity() from authenticated;
