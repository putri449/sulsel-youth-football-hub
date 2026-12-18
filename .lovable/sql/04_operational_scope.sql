-- Operational authorization requires active, verified organization scope.
create function public._active_org_admin(_org uuid) returns boolean language sql stable security definer set search_path=public as $$
 select public.is_org_admin(_org) and exists(select 1 from public.organizations where id=_org and status='verified')
$$;
revoke all on function public._active_org_admin(uuid) from public,anon,authenticated;
grant execute on function public._active_org_admin(uuid) to service_role;
create or replace function public._comp_manager(_competition uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from competitions c where c.id = _competition and _active_org_admin(c.organization_id))
$$;
create or replace function public._match_official(_match uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from match_officials o where o.match_id = _match and o.person_id = my_person_id() and o.status = 'accepted')
$$;
create or replace function public._team_manager(_team uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams t where t.id = _team and (_active_org_admin(t.organization_id) or t.id in (select my_team_ids())))
$$;
-- notifies team admins, assigned staff, and guardians who allowed communication through them
create or replace function public._notify_team(_team uuid, _kind text, _title text, _body text, _link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (recipient_account_id, kind, title, body, link)
  select distinct x.account_id, _kind, _title, _body, _link from (
    select p.account_id from teams t join memberships m on m.organization_id = t.organization_id and m.role in ('OWN','OADM') and m.status = 'active'
      join persons p on p.id = m.person_id where t.id = _team
    union
    select p.account_id from staff_assignments s join persons p on p.id = s.person_id where s.team_id = _team and s.status = 'active'
    union
    select p.account_id from roster_entries r
      join guardian_relationships g on g.player_person_id = r.player_person_id and g.status = 'verified'
      join consent_records c on c.player_person_id = r.player_person_id and c.purpose_code = 'komunikasi' and c.status = 'granted'
      join persons p on p.id = g.guardian_person_id
      where r.team_id = _team and r.status = 'active'
  ) x where x.account_id is not null and x.account_id is distinct from auth.uid();
end $$;
create or replace function public._competition_player_active(_player uuid) returns boolean language sql stable security definer set search_path = public as $$
 select exists(select 1 from consent_records where player_person_id=_player and purpose_code='kompetisi' and status='granted')
 and exists(select 1 from guardian_relationships where player_person_id=_player and status='verified')
$$;
create or replace function public._redact_competition_roster(_snapshot jsonb) returns jsonb language sql stable security definer set search_path = public as $$
 select coalesce(jsonb_agg(case when public._competition_player_active((e->>'player_person_id')::uuid) then e
 else jsonb_build_object('jersey_number',e->'jersey_number','full_name',null,'football_id',null,'birth_year',null,'consent_ok',false,'guardian_ok',false,'age_ok',e->'age_ok','eligible',false) end),'[]'::jsonb) from jsonb_array_elements(_snapshot) e
$$;

-- ---------- competitions ----------
create or replace function public.create_competition(_org uuid, _name text, _regency text, _location text, _start_date date, _end_date date, _description text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_o organizations; v_id uuid;
begin
  select * into v_o from organizations where id = _org;
  if v_o.id is null or not _active_org_admin(_org) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status <> 'verified' then raise exception 'Event hanya dapat dibuat oleh organisasi terverifikasi.'; end if;
  if char_length(trim(coalesce(_name, ''))) < 3 then raise exception 'Nama event minimal 3 karakter.'; end if;
  if _start_date is null or _end_date is null then raise exception 'Tanggal mulai dan selesai wajib diisi.'; end if;
  if _end_date < _start_date then raise exception 'Tanggal selesai tidak boleh sebelum tanggal mulai.'; end if;
  insert into competitions (organization_id, name, regency, location, start_date, end_date, description, created_by_person)
    values (_org, trim(_name), coalesce(nullif(trim(_regency), ''), v_o.regency), nullif(trim(_location), ''), _start_date, _end_date, nullif(trim(_description), ''), v_me)
    returning id into v_id;
  perform _audit('event.dibuat', 'competition', v_id, _org, null);
  return v_id;
end $$;
create or replace function public.update_competition(_id uuid, _name text, _regency text, _location text, _start_date date, _end_date date, _description text, _regulation text, _points_win int, _points_draw int, _confirmed boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_c competitions; v_reg text := nullif(trim(_regulation), '');
begin
  perform _require_person();
  select * into v_c from competitions where id = _id for update;
  if v_c.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  if v_c.status <> 'draft' then raise exception 'Regulasi dan informasi event dikunci setelah publikasi.'; end if;
  if char_length(trim(coalesce(_name, ''))) < 3 then raise exception 'Nama event minimal 3 karakter.'; end if;
  if _start_date is null or _end_date is null or _end_date < _start_date then raise exception 'Periksa tanggal mulai dan selesai.'; end if;
  update competitions set name = trim(_name), regency = coalesce(nullif(trim(_regency), ''), regency), location = nullif(trim(_location), ''),
    start_date = _start_date, end_date = _end_date, description = nullif(trim(_description), ''), regulation_text = v_reg,
    regulation_version = case when v_reg is distinct from v_c.regulation_text then v_c.regulation_version + 1 else v_c.regulation_version end,
    points_win = _points_win, points_draw = _points_draw, rules_confirmed = coalesce(_confirmed, false), updated_at = now() where id = _id;
  perform _audit('event.diperbarui', 'competition', _id, v_c.organization_id, null,
    jsonb_build_object('regulasi_berubah', v_reg is distinct from v_c.regulation_text));
end $$;
create or replace function public.add_competition_category(_competition uuid, _age_group uuid, _format text, _max_teams int, _min_players int, _fee int, _cutoff date)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_c competitions; v_id uuid;
begin
  perform _require_person();
  select * into v_c from competitions where id = _competition;
  if v_c.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  if v_c.status <> 'draft' then raise exception 'Kategori hanya dapat ditambah sebelum pendaftaran dibuka.'; end if;
  if not exists (select 1 from age_groups where id = _age_group) then raise exception 'Kelompok usia tidak valid.'; end if;
  if exists (select 1 from competition_categories where competition_id = _competition and age_group_id = _age_group) then raise exception 'Kategori usia ini sudah ada.'; end if;
  insert into competition_categories (competition_id, age_group_id, format, max_teams, min_players, fee_amount, cutoff_date)
    values (_competition, _age_group, coalesce(nullif(_format, ''), 'liga'), coalesce(_max_teams, 8), coalesce(_min_players, 7), coalesce(_fee, 0), _cutoff) returning id into v_id;
  perform _audit('event.kategori_ditambah', 'competition_category', v_id, v_c.organization_id, null);
  return v_id;
end $$;
create or replace function public.remove_competition_category(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cat competition_categories; v_c competitions;
begin
  perform _require_person();
  select * into v_cat from competition_categories where id = _id;
  select * into v_c from competitions where id = v_cat.competition_id;
  if v_c.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Kategori tidak ditemukan.' using errcode = '42501'; end if;
  if v_c.status <> 'draft' then raise exception 'Kategori hanya dapat dihapus saat event masih draf.'; end if;
  delete from competition_categories where id = _id;
  perform _audit('event.kategori_dihapus', 'competition_category', _id, v_c.organization_id, null);
end $$;
create or replace function public.set_competition_status(_id uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_c competitions; v_ok boolean;
begin
  perform _require_person();
  select * into v_c from competitions where id = _id for update;
  if v_c.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  v_ok := case v_c.status
    when 'draft' then _status in ('published','cancelled')
    when 'published' then _status in ('registration_open','cancelled')
    when 'registration_open' then _status in ('registration_closed','cancelled')
    when 'registration_closed' then _status in ('registration_open','ongoing','cancelled')
    when 'ongoing' then _status in ('completed','cancelled')
    else false end;
  if not v_ok then raise exception 'Perubahan status event tidak diizinkan dari status saat ini.'; end if;
  if _status = 'cancelled' and exists (select 1 from matches where competition_id = _id and status not in ('cancelled','postponed')) then raise exception 'Batalkan atau selesaikan pertandingan terkait terlebih dahulu.'; end if;
  if _status = 'published' then
    if not v_c.rules_confirmed then raise exception 'Konfirmasi regulasi oleh penyelenggara sebelum publikasi.'; end if;
    if not exists (select 1 from competition_categories where competition_id = _id) then raise exception 'Tambahkan minimal satu kategori usia sebelum publikasi.'; end if;
    if coalesce(trim(v_c.regulation_text), '') = '' then raise exception 'Isi regulasi event sebelum publikasi.'; end if;
  end if;
  if _status = 'completed' and exists (select 1 from matches where competition_id = _id and status in ('scheduled','live','finished')) then
    raise exception 'Masih ada pertandingan yang belum disahkan atau dibatalkan.';
  end if;
  update competitions set status = _status, updated_at = now() where id = _id;
  perform _audit('event.status', 'competition', _id, v_c.organization_id, null, jsonb_build_object('dari', v_c.status, 'ke', _status));
end $$;
create or replace function public.create_venue(_org uuid, _name text, _address text, _regency text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform _require_person();
  if not _active_org_admin(_org) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
  if char_length(trim(coalesce(_name, ''))) < 2 then raise exception 'Nama venue minimal 2 karakter.'; end if;
  insert into venues (organization_id, name, address, regency) values (_org, trim(_name), nullif(trim(_address), ''), nullif(trim(_regency), '')) returning id into v_id;
  perform _audit('venue.dibuat', 'venue', v_id, _org, null);
  return v_id;
end $$;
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
    'standings', coalesce((select jsonb_agg(to_jsonb(s) order by s.category_id, s.pts desc, (s.gf - s.ga) desc, s.gf desc, s.team_name) from (
        select r.category_id, r.id as registration_id, t.name as team_name,
          count(m.id)::int as played,
          count(m.id) filter (where (m.home_registration_id = r.id and m.home_score > m.away_score) or (m.away_registration_id = r.id and m.away_score > m.home_score))::int as win,
          count(m.id) filter (where m.home_score = m.away_score)::int as draw,
          count(m.id) filter (where (m.home_registration_id = r.id and m.home_score < m.away_score) or (m.away_registration_id = r.id and m.away_score < m.home_score))::int as loss,
          coalesce(sum(case when m.home_registration_id = r.id then m.home_score else m.away_score end), 0)::int as gf,
          coalesce(sum(case when m.home_registration_id = r.id then m.away_score else m.home_score end), 0)::int as ga,
          (v_c.points_win * count(m.id) filter (where (m.home_registration_id = r.id and m.home_score > m.away_score) or (m.away_registration_id = r.id and m.away_score > m.home_score))
            + v_c.points_draw * count(m.id) filter (where m.home_score = m.away_score))::int as pts
        from competition_registrations r join teams t on t.id = r.team_id
          join competition_categories cc on cc.id = r.category_id and cc.format = 'liga'
          left join matches m on m.status = 'validated' and (m.home_registration_id = r.id or m.away_registration_id = r.id)
        where r.competition_id = _id and r.status = 'approved'
        group by r.category_id, r.id, t.name) s), '[]'::jsonb),
    'venues', case when v_mgr then coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'address', v.address, 'regency', v.regency) order by v.name)
      from venues v where v.organization_id = v_c.organization_id), '[]'::jsonb) else '[]'::jsonb end);
end $$;
create or replace function public.register_team(_category uuid, _team uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_cat competition_categories; v_c competitions; v_t teams; v_snap jsonb; v_ok boolean; v_id uuid;
begin
  select * into v_cat from competition_categories where id = _category;
  select * into v_c from competitions where id = v_cat.competition_id;
  select * into v_t from teams where id = _team;
  if v_c.id is null then raise exception 'Kategori event tidak ditemukan.'; end if;
  if v_t.id is null or not _active_org_admin(v_t.organization_id) then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
  if v_c.status <> 'registration_open' then raise exception 'Pendaftaran event ini tidak sedang dibuka.'; end if;
  if v_t.status <> 'active' then raise exception 'Tim sudah diarsipkan.'; end if;
  if not exists (select 1 from organizations where id = v_t.organization_id and status = 'verified') then raise exception 'Organisasi tim belum terverifikasi.'; end if;
  if exists (select 1 from competition_registrations where category_id = _category and team_id = _team and status in ('submitted','needs_correction','approved')) then
    raise exception 'Tim ini sudah terdaftar pada kategori tersebut.';
  end if;
  if (select count(*) from competition_registrations where category_id = _category and status = 'approved') >= v_cat.max_teams then
    raise exception 'Kuota tim kategori ini sudah penuh.';
  end if;
  v_snap := _eligibility_snapshot(_team, _category);
  v_ok := jsonb_array_length(v_snap) >= v_cat.min_players
    and not exists (select 1 from jsonb_array_elements(v_snap) e where not (e ->> 'eligible')::boolean);
  insert into competition_registrations (competition_id, category_id, team_id, organization_id, roster_snapshot, eligibility_ok, submitted_by_person)
    values (v_c.id, _category, _team, v_t.organization_id, v_snap, v_ok, v_me) returning id into v_id;
  perform _audit('pendaftaran.dikirim', 'competition_registration', v_id, v_t.organization_id, null, jsonb_build_object('event', v_c.name, 'layak', v_ok));
  perform _notify_org_admins(v_c.organization_id, 'pendaftaran', 'Pendaftaran tim baru', v_t.name || ' mendaftar ke ' || v_c.name || '.', '/kompetisi/' || v_c.id);
  return v_id;
end $$;
create or replace function public.refresh_registration(_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_r competition_registrations; v_cat competition_categories; v_snap jsonb; v_ok boolean;
begin
  perform _require_person();
  select * into v_r from competition_registrations where id = _id for update;
  if v_r.id is null or not _active_org_admin(v_r.organization_id) then raise exception 'Pendaftaran tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status not in ('submitted','needs_correction') then raise exception 'Roster pendaftaran ini sudah dikunci.'; end if;
  select * into v_cat from competition_categories where id = v_r.category_id for update;
  v_snap := _eligibility_snapshot(v_r.team_id, v_r.category_id);
  v_ok := jsonb_array_length(v_snap) >= v_cat.min_players
    and not exists (select 1 from jsonb_array_elements(v_snap) e where not (e ->> 'eligible')::boolean);
  update competition_registrations set roster_snapshot = v_snap, eligibility_ok = v_ok, status = 'submitted', updated_at = now() where id = _id;
  perform _audit('pendaftaran.roster_diperbarui', 'competition_registration', _id, v_r.organization_id, null, jsonb_build_object('layak', v_ok));
  perform _notify_org_admins((select organization_id from competitions where id = v_r.competition_id), 'pendaftaran', 'Roster pendaftaran diperbarui',
    'Tim memperbarui roster pendaftarannya.', '/kompetisi/' || v_r.competition_id);
  return v_ok;
end $$;
create or replace function public.withdraw_registration(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_r competition_registrations;
begin
  perform _require_person();
  select * into v_r from competition_registrations where id = _id for update;
  if v_r.id is null or not _active_org_admin(v_r.organization_id) then raise exception 'Pendaftaran tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status not in ('submitted','needs_correction','approved') then raise exception 'Pendaftaran sudah tidak aktif.'; end if;
  if exists (select 1 from matches where (home_registration_id = _id or away_registration_id = _id) and status in ('scheduled','live','finished','validated')) then
    raise exception 'Tim sudah masuk jadwal pertandingan. Hubungi penyelenggara.';
  end if;
  update competition_registrations set status = 'withdrawn', decision_note = nullif(trim(_reason), ''), updated_at = now() where id = _id;
  update invoices set status = 'void', status_note = 'Pendaftaran ditarik', updated_at = now() where registration_id = _id and status = 'issued';
  perform _audit('pendaftaran.ditarik', 'competition_registration', _id, v_r.organization_id, null);
end $$;
create or replace function public.review_registration(_id uuid, _action text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r competition_registrations; v_c competitions; v_cat competition_categories; v_team text; v_status text;
begin
  select * into v_r from competition_registrations where id = _id for update;
  select * into v_c from competitions where id = v_r.competition_id;
  if v_r.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Pendaftaran tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status not in ('submitted','needs_correction') then raise exception 'Pendaftaran ini sudah diputuskan.'; end if;
  if _action not in ('approve','needs_correction','reject') then raise exception 'Keputusan tidak valid.'; end if;
  if _action <> 'approve' and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasan keputusan.'; end if;
  select * into v_cat from competition_categories where id = v_r.category_id for update;
  select name into v_team from teams where id = v_r.team_id;
  if _action = 'approve' then
    if exists (select 1 from jsonb_array_elements(v_r.roster_snapshot) e where not public._competition_player_active((e->>'player_person_id')::uuid)) then raise exception 'Persetujuan atau hubungan wali berubah. Minta tim memperbarui roster.'; end if;
    if not v_r.eligibility_ok then raise exception 'Roster belum memenuhi kelayakan. Minta tim memperbaiki lalu memperbarui roster.'; end if;
    if (select count(*) from competition_registrations where category_id = v_r.category_id and status = 'approved') >= v_cat.max_teams then
      raise exception 'Kuota tim kategori ini sudah penuh.';
    end if;
    if v_cat.fee_amount > 0 then
      insert into invoices (number, issuer_organization_id, payer_organization_id, registration_id, description, amount, due_date)
        values ('INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('invoice_seq')::text, 5, '0'), v_c.organization_id, v_r.organization_id, _id,
          'Biaya pendaftaran ' || v_team || ' · ' || v_c.name, v_cat.fee_amount, greatest(current_date + 7, current_date));
    end if;
  end if;
  v_status := case _action when 'approve' then 'approved' when 'reject' then 'rejected' else 'needs_correction' end;
  update competition_registrations set status = v_status, decision_note = nullif(trim(_note), ''), reviewed_by_person = v_me, reviewed_at = now(), updated_at = now() where id = _id;
  perform _audit('pendaftaran.' || v_status, 'competition_registration', _id, v_c.organization_id, null, jsonb_build_object('catatan', nullif(trim(_note), '')));
  perform _notify_org_admins(v_r.organization_id, 'pendaftaran', 'Keputusan pendaftaran', v_team || ' · ' || v_c.name || ': ' ||
    case v_status when 'approved' then 'disetujui' when 'rejected' then 'ditolak' else 'perlu perbaikan' end || '.', '/kompetisi/' || v_c.id);
end $$;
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
  perform _match_conflict(_id, v_m.home_registration_id, v_m.away_registration_id, _venue, _scheduled_at);
  update matches set venue_id = _venue, scheduled_at = _scheduled_at, status = 'scheduled', change_note = trim(_reason), updated_at = now() where id = _id;
  perform _audit('pertandingan.dijadwal_ulang', 'match', _id, v_c.organization_id, null, jsonb_build_object('alasan', trim(_reason), 'sebelumnya', v_m.scheduled_at));
  perform _notify_team((select team_id from competition_registrations where id = v_m.home_registration_id), 'jadwal', 'Perubahan jadwal', v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id);
  perform _notify_team((select team_id from competition_registrations where id = v_m.away_registration_id), 'jadwal', 'Perubahan jadwal', v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id);
  insert into notifications (recipient_account_id, kind, title, body, link)
    select p.account_id, 'jadwal', 'Perubahan jadwal tugas', v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id
    from match_officials o join persons p on p.id = o.person_id where o.match_id = _id and o.status in ('assigned','accepted') and p.account_id is not null;
end $$;
create or replace function public.set_match_status(_id uuid, _action text, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m matches; v_c competitions; v_mgr boolean; v_new text;
begin
  perform _require_person();
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  v_mgr := _active_org_admin(v_c.organization_id);
  if not v_mgr and not _match_official(_id) then raise exception 'Hanya penyelenggara atau perangkat yang ditugaskan.' using errcode = '42501'; end if;
  if _action = 'start' and v_m.status = 'scheduled' then
    if v_c.status not in ('registration_closed','ongoing') then raise exception 'Event tidak sedang aktif.'; end if;
    if exists (select 1 from competition_registrations r, jsonb_array_elements(r.roster_snapshot) e where r.id in (v_m.home_registration_id,v_m.away_registration_id) and not public._competition_player_active((e->>'player_person_id')::uuid)) then raise exception 'Persetujuan atau hubungan wali pemain berubah. Hubungi penyelenggara.'; end if;
    v_new := 'live'; update matches set status = 'live', started_at = now(), updated_at = now() where id = _id;
    if v_c.status = 'registration_closed' then update competitions set status = 'ongoing', updated_at = now() where id = v_c.id; end if;
  elsif _action = 'finish' and v_m.status = 'live' then
    v_new := 'finished'; update matches set status = 'finished', finished_at = now(), updated_at = now() where id = _id;
  elsif _action in ('postpone','cancel') and v_m.status in ('scheduled','postponed') then
    if not v_mgr then raise exception 'Hanya penyelenggara yang dapat menunda atau membatalkan.' using errcode = '42501'; end if;
    if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan.'; end if;
    v_new := case _action when 'postpone' then 'postponed' else 'cancelled' end;
    update matches set status = v_new, change_note = trim(_reason), updated_at = now() where id = _id;
    perform _notify_team((select team_id from competition_registrations where id = v_m.home_registration_id), 'jadwal',
      case v_new when 'postponed' then 'Pertandingan ditunda' else 'Pertandingan dibatalkan' end, v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id);
    perform _notify_team((select team_id from competition_registrations where id = v_m.away_registration_id), 'jadwal',
      case v_new when 'postponed' then 'Pertandingan ditunda' else 'Pertandingan dibatalkan' end, v_c.name || ': ' || trim(_reason), '/pertandingan/' || _id);
  else
    raise exception 'Aksi tidak diizinkan pada status pertandingan saat ini.';
  end if;
  perform _audit('pertandingan.' || v_new, 'match', _id, v_c.organization_id, null, jsonb_build_object('alasan', nullif(trim(_reason), '')));
end $$;
create or replace function public.record_match_event(_match uuid, _side text, _kind text, _minute int, _jersey int, _note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions; v_id uuid;
begin
  select * into v_m from matches where id = _match for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if not _active_org_admin(v_c.organization_id) and not _match_official(_match) then raise exception 'Hanya penyelenggara atau perangkat yang ditugaskan.' using errcode = '42501'; end if;
  if v_m.status <> 'live' then raise exception 'Kejadian hanya dicatat saat pertandingan berlangsung.'; end if;
  if _side not in ('home','away') then raise exception 'Pilih tim.'; end if;
  insert into match_events (match_id, side, kind, minute, jersey_number, note, recorded_by_person)
    values (_match, _side, _kind, _minute, _jersey, nullif(trim(_note), ''), v_me) returning id into v_id;
  if _kind = 'gol' then
    update matches set home_score = home_score + (_side = 'home')::int, away_score = away_score + (_side = 'away')::int, updated_at = now() where id = _match;
  end if;
  perform _audit('pertandingan.kejadian', 'match_event', v_id, v_c.organization_id, null, jsonb_build_object('jenis', _kind, 'menit', _minute));
  return v_id;
end $$;
create or replace function public.void_match_event(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_e match_events; v_m matches; v_c competitions;
begin
  perform _require_person();
  select * into v_e from match_events where id = _id for update;
  select * into v_m from matches where id = v_e.match_id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_e.id is null then raise exception 'Kejadian tidak ditemukan.' using errcode = '42501'; end if;
  if not _active_org_admin(v_c.organization_id) and not _match_official(v_m.id) then raise exception 'Hanya penyelenggara atau perangkat yang ditugaskan.' using errcode = '42501'; end if;
  if v_m.status not in ('live','finished') then raise exception 'Hasil sudah disahkan. Gunakan koreksi hasil.'; end if;
  if v_e.voided then raise exception 'Kejadian sudah dibatalkan.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan koreksi.'; end if;
  update match_events set voided = true, void_reason = trim(_reason) where id = _id;
  if v_e.kind = 'gol' then
    update matches set home_score = greatest(home_score - (v_e.side = 'home')::int, 0), away_score = greatest(away_score - (v_e.side = 'away')::int, 0), updated_at = now() where id = v_m.id;
  end if;
  perform _audit('pertandingan.kejadian_dikoreksi', 'match_event', _id, v_c.organization_id, null, jsonb_build_object('alasan', trim(_reason)));
end $$;
create or replace function public.validate_match_result(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions;
begin
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if v_m.status <> 'finished' then raise exception 'Hanya pertandingan yang sudah selesai dapat disahkan.'; end if;
  if not exists (select 1 from match_reports where match_id = _id and status = 'approved') then raise exception 'Laporan pertandingan belum disetujui.'; end if;
  update matches set status = 'validated', validated_at = now(), validated_by_person = v_me, updated_at = now() where id = _id;
  perform _audit('pertandingan.hasil_disahkan', 'match', _id, v_c.organization_id, null, jsonb_build_object('skor', v_m.home_score || '-' || v_m.away_score));
  perform _notify_team((select team_id from competition_registrations where id = v_m.home_registration_id), 'hasil', 'Hasil disahkan', v_c.name || ': hasil pertandingan resmi.', '/pertandingan/' || _id);
  perform _notify_team((select team_id from competition_registrations where id = v_m.away_registration_id), 'hasil', 'Hasil disahkan', v_c.name || ': hasil pertandingan resmi.', '/pertandingan/' || _id);
end $$;
create or replace function public.correct_match_result(_id uuid, _home_score int, _away_score int, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m matches; v_c competitions;
begin
  perform _require_person();
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if v_m.status not in ('finished','validated') then raise exception 'Koreksi hasil hanya untuk pertandingan yang sudah selesai.'; end if;
  if _home_score is null or _away_score is null or _home_score < 0 or _away_score < 0 or _home_score > 99 or _away_score > 99 then raise exception 'Skor tidak valid.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan koreksi hasil.'; end if;
  update matches set home_score = _home_score, away_score = _away_score, change_note = trim(_reason), updated_at = now() where id = _id;
  perform _audit('pertandingan.hasil_dikoreksi', 'match', _id, v_c.organization_id, null,
    jsonb_build_object('sebelumnya', v_m.home_score || '-' || v_m.away_score, 'menjadi', _home_score || '-' || _away_score, 'alasan', trim(_reason)));
  perform _notify_team((select team_id from competition_registrations where id=v_m.home_registration_id),'hasil','Koreksi hasil pertandingan',trim(_reason),'/pertandingan/'||_id);
  perform _notify_team((select team_id from competition_registrations where id=v_m.away_registration_id),'hasil','Koreksi hasil pertandingan',trim(_reason),'/pertandingan/'||_id);
end $$;
create or replace function public.assign_official(_match uuid, _email text, _role text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions; v_p persons; v_id uuid;
begin
  select * into v_m from matches where id = _match;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if v_m.status not in ('scheduled','postponed') then raise exception 'Penugasan hanya untuk pertandingan yang belum dimulai.'; end if;
  if _role not in ('wasit','asisten_wasit','pengawas') then raise exception 'Peran perangkat tidak valid.'; end if;
  select * into v_p from persons where lower(email) = lower(trim(_email)) and account_id is not null and not is_minor limit 1;
  perform 1 from persons where id=v_p.id for update;
  if v_p.id is null then raise exception 'Email belum terdaftar sebagai akun dewasa SFE. Minta perangkat membuat akun terlebih dahulu.'; end if;
  if exists (select 1 from match_officials where match_id = _match and person_id = v_p.id and status in ('assigned','accepted')) then raise exception 'Orang ini sudah ditugaskan pada pertandingan ini.'; end if;
  if exists (select 1 from match_officials o join matches m on m.id = o.match_id where o.person_id = v_p.id and o.status in ('assigned','accepted')
      and m.id <> _match and m.status in ('scheduled','live')
      and m.scheduled_at > v_m.scheduled_at - interval '2 hours' and m.scheduled_at < v_m.scheduled_at + interval '2 hours') then
    raise exception 'Benturan waktu: perangkat ini sudah bertugas pada pertandingan lain dalam rentang 2 jam.';
  end if;
  insert into match_officials (match_id, person_id, role, assigned_by_person) values (_match, v_p.id, _role, v_me) returning id into v_id;
  perform _audit('perangkat.ditugaskan', 'match_official', v_id, v_c.organization_id, null, jsonb_build_object('peran', _role));
  perform _notify(v_p.account_id, 'penugasan', 'Penugasan pertandingan', 'Anda ditugaskan pada ' || v_c.name || '. Terima atau tolak penugasan.', '/pertandingan/' || _match);
  return v_id;
end $$;
create or replace function public.remove_official(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_o match_officials; v_c competitions;
begin
  perform _require_person();
  select * into v_o from match_officials where id = _id for update;
  select c.* into v_c from matches m join competitions c on c.id = m.competition_id where m.id = v_o.match_id;
  if v_o.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Penugasan tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status not in ('assigned','accepted') then raise exception 'Penugasan sudah tidak aktif.'; end if;
  update match_officials set status = 'removed', responded_at = now() where id = _id;
  perform _audit('perangkat.dicabut', 'match_official', _id, v_c.organization_id, null);
  perform _notify((select account_id from persons where id = v_o.person_id), 'penugasan', 'Penugasan dicabut', 'Penugasan Anda pada ' || v_c.name || ' dicabut.', '/modul/wasit');
end $$;
create or replace function public.review_match_report(_match uuid, _approve boolean, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r match_reports; v_c competitions;
begin
  select * into v_r from match_reports where match_id = _match for update;
  select c.* into v_c from matches m join competitions c on c.id = m.competition_id where m.id = _match;
  if v_r.id is null or not _active_org_admin(v_c.organization_id) then raise exception 'Laporan tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.submitted_by_person = v_me then raise exception 'Pengirim laporan tidak dapat meninjau laporannya sendiri.'; end if;
  if v_r.status <> 'submitted' then raise exception 'Laporan ini tidak sedang menunggu tinjauan.'; end if;
  if not _approve and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan hal yang perlu dikoreksi.'; end if;
  update match_reports set status = case when _approve then 'approved' else 'needs_correction' end, review_note = nullif(trim(_note), ''),
    reviewed_by_person = v_me, reviewed_at = now(), updated_at = now() where id = v_r.id;
  perform _audit(case when _approve then 'laporan.disetujui' else 'laporan.perlu_koreksi' end, 'match_report', _match, v_c.organization_id, null);
  perform _notify((select account_id from persons where id = v_r.submitted_by_person), 'laporan',
    case when _approve then 'Laporan disetujui' else 'Laporan perlu koreksi' end, v_c.name, '/pertandingan/' || _match);
end $$;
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
        'home', (select coalesce(jsonb_agg(jsonb_build_object('jersey_number', e -> 'jersey_number', 'full_name', e -> 'full_name')), '[]'::jsonb) from jsonb_array_elements(public._redact_competition_roster(v_h.roster_snapshot)) e),
        'away', (select coalesce(jsonb_agg(jsonb_build_object('jersey_number', e -> 'jersey_number', 'full_name', e -> 'full_name')), '[]'::jsonb) from jsonb_array_elements(public._redact_competition_roster(v_a.roster_snapshot)) e))
      else null end,
    'venues', case when v_mgr then coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name) order by v.name) from venues v where v.organization_id = v_c.organization_id), '[]'::jsonb) else '[]'::jsonb end);
end $$;
create or replace function public.review_scouting_request(_id uuid, _approve boolean, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r scouting_requests;
begin
  select * into v_r from scouting_requests where id = _id for update;
  if v_r.id is null or not _active_org_admin(v_r.organization_id) then raise exception 'Permintaan tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status <> 'submitted' then raise exception 'Permintaan ini sudah diputuskan.'; end if;
  if not _approve and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasan penolakan.'; end if;
  update scouting_requests set status = case when _approve then 'forwarded' else 'rejected' end, review_note = nullif(trim(_note), ''), reviewed_by_person = v_me, updated_at = now() where id = _id;
  perform _audit(case when _approve then 'scouting.diteruskan' else 'scouting.ditolak' end, 'scouting_request', _id, v_r.organization_id, null);
  perform _notify((select account_id from persons where id = v_r.scout_person_id), 'scouting', 'Keputusan organisasi',
    case when _approve then 'Organisasi meneruskan permintaan Anda kepada wali pemain.' else 'Organisasi menolak permintaan Anda.' end, '/modul/scouting');
end $$;
create or replace function public.propose_scouting_player(_request uuid, _player uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r scouting_requests; v_id uuid;
begin
  select * into v_r from scouting_requests where id = _request;
  if v_r.id is null or not _active_org_admin(v_r.organization_id) then raise exception 'Permintaan tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status <> 'forwarded' then raise exception 'Terima permintaan terlebih dahulu.'; end if;
  if not exists (select 1 from affiliations where player_person_id = _player and organization_id = v_r.organization_id and status = 'active') then raise exception 'Pemain tidak berafiliasi aktif dengan organisasi ini.'; end if;
  if not exists (select 1 from consent_records where player_person_id = _player and purpose_code = 'scouting' and status = 'granted') then
    raise exception 'Wali belum membuka persetujuan scouting untuk pemain ini.';
  end if;
  if exists (select 1 from scouting_access where request_id = _request and player_person_id = _player) then raise exception 'Pemain ini sudah diajukan pada permintaan tersebut.'; end if;
  insert into scouting_access (request_id, player_person_id, proposed_by_person) values (_request, _player, v_me) returning id into v_id;
  perform _audit('scouting.pemain_diajukan', 'scouting_access', v_id, v_r.organization_id, _player);
  perform _notify_guardians(_player, 'scouting', 'Permintaan akses scouting', 'Seorang pemandu bakat meminta akses terbatas ke profil anak Anda. Keputusan ada pada Anda.', '/modul/scouting');
  return v_id;
end $$;
create or replace function public.revoke_scouting_access(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_a scouting_access; v_r scouting_requests;
begin
  perform _require_person();
  select * into v_a from scouting_access where id = _id for update;
  select * into v_r from scouting_requests where id = v_a.request_id;
  if v_a.id is null or not (v_a.player_person_id in (select my_verified_child_ids()) or _active_org_admin(v_r.organization_id)) then
    raise exception 'Akses tidak ditemukan.' using errcode = '42501';
  end if;
  if v_a.status not in ('granted','pending_guardian') then raise exception 'Akses ini sudah tidak aktif.'; end if;
  update scouting_access set status = 'revoked', decided_at = now() where id = _id;
  perform _audit('scouting.akses_dicabut', 'scouting_access', _id, v_r.organization_id, v_a.player_person_id);
  perform _notify((select account_id from persons where id = v_r.scout_person_id), 'scouting', 'Akses dicabut', 'Akses terbatas ke satu profil pemain telah dicabut.', '/modul/scouting');
end $$;
create or replace function public.mark_invoice_paid(_id uuid, _method text, _reference text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_i invoices;
begin
  select * into v_i from invoices where id = _id for update;
  if v_i.id is null or not _active_org_admin(v_i.issuer_organization_id) then raise exception 'Tagihan tidak ditemukan.' using errcode = '42501'; end if;
  if v_i.status <> 'issued' then raise exception 'Tagihan ini sudah ditutup.'; end if;
  if coalesce(trim(_method), '') = '' or coalesce(trim(_reference), '') = '' then raise exception 'Isi metode dan nomor referensi pembayaran.'; end if;
  update invoices set status = 'paid', paid_at = now(), payment_method = trim(_method), payment_reference = trim(_reference), marked_by_person = v_me, updated_at = now() where id = _id;
  perform _audit('tagihan.lunas', 'invoice', _id, v_i.issuer_organization_id, null, jsonb_build_object('nomor', v_i.number, 'referensi', trim(_reference)));
  perform _notify_org_admins(v_i.payer_organization_id, 'tagihan', 'Pembayaran dikonfirmasi', 'Tagihan ' || v_i.number || ' dicatat lunas.', '/modul/billing');
end $$;
create or replace function public.void_invoice(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_i invoices;
begin
  select * into v_i from invoices where id = _id for update;
  if v_i.id is null or not _active_org_admin(v_i.issuer_organization_id) then raise exception 'Tagihan tidak ditemukan.' using errcode = '42501'; end if;
  if v_i.status <> 'issued' then raise exception 'Tagihan ini sudah ditutup.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan pembatalan tagihan.'; end if;
  update invoices set status = 'void', status_note = trim(_reason), marked_by_person = v_me, updated_at = now() where id = _id;
  perform _audit('tagihan.dibatalkan', 'invoice', _id, v_i.issuer_organization_id, null, jsonb_build_object('nomor', v_i.number, 'alasan', trim(_reason)));
  perform _notify_org_admins(v_i.payer_organization_id, 'tagihan', 'Tagihan dibatalkan', 'Tagihan ' || v_i.number || ' dibatalkan.', '/modul/billing');
end $$;

create or replace function public._team_manager(_team uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.teams t join public.organizations o on o.id=t.organization_id
 where t.id=_team and o.status='verified' and (public.is_org_admin(t.organization_id) or t.id in(select public.my_team_ids())))
$$;

create or replace function public._match_official(_match uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.match_officials o join public.matches m on m.id=o.match_id join public.competitions c on c.id=m.competition_id
 join public.organizations org on org.id=c.organization_id where o.match_id=_match and o.person_id=public.my_person_id() and o.status='accepted' and org.status='verified' and c.status not in('cancelled','completed'))
$$;
create or replace function public.view_scouting_player(_access uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_a scouting_access; v_r scouting_requests;
begin
  select * into v_a from scouting_access where id = _access;
  select * into v_r from scouting_requests where id = v_a.request_id;
  if v_a.id is null or v_r.scout_person_id <> v_me or not has_platform_role('SCT') then raise exception 'Akses tidak ditemukan.' using errcode = '42501'; end if;
  if not exists (select 1 from guardian_relationships where player_person_id=v_a.player_person_id and status='verified') then raise exception 'Kewenangan wali tidak lagi aktif.'; end if;
  if not exists(select 1 from affiliations f join organizations o on o.id=f.organization_id where f.player_person_id=v_a.player_person_id and f.organization_id=v_r.organization_id and f.status='active' and o.status='verified') then raise exception 'Afiliasi pemain tidak lagi aktif.'; end if;
  if v_a.status <> 'granted' or v_a.expires_at <= now() then raise exception 'Akses belum disetujui atau sudah kedaluwarsa.'; end if;
  if not exists (select 1 from consent_records where player_person_id = v_a.player_person_id and purpose_code = 'scouting' and status = 'granted') then
    raise exception 'Wali telah menarik persetujuan scouting.';
  end if;
  perform _audit('scouting.profil_dilihat', 'scouting_access', _access, v_r.organization_id, v_a.player_person_id);
  return (select jsonb_build_object('football_id', pp.football_id, 'birth_year', extract(year from p.birth_date)::int, 'position', pp.position,
      'dominant_foot', pp.dominant_foot, 'org_name', (select name from organizations where id = v_r.organization_id),
      'teams', coalesce((select jsonb_agg(t.name) from roster_entries r join teams t on t.id = r.team_id
        where r.player_person_id = p.id and r.organization_id = v_r.organization_id and r.status = 'active'), '[]'::jsonb),
      'expires_at', v_a.expires_at)
    from persons p join player_profiles pp on pp.person_id = p.id where p.id = v_a.player_person_id);
end $$;
