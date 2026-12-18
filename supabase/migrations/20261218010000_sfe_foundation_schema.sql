-- ============ SFE Foundation: schema ============
create sequence public.privacy_case_seq;
create sequence public.correction_case_seq;

create table public.persons (
  id uuid primary key default gen_random_uuid(),
  account_id uuid unique,
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text,
  phone text check (phone is null or char_length(phone) <= 30),
  birth_date date,
  gender text check (gender in ('L','P')),
  regency text,
  is_minor boolean not null default false,
  created_by_account uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index persons_created_by_idx on public.persons (created_by_account);
create index persons_email_idx on public.persons (lower(email));

create table public.role_assignments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null,
  role text not null check (role in ('SUP','VER','PAD','GOV','FIN','AUD','AST','ASV')),
  status text not null default 'active' check (status in ('active','revoked')),
  granted_by_account uuid,
  reason text,
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by_account uuid,
  revoke_reason text
);
create unique index role_assignments_active_uq on public.role_assignments (account_id, role) where status = 'active';

create table public.platform_role_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null check (role in ('SUP','VER','PAD','GOV','FIN','AUD','AST','ASV')),
  status text not null default 'pending' check (status in ('pending','claimed','revoked')),
  reason text,
  created_by_account uuid,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create unique index platform_role_invites_pending_uq on public.platform_role_invites (lower(email), role) where status = 'pending';

create table public.player_profiles (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null unique references public.persons(id),
  football_id text not null unique,
  position text check (position in ('GK','DF','MF','FW')),
  dominant_foot text check (dominant_foot in ('kanan','kiri','keduanya')),
  visibility text not null default 'private' check (visibility in ('private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.guardian_relationships (
  id uuid primary key default gen_random_uuid(),
  guardian_person_id uuid not null references public.persons(id),
  player_person_id uuid not null references public.persons(id),
  relation_type text not null check (relation_type in ('ayah','ibu','wali')),
  status text not null default 'verification_required'
    check (status in ('pending','verification_required','verified','rejected','revoked','expired','disputed')),
  is_creator boolean not null default false,
  verified_by_person uuid references public.persons(id),
  verified_at timestamptz,
  verification_source text,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guardian_person_id, player_person_id)
);
create index guardian_rel_player_idx on public.guardian_relationships (player_person_id);

create table public.consent_purposes (
  code text primary key,
  name text not null,
  description text not null,
  is_required boolean not null default false,
  notice_version text not null,
  sort_order int not null default 0
);

create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  player_person_id uuid not null references public.persons(id),
  purpose_code text not null references public.consent_purposes(code),
  status text not null default 'pending' check (status in ('pending','granted','denied','withdrawn','expired','superseded')),
  notice_version text not null,
  decided_by_person uuid references public.persons(id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (player_person_id, purpose_code)
);
create index consent_records_purpose_idx on public.consent_records (purpose_code);

create table public.consent_history (
  id bigint generated always as identity primary key,
  consent_record_id uuid not null references public.consent_records(id),
  player_person_id uuid not null references public.persons(id),
  purpose_code text not null,
  from_status text,
  to_status text not null,
  notice_version text not null,
  actor_person_id uuid references public.persons(id),
  actor_authority text,
  created_at timestamptz not null default now()
);
create index consent_history_player_idx on public.consent_history (player_person_id, created_at desc);
create index consent_history_record_idx on public.consent_history (consent_record_id);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 120),
  org_type text not null check (org_type in ('klub','ssb','akademi','eo','asosiasi')),
  regency text not null,
  address text,
  contact_phone text,
  contact_email text,
  description text,
  status text not null default 'draft' check (status in ('draft','submitted','under_review','verified','rejected','suspended')),
  created_by_person uuid not null references public.persons(id),
  submitted_at timestamptz,
  verified_at timestamptz,
  status_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index organizations_status_idx on public.organizations (status);
create index organizations_created_by_idx on public.organizations (created_by_person);

create table public.organization_reviews (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id),
  from_status text,
  to_status text not null,
  actor_person_id uuid references public.persons(id),
  note text,
  created_at timestamptz not null default now()
);
create index organization_reviews_org_idx on public.organization_reviews (organization_id, created_at desc);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  person_id uuid not null references public.persons(id),
  role text not null check (role in ('OWN','OADM','COA','TST')),
  status text not null default 'active' check (status in ('active','ended','suspended')),
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  invited_by_person uuid references public.persons(id),
  ended_at timestamptz,
  end_reason text,
  created_at timestamptz not null default now()
);
create unique index memberships_active_uq on public.memberships (organization_id, person_id, role) where status = 'active';
create index memberships_person_idx on public.memberships (person_id, organization_id);

create table public.age_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  max_age int not null check (max_age between 4 and 23),
  sort_order int not null default 0
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (char_length(name) between 2 and 80),
  age_group_id uuid not null references public.age_groups(id),
  season_year int not null check (season_year between 2020 and 2100),
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index teams_org_idx on public.teams (organization_id);
create index teams_age_group_idx on public.teams (age_group_id);

create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  email text not null,
  role text not null check (role in ('OADM','COA','TST')),
  team_id uuid references public.teams(id),
  status text not null default 'pending' check (status in ('pending','accepted','declined','revoked')),
  invited_by_person uuid not null references public.persons(id),
  expires_at timestamptz not null default (now() + interval '14 days'),
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create index staff_invitations_org_idx on public.staff_invitations (organization_id);
create index staff_invitations_email_idx on public.staff_invitations (lower(email));
create index staff_invitations_team_idx on public.staff_invitations (team_id);

create table public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id),
  organization_id uuid not null references public.organizations(id),
  person_id uuid not null references public.persons(id),
  role text not null check (role in ('COA','TST')),
  status text not null default 'active' check (status in ('active','ended')),
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index staff_assignments_active_uq on public.staff_assignments (team_id, person_id, role) where status = 'active';
create index staff_assignments_person_idx on public.staff_assignments (person_id, team_id);
create index staff_assignments_org_idx on public.staff_assignments (organization_id);

create table public.affiliations (
  id uuid primary key default gen_random_uuid(),
  player_person_id uuid not null references public.persons(id),
  organization_id uuid not null references public.organizations(id),
  status text not null default 'pending_review'
    check (status in ('requested','pending_review','active','rejected','ended','suspended','disputed')),
  requested_by_person uuid not null references public.persons(id),
  reviewed_by_person uuid references public.persons(id),
  review_note text,
  started_at timestamptz,
  ended_at timestamptz,
  end_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index affiliations_open_uq on public.affiliations (player_person_id, organization_id)
  where status in ('requested','pending_review','active');
create index affiliations_org_idx on public.affiliations (organization_id, status);

create table public.roster_entries (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id),
  organization_id uuid not null references public.organizations(id),
  player_person_id uuid not null references public.persons(id),
  jersey_number int check (jersey_number between 1 and 99),
  status text not null default 'active' check (status in ('active','ended')),
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  added_by_person uuid references public.persons(id),
  end_reason text,
  created_at timestamptz not null default now()
);
create unique index roster_active_uq on public.roster_entries (team_id, player_person_id) where status = 'active';
create unique index roster_jersey_uq on public.roster_entries (team_id, jersey_number) where status = 'active' and jersey_number is not null;
create index roster_player_idx on public.roster_entries (player_person_id);
create index roster_org_idx on public.roster_entries (organization_id);

create table public.coach_profiles (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null unique references public.persons(id),
  bio text check (bio is null or char_length(bio) <= 1000),
  experience_years int check (experience_years between 0 and 60),
  specialization text,
  claimed_license text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_account_id uuid not null,
  owner_person_id uuid not null references public.persons(id),
  subject_type text not null check (subject_type in ('organization','guardian_relationship','coach_credential')),
  subject_id uuid not null,
  organization_id uuid references public.organizations(id),
  doc_type text not null,
  title text not null check (char_length(title) between 2 and 160),
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  issuer text,
  issued_on date,
  expires_on date,
  status text not null default 'uploaded' check (status in ('uploaded','under_review','verified','rejected')),
  verification_source text,
  reviewed_by_person uuid references public.persons(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create index documents_owner_idx on public.documents (owner_account_id, created_at desc);
create index documents_subject_idx on public.documents (subject_type, subject_id);
create index documents_org_idx on public.documents (organization_id);
create index documents_status_idx on public.documents (status);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_account_id uuid not null,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_account_id, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_account_id uuid,
  actor_person_id uuid,
  actor_name text,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  organization_id uuid,
  subject_person_id uuid,
  outcome text not null default 'success' check (outcome in ('success','denied')),
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_actor_idx on public.audit_logs (actor_account_id, created_at desc);
create index audit_org_idx on public.audit_logs (organization_id, created_at desc);
create index audit_subject_idx on public.audit_logs (subject_person_id, created_at desc);

create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  requester_account_id uuid not null,
  requester_person_id uuid not null references public.persons(id),
  subject_person_id uuid not null references public.persons(id),
  request_type text not null check (request_type in ('access','correction','restriction','erasure')),
  description text not null check (char_length(description) between 10 and 2000),
  status text not null default 'submitted' check (status in ('submitted','in_review','completed','rejected')),
  handled_by_person uuid references public.persons(id),
  resolution text,
  due_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index privacy_requests_requester_idx on public.privacy_requests (requester_account_id, created_at desc);
create index privacy_requests_status_idx on public.privacy_requests (status);

create table public.correction_requests (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  requester_account_id uuid not null,
  requester_person_id uuid not null references public.persons(id),
  subject_type text not null check (subject_type in ('person','organization')),
  subject_id uuid not null,
  field_name text not null,
  current_value text,
  proposed_value text not null check (char_length(proposed_value) between 1 and 200),
  reason text not null check (char_length(reason) between 5 and 1000),
  status text not null default 'submitted' check (status in ('submitted','approved','rejected')),
  reviewed_by_person uuid references public.persons(id),
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index correction_requests_requester_idx on public.correction_requests (requester_account_id, created_at desc);
create index correction_requests_status_idx on public.correction_requests (status);
create index correction_requests_subject_idx on public.correction_requests (subject_type, subject_id);

create sequence public.safeguarding_case_seq;
create table public.safeguarding_reports (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  reporter_account_id uuid not null,
  category text not null check (category in ('keselamatan_anak','perundungan','konten','perilaku_dewasa','lainnya')),
  description text not null check (char_length(description) between 10 and 4000),
  organization_id uuid references public.organizations(id),
  status text not null default 'submitted' check (status in ('submitted','in_review','closed')),
  handled_by_person uuid references public.persons(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index safeguarding_reporter_idx on public.safeguarding_reports (reporter_account_id, created_at desc);
create index safeguarding_org_idx on public.safeguarding_reports (organization_id);

-- ============ append-only guards ============
create function public._block_mutation() returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'Catatan ini bersifat append-only dan tidak dapat diubah.';
end $$;
create trigger audit_logs_append_only before update or delete on public.audit_logs for each row execute function public._block_mutation();
create trigger consent_history_append_only before update or delete on public.consent_history for each row execute function public._block_mutation();
create trigger organization_reviews_append_only before update or delete on public.organization_reviews for each row execute function public._block_mutation();

-- ============ access helpers ============
create function public.my_person_id() returns uuid language sql stable security definer set search_path = public as $$
  select id from public.persons where account_id = auth.uid()
$$;
create function public.my_email() returns text language sql stable set search_path = public as $$
  select lower(auth.jwt() ->> 'email')
$$;
create function public.has_platform_role(_role text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.role_assignments
    where account_id = auth.uid() and role = _role and status = 'active'
      and (valid_until is null or valid_until > now()))
$$;
create function public.my_org_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select organization_id from public.memberships
  where person_id = public.my_person_id() and status = 'active' and (valid_until is null or valid_until > now())
$$;
create function public.my_admin_org_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select organization_id from public.memberships
  where person_id = public.my_person_id() and role in ('OWN','OADM') and status = 'active'
    and (valid_until is null or valid_until > now())
$$;
create function public.is_org_admin(_org uuid) returns boolean language sql stable security definer set search_path = public as $$
  select _org in (select public.my_admin_org_ids())
$$;
create function public.my_team_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select team_id from public.staff_assignments
  where person_id = public.my_person_id() and status = 'active' and (valid_until is null or valid_until > now())
$$;
-- children a guardian may see: verified, or still in review when the guardian created the profile
create function public.my_child_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select player_person_id from public.guardian_relationships
  where guardian_person_id = public.my_person_id()
    and (status = 'verified' or (is_creator and status in ('pending','verification_required')))
$$;
create function public.my_verified_child_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select player_person_id from public.guardian_relationships
  where guardian_person_id = public.my_person_id() and status = 'verified'
$$;
create function public.my_children_team_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select team_id from public.roster_entries
  where status = 'active' and player_person_id in (select public.my_child_ids())
$$;

-- ============ grants + RLS (default deny; all writes go through checked functions) ============
grant select on public.persons, public.role_assignments, public.platform_role_invites, public.player_profiles,
  public.guardian_relationships, public.consent_purposes, public.consent_records, public.consent_history,
  public.organizations, public.organization_reviews, public.memberships, public.age_groups, public.teams,
  public.staff_invitations, public.staff_assignments, public.affiliations, public.roster_entries,
  public.coach_profiles, public.documents, public.notifications, public.audit_logs,
  public.privacy_requests, public.correction_requests, public.safeguarding_reports to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;

alter table public.persons enable row level security;
alter table public.role_assignments enable row level security;
alter table public.platform_role_invites enable row level security;
alter table public.player_profiles enable row level security;
alter table public.guardian_relationships enable row level security;
alter table public.consent_purposes enable row level security;
alter table public.consent_records enable row level security;
alter table public.consent_history enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_reviews enable row level security;
alter table public.memberships enable row level security;
alter table public.age_groups enable row level security;
alter table public.teams enable row level security;
alter table public.staff_invitations enable row level security;
alter table public.staff_assignments enable row level security;
alter table public.affiliations enable row level security;
alter table public.roster_entries enable row level security;
alter table public.coach_profiles enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.privacy_requests enable row level security;
alter table public.correction_requests enable row level security;
alter table public.safeguarding_reports enable row level security;
-- detail kasus hanya untuk pelapor dan petugas safeguarding; admin platform tidak punya akses
create policy safeguarding_reports_read on public.safeguarding_reports for select to authenticated
  using (reporter_account_id = (select auth.uid()) or (select public.has_platform_role('GOV')));

create policy persons_read on public.persons for select to authenticated
  using (account_id = (select auth.uid()) or id in (select public.my_child_ids()));
create policy role_assignments_read on public.role_assignments for select to authenticated
  using (account_id = (select auth.uid()) or (select public.has_platform_role('PAD')) or (select public.has_platform_role('AUD')));
create policy platform_role_invites_read on public.platform_role_invites for select to authenticated
  using ((select public.has_platform_role('PAD')));
create policy player_profiles_read on public.player_profiles for select to authenticated
  using (person_id in (select public.my_child_ids()) or person_id = (select public.my_person_id()));
create policy guardian_rel_read on public.guardian_relationships for select to authenticated
  using (guardian_person_id = (select public.my_person_id()));
create policy consent_purposes_read on public.consent_purposes for select to authenticated using (true);
create policy consent_records_read on public.consent_records for select to authenticated
  using (player_person_id in (select public.my_child_ids()));
create policy consent_history_read on public.consent_history for select to authenticated
  using (player_person_id in (select public.my_child_ids()));
create policy organizations_read on public.organizations for select to authenticated
  using (status = 'verified' or id in (select public.my_org_ids())
    or (select public.has_platform_role('VER')) or (select public.has_platform_role('PAD')) or (select public.has_platform_role('AUD')));
create policy organization_reviews_read on public.organization_reviews for select to authenticated
  using (organization_id in (select public.my_admin_org_ids())
    or (select public.has_platform_role('VER')) or (select public.has_platform_role('PAD')) or (select public.has_platform_role('AUD')));
create policy memberships_read on public.memberships for select to authenticated
  using (person_id = (select public.my_person_id()) or organization_id in (select public.my_admin_org_ids()));
create policy age_groups_read on public.age_groups for select to authenticated using (true);
create policy teams_read on public.teams for select to authenticated
  using (organization_id in (select public.my_org_ids()) or id in (select public.my_children_team_ids()));
create policy staff_invitations_read on public.staff_invitations for select to authenticated
  using (organization_id in (select public.my_admin_org_ids()) or lower(email) = (select public.my_email()));
create policy staff_assignments_read on public.staff_assignments for select to authenticated
  using (person_id = (select public.my_person_id()) or organization_id in (select public.my_admin_org_ids()));
create policy affiliations_read on public.affiliations for select to authenticated
  using (player_person_id in (select public.my_child_ids()) or organization_id in (select public.my_admin_org_ids()));
create policy roster_entries_read on public.roster_entries for select to authenticated
  using (player_person_id in (select public.my_child_ids()) or organization_id in (select public.my_admin_org_ids())
    or team_id in (select public.my_team_ids()));
create policy coach_profiles_read on public.coach_profiles for select to authenticated
  using (person_id = (select public.my_person_id()));
create policy documents_read on public.documents for select to authenticated
  using (owner_account_id = (select auth.uid())
    or (subject_type = 'organization' and organization_id in (select public.my_admin_org_ids())));
create policy notifications_read on public.notifications for select to authenticated
  using (recipient_account_id = (select auth.uid()));
create policy notifications_mark_read on public.notifications for update to authenticated
  using (recipient_account_id = (select auth.uid())) with check (recipient_account_id = (select auth.uid()));
create policy audit_logs_read on public.audit_logs for select to authenticated
  using (actor_account_id = (select auth.uid())
    or organization_id in (select public.my_admin_org_ids())
    or subject_person_id in (select public.my_verified_child_ids())
    or (select public.has_platform_role('AUD')) or (select public.has_platform_role('GOV')) or (select public.has_platform_role('PAD')));
create policy privacy_requests_read on public.privacy_requests for select to authenticated
  using (requester_account_id = (select auth.uid()) or (select public.has_platform_role('GOV')));
create policy correction_requests_read on public.correction_requests for select to authenticated
  using (requester_account_id = (select auth.uid()) or (select public.has_platform_role('VER')) or (select public.has_platform_role('GOV')));

-- private documents bucket: users may only write into their own folder; reads go through short-lived signed URLs
create policy documents_upload_own_folder on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy documents_read_own_folder on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============ reference data ============
insert into public.consent_purposes (code, name, description, is_required, notice_version, sort_order) values
  ('keanggotaan','Keanggotaan & roster','Data dasar anak dipakai organisasi tempat ia bergabung untuk keanggotaan, tim, dan roster.', true, '2026-12', 1),
  ('komunikasi','Komunikasi lewat wali','Pemberitahuan jadwal dan pengumuman tentang anak dikirim kepada wali, bukan langsung kepada anak.', false, '2026-12', 2),
  ('kompetisi','Partisipasi kompetisi','Data minimum anak dibagikan kepada penyelenggara event untuk pendaftaran dan pemeriksaan kelayakan.', false, '2026-12', 3),
  ('perkembangan','Catatan perkembangan','Pelatih tim boleh mencatat kehadiran latihan dan perkembangan anak, terlihat oleh wali.', false, '2026-12', 4),
  ('media','Publikasi foto & video','Foto atau video anak boleh dipakai pada materi publikasi organisasi atau event.', false, '2026-12', 5),
  ('scouting','Berbagi profil untuk scouting','Profil terbatas anak boleh dibagikan kepada pemandu bakat yang Anda setujui satu per satu.', false, '2026-12', 6);

insert into public.age_groups (code, name, max_age, sort_order) values
  ('U8','Kelompok Usia 8',8,1),('U10','Kelompok Usia 10',10,2),('U12','Kelompok Usia 12',12,3),
  ('U13','Kelompok Usia 13',13,4),('U14','Kelompok Usia 14',14,5),('U15','Kelompok Usia 15',15,6),
  ('U16','Kelompok Usia 16',16,7),('U17','Kelompok Usia 17',17,8);
