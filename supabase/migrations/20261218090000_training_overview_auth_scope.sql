-- Tighten training_overview so caller identity is verified directly against auth.uid().
-- SECURITY INVOKER keeps reads subject to RLS and avoids a privileged function context.

create or replace function public.training_overview()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_account uuid := auth.uid();
  v_person uuid;
begin
  if v_account is null then
    raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501';
  end if;

  select id into v_person
  from public.persons
  where account_id = v_account;

  if v_person is null then
    raise exception 'Profil akun belum siap. Muat ulang halaman.';
  end if;

  return jsonb_build_object(
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'team_id', t.id,
        'team_name', t.name,
        'org_name', o.name
      ) order by o.name, t.name)
      from public.teams t
      join public.organizations o on o.id = t.organization_id
      where t.status = 'active'
        and public._team_manager(t.id)
    ), '[]'::jsonb),
    'sessions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'team_name', t.name,
        'title', s.title,
        'scheduled_at', s.scheduled_at,
        'location', s.location,
        'focus', s.focus,
        'status', s.status,
        'present', (select count(*) from public.training_attendance a
          where a.session_id = s.id and a.status = 'hadir'),
        'recorded', (select count(*) from public.training_attendance a
          where a.session_id = s.id)
      ) order by s.scheduled_at desc)
      from public.training_sessions s
      join public.teams t on t.id = s.team_id
      where public._team_manager(s.team_id)
        and s.scheduled_at > now() - interval '120 days'
    ), '[]'::jsonb),
    'children', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'child_name', p.full_name,
        'team_name', t.name,
        'title', s.title,
        'scheduled_at', s.scheduled_at,
        'location', s.location,
        'status', s.status,
        'notes', s.notes,
        'attendance', (select a.status from public.training_attendance a
          where a.session_id = s.id and a.player_person_id = p.id)
      ) order by s.scheduled_at desc)
      from public.roster_entries r
      join public.persons p on p.id = r.player_person_id
      join public.teams t on t.id = r.team_id
      join public.training_sessions s on s.team_id = t.id
      where r.status = 'active'
        and r.player_person_id in (select public.my_child_ids())
        and exists (
          select 1
          from public.persons actor
          where actor.id = v_person
            and actor.account_id = v_account
        )
        and s.scheduled_at > now() - interval '120 days'
    ), '[]'::jsonb)
  );
end
$$;

revoke all on function public.training_overview() from public, anon;
grant execute on function public.training_overview() to authenticated, service_role;
