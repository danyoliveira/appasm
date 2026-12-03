-- A coach can now invite another coach (same full access), not only
-- "Visualização"/"Edição" people.
alter table public.invites drop constraint invites_role_check;
alter table public.invites add constraint invites_role_check
  check (role in ('coach', 'member', 'viewer'));

-- The club lives on each coach's profile (api_football_team_id), and the
-- app reads it from "a coach with a club set". A coach who joins through an
-- invite starts on the club the existing coaches already have, so they don't
-- land on an empty "pick your club" screen. updateClub keeps every coach's
-- row in step from then on.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  matched_invite public.invites%rowtype;
  is_bootstrap boolean;
  club_team_id integer;
begin
  select not exists (select 1 from public.profiles) into is_bootstrap;

  if not is_bootstrap then
    select * into matched_invite
      from public.invites
      where lower(email) = lower(new.email)
        and status = 'pending'
        and expires_at > now()
      order by created_at desc
      limit 1;
  end if;

  if is_bootstrap then
    insert into public.profiles (id, email, full_name, role)
    values (new.id, new.email, new.raw_user_meta_data ->> 'full_name', 'coach');
  elsif matched_invite.id is not null then
    if matched_invite.role = 'coach' then
      select api_football_team_id into club_team_id
        from public.profiles
        where role = 'coach' and api_football_team_id is not null
        order by updated_at desc
        limit 1;
    end if;

    insert into public.profiles (id, email, full_name, role, api_football_team_id)
    values (new.id, new.email, new.raw_user_meta_data ->> 'full_name', matched_invite.role, club_team_id);

    update public.invites
      set status = 'accepted', accepted_by = new.id, accepted_at = now()
      where id = matched_invite.id;
  end if;

  return new;
end;
$$;
