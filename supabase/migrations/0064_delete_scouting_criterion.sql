-- Permanently deleting a scouting criterion, from the archive only. In one
-- transaction: its scores are removed from every report's ratings, then the
-- criterion itself. Coach only; an active criterion has to be archived
-- first (so this is always a deliberate, two-step action).
create or replace function public.delete_scouting_criterion(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_coach() then
    raise exception 'not authorized';
  end if;
  if not exists (select 1 from scouting_criteria where id = p_id and archived_at is not null) then
    raise exception 'criterion not found or not archived';
  end if;

  update scouting_reports
  set ratings = ratings - p_id::text
  where ratings ? p_id::text;

  delete from scouting_criteria where id = p_id;
end;
$$;

revoke all on function public.delete_scouting_criterion(uuid) from public, anon;
grant execute on function public.delete_scouting_criterion(uuid) to authenticated;
