-- ============ SFE operational modules: competitions, matches, officials, training, development, scouting, analytics, billing ============
alter function public._age_on(date, date) set search_path = public, pg_temp;

alter table public.role_assignments drop constraint role_assignments_role_check;
alter table public.role_assignments add constraint role_assignments_role_check
  check (role in ('SUP','VER','PAD','GOV','FIN','AUD','AST','ASV','SCT'));
alter table public.platform_role_invites drop constraint platform_role_invites_role_check;
alter table public.platform_role_invites add constraint platform_role_invites_role_check
  check (role in ('SUP','VER','PAD','GOV','FIN','AUD','AST','ASV','SCT'));

create sequence public.invoice_seq;

create table public.competitions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (char_length(name) between 3 and 120),
  regency text not null,
  location text,
  start_date date not null,
  end_date date not null,
  description text check (description is null or char_length(description) <= 2000),
  regulation_text text check (regulation_text is null or char_length(regulation_text) <= 6000),
  regulation_version int not null default 0,
  points_win int not null default 3 check (points_win between 0 and 10),
  points_draw int not null default 1 check (points_draw between 0 and 10),
  rules_confirmed boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft','published','registration_open','registration_closed','ongoing','completed','cancelled')),
  created_by_person uuid not null references public.persons(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index competitions_org_idx on public.competitions (organization_id);
create index competitions_status_idx on public.competitions (status, start_date);
create index competitions_created_by_idx on public.competitions (created_by_person);

create table public.competition_categories (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id),
  age_group_id uuid not null references public.age_groups(id),
  cutoff_date date not null,
  format text not null default 'liga' check (format in ('liga','gugur')),
  max_teams int not null default 8 check (max_teams between 2 and 64),
  min_players int not null default 7 check (min_players between 1 and 30),
  fee_amount int not null default 0 check (fee_amount between 0 and 100000000),
  created_at timestamptz not null default now(),
  unique (competition_id, age_group_id)
);
create index competition_categories_age_idx on public.competition_categories (age_group_id);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (char_length(name) between 2 and 120),
  address text,
  regency text,
  created_at timestamptz not null default now()
);
create index venues_org_idx on public.venues (organization_id);

create table public.competition_registrations (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id),
  category_id uuid not null references public.competition_categories(id),
  team_id uuid not null references public.teams(id),
  organization_id uuid not null references public.organizations(id),
  status text not null default 'submitted' check (status in ('submitted','needs_correction','approved','rejected','withdrawn')),
  roster_snapshot jsonb not null default '[]'::jsonb,
  eligibility_ok boolean not null default false,
  decision_note text,
  submitted_by_person uuid not null references public.persons(id),
  reviewed_by_person uuid references public.persons(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index competition_registrations_open_uq on public.competition_registrations (category_id, team_id)
  where status in ('submitted','needs_correction','approved');
create index competition_registrations_comp_idx on public.competition_registrations (competition_id, status);
create index competition_registrations_team_idx on public.competition_registrations (team_id);
create index competition_registrations_org_idx on public.competition_registrations (organization_id);
create index competition_registrations_submitted_idx on public.competition_registrations (submitted_by_person);
create index competition_registrations_reviewed_idx on public.competition_registrations (reviewed_by_person);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id),
  category_id uuid not null references public.competition_categories(id),
  round_label text not null default 'Pertandingan',
  home_registration_id uuid not null references public.competition_registrations(id),
  away_registration_id uuid not null references public.competition_registrations(id),
  venue_id uuid references public.venues(id),
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','live','finished','validated','postponed','cancelled')),
  home_score int not null default 0 check (home_score between 0 and 99),
  away_score int not null default 0 check (away_score between 0 and 99),
  started_at timestamptz,
  finished_at timestamptz,
  validated_at timestamptz,
  validated_by_person uuid references public.persons(id),
  change_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (home_registration_id <> away_registration_id)
);
create index matches_comp_idx on public.matches (competition_id, scheduled_at);
create index matches_category_idx on public.matches (category_id);
create index matches_home_idx on public.matches (home_registration_id);
create index matches_away_idx on public.matches (away_registration_id);
create index matches_venue_idx on public.matches (venue_id, scheduled_at);
create index matches_validated_by_idx on public.matches (validated_by_person);

create table public.match_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id),
  side text not null check (side in ('home','away')),
  kind text not null check (kind in ('gol','kartu_kuning','kartu_merah','pergantian','catatan')),
  minute int check (minute between 0 and 150),
  jersey_number int check (jersey_number between 1 and 99),
  note text check (note is null or char_length(note) <= 300),
  voided boolean not null default false,
  void_reason text,
  recorded_by_person uuid not null references public.persons(id),
  created_at timestamptz not null default now()
);
create index match_events_match_idx on public.match_events (match_id, created_at);
create index match_events_recorded_idx on public.match_events (recorded_by_person);

create table public.match_officials (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id),
  person_id uuid not null references public.persons(id),
  role text not null check (role in ('wasit','asisten_wasit','pengawas')),
  status text not null default 'assigned' check (status in ('assigned','accepted','declined','removed')),
  assigned_by_person uuid not null references public.persons(id),
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index match_officials_open_uq on public.match_officials (match_id, person_id) where status in ('assigned','accepted');
create index match_officials_person_idx on public.match_officials (person_id, status);
create index match_officials_assigned_idx on public.match_officials (assigned_by_person);

create table public.match_reports (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches(id),
  submitted_by_person uuid not null references public.persons(id),
  summary text not null check (char_length(summary) between 5 and 3000),
  incidents text check (incidents is null or char_length(incidents) <= 3000),
  status text not null default 'submitted' check (status in ('submitted','needs_correction','approved')),
  review_note text,
  reviewed_by_person uuid references public.persons(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index match_reports_submitted_idx on public.match_reports (submitted_by_person);
create index match_reports_reviewed_idx on public.match_reports (reviewed_by_person);

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id),
  organization_id uuid not null references public.organizations(id),
  title text not null check (char_length(title) between 2 and 120),
  scheduled_at timestamptz not null,
  location text,
  focus text check (focus is null or char_length(focus) <= 500),
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'planned' check (status in ('planned','done','cancelled')),
  created_by_person uuid not null references public.persons(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index training_sessions_team_idx on public.training_sessions (team_id, scheduled_at desc);
create index training_sessions_org_idx on public.training_sessions (organization_id);
create index training_sessions_created_idx on public.training_sessions (created_by_person);

create table public.training_attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.training_sessions(id),
  player_person_id uuid not null references public.persons(id),
  status text not null check (status in ('hadir','izin','sakit','alpa')),
  recorded_by_person uuid not null references public.persons(id),
  updated_at timestamptz not null default now(),
  unique (session_id, player_person_id)
);
create index training_attendance_player_idx on public.training_attendance (player_person_id);
create index training_attendance_recorded_idx on public.training_attendance (recorded_by_person);

create table public.development_notes (
  id uuid primary key default gen_random_uuid(),
  player_person_id uuid not null references public.persons(id),
  team_id uuid not null references public.teams(id),
  organization_id uuid not null references public.organizations(id),
  author_person_id uuid not null references public.persons(id),
  observation text not null check (char_length(observation) between 5 and 2000),
  focus text check (focus is null or char_length(focus) <= 500),
  created_at timestamptz not null default now()
);
create index development_notes_player_idx on public.development_notes (player_person_id, created_at desc);
create index development_notes_team_idx on public.development_notes (team_id);
create index development_notes_org_idx on public.development_notes (organization_id);
create index development_notes_author_idx on public.development_notes (author_person_id);

create table public.scouting_requests (
  id uuid primary key default gen_random_uuid(),
  scout_person_id uuid not null references public.persons(id),
  organization_id uuid not null references public.organizations(id),
  purpose text not null check (char_length(purpose) between 10 and 1000),
  valid_days int not null check (valid_days between 1 and 90),
  status text not null default 'submitted' check (status in ('submitted','forwarded','rejected','closed')),
  review_note text,
  reviewed_by_person uuid references public.persons(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index scouting_requests_scout_idx on public.scouting_requests (scout_person_id);
create index scouting_requests_org_idx on public.scouting_requests (organization_id, status);
create index scouting_requests_reviewed_idx on public.scouting_requests (reviewed_by_person);

create table public.scouting_access (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.scouting_requests(id),
  player_person_id uuid not null references public.persons(id),
  status text not null default 'pending_guardian' check (status in ('pending_guardian','granted','denied','revoked')),
  proposed_by_person uuid not null references public.persons(id),
  decided_by_person uuid references public.persons(id),
  decided_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, player_person_id)
);
create index scouting_access_player_idx on public.scouting_access (player_person_id);
create index scouting_access_proposed_idx on public.scouting_access (proposed_by_person);
create index scouting_access_decided_idx on public.scouting_access (decided_by_person);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  issuer_organization_id uuid not null references public.organizations(id),
  payer_organization_id uuid not null references public.organizations(id),
  registration_id uuid references public.competition_registrations(id),
  description text not null,
  amount int not null check (amount > 0),
  status text not null default 'issued' check (status in ('issued','paid','void')),
  due_date date not null,
  paid_at timestamptz,
  payment_method text,
  payment_reference text,
  status_note text,
  marked_by_person uuid references public.persons(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invoices_issuer_idx on public.invoices (issuer_organization_id, status);
create index invoices_payer_idx on public.invoices (payer_organization_id, status);
create index invoices_registration_idx on public.invoices (registration_id);
create index invoices_marked_idx on public.invoices (marked_by_person);

-- default deny: no direct client access; every read is a field-allowlist projection below
grant all on public.competitions, public.competition_categories, public.venues, public.competition_registrations,
  public.matches, public.match_events, public.match_officials, public.match_reports, public.training_sessions,
  public.training_attendance, public.development_notes, public.scouting_requests, public.scouting_access, public.invoices to service_role;
grant usage on sequence public.invoice_seq to service_role;
alter table public.competitions enable row level security;
alter table public.competition_categories enable row level security;
alter table public.venues enable row level security;
alter table public.competition_registrations enable row level security;
alter table public.matches enable row level security;
alter table public.match_events enable row level security;
alter table public.match_officials enable row level security;
alter table public.match_reports enable row level security;
alter table public.training_sessions enable row level security;
alter table public.training_attendance enable row level security;
alter table public.development_notes enable row level security;
alter table public.scouting_requests enable row level security;
alter table public.scouting_access enable row level security;
alter table public.invoices enable row level security;

-- ---------- platform role: add Pemandu Bakat (SCT) ----------
create or replace function public.grant_platform_role(_email text, _role text, _reason text)
returns text language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(_email)); v_acc uuid; v_pid uuid;
begin
  perform _require_person();
  if not has_platform_role('PAD') then raise exception 'Hanya Admin Platform yang dapat memberi peran.' using errcode = '42501'; end if;
  if _role not in ('SUP','VER','PAD','GOV','FIN','AUD','AST','ASV','SCT') then raise exception 'Peran tidak valid.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan pemberian peran.'; end if;
  if v_email = lower(auth.jwt() ->> 'email') then raise exception 'Anda tidak dapat memberi peran kepada diri sendiri.'; end if;
  select account_id, id into v_acc, v_pid from persons where lower(email) = v_email and account_id is not null limit 1;
  if v_acc is not null then
    if exists (select 1 from role_assignments where account_id = v_acc and role = _role and status = 'active') then raise exception 'Peran ini sudah aktif untuk pengguna tersebut.'; end if;
    insert into role_assignments (account_id, role, granted_by_account, reason) values (v_acc, _role, auth.uid(), trim(_reason));
    perform _audit('peran.diberikan', 'role_assignment', v_pid, null, null, jsonb_build_object('role', _role, 'alasan', trim(_reason)));
    perform _notify(v_acc, 'peran', 'Peran baru aktif', 'Anda mendapat peran platform ' || _role || '.', '/beranda');
    return 'assigned';
  end if;
  if exists (select 1 from platform_role_invites where lower(email) = v_email and role = _role and status = 'pending') then raise exception 'Undangan peran ini masih menunggu.'; end if;
  insert into platform_role_invites (email, role, reason, created_by_account) values (v_email, _role, trim(_reason), auth.uid());
  perform _audit('peran.diundang', 'platform_role_invite', null, null, null, jsonb_build_object('role', _role, 'alasan', trim(_reason)));
  return 'invited';
end $$;

-- ---------- internal helpers ----------
create function public._comp_manager(_competition uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from competitions c where c.id = _competition and is_org_admin(c.organization_id))
$$;
create function public._match_official(_match uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from match_officials o where o.match_id = _match and o.person_id = my_person_id() and o.status = 'accepted')
$$;
create function public._team_manager(_team uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams t where t.id = _team and (is_org_admin(t.organization_id) or t.id in (select my_team_ids())))
$$;
-- notifies team admins, assigned staff, and guardians who allowed communication through them
create function public._notify_team(_team uuid, _kind text, _title text, _body text, _link text)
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

-- roster snapshot with eligibility; identity is only included when the guardian allowed competition sharing
create function public._eligibility_snapshot(_team uuid, _category uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'player_person_id', x.pid,
      'full_name', case when x.consent_ok then x.full_name else null end,
      'football_id', case when x.consent_ok then x.football_id else null end,
      'birth_year', case when x.consent_ok then x.birth_year else null end,
      'jersey_number', x.jersey_number,
      'age_ok', x.age_ok, 'guardian_ok', x.guardian_ok, 'consent_ok', x.consent_ok,
      'eligible', x.age_ok and x.guardian_ok and x.consent_ok
    ) order by x.jersey_number nulls last, x.full_name), '[]'::jsonb)
  from (
    select p.id as pid, p.full_name, pp.football_id, extract(year from p.birth_date)::int as birth_year, r.jersey_number,
      public._age_on(p.birth_date, cc.cutoff_date) <= ag.max_age as age_ok,
      exists (select 1 from guardian_relationships g where g.player_person_id = p.id and g.status = 'verified') as guardian_ok,
      exists (select 1 from consent_records cr where cr.player_person_id = p.id and cr.purpose_code = 'kompetisi' and cr.status = 'granted') as consent_ok
    from competition_categories cc join competitions c on c.id = cc.competition_id join age_groups ag on ag.id = cc.age_group_id
      join roster_entries r on r.team_id = _team and r.status = 'active'
      join persons p on p.id = r.player_person_id join player_profiles pp on pp.person_id = p.id
    where cc.id = _category
  ) x
$$;

create function public._match_conflict(_skip uuid, _home uuid, _away uuid, _venue uuid, _at timestamptz)
returns void language plpgsql stable security definer set search_path = public as $$
declare v_home uuid; v_away uuid;
begin
  select team_id into v_home from competition_registrations where id = _home;
  select team_id into v_away from competition_registrations where id = _away;
  if exists (select 1 from matches m
      join competition_registrations h on h.id = m.home_registration_id join competition_registrations a on a.id = m.away_registration_id
      where m.id is distinct from _skip and m.status in ('scheduled','live')
        and m.scheduled_at > _at - interval '2 hours' and m.scheduled_at < _at + interval '2 hours'
        and (h.team_id in (v_home, v_away) or a.team_id in (v_home, v_away))) then
    raise exception 'Benturan jadwal: salah satu tim sudah bertanding dalam rentang 2 jam.';
  end if;
  if _venue is not null and exists (select 1 from matches m where m.id is distinct from _skip and m.status in ('scheduled','live')
      and m.venue_id = _venue and m.scheduled_at > _at - interval '90 minutes' and m.scheduled_at < _at + interval '90 minutes') then
    raise exception 'Benturan venue: lapangan sudah dipakai dalam rentang 90 menit.';
  end if;
end $$;


create function public._competition_player_active(_player uuid) returns boolean language sql stable security definer set search_path = public as $$
 select exists(select 1 from consent_records where player_person_id=_player and purpose_code='kompetisi' and status='granted')
 and exists(select 1 from guardian_relationships where player_person_id=_player and status='verified')
$$;
create function public._redact_competition_roster(_snapshot jsonb) returns jsonb language sql stable security definer set search_path = public as $$
 select coalesce(jsonb_agg(case when public._competition_player_active((e->>'player_person_id')::uuid) then e
 else jsonb_build_object('jersey_number',e->'jersey_number','full_name',null,'football_id',null,'birth_year',null,'consent_ok',false,'guardian_ok',false,'age_ok',e->'age_ok','eligible',false) end),'[]'::jsonb) from jsonb_array_elements(_snapshot) e
$$;

-- ---------- competitions ----------
create function public.create_competition(_org uuid, _name text, _regency text, _location text, _start_date date, _end_date date, _description text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_o organizations; v_id uuid;
begin
  select * into v_o from organizations where id = _org;
  if v_o.id is null or not is_org_admin(_org) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.update_competition(_id uuid, _name text, _regency text, _location text, _start_date date, _end_date date, _description text, _regulation text, _points_win int, _points_draw int, _confirmed boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_c competitions; v_reg text := nullif(trim(_regulation), '');
begin
  perform _require_person();
  select * into v_c from competitions where id = _id for update;
  if v_c.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.add_competition_category(_competition uuid, _age_group uuid, _format text, _max_teams int, _min_players int, _fee int, _cutoff date)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_c competitions; v_id uuid;
begin
  perform _require_person();
  select * into v_c from competitions where id = _competition;
  if v_c.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  if v_c.status <> 'draft' then raise exception 'Kategori hanya dapat ditambah sebelum pendaftaran dibuka.'; end if;
  if not exists (select 1 from age_groups where id = _age_group) then raise exception 'Kelompok usia tidak valid.'; end if;
  if exists (select 1 from competition_categories where competition_id = _competition and age_group_id = _age_group) then raise exception 'Kategori usia ini sudah ada.'; end if;
  insert into competition_categories (competition_id, age_group_id, format, max_teams, min_players, fee_amount, cutoff_date)
    values (_competition, _age_group, coalesce(nullif(_format, ''), 'liga'), coalesce(_max_teams, 8), coalesce(_min_players, 7), coalesce(_fee, 0), _cutoff) returning id into v_id;
  perform _audit('event.kategori_ditambah', 'competition_category', v_id, v_c.organization_id, null);
  return v_id;
end $$;

create function public.remove_competition_category(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cat competition_categories; v_c competitions;
begin
  perform _require_person();
  select * into v_cat from competition_categories where id = _id;
  select * into v_c from competitions where id = v_cat.competition_id;
  if v_c.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Kategori tidak ditemukan.' using errcode = '42501'; end if;
  if v_c.status <> 'draft' then raise exception 'Kategori hanya dapat dihapus saat event masih draf.'; end if;
  delete from competition_categories where id = _id;
  perform _audit('event.kategori_dihapus', 'competition_category', _id, v_c.organization_id, null);
end $$;

create function public.set_competition_status(_id uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_c competitions; v_ok boolean;
begin
  perform _require_person();
  select * into v_c from competitions where id = _id for update;
  if v_c.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.create_venue(_org uuid, _name text, _address text, _regency text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform _require_person();
  if not is_org_admin(_org) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
  if char_length(trim(coalesce(_name, ''))) < 2 then raise exception 'Nama venue minimal 2 karakter.'; end if;
  insert into venues (organization_id, name, address, regency) values (_org, trim(_name), nullif(trim(_address), ''), nullif(trim(_regency), '')) returning id into v_id;
  perform _audit('venue.dibuat', 'venue', v_id, _org, null);
  return v_id;
end $$;

create function public.competitions_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _require_person();
  return jsonb_build_object(
    'organizer_orgs', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name) order by o.name)
      from organizations o where o.status = 'verified' and o.id in (select my_admin_org_ids())), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'regency', c.regency, 'location', c.location,
        'start_date', c.start_date, 'end_date', c.end_date, 'status', c.status, 'org_name', o.name,
        'mine', is_org_admin(c.organization_id),
        'categories', coalesce((select jsonb_agg(ag.code order by ag.sort_order) from competition_categories cc join age_groups ag on ag.id = cc.age_group_id where cc.competition_id = c.id), '[]'::jsonb),
        'teams', (select count(*) from competition_registrations r where r.competition_id = c.id and r.status = 'approved'),
        'my_registrations', (select count(*) from competition_registrations r where r.competition_id = c.id and r.status <> 'withdrawn' and r.organization_id in (select my_admin_org_ids()))
      ) order by c.start_date desc, c.name)
      from competitions c join organizations o on o.id = c.organization_id
      where c.status <> 'draft' or is_org_admin(c.organization_id)), '[]'::jsonb));
end $$;

create function public.competition_detail(_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_c competitions; v_mgr boolean;
begin
  perform _require_person();
  select * into v_c from competitions where id = _id;
  if v_c.id is null then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
  v_mgr := is_org_admin(v_c.organization_id);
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
        'mine', is_org_admin(r.organization_id), 'created_at', r.created_at, 'roster', public._redact_competition_roster(r.roster_snapshot)) order by r.created_at desc)
      from competition_registrations r join competition_categories cc on cc.id = r.category_id join age_groups ag on ag.id = cc.age_group_id
        join teams t on t.id = r.team_id join organizations o on o.id = r.organization_id
      where r.competition_id = _id and (v_mgr or is_org_admin(r.organization_id))), '[]'::jsonb),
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

-- ---------- registration & eligibility ----------
create function public.register_team(_category uuid, _team uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_cat competition_categories; v_c competitions; v_t teams; v_snap jsonb; v_ok boolean; v_id uuid;
begin
  select * into v_cat from competition_categories where id = _category;
  select * into v_c from competitions where id = v_cat.competition_id;
  select * into v_t from teams where id = _team;
  if v_c.id is null then raise exception 'Kategori event tidak ditemukan.'; end if;
  if v_t.id is null or not is_org_admin(v_t.organization_id) then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.refresh_registration(_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_r competition_registrations; v_cat competition_categories; v_snap jsonb; v_ok boolean;
begin
  perform _require_person();
  select * into v_r from competition_registrations where id = _id for update;
  if v_r.id is null or not is_org_admin(v_r.organization_id) then raise exception 'Pendaftaran tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.withdraw_registration(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_r competition_registrations;
begin
  perform _require_person();
  select * into v_r from competition_registrations where id = _id for update;
  if v_r.id is null or not is_org_admin(v_r.organization_id) then raise exception 'Pendaftaran tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status not in ('submitted','needs_correction','approved') then raise exception 'Pendaftaran sudah tidak aktif.'; end if;
  if exists (select 1 from matches where (home_registration_id = _id or away_registration_id = _id) and status in ('scheduled','live','finished','validated')) then
    raise exception 'Tim sudah masuk jadwal pertandingan. Hubungi penyelenggara.';
  end if;
  update competition_registrations set status = 'withdrawn', decision_note = nullif(trim(_reason), ''), updated_at = now() where id = _id;
  update invoices set status = 'void', status_note = 'Pendaftaran ditarik', updated_at = now() where registration_id = _id and status = 'issued';
  perform _audit('pendaftaran.ditarik', 'competition_registration', _id, v_r.organization_id, null);
end $$;

create function public.review_registration(_id uuid, _action text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r competition_registrations; v_c competitions; v_cat competition_categories; v_team text; v_status text;
begin
  select * into v_r from competition_registrations where id = _id for update;
  select * into v_c from competitions where id = v_r.competition_id;
  if v_r.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Pendaftaran tidak ditemukan.' using errcode = '42501'; end if;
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

-- ---------- fixtures & match center ----------
create function public.create_match(_category uuid, _home uuid, _away uuid, _venue uuid, _scheduled_at timestamptz, _round text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_cat competition_categories; v_c competitions; v_id uuid; v_h competition_registrations; v_a competition_registrations;
begin
  perform _require_person();
  select * into v_cat from competition_categories where id = _category;
  select * into v_c from competitions where id = v_cat.competition_id;
  if v_c.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Event tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.reschedule_match(_id uuid, _venue uuid, _scheduled_at timestamptz, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m matches; v_c competitions;
begin
  perform _require_person();
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.set_match_status(_id uuid, _action text, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m matches; v_c competitions; v_mgr boolean; v_new text;
begin
  perform _require_person();
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  v_mgr := is_org_admin(v_c.organization_id);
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

create function public.record_match_event(_match uuid, _side text, _kind text, _minute int, _jersey int, _note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions; v_id uuid;
begin
  select * into v_m from matches where id = _match for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if not is_org_admin(v_c.organization_id) and not _match_official(_match) then raise exception 'Hanya penyelenggara atau perangkat yang ditugaskan.' using errcode = '42501'; end if;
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

create function public.void_match_event(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_e match_events; v_m matches; v_c competitions;
begin
  perform _require_person();
  select * into v_e from match_events where id = _id for update;
  select * into v_m from matches where id = v_e.match_id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_e.id is null then raise exception 'Kejadian tidak ditemukan.' using errcode = '42501'; end if;
  if not is_org_admin(v_c.organization_id) and not _match_official(v_m.id) then raise exception 'Hanya penyelenggara atau perangkat yang ditugaskan.' using errcode = '42501'; end if;
  if v_m.status not in ('live','finished') then raise exception 'Hasil sudah disahkan. Gunakan koreksi hasil.'; end if;
  if v_e.voided then raise exception 'Kejadian sudah dibatalkan.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan koreksi.'; end if;
  update match_events set voided = true, void_reason = trim(_reason) where id = _id;
  if v_e.kind = 'gol' then
    update matches set home_score = greatest(home_score - (v_e.side = 'home')::int, 0), away_score = greatest(away_score - (v_e.side = 'away')::int, 0), updated_at = now() where id = v_m.id;
  end if;
  perform _audit('pertandingan.kejadian_dikoreksi', 'match_event', _id, v_c.organization_id, null, jsonb_build_object('alasan', trim(_reason)));
end $$;

create function public.validate_match_result(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions;
begin
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if v_m.status <> 'finished' then raise exception 'Hanya pertandingan yang sudah selesai dapat disahkan.'; end if;
  if not exists (select 1 from match_reports where match_id = _id and status = 'approved') then raise exception 'Laporan pertandingan belum disetujui.'; end if;
  update matches set status = 'validated', validated_at = now(), validated_by_person = v_me, updated_at = now() where id = _id;
  perform _audit('pertandingan.hasil_disahkan', 'match', _id, v_c.organization_id, null, jsonb_build_object('skor', v_m.home_score || '-' || v_m.away_score));
  perform _notify_team((select team_id from competition_registrations where id = v_m.home_registration_id), 'hasil', 'Hasil disahkan', v_c.name || ': hasil pertandingan resmi.', '/pertandingan/' || _id);
  perform _notify_team((select team_id from competition_registrations where id = v_m.away_registration_id), 'hasil', 'Hasil disahkan', v_c.name || ': hasil pertandingan resmi.', '/pertandingan/' || _id);
end $$;

create function public.correct_match_result(_id uuid, _home_score int, _away_score int, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m matches; v_c competitions;
begin
  perform _require_person();
  select * into v_m from matches where id = _id for update;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  if v_m.status not in ('finished','validated') then raise exception 'Koreksi hasil hanya untuk pertandingan yang sudah selesai.'; end if;
  if _home_score is null or _away_score is null or _home_score < 0 or _away_score < 0 or _home_score > 99 or _away_score > 99 then raise exception 'Skor tidak valid.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan koreksi hasil.'; end if;
  update matches set home_score = _home_score, away_score = _away_score, change_note = trim(_reason), updated_at = now() where id = _id;
  perform _audit('pertandingan.hasil_dikoreksi', 'match', _id, v_c.organization_id, null,
    jsonb_build_object('sebelumnya', v_m.home_score || '-' || v_m.away_score, 'menjadi', _home_score || '-' || _away_score, 'alasan', trim(_reason)));
  perform _notify_team((select team_id from competition_registrations where id=v_m.home_registration_id),'hasil','Koreksi hasil pertandingan',trim(_reason),'/pertandingan/'||_id);
  perform _notify_team((select team_id from competition_registrations where id=v_m.away_registration_id),'hasil','Koreksi hasil pertandingan',trim(_reason),'/pertandingan/'||_id);
end $$;

-- ---------- officials ----------
create function public.assign_official(_match uuid, _email text, _role text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions; v_p persons; v_id uuid;
begin
  select * into v_m from matches where id = _match;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.respond_official(_id uuid, _accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_o match_officials; v_m matches; v_c competitions;
begin
  select * into v_o from match_officials where id = _id for update;
  if v_o.id is null or v_o.person_id <> v_me then raise exception 'Penugasan tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status <> 'assigned' then raise exception 'Penugasan ini sudah dijawab.'; end if;
  select * into v_m from matches where id = v_o.match_id;
  select * into v_c from competitions where id = v_m.competition_id;
  update match_officials set status = case when _accept then 'accepted' else 'declined' end, responded_at = now() where id = _id;
  perform _audit(case when _accept then 'perangkat.menerima' else 'perangkat.menolak' end, 'match_official', _id, v_c.organization_id, null);
  perform _notify_org_admins(v_c.organization_id, 'penugasan', 'Jawaban penugasan', 'Perangkat ' || case when _accept then 'menerima' else 'menolak' end || ' penugasan.', '/pertandingan/' || v_m.id);
end $$;

create function public.remove_official(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_o match_officials; v_c competitions;
begin
  perform _require_person();
  select * into v_o from match_officials where id = _id for update;
  select c.* into v_c from matches m join competitions c on c.id = m.competition_id where m.id = v_o.match_id;
  if v_o.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Penugasan tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status not in ('assigned','accepted') then raise exception 'Penugasan sudah tidak aktif.'; end if;
  update match_officials set status = 'removed', responded_at = now() where id = _id;
  perform _audit('perangkat.dicabut', 'match_official', _id, v_c.organization_id, null);
  perform _notify((select account_id from persons where id = v_o.person_id), 'penugasan', 'Penugasan dicabut', 'Penugasan Anda pada ' || v_c.name || ' dicabut.', '/modul/wasit');
end $$;

create function public.my_officiating() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := _require_person();
begin
  return jsonb_build_object(
    'assignments', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'match_id', m.id, 'role', o.role, 'status', o.status, 'scheduled_at', m.scheduled_at,
        'match_status', m.status, 'competition', c.name, 'home_name', ht.name, 'away_name', at.name, 'venue_name', v.name,
        'report_status', (select status from match_reports where match_id = m.id)) order by m.scheduled_at desc)
      from match_officials o join matches m on m.id = o.match_id join competitions c on c.id = m.competition_id
        join competition_registrations h on h.id = m.home_registration_id join teams ht on ht.id = h.team_id
        join competition_registrations a on a.id = m.away_registration_id join teams at on at.id = a.team_id
        left join venues v on v.id = m.venue_id
      where o.person_id = v_me and o.status <> 'removed'), '[]'::jsonb),
    'managed', coalesce((select jsonb_agg(jsonb_build_object('match_id', m.id, 'scheduled_at', m.scheduled_at, 'match_status', m.status, 'competition', c.name,
        'home_name', ht.name, 'away_name', at.name, 'report_status', (select status from match_reports where match_id = m.id),
        'officials', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', p.full_name, 'role', o.role, 'status', o.status) order by o.role)
          from match_officials o join persons p on p.id = o.person_id where o.match_id = m.id and o.status <> 'removed'), '[]'::jsonb)) order by m.scheduled_at desc)
      from matches m join competitions c on c.id = m.competition_id
        join competition_registrations h on h.id = m.home_registration_id join teams ht on ht.id = h.team_id
        join competition_registrations a on a.id = m.away_registration_id join teams at on at.id = a.team_id
      where c.organization_id in (select my_admin_org_ids())), '[]'::jsonb));
end $$;

-- ---------- match reports ----------
create function public.submit_match_report(_match uuid, _summary text, _incidents text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions; v_r match_reports;
begin
  select * into v_m from matches where id = _match;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or not _match_official(_match) then raise exception 'Hanya perangkat yang menerima penugasan dapat mengirim laporan.' using errcode = '42501'; end if;
  if v_m.status <> 'finished' then raise exception 'Laporan dikirim setelah pertandingan selesai dan sebelum hasil disahkan.'; end if;
  if char_length(trim(coalesce(_summary, ''))) < 5 then raise exception 'Ringkasan laporan minimal 5 karakter.'; end if;
  select * into v_r from match_reports where match_id = _match for update;
  if v_r.id is not null and v_r.status = 'approved' then raise exception 'Laporan sudah disetujui.'; end if;
  if v_r.id is null then
    insert into match_reports (match_id, submitted_by_person, summary, incidents) values (_match, v_me, trim(_summary), nullif(trim(_incidents), ''));
  else
    update match_reports set summary = trim(_summary), incidents = nullif(trim(_incidents), ''), submitted_by_person = v_me, status = 'submitted', updated_at = now() where id = v_r.id;
  end if;
  perform _audit('laporan.dikirim', 'match_report', _match, v_c.organization_id, null);
  perform _notify_org_admins(v_c.organization_id, 'laporan', 'Laporan pertandingan masuk', v_c.name || ': laporan menunggu tinjauan.', '/pertandingan/' || _match);
end $$;

create function public.review_match_report(_match uuid, _approve boolean, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r match_reports; v_c competitions;
begin
  select * into v_r from match_reports where match_id = _match for update;
  select c.* into v_c from matches m join competitions c on c.id = m.competition_id where m.id = _match;
  if v_r.id is null or not is_org_admin(v_c.organization_id) then raise exception 'Laporan tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.submitted_by_person = v_me then raise exception 'Pengirim laporan tidak dapat meninjau laporannya sendiri.'; end if;
  if v_r.status <> 'submitted' then raise exception 'Laporan ini tidak sedang menunggu tinjauan.'; end if;
  if not _approve and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan hal yang perlu dikoreksi.'; end if;
  update match_reports set status = case when _approve then 'approved' else 'needs_correction' end, review_note = nullif(trim(_note), ''),
    reviewed_by_person = v_me, reviewed_at = now(), updated_at = now() where id = v_r.id;
  perform _audit(case when _approve then 'laporan.disetujui' else 'laporan.perlu_koreksi' end, 'match_report', _match, v_c.organization_id, null);
  perform _notify((select account_id from persons where id = v_r.submitted_by_person), 'laporan',
    case when _approve then 'Laporan disetujui' else 'Laporan perlu koreksi' end, v_c.name, '/pertandingan/' || _match);
end $$;

create function public.match_detail(_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m matches; v_c competitions; v_h competition_registrations; v_a competition_registrations;
  v_mgr boolean; v_off boolean; v_team boolean;
begin
  select * into v_m from matches where id = _id;
  select * into v_c from competitions where id = v_m.competition_id;
  if v_m.id is null or (v_c.status = 'draft' and not is_org_admin(v_c.organization_id)) then raise exception 'Pertandingan tidak ditemukan.' using errcode = '42501'; end if;
  select * into v_h from competition_registrations where id = v_m.home_registration_id;
  select * into v_a from competition_registrations where id = v_m.away_registration_id;
  v_mgr := is_org_admin(v_c.organization_id);
  v_off := _match_official(_id);
  v_team := is_org_admin(v_h.organization_id) or is_org_admin(v_a.organization_id) or v_h.team_id in (select my_team_ids()) or v_a.team_id in (select my_team_ids());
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

-- ---------- schedule ----------
create function public.my_schedule() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := _require_person();
begin
  return jsonb_build_object(
    'matches', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'at', m.scheduled_at, 'status', m.status, 'competition', c.name, 'round_label', m.round_label,
        'home_name', ht.name, 'away_name', at.name, 'venue_name', v.name, 'home_score', m.home_score, 'away_score', m.away_score) order by m.scheduled_at)
      from matches m join competitions c on c.id = m.competition_id
        join competition_registrations h on h.id = m.home_registration_id join teams ht on ht.id = h.team_id
        join competition_registrations a on a.id = m.away_registration_id join teams at on at.id = a.team_id
        left join venues v on v.id = m.venue_id
      where c.status <> 'draft' and m.scheduled_at > now() - interval '14 days'
        and (c.organization_id in (select my_admin_org_ids())
          or h.organization_id in (select my_org_ids()) or a.organization_id in (select my_org_ids())
          or h.team_id in (select my_children_team_ids()) or a.team_id in (select my_children_team_ids())
          or exists (select 1 from match_officials o where o.match_id = m.id and o.person_id = v_me and o.status in ('assigned','accepted')))), '[]'::jsonb),
    'trainings', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'at', s.scheduled_at, 'status', s.status, 'title', s.title, 'team_name', t.name,
        'location', s.location, 'can_open', _team_manager(t.id)) order by s.scheduled_at)
      from training_sessions s join teams t on t.id = s.team_id
      where s.scheduled_at > now() - interval '14 days'
        and (s.organization_id in (select my_admin_org_ids()) or s.team_id in (select my_team_ids()) or s.team_id in (select my_children_team_ids()))), '[]'::jsonb));
end $$;

-- ---------- training & attendance ----------
create function public.create_training_session(_team uuid, _title text, _scheduled_at timestamptz, _location text, _focus text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_t teams; v_id uuid;
begin
  select * into v_t from teams where id = _team;
  if v_t.id is null or not _team_manager(_team) then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
  if v_t.status <> 'active' then raise exception 'Tim sudah diarsipkan.'; end if;
  if char_length(trim(coalesce(_title, ''))) < 2 then raise exception 'Judul sesi minimal 2 karakter.'; end if;
  if _scheduled_at is null then raise exception 'Waktu latihan wajib diisi.'; end if;
  insert into training_sessions (team_id, organization_id, title, scheduled_at, location, focus, created_by_person)
    values (_team, v_t.organization_id, trim(_title), _scheduled_at, nullif(trim(_location), ''), nullif(trim(_focus), ''), v_me) returning id into v_id;
  perform _audit('latihan.dijadwalkan', 'training_session', v_id, v_t.organization_id, null);
  perform _notify_team(_team, 'latihan', 'Jadwal latihan', v_t.name || ': ' || trim(_title), '/modul/jadwal');
  return v_id;
end $$;

create function public.set_attendance(_session uuid, _player uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_s training_sessions;
begin
  select * into v_s from training_sessions where id = _session;
  if v_s.id is null or not _team_manager(v_s.team_id) then raise exception 'Sesi latihan tidak ditemukan.' using errcode = '42501'; end if;
  if v_s.status = 'cancelled' then raise exception 'Sesi latihan ini dibatalkan.'; end if;
  if _status not in ('hadir','izin','sakit','alpa') then raise exception 'Status presensi tidak valid.'; end if;
  if not exists (select 1 from roster_entries where team_id = v_s.team_id and player_person_id = _player and status = 'active') then raise exception 'Pemain tidak ada di roster aktif tim ini.'; end if;
  if not exists (select 1 from consent_records where player_person_id = _player and purpose_code = 'perkembangan' and status = 'granted') then
    raise exception 'Wali belum memberi persetujuan catatan perkembangan untuk pemain ini.';
  end if;
  insert into training_attendance (session_id, player_person_id, status, recorded_by_person) values (_session, _player, _status, v_me)
    on conflict (session_id, player_person_id) do update set status = excluded.status, recorded_by_person = excluded.recorded_by_person, updated_at = now();
  perform _audit('latihan.presensi', 'training_session', _session, v_s.organization_id, _player, jsonb_build_object('status', _status));
end $$;

create function public.close_training_session(_id uuid, _action text, _notes text)
returns void language plpgsql security definer set search_path = public as $$
declare v_s training_sessions;
begin
  perform _require_person();
  select * into v_s from training_sessions where id = _id for update;
  if v_s.id is null or not _team_manager(v_s.team_id) then raise exception 'Sesi latihan tidak ditemukan.' using errcode = '42501'; end if;
  if v_s.status <> 'planned' and _action = 'cancel' then raise exception 'Sesi ini sudah ditutup.'; end if;
  if _action = 'cancel' then
    if coalesce(trim(_notes), '') = '' then raise exception 'Tuliskan alasan pembatalan.'; end if;
    update training_sessions set status = 'cancelled', notes = trim(_notes), updated_at = now() where id = _id;
    perform _notify_team(v_s.team_id, 'latihan', 'Latihan dibatalkan', v_s.title || ': ' || trim(_notes), '/modul/jadwal');
  elsif _action = 'done' then
    update training_sessions set status = 'done', notes = nullif(trim(_notes), ''), updated_at = now() where id = _id;
  else raise exception 'Aksi tidak valid.'; end if;
  perform _audit('latihan.' || case _action when 'cancel' then 'dibatalkan' else 'selesai' end, 'training_session', _id, v_s.organization_id, null);
end $$;

create function public.training_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _require_person();
  return jsonb_build_object(
    'teams', coalesce((select jsonb_agg(jsonb_build_object('team_id', t.id, 'team_name', t.name, 'org_name', o.name) order by o.name, t.name)
      from teams t join organizations o on o.id = t.organization_id where t.status = 'active' and _team_manager(t.id)), '[]'::jsonb),
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'team_name', t.name, 'title', s.title, 'scheduled_at', s.scheduled_at, 'location', s.location,
        'focus', s.focus, 'status', s.status,
        'present', (select count(*) from training_attendance a where a.session_id = s.id and a.status = 'hadir'),
        'recorded', (select count(*) from training_attendance a where a.session_id = s.id)) order by s.scheduled_at desc)
      from training_sessions s join teams t on t.id = s.team_id
      where _team_manager(s.team_id) and s.scheduled_at > now() - interval '120 days'), '[]'::jsonb),
    'children', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'child_name', p.full_name, 'team_name', t.name, 'title', s.title, 'scheduled_at', s.scheduled_at,
        'location', s.location, 'status', s.status, 'notes', s.notes,
        'attendance', (select a.status from training_attendance a where a.session_id = s.id and a.player_person_id = p.id)) order by s.scheduled_at desc)
      from roster_entries r join persons p on p.id = r.player_person_id join teams t on t.id = r.team_id join training_sessions s on s.team_id = t.id
      where r.status = 'active' and r.player_person_id in (select my_child_ids()) and s.scheduled_at > now() - interval '120 days'), '[]'::jsonb));
end $$;

create function public.training_detail(_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_s training_sessions;
begin
  perform _require_person();
  select * into v_s from training_sessions where id = _id;
  if v_s.id is null or not _team_manager(v_s.team_id) then raise exception 'Sesi latihan tidak ditemukan.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'session', jsonb_build_object('id', v_s.id, 'team_id', v_s.team_id, 'team_name', (select name from teams where id = v_s.team_id), 'title', v_s.title,
      'scheduled_at', v_s.scheduled_at, 'location', v_s.location, 'focus', v_s.focus, 'notes', v_s.notes, 'status', v_s.status),
    'roster', coalesce((select jsonb_agg(jsonb_build_object('player_person_id', p.id, 'full_name', p.full_name, 'jersey_number', r.jersey_number,
        'consent', exists (select 1 from consent_records c where c.player_person_id = p.id and c.purpose_code = 'perkembangan' and c.status = 'granted'),
        'attendance', (select a.status from training_attendance a where a.session_id = _id and a.player_person_id = p.id)) order by r.jersey_number nulls last, p.full_name)
      from roster_entries r join persons p on p.id = r.player_person_id where r.team_id = v_s.team_id and r.status = 'active'), '[]'::jsonb));
end $$;

-- ---------- player development (qualitative, private) ----------
create function public.add_development_note(_player uuid, _team uuid, _observation text, _focus text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_t teams; v_id uuid;
begin
  select * into v_t from teams where id = _team;
  if v_t.id is null or _team not in (select my_team_ids()) then raise exception 'Hanya pelatih atau staf yang ditugaskan pada tim ini.' using errcode = '42501'; end if;
  if not exists (select 1 from roster_entries where team_id = _team and player_person_id = _player and status = 'active') then raise exception 'Pemain tidak ada di roster aktif tim ini.'; end if;
  if not exists (select 1 from consent_records where player_person_id = _player and purpose_code = 'perkembangan' and status = 'granted') then
    raise exception 'Wali belum memberi persetujuan catatan perkembangan untuk pemain ini.';
  end if;
  if char_length(trim(coalesce(_observation, ''))) < 5 then raise exception 'Catatan minimal 5 karakter.'; end if;
  insert into development_notes (player_person_id, team_id, organization_id, author_person_id, observation, focus)
    values (_player, _team, v_t.organization_id, v_me, trim(_observation), nullif(trim(_focus), '')) returning id into v_id;
  perform _audit('perkembangan.catatan', 'development_note', v_id, v_t.organization_id, _player);
  perform _notify_guardians(_player, 'perkembangan', 'Catatan perkembangan baru', 'Pelatih menambahkan catatan untuk anak Anda.', '/modul/perkembangan');
  return v_id;
end $$;

create function public.development_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _require_person();
  return jsonb_build_object(
    'players', coalesce((select jsonb_agg(jsonb_build_object('player_person_id', p.id, 'full_name', p.full_name, 'team_id', t.id, 'team_name', t.name,
        'consent', x.consent,
        'notes', case when x.consent then coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'created_at', n.created_at, 'observation', n.observation, 'focus', n.focus,
            'author', (select full_name from persons where id = n.author_person_id)) order by n.created_at desc)
          from development_notes n where n.player_person_id = p.id and n.team_id = t.id), '[]'::jsonb) else '[]'::jsonb end) order by t.name, p.full_name)
      from roster_entries r join persons p on p.id = r.player_person_id join teams t on t.id = r.team_id
        cross join lateral (select exists (select 1 from consent_records c where c.player_person_id = p.id and c.purpose_code = 'perkembangan' and c.status = 'granted') as consent) x
      where r.status = 'active' and r.team_id in (select my_team_ids())), '[]'::jsonb),
    'children', coalesce((select jsonb_agg(jsonb_build_object('player_person_id', p.id, 'full_name', p.full_name,
        'consent', exists (select 1 from consent_records c where c.player_person_id = p.id and c.purpose_code = 'perkembangan' and c.status = 'granted'),
        'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'created_at', n.created_at, 'observation', n.observation, 'focus', n.focus,
            'team_name', (select name from teams where id = n.team_id), 'author', (select full_name from persons where id = n.author_person_id)) order by n.created_at desc)
          from development_notes n where n.player_person_id = p.id), '[]'::jsonb),
        'attendance', (select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb) from (select a.status, count(*) n from training_attendance a where a.player_person_id = p.id group by a.status) s)
      ) order by p.full_name)
      from persons p where p.id in (select my_child_ids())), '[]'::jsonb));
end $$;

-- ---------- controlled scouting ----------
create function public.create_scouting_request(_org uuid, _purpose text, _days int)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_id uuid;
begin
  if not has_platform_role('SCT') then raise exception 'Hanya pemandu bakat yang sudah diverifikasi SFE dapat mengajukan akses.' using errcode = '42501'; end if;
  if not exists (select 1 from organizations where id = _org and status = 'verified' and org_type in ('ssb','klub','akademi')) then raise exception 'Organisasi tidak ditemukan.'; end if;
  if char_length(trim(coalesce(_purpose, ''))) < 10 then raise exception 'Jelaskan tujuan akses minimal 10 karakter.'; end if;
  if _days is null or _days < 1 or _days > 90 then raise exception 'Masa berlaku akses 1–90 hari.'; end if;
  if exists (select 1 from scouting_requests where scout_person_id = v_me and organization_id = _org and status = 'submitted') then raise exception 'Permintaan Anda ke organisasi ini masih menunggu.'; end if;
  insert into scouting_requests (scout_person_id, organization_id, purpose, valid_days) values (v_me, _org, trim(_purpose), _days) returning id into v_id;
  perform _audit('scouting.diajukan', 'scouting_request', v_id, _org, null);
  perform _notify_org_admins(_org, 'scouting', 'Permintaan akses scouting', 'Seorang pemandu bakat mengajukan akses terbatas.', '/modul/scouting');
  return v_id;
end $$;

create function public.review_scouting_request(_id uuid, _approve boolean, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r scouting_requests;
begin
  select * into v_r from scouting_requests where id = _id for update;
  if v_r.id is null or not is_org_admin(v_r.organization_id) then raise exception 'Permintaan tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status <> 'submitted' then raise exception 'Permintaan ini sudah diputuskan.'; end if;
  if not _approve and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasan penolakan.'; end if;
  update scouting_requests set status = case when _approve then 'forwarded' else 'rejected' end, review_note = nullif(trim(_note), ''), reviewed_by_person = v_me, updated_at = now() where id = _id;
  perform _audit(case when _approve then 'scouting.diteruskan' else 'scouting.ditolak' end, 'scouting_request', _id, v_r.organization_id, null);
  perform _notify((select account_id from persons where id = v_r.scout_person_id), 'scouting', 'Keputusan organisasi',
    case when _approve then 'Organisasi meneruskan permintaan Anda kepada wali pemain.' else 'Organisasi menolak permintaan Anda.' end, '/modul/scouting');
end $$;

create function public.propose_scouting_player(_request uuid, _player uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r scouting_requests; v_id uuid;
begin
  select * into v_r from scouting_requests where id = _request;
  if v_r.id is null or not is_org_admin(v_r.organization_id) then raise exception 'Permintaan tidak ditemukan.' using errcode = '42501'; end if;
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

create function public.decide_scouting_access(_id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_a scouting_access; v_r scouting_requests;
begin
  select * into v_a from scouting_access where id = _id for update;
  if v_a.id is null or v_a.player_person_id not in (select my_verified_child_ids()) then raise exception 'Permintaan tidak ditemukan.' using errcode = '42501'; end if;
  if v_a.status <> 'pending_guardian' then raise exception 'Permintaan ini sudah diputuskan.'; end if;
  select * into v_r from scouting_requests where id = v_a.request_id;
  if _approve and not exists (select 1 from consent_records where player_person_id = v_a.player_person_id and purpose_code = 'scouting' and status = 'granted') then
    raise exception 'Aktifkan persetujuan scouting pada profil anak terlebih dahulu.';
  end if;
  update scouting_access set status = case when _approve then 'granted' else 'denied' end, decided_by_person = v_me, decided_at = now(),
    expires_at = case when _approve then now() + make_interval(days => v_r.valid_days) else null end where id = _id;
  perform _audit(case when _approve then 'scouting.akses_disetujui' else 'scouting.akses_ditolak' end, 'scouting_access', _id, v_r.organization_id, v_a.player_person_id);
  perform _notify((select account_id from persons where id = v_r.scout_person_id), 'scouting', 'Keputusan wali',
    case when _approve then 'Wali menyetujui akses terbatas.' else 'Wali tidak menyetujui akses.' end, '/modul/scouting');
end $$;

create function public.revoke_scouting_access(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_a scouting_access; v_r scouting_requests;
begin
  perform _require_person();
  select * into v_a from scouting_access where id = _id for update;
  select * into v_r from scouting_requests where id = v_a.request_id;
  if v_a.id is null or not (v_a.player_person_id in (select my_verified_child_ids()) or is_org_admin(v_r.organization_id)) then
    raise exception 'Akses tidak ditemukan.' using errcode = '42501';
  end if;
  if v_a.status not in ('granted','pending_guardian') then raise exception 'Akses ini sudah tidak aktif.'; end if;
  update scouting_access set status = 'revoked', decided_at = now() where id = _id;
  perform _audit('scouting.akses_dicabut', 'scouting_access', _id, v_r.organization_id, v_a.player_person_id);
  perform _notify((select account_id from persons where id = v_r.scout_person_id), 'scouting', 'Akses dicabut', 'Akses terbatas ke satu profil pemain telah dicabut.', '/modul/scouting');
end $$;

create function public.view_scouting_player(_access uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_a scouting_access; v_r scouting_requests;
begin
  select * into v_a from scouting_access where id = _access;
  select * into v_r from scouting_requests where id = v_a.request_id;
  if v_a.id is null or v_r.scout_person_id <> v_me or not has_platform_role('SCT') then raise exception 'Akses tidak ditemukan.' using errcode = '42501'; end if;
  if not exists (select 1 from guardian_relationships where player_person_id=v_a.player_person_id and status='verified') then raise exception 'Kewenangan wali tidak lagi aktif.'; end if;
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

create function public.scouting_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_scout boolean := has_platform_role('SCT');
begin
  return jsonb_build_object(
    'is_scout', v_scout,
    'organizations', case when v_scout then coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'regency', o.regency) order by o.name)
      from organizations o where o.status = 'verified' and o.org_type in ('ssb','klub','akademi')), '[]'::jsonb) else '[]'::jsonb end,
    'my_requests', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'org_name', o.name, 'purpose', r.purpose, 'valid_days', r.valid_days, 'status', r.status,
        'review_note', r.review_note, 'created_at', r.created_at,
        'accesses', coalesce((select jsonb_agg(jsonb_build_object('id', a.id,
            'status', case when a.status = 'granted' and a.expires_at <= now() then 'expired' else a.status end, 'expires_at', a.expires_at) order by a.created_at)
          from scouting_access a where a.request_id = r.id), '[]'::jsonb)) order by r.created_at desc)
      from scouting_requests r join organizations o on o.id = r.organization_id where r.scout_person_id = v_me), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'org_name', o.name, 'scout_name', sp.full_name, 'scout_email', sp.email, 'purpose', r.purpose,
        'valid_days', r.valid_days, 'status', r.status, 'review_note', r.review_note, 'created_at', r.created_at,
        'accesses', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'player_name', p.full_name,
            'status', case when a.status = 'granted' and a.expires_at <= now() then 'expired' else a.status end, 'expires_at', a.expires_at) order by p.full_name)
          from scouting_access a join persons p on p.id = a.player_person_id where a.request_id = r.id), '[]'::jsonb),
        'candidates', case when r.status = 'forwarded' then coalesce((select jsonb_agg(jsonb_build_object('player_person_id', p.id, 'full_name', p.full_name) order by p.full_name)
          from affiliations f join persons p on p.id = f.player_person_id
          where f.organization_id = r.organization_id and f.status = 'active'
            and exists (select 1 from consent_records c where c.player_person_id = p.id and c.purpose_code = 'scouting' and c.status = 'granted')
            and not exists (select 1 from scouting_access a where a.request_id = r.id and a.player_person_id = p.id)), '[]'::jsonb) else '[]'::jsonb end) order by r.created_at desc)
      from scouting_requests r join organizations o on o.id = r.organization_id join persons sp on sp.id = r.scout_person_id
      where r.organization_id in (select my_admin_org_ids())), '[]'::jsonb),
    'guardian', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'child_name', p.full_name, 'scout_name', sp.full_name, 'org_name', o.name, 'purpose', r.purpose,
        'valid_days', r.valid_days, 'status', case when a.status = 'granted' and a.expires_at <= now() then 'expired' else a.status end, 'expires_at', a.expires_at) order by a.created_at desc)
      from scouting_access a join scouting_requests r on r.id = a.request_id join persons p on p.id = a.player_person_id
        join persons sp on sp.id = r.scout_person_id join organizations o on o.id = r.organization_id
      where a.player_person_id in (select my_verified_child_ids())), '[]'::jsonb));
end $$;

-- ---------- association analytics: aggregates only, small groups masked ----------
create function public.association_analytics() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _require_person();
  if not (has_platform_role('AST') or has_platform_role('ASV') or has_platform_role('PAD') or has_platform_role('AUD')) then
    raise exception 'Halaman ini hanya untuk petugas asosiasi dan platform.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'totals', jsonb_build_object(
      'organizations', (select count(*) from organizations where status = 'verified'),
      'players', (select count(*) from player_profiles),
      'active_rosters', (select count(*) from roster_entries where status = 'active'),
      'teams', (select count(*) from teams where status = 'active'),
      'coaches', (select count(distinct person_id) from memberships where role = 'COA' and status = 'active'),
      'competitions', (select count(*) from competitions where status <> 'draft'),
      'matches_validated', (select count(*) from matches where status = 'validated'),
      'trainings', (select count(*) from training_sessions where status = 'done')),
    'orgs_by_regency', coalesce((select jsonb_agg(jsonb_build_object('label', s.regency, 'n', s.n) order by s.n desc, s.regency)
      from (select regency, count(*) n from organizations where status = 'verified' group by regency) s), '[]'::jsonb),
    'orgs_by_type', coalesce((select jsonb_agg(jsonb_build_object('label', s.org_type, 'n', s.n) order by s.n desc)
      from (select org_type, count(*) n from organizations where status = 'verified' group by org_type) s), '[]'::jsonb),
    'teams_by_age', coalesce((select jsonb_agg(jsonb_build_object('label', s.code, 'n', s.n) order by s.sort_order)
      from (select ag.code, ag.sort_order, count(*) n from teams t join age_groups ag on ag.id = t.age_group_id where t.status = 'active' group by ag.code, ag.sort_order) s), '[]'::jsonb),
    'players_by_regency', coalesce((select jsonb_agg(jsonb_build_object('label', s.regency, 'n', case when s.n < 3 then null else s.n end) order by s.n desc, s.regency)
      from (select coalesce(p.regency, 'Belum diisi') regency, count(*) n from player_profiles pp join persons p on p.id = pp.person_id group by 1) s), '[]'::jsonb),
    'players_by_birth_year', coalesce((select jsonb_agg(jsonb_build_object('label', s.y::text, 'n', case when s.n < 3 then null else s.n end) order by s.y)
      from (select extract(year from p.birth_date)::int y, count(*) n from player_profiles pp join persons p on p.id = pp.person_id group by 1) s), '[]'::jsonb),
    'competitions_by_status', coalesce((select jsonb_agg(jsonb_build_object('label', s.status, 'n', s.n) order by s.n desc)
      from (select status, count(*) n from competitions where status <> 'draft' group by status) s), '[]'::jsonb));
end $$;

-- ---------- billing: invoices recorded and reconciled manually, no wallet ----------
create function public.mark_invoice_paid(_id uuid, _method text, _reference text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_i invoices;
begin
  select * into v_i from invoices where id = _id for update;
  if v_i.id is null or not is_org_admin(v_i.issuer_organization_id) then raise exception 'Tagihan tidak ditemukan.' using errcode = '42501'; end if;
  if v_i.status <> 'issued' then raise exception 'Tagihan ini sudah ditutup.'; end if;
  if coalesce(trim(_method), '') = '' or coalesce(trim(_reference), '') = '' then raise exception 'Isi metode dan nomor referensi pembayaran.'; end if;
  update invoices set status = 'paid', paid_at = now(), payment_method = trim(_method), payment_reference = trim(_reference), marked_by_person = v_me, updated_at = now() where id = _id;
  perform _audit('tagihan.lunas', 'invoice', _id, v_i.issuer_organization_id, null, jsonb_build_object('nomor', v_i.number, 'referensi', trim(_reference)));
  perform _notify_org_admins(v_i.payer_organization_id, 'tagihan', 'Pembayaran dikonfirmasi', 'Tagihan ' || v_i.number || ' dicatat lunas.', '/modul/billing');
end $$;

create function public.void_invoice(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_i invoices;
begin
  select * into v_i from invoices where id = _id for update;
  if v_i.id is null or not is_org_admin(v_i.issuer_organization_id) then raise exception 'Tagihan tidak ditemukan.' using errcode = '42501'; end if;
  if v_i.status <> 'issued' then raise exception 'Tagihan ini sudah ditutup.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan pembatalan tagihan.'; end if;
  update invoices set status = 'void', status_note = trim(_reason), marked_by_person = v_me, updated_at = now() where id = _id;
  perform _audit('tagihan.dibatalkan', 'invoice', _id, v_i.issuer_organization_id, null, jsonb_build_object('nomor', v_i.number, 'alasan', trim(_reason)));
  perform _notify_org_admins(v_i.payer_organization_id, 'tagihan', 'Tagihan dibatalkan', 'Tagihan ' || v_i.number || ' dibatalkan.', '/modul/billing');
end $$;

create function public.billing_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_fin boolean := has_platform_role('FIN') or has_platform_role('PAD') or has_platform_role('AUD');
begin
  perform _require_person();
  return jsonb_build_object(
    'issued', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'description', i.description, 'amount', i.amount, 'status', i.status,
        'due_date', i.due_date, 'paid_at', i.paid_at, 'payment_method', i.payment_method, 'payment_reference', i.payment_reference, 'status_note', i.status_note,
        'party', (select name from organizations where id = i.payer_organization_id)) order by i.created_at desc)
      from invoices i where i.issuer_organization_id in (select my_admin_org_ids())), '[]'::jsonb),
    'payable', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'number', i.number, 'description', i.description, 'amount', i.amount, 'status', i.status,
        'due_date', i.due_date, 'paid_at', i.paid_at, 'payment_method', i.payment_method, 'payment_reference', i.payment_reference, 'status_note', i.status_note,
        'party', (select name from organizations where id = i.issuer_organization_id)) order by i.created_at desc)
      from invoices i where i.payer_organization_id in (select my_admin_org_ids())), '[]'::jsonb),
    'summary', case when v_fin then (select jsonb_build_object('count', count(*),
        'issued_total', coalesce(sum(amount) filter (where status <> 'void'), 0),
        'paid_total', coalesce(sum(amount) filter (where status = 'paid'), 0),
        'outstanding', coalesce(sum(amount) filter (where status = 'issued'), 0),
        'overdue', count(*) filter (where status = 'issued' and due_date < current_date)) from invoices) else null end);
end $$;

-- ---------- execute privileges: nothing for anon; internals not callable by clients ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' loop
    execute format('revoke all on function %s from public, anon', f.sig);
    if left(f.proname, 1) = '_' then
      execute format('revoke all on function %s from authenticated', f.sig);
    else
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
