-- Deterministic competition standings tie-breakers:
-- points, goal difference, goals for, head-to-head points, then disciplinary count.

create or replace function public.competition_detail(_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_c competitions; v_mgr boolean;
begin
  perform _require_person();
  select * into v_c from competitions where id = _id;
  if v_c.id is null then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  v_mgr := _active_org_admin(v_c.organization_id);
  if v_c.status = 'draft' and not v_mgr then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'competition', jsonb_build_object('id', v_c.id, 'name', v_c.name, 'regency', v_c.regency, 'location', v_c.location, 'start_date', v_c.start_date,
      'end_date', v_c.end_date, 'description', v_c.description, 'regulation_text', v_c.regulation_text, 'regulation_version', v_c.regulation_version,
      'points_win', v_c.points_win, 'points_draw', v_c.points_draw, 'rules_confirmed', v_c.rules_confirmed, 'status', v_c.status, 'organization_id', v_c.organization_id, 'org_name', (select name from organizations where id = v_c.organization_id)),
    'can_manage', v_mgr,
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', cc.id, 'age_group', ag.code, 'max_age', ag.max_age, 'format', cc.format,
        'cutoff_date', cc.cutoff_date, 'max_teams', cc.max_teams, 'min_players', cc.min_players, 'fee_amount', cc.fee_amount,
        'approved', (select count(*) from competition_registrations r where r.category_id = cc.id and r.status = 'approved')) order by ag.sort_order)
      from competition_categories cc join age_groups ag on ag.id = cc.age_group_id where cc.competition_id = _id), '[]'::jsonb),
    'registrations', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'category_id', r.category_id, 'age_group', ag.code, 'team_id', r.team_id,
        'team_name', t.name, 'org_name', o.name, 'status', r.status, 'eligibility_ok', r.eligibility_ok, 'decision_note', r.decision_note,
        'mine', _active_org_admin(r.organization_id), 'created_at', r.created_at, 'roster', public._redact_competition_roster(r.roster_snapshot)) order by r.created_at desc)
      from competition_registrations r join competition_categories cc on cc.id = r.category_id join age_groups ag on ag.id = cc.age_group_id
        join teams t on t.id = r.team_id join organizations o on o.id = r.organization_id
      where r.competition_id = _id and (v_mgr or _active_org_admin(r.organization_id))), '[]'::jsonb),
    'teams', coalesce((select jsonb_agg(jsonb_build_object('registration_id', r.id, 'category_id', r.category_id, 'team_name', t.name, 'org_name', o.name) order by t.name)
      from competition_registrations r join teams t on t.id = r.team_id join organizations o on o.id = r.organization_id
      where r.competition_id = _id and r.status = 'approved'), '[]'::jsonb),
    'my_teams', coalesce((select jsonb_agg(jsonb_build_object('team_id', t.id, 'team_name', t.name, 'age_group', ag.code, 'org_name', o.name) order by o.name, t.name)
      from teams t join age_groups ag on ag.id = t.age_group_id join organizations o on o.id = t.organization_id
      where t.status = 'active' and o.status = 'verified' and t.organization_id in (select my_admin_org_ids())), '[]'::jsonb),
    'matches', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'category_id', m.category_id, 'round_label', m.round_label, 'scheduled_at', m.scheduled_at,
        'venue_name', v.name, 'status', m.status, 'home_name', ht.name, 'away_name', at.name, 'home_score', m.home_score, 'away_score', m.away_score) order by m.scheduled_at)
      from matches m join competition_registrations h on h.id = m.home_registration_id join teams ht on ht.id = h.team_id
        join competition_registrations a on a.id = m.away_registration_id join teams at on at.id = a.team_id
        left join venues v on v.id = m.venue_id where m.competition_id = _id), '[]'::jsonb),
    'standings', coalesce((select jsonb_agg(to_jsonb(s) order by s.category_id, s.pts desc, (s.gf - s.ga) desc, s.gf desc, s.h2h_pts desc, s.yellow_cards asc, s.red_cards asc, s.team_name) from (
        select r.category_id, r.id as registration_id, t.name as team_name,
          count(m.id)::int as played,
          count(m.id) filter (where (m.home_registration_id = r.id and m.home_score > m.away_score) or (m.away_registration_id = r.id and m.away_score > m.home_score))::int as win,
          count(m.id) filter (where m.home_score = m.away_score)::int as draw,
          count(m.id) filter (where (m.home_registration_id = r.id and m.home_score < m.away_score) or (m.away_registration_id = r.id and m.away_score < m.home_score))::int as loss,
          coalesce(sum(case when m.home_registration_id = r.id then m.home_score else m.away_score end), 0)::int as gf,
          coalesce(sum(case when m.home_registration_id = r.id then m.away_score else m.home_score end), 0)::int as ga,
          (v_c.points_win * count(m.id) filter (where (m.home_registration_id = r.id and m.home_score > m.away_score) or (m.away_registration_id = r.id and m.away_score > m.home_score))
            + v_c.points_draw * count(m.id) filter (where m.home_score = m.away_score))::int as pts,
          coalesce((select sum(case
            when (hm.home_registration_id = r.id and hm.home_score > hm.away_score) or (hm.away_registration_id = r.id and hm.away_score > hm.home_score) then v_c.points_win
            when hm.home_score = hm.away_score then v_c.points_draw
            else 0 end)::int
            from matches hm where hm.competition_id = _id and hm.status = 'validated'
              and hm.category_id = r.category_id
              and ((hm.home_registration_id = r.id and hm.away_registration_id is not null)
                or (hm.away_registration_id = r.id and hm.home_registration_id is not null))), 0)::int as h2h_pts,
          coalesce((select count(*)::int from match_events me join matches hm on hm.id = me.match_id
            where hm.competition_id = _id and hm.category_id = r.category_id and me.voided = false
              and me.kind = 'kartu_kuning'
              and ((hm.home_registration_id = r.id and me.side = 'home') or (hm.away_registration_id = r.id and me.side = 'away'))), 0)::int as yellow_cards,
          coalesce((select count(*)::int from match_events me join matches hm on hm.id = me.match_id
            where hm.competition_id = _id and hm.category_id = r.category_id and me.voided = false
              and me.kind = 'kartu_merah'
              and ((hm.home_registration_id = r.id and me.side = 'home') or (hm.away_registration_id = r.id and me.side = 'away'))), 0)::int as red_cards
        from competition_registrations r join teams t on t.id = r.team_id
          join competition_categories cc on cc.id = r.category_id and cc.format = 'liga'
          left join matches m on m.status = 'validated' and m.category_id = r.category_id and (m.home_registration_id = r.id or m.away_registration_id = r.id)
        where r.competition_id = _id and r.status = 'approved'
        group by r.category_id, r.id, t.name) s), '[]'::jsonb),
    'venues', case when v_mgr then coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'address', v.address, 'regency', v.regency) order by v.name)
      from venues v where v.organization_id = v_c.organization_id), '[]'::jsonb) else '[]'::jsonb end);
end $$;
