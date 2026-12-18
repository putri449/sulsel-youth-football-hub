-- Serialize fixture conflict checks and recheck rescheduled official availability.
create or replace function public.create_match(_category uuid, _home uuid, _away uuid, _venue uuid, _scheduled_at timestamptz, _round text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_cat competition_categories; v_c competitions; v_id uuid; v_h competition_registrations; v_a competition_registrations;
begin
  perform _require_person();
  select * into v_cat from competition_categories where id = _category;
  select * into v_c from competitions where id = v_cat.competition_id;
  if v_c.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  if v_c.status not in ('registration_closed','ongoing') then raise exception 'Jadwal disusun setelah pendaftaran ditutup.'; end if;
  if _scheduled_at is null then raise exception 'Waktu pertandingan wajib diisi.'; end if;
  if _home = _away then raise exception 'Pilih dua tim yang berbeda.'; end if;
  select * into v_h from competition_registrations where id = _home;
  select * into v_a from competition_registrations where id = _away;
  if v_h.id is null or v_a.id is null or v_h.category_id <> _category or v_a.category_id <> _category or v_h.status <> 'approved' or v_a.status <> 'approved' then
    raise exception 'Kedua tim harus terdaftar dan disetujui pada kategori ini.';
  end if;
  if _venue is not null and not exists (select 1 from venues where id = _venue and organization_id = v_c.organization_id) then raise exception 'Venue tidak ditemukan.'; end if;
  -- Lock stable resources in deterministic order before checking cross-event conflicts.
  perform 1 from teams where id in (select team_id from competition_registrations where id in (_home,_away)) order by id for update;
  if _venue is not null then perform 1 from venues where id=_venue for update; end if;
  perform _match_conflict(null, _home, _away, _venue, _scheduled_at);
  insert into matches (competition_id, category_id, round_label, home_registration_id, away_registration_id, venue_id, scheduled_at)
    values (v_c.id, _category, coalesce(nullif(trim(_round), ''), 'Pertandingan'), _home, _away, _venue, _scheduled_at) returning id into v_id;
  perform _audit('pertandingan.dijadwalkan', 'match', v_id, v_c.organization_id, null);
  perform _notify_team(v_h.team_id, 'jadwal', 'Jadwal pertandingan', v_c.name || ': pertandingan baru dijadwalkan.', '/pertandingan/' || v_id);
  perform _notify_team(v_a.team_id, 'jadwal', 'Jadwal pertandingan', v_c.name || ': pertandingan baru dijadwalkan.', '/pertandingan/' || v_id);
  return v_id;
end $$;
create or replace function public.reschedule_match(_id uuid, _venue uuid, _scheduled_at timestamptz, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m matches; v_c competitions;
begin
  perform _require_person();
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if v_m.status not in ('scheduled','postponed') then raise exception 'Hanya pertandingan terjadwal atau ditunda yang dapat diubah.'; end if;
  if _scheduled_at is null then raise exception 'Waktu pertandingan wajib diisi.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan perubahan jadwal.'; end if;
  if _venue is not null and not exists (select 1 from venues where id = _venue and organization_id = v_c.organization_id) then raise exception 'Venue tidak ditemukan.'; end if;
  -- Lock stable resources in deterministic order before checking cross-event conflicts.
  perform 1 from teams where id in (select team_id from competition_registrations where id in (v_m.home_registration_id,v_m.away_registration_id)) order by id for update;
  if _venue is not null then perform 1 from venues where id=_venue for update; end if;
  perform 1 from persons where id in(select person_id from match_officials where match_id=_id and status in('assigned','accepted')) order by id for update;
  if exists(select 1 from match_officials mine join match_officials other on other.person_id=mine.person_id and other.match_id<>_id
    join matches m on m.id=other.match_id where mine.match_id=_id and mine.status in('assigned','accepted') and other.status in('assigned','accepted')
    and m.status in('scheduled','live') and m.scheduled_at>_scheduled_at-interval '2 hours' and m.scheduled_at<_scheduled_at+interval '2 hours') then
    raise exception 'Benturan perangkat: salah satu perangkat sudah bertugas pada waktu baru.';
  end if;
  perform _match_conflict(_id, v_m.home_registration_id, v_m.away_registration_id, _venue, _scheduled_at);
  update matches set venue_id = _venue, scheduled_at = _scheduled_at, status = 'scheduled', change_note = trim(_reason), updated_at = now() where id = _id;
  perform _audit('pertandingan.dijadwal_ulang', 'match', _id, v_c.organization_id, null, jsonb_build_object('alasan', trim(_reason), 'sebelumnya', v_m.scheduled_at));
  perform _notify_team((select team_id from competition_registrations where id = v_m.home_registration_id), 'jadwal', 'Perubahan jadwal', v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id);
  perform _notify_team((select team_id from competition_registrations where id = v_m.away_registration_id), 'jadwal', 'Perubahan jadwal', v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id);
  insert into notifications (recipient_account_id, kind, title, body, link)
    select p.account_id, 'jadwal', 'Perubahan jadwal tugas', v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id
    from match_officials o join persons p on p.id = o.person_id where o.match_id = _id and o.status in ('assigned','accepted') and p.account_id is not null;
end $$;
create or replace function public._competition_player_active(_player uuid) returns boolean language sql stable security definer set search_path = public as $$
 select exists(select 1 from consent_records where player_person_id=_player and purpose_code='kompetisi' and status='granted')
 and exists(select 1 from consent_records where player_person_id=_player and purpose_code='keanggotaan' and status='granted')
 and exists(select 1 from guardian_relationships where player_person_id=_player and status='verified')
$$;
create or replace function public.match_detail(_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions; v_h competition_registrations; v_a competition_registrations;
  v_mgr boolean; v_off boolean; v_team boolean;
begin
  select * into v_m from matches where id = _id;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or (v_c.status = 'draft' and not _active_org_admin(v_c.organization_id)) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  select * into v_h from competition_registrations where id = v_m.home_registration_id;
  select * into v_a from competition_registrations where id = v_m.away_registration_id;
  v_mgr := _active_org_admin(v_c.organization_id);
  v_off := _match_official(_id);
  v_team := _active_org_admin(v_h.organization_id) or _active_org_admin(v_a.organization_id) or v_h.team_id in (select my_team_ids()) or v_a.team_id in (select my_team_ids());
  return jsonb_build_object(
    'match', jsonb_build_object('id', v_m.id, 'competition_id', v_c.id, 'competition', v_c.name, 'round_label', v_m.round_label, 'scheduled_at', v_m.scheduled_at,
      'status', v_m.status, 'home_score', v_m.home_score, 'away_score', v_m.away_score, 'change_note', v_m.change_note, 'venue_id', v_m.venue_id,
      'venue_name', (select name from venues where id = v_m.venue_id), 'venue_address', (select address from venues where id = v_m.venue_id),
      'home_name', (select name from teams where id = v_h.team_id), 'away_name', (select name from teams where id = v_a.team_id),
      'age_group', (select ag.code from competition_categories cc join age_groups ag on ag.id = cc.age_group_id where cc.id = v_m.category_id)),
    'can_manage', v_mgr, 'can_record', v_mgr or v_off,
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'side', e.side, 'kind', e.kind, 'minute', e.minute, 'jersey_number', e.jersey_number,
        'note', e.note, 'voided', e.voided, 'void_reason', e.void_reason) order by e.minute nulls last, e.created_at)
      from match_events e where e.match_id = _id), '[]'::jsonb),
    'officials', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', p.full_name, 'role', o.role, 'status', o.status, 'mine', o.person_id = v_me) order by o.role)
      from match_officials o join persons p on p.id = o.person_id
      where o.match_id = _id and o.status <> 'removed' and (v_mgr or o.person_id = v_me or o.status = 'accepted')), '[]'::jsonb),
    'report', case when v_mgr or v_off then (select jsonb_build_object('status', r.status, 'summary', r.summary, 'incidents', r.incidents, 'review_note', r.review_note,
        'author', (select full_name from persons where id = r.submitted_by_person), 'updated_at', r.updated_at) from match_reports r where r.match_id = _id) else null end,
    'report_status', (select status from match_reports where match_id = _id),
    'lineups', case when v_mgr or v_off or v_team then jsonb_build_object(
        'home', case when v_mgr or v_off or _team_manager(v_h.team_id) then (select coalesce(jsonb_agg(jsonb_build_object('jersey_number', e -> 'jersey_number', 'full_name', e -> 'full_name')), '[]'::jsonb) from jsonb_array_elements(public._redact_competition_roster(v_h.roster_snapshot)) e) else '[]'::jsonb end,
        'away', case when v_mgr or v_off or _team_manager(v_a.team_id) then (select coalesce(jsonb_agg(jsonb_build_object('jersey_number', e -> 'jersey_number', 'full_name', e -> 'full_name')), '[]'::jsonb) from jsonb_array_elements(public._redact_competition_roster(v_a.roster_snapshot)) e) else '[]'::jsonb end)
      else null end,
    'venues', case when v_mgr then coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name) order by v.name) from venues v where v.organization_id = v_c.organization_id), '[]'::jsonb) else '[]'::jsonb end);
end $$;
