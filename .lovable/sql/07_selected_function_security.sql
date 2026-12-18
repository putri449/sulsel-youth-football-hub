-- Defense-in-depth for the four selected caller-scoped read functions.
-- Each function binds its person context directly to auth.uid() before reading
-- protected rows. Internal notes and withdrawn development data stay private.

create or replace function public.match_detail(_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_me uuid := _require_person();
  v_account uuid := auth.uid();
  v_m matches;
  v_c competitions;
  v_h competition_registrations;
  v_a competition_registrations;
  v_mgr boolean;
  v_off boolean;
  v_team boolean;
  v_private boolean;
begin
  if v_account is null or not exists (
    select 1 from persons actor where actor.id = v_me and actor.account_id = v_account
  ) then
    raise exception 'Sesi tidak valid.' using errcode = '42501';
  end if;

  select * into v_m from matches where id = _id;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or (v_c.status = 'draft' and not _active_org_admin(v_c.organization_id)) then
    raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501';
  end if;

  select * into v_h from competition_registrations where id = v_m.home_registration_id;
  select * into v_a from competition_registrations where id = v_m.away_registration_id;
  v_mgr := _active_org_admin(v_c.organization_id);
  v_off := _match_official(_id);
  v_team := _active_org_admin(v_h.organization_id) or _active_org_admin(v_a.organization_id)
    or v_h.team_id in (select my_team_ids()) or v_a.team_id in (select my_team_ids());
  v_private := v_mgr or v_off or v_team;

  return jsonb_build_object(
    'match', jsonb_build_object(
      'id', v_m.id, 'competition_id', v_c.id, 'competition', v_c.name,
      'round_label', v_m.round_label, 'scheduled_at', v_m.scheduled_at,
      'status', v_m.status, 'home_score', v_m.home_score, 'away_score', v_m.away_score,
      'change_note', v_m.change_note, 'venue_id', v_m.venue_id,
      'venue_name', (select name from venues where id = v_m.venue_id),
      'venue_address', (select address from venues where id = v_m.venue_id),
      'home_name', (select name from teams where id = v_h.team_id),
      'away_name', (select name from teams where id = v_a.team_id),
      'age_group', (select ag.code from competition_categories cc join age_groups ag on ag.id = cc.age_group_id where cc.id = v_m.category_id)
    ),
    'can_manage', v_mgr,
    'can_record', v_mgr or v_off,
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'side', e.side, 'kind', e.kind, 'minute', e.minute,
        'jersey_number', e.jersey_number,
        'note', case when v_private then e.note else null end,
        'voided', e.voided,
        'void_reason', case when v_private then e.void_reason else null end
      ) order by e.minute nulls last, e.created_at)
      from match_events e where e.match_id = _id
    ), '[]'::jsonb),
    'officials', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'name', p.full_name, 'role', o.role, 'status', o.status,
        'mine', o.person_id = v_me
      ) order by o.role)
      from match_officials o join persons p on p.id = o.person_id
      where o.match_id = _id and o.status <> 'removed'
        and (v_mgr or o.person_id = v_me or o.status = 'accepted')
    ), '[]'::jsonb),
    'report', case when v_mgr or v_off then (
      select jsonb_build_object(
        'status', r.status, 'summary', r.summary, 'incidents', r.incidents,
        'review_note', r.review_note,
        'author', (select full_name from persons where id = r.submitted_by_person),
        'updated_at', r.updated_at
      ) from match_reports r where r.match_id = _id
    ) else null end,
    'report_status', case when v_private then (select status from match_reports where match_id = _id) else null end,
    'lineups', case when v_private then jsonb_build_object(
      'home', case when v_mgr or v_off or _team_manager(v_h.team_id) then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'jersey_number', e -> 'jersey_number', 'full_name', e -> 'full_name'
        )), '[]'::jsonb)
        from jsonb_array_elements(public._redact_competition_roster(v_h.roster_snapshot)) e
      ) else '[]'::jsonb end,
      'away', case when v_mgr or v_off or _team_manager(v_a.team_id) then (
        select coalesce(jsonb_agg(jsonb_build_object(
          'jersey_number', e -> 'jersey_number', 'full_name', e -> 'full_name'
        )), '[]'::jsonb)
        from jsonb_array_elements(public._redact_competition_roster(v_a.roster_snapshot)) e
      ) else '[]'::jsonb end
    ) else null end,
    'venues', case when v_mgr then coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name) order by v.name)
      from venues v where v.organization_id = v_c.organization_id
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

create or replace function public.development_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_me uuid := _require_person();
  v_account uuid := auth.uid();
begin
  if v_account is null or not exists (
    select 1 from persons actor where actor.id = v_me and actor.account_id = v_account
  ) then
    raise exception 'Sesi tidak valid.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'player_person_id', p.id, 'full_name', p.full_name,
        'team_id', t.id, 'team_name', t.name, 'consent', x.consent,
        'notes', case when x.consent then coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', n.id, 'created_at', n.created_at, 'observation', n.observation,
            'focus', n.focus,
            'author', (select full_name from persons where id = n.author_person_id)
          ) order by n.created_at desc)
          from development_notes n where n.player_person_id = p.id and n.team_id = t.id
        ), '[]'::jsonb) else '[]'::jsonb end
      ) order by t.name, p.full_name)
      from roster_entries r
      join persons p on p.id = r.player_person_id
      join teams t on t.id = r.team_id
      cross join lateral (
        select exists (
          select 1 from consent_records c
          where c.player_person_id = p.id and c.purpose_code = 'perkembangan' and c.status = 'granted'
        ) as consent
      ) x
      where r.status = 'active' and r.team_id in (select my_team_ids())
    ), '[]'::jsonb),
    'children', coalesce((
      select jsonb_agg(jsonb_build_object(
        'player_person_id', p.id, 'full_name', p.full_name, 'consent', x.consent,
        'notes', case when x.consent then coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', n.id, 'created_at', n.created_at, 'observation', n.observation,
            'focus', n.focus,
            'team_name', (select name from teams where id = n.team_id),
            'author', (select full_name from persons where id = n.author_person_id)
          ) order by n.created_at desc)
          from development_notes n where n.player_person_id = p.id
        ), '[]'::jsonb) else '[]'::jsonb end,
        'attendance', case when x.consent then (
          select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb)
          from (
            select a.status, count(*) n from training_attendance a
            where a.player_person_id = p.id group by a.status
          ) s
        ) else '{}'::jsonb end
      ) order by p.full_name)
      from persons p
      cross join lateral (
        select exists (
          select 1 from consent_records c
          where c.player_person_id = p.id and c.purpose_code = 'perkembangan' and c.status = 'granted'
        ) as consent
      ) x
      where p.id in (select my_verified_child_ids())
        and exists (
          select 1 from guardian_relationships g
          where g.player_person_id = p.id and g.guardian_person_id = v_me and g.status = 'verified'
        )
    ), '[]'::jsonb)
  );
end $$;

create or replace function public.scouting_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_me uuid := _require_person();
  v_account uuid := auth.uid();
  v_scout boolean := has_platform_role('SCT');
begin
  if v_account is null or not exists (
    select 1 from persons actor where actor.id = v_me and actor.account_id = v_account
  ) then
    raise exception 'Sesi tidak valid.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'is_scout', v_scout,
    'organizations', case when v_scout then coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'regency', o.regency) order by o.name)
      from organizations o where o.status = 'verified' and o.org_type in ('ssb','klub','akademi')
    ), '[]'::jsonb) else '[]'::jsonb end,
    'my_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'org_name', o.name, 'purpose', r.purpose, 'valid_days', r.valid_days,
        'status', r.status, 'review_note', r.review_note, 'created_at', r.created_at,
        'accesses', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id,
            'status', case when a.status = 'granted' and a.expires_at <= now() then 'expired' else a.status end,
            'expires_at', a.expires_at
          ) order by a.created_at)
          from scouting_access a where a.request_id = r.id
        ), '[]'::jsonb)
      ) order by r.created_at desc)
      from scouting_requests r join organizations o on o.id = r.organization_id
      where r.scout_person_id = v_me
        and exists (select 1 from persons actor where actor.id = r.scout_person_id and actor.account_id = v_account)
    ), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'org_name', o.name, 'scout_name', sp.full_name, 'scout_email', sp.email,
        'purpose', r.purpose, 'valid_days', r.valid_days, 'status', r.status,
        'review_note', r.review_note, 'created_at', r.created_at,
        'accesses', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'player_name', p.full_name,
            'status', case when a.status = 'granted' and a.expires_at <= now() then 'expired' else a.status end,
            'expires_at', a.expires_at
          ) order by p.full_name)
          from scouting_access a join persons p on p.id = a.player_person_id
          where a.request_id = r.id
        ), '[]'::jsonb),
        'candidates', case when r.status = 'forwarded' then coalesce((
          select jsonb_agg(jsonb_build_object('player_person_id', p.id, 'full_name', p.full_name) order by p.full_name)
          from affiliations f join persons p on p.id = f.player_person_id
          where f.organization_id = r.organization_id and f.status = 'active'
            and exists (
              select 1 from consent_records c
              where c.player_person_id = p.id and c.purpose_code = 'scouting' and c.status = 'granted'
            )
            and not exists (
              select 1 from scouting_access a where a.request_id = r.id and a.player_person_id = p.id
            )
        ), '[]'::jsonb) else '[]'::jsonb end
      ) order by r.created_at desc)
      from scouting_requests r
      join organizations o on o.id = r.organization_id
      join persons sp on sp.id = r.scout_person_id
      where r.organization_id in (select my_admin_org_ids())
    ), '[]'::jsonb),
    'guardian', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'child_name', p.full_name, 'scout_name', sp.full_name,
        'org_name', o.name, 'purpose', r.purpose, 'valid_days', r.valid_days,
        'status', case when a.status = 'granted' and a.expires_at <= now() then 'expired' else a.status end,
        'expires_at', a.expires_at
      ) order by a.created_at desc)
      from scouting_access a
      join scouting_requests r on r.id = a.request_id
      join persons p on p.id = a.player_person_id
      join persons sp on sp.id = r.scout_person_id
      join organizations o on o.id = r.organization_id
      where a.player_person_id in (select my_verified_child_ids())
        and exists (
          select 1 from guardian_relationships g
          where g.player_person_id = a.player_person_id and g.guardian_person_id = v_me and g.status = 'verified'
        )
    ), '[]'::jsonb)
  );
end $$;

create or replace function public.billing_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_me uuid := _require_person();
  v_account uuid := auth.uid();
  v_fin boolean := has_platform_role('FIN') or has_platform_role('PAD') or has_platform_role('AUD');
begin
  if v_account is null or not exists (
    select 1 from persons actor where actor.id = v_me and actor.account_id = v_account
  ) then
    raise exception 'Sesi tidak valid.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'issued', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'number', i.number, 'description', i.description, 'amount', i.amount,
        'status', i.status, 'due_date', i.due_date, 'paid_at', i.paid_at,
        'payment_method', i.payment_method, 'payment_reference', i.payment_reference,
        'status_note', i.status_note,
        'party', (select name from organizations where id = i.payer_organization_id)
      ) order by i.created_at desc)
      from invoices i where i.issuer_organization_id in (select my_admin_org_ids())
    ), '[]'::jsonb),
    'payable', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'number', i.number, 'description', i.description, 'amount', i.amount,
        'status', i.status, 'due_date', i.due_date, 'paid_at', i.paid_at,
        'payment_method', i.payment_method, 'payment_reference', i.payment_reference,
        'status_note', i.status_note,
        'party', (select name from organizations where id = i.issuer_organization_id)
      ) order by i.created_at desc)
      from invoices i where i.payer_organization_id in (select my_admin_org_ids())
    ), '[]'::jsonb),
    'summary', case when v_fin then (
      select jsonb_build_object(
        'count', count(*),
        'issued_total', coalesce(sum(amount) filter (where status <> 'void'), 0),
        'paid_total', coalesce(sum(amount) filter (where status = 'paid'), 0),
        'outstanding', coalesce(sum(amount) filter (where status = 'issued'), 0),
        'overdue', count(*) filter (where status = 'issued' and due_date < current_date)
      ) from invoices
    ) else null end
  );
end $$;

revoke all on function public.match_detail(uuid) from public, anon;
revoke all on function public.development_overview() from public, anon;
revoke all on function public.scouting_overview() from public, anon;
revoke all on function public.billing_overview() from public, anon;
grant execute on function public.match_detail(uuid) to authenticated, service_role;
grant execute on function public.development_overview() to authenticated, service_role;
grant execute on function public.scouting_overview() to authenticated, service_role;
grant execute on function public.billing_overview() to authenticated, service_role;
