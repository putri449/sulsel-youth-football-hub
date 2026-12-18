-- Account registration lifecycle and auditable adult/legal acceptance.

alter table public.persons
  add column if not exists registration_status text not null default 'pending_profile'
    check (registration_status in ('pending_profile','pending_email','pending_consent','active','suspended')),
  add column if not exists email_verified_at timestamptz,
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists adult_verified_method text
    check (adult_verified_method is null or adult_verified_method in ('self_declaration','identity_document'));

update public.persons
set registration_status = 'active',
    onboarding_completed_at = coalesce(onboarding_completed_at, now()),
    email_verified_at = coalesce(email_verified_at, now())
where account_id is not null;

create table public.account_consents (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null,
  person_id uuid references public.persons(id),
  terms_version text not null,
  privacy_version text not null,
  adult_declaration boolean not null default false,
  accepted_at timestamptz not null default now(),
  check (adult_declaration = true)
);

create index account_consents_account_idx
  on public.account_consents(account_id, accepted_at desc);

alter table public.account_consents enable row level security;
revoke all on public.account_consents from public, anon, authenticated;
grant all on public.account_consents to service_role;

create or replace function public.complete_registration(
  _full_name text,
  _birth_date date,
  _phone text default null,
  _regency text default null,
  _terms_version text default '2026-12',
  _privacy_version text default '2026-12'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_person persons;
  r record;
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_email_verified boolean := coalesce((auth.jwt() ->> 'email_verified')::boolean, false);
begin
  if v_uid is null then
    raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501';
  end if;
  if char_length(trim(_full_name)) < 2 then
    raise exception 'Nama lengkap minimal 2 karakter.';
  end if;
  if _birth_date is null or extract(year from age(current_date, _birth_date)) < 18 then
    raise exception 'Registrasi hanya untuk pengguna berusia 18 tahun ke atas.';
  end if;
  if v_email = '' or not v_email_verified then
    raise exception 'Verifikasi email wajib diselesaikan sebelum melanjutkan.' using errcode = '42501';
  end if;

  select * into v_person from public.persons where account_id = v_uid for update;
  if v_person.id is null then
    insert into public.persons (
      account_id, full_name, email, phone, birth_date, regency,
      is_minor, registration_status, email_verified_at, onboarding_completed_at, adult_verified_method
    ) values (
      v_uid, trim(_full_name), v_email, nullif(trim(coalesce(_phone, '')), ''), _birth_date,
      nullif(trim(coalesce(_regency, '')), ''), false, 'active', now(), now(), 'self_declaration'
    ) returning * into v_person;
  else
    update public.persons
    set full_name = trim(_full_name),
        email = v_email,
        phone = nullif(trim(coalesce(_phone, '')), ''),
        birth_date = _birth_date,
        regency = nullif(trim(coalesce(_regency, '')), ''),
        is_minor = false,
        registration_status = 'active',
        email_verified_at = coalesce(email_verified_at, now()),
        onboarding_completed_at = now(),
        adult_verified_method = coalesce(adult_verified_method, 'self_declaration'),
        updated_at = now()
    where id = v_person.id;
  end if;

  insert into public.account_consents (
    account_id, person_id, terms_version, privacy_version, adult_declaration
  ) values (
    v_uid, v_person.id, trim(_terms_version), trim(_privacy_version), true
  );

  for r in
    select * from public.platform_role_invites
    where lower(email) = v_email and status = 'pending'
  loop
    insert into public.role_assignments (
      account_id, role, granted_by_account, reason
    ) values (
      v_uid, r.role, r.created_by_account, r.reason
    ) on conflict do nothing;

    update public.platform_role_invites
    set status = 'claimed', claimed_at = now()
    where id = r.id;

    insert into public.audit_logs (
      actor_account_id, actor_name, action, resource_type, resource_id, context
    ) values (
      r.created_by_account, 'Undangan peran', 'peran.diberikan',
      'role_assignment', v_person.id, jsonb_build_object('role', r.role, 'via', 'registrasi')
    );

    perform public._notify(
      v_uid, 'peran', 'Peran baru aktif',
      'Anda mendapat peran platform ' || r.role || '.', '/beranda'
    );
  end loop;

  perform public._audit(
    'akun.registrasi_selesai', 'person', v_person.id, null, v_person.id,
    jsonb_build_object(
      'terms_version', trim(_terms_version),
      'privacy_version', trim(_privacy_version)
    )
  );

  return jsonb_build_object(
    'person_id', v_person.id,
    'registration_status', 'active',
    'onboarding_completed', true
  );
end
$$;

revoke all on function public.complete_registration(text, date, text, text, text, text)
  from public, anon;
grant execute on function public.complete_registration(text, date, text, text, text, text)
  to authenticated;

create or replace function public.bootstrap_me() returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_person persons;
  r record;
begin
  if v_uid is null then
    raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501';
  end if;

  select * into v_person from public.persons where account_id = v_uid;
  if v_person.id is null then
    insert into public.persons (
      account_id, full_name, email, is_minor, registration_status
    ) values (
      v_uid,
      coalesce(nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''), split_part(v_email, '@', 1), 'Pengguna SFE'),
      v_email,
      false,
      'pending_profile'
    ) returning * into v_person;
    perform public._audit('akun.dibuat', 'person', v_person.id, null, null);
  end if;

  if v_person.registration_status = 'active' and v_person.onboarding_completed_at is not null then
    for r in
      select * from public.platform_role_invites
      where lower(email) = v_email and status = 'pending'
    loop
      insert into public.role_assignments (
        account_id, role, granted_by_account, reason
      ) values (
        v_uid, r.role, r.created_by_account, r.reason
      ) on conflict do nothing;
      update public.platform_role_invites set status = 'claimed', claimed_at = now() where id = r.id;
    end loop;
  end if;

  return jsonb_build_object(
    'person', jsonb_build_object(
      'id', v_person.id,
      'full_name', v_person.full_name,
      'email', v_person.email,
      'phone', v_person.phone,
      'birth_date', v_person.birth_date,
      'regency', v_person.regency
    ),
    'platform_roles', coalesce((
      select jsonb_agg(role order by role)
      from public.role_assignments
      where account_id = v_uid and status = 'active'
        and (valid_until is null or valid_until > now())
    ), '[]'::jsonb),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'organization_id', o.id, 'role', m.role,
        'org_name', o.name, 'org_type', o.org_type, 'org_status', o.status
      ) order by o.name)
      from public.memberships m join public.organizations o on o.id = m.organization_id
      where m.person_id = v_person.id and m.status = 'active'
        and (m.valid_until is null or m.valid_until > now())
    ), '[]'::jsonb),
    'team_assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'team_id', t.id, 'team_name', t.name,
        'organization_id', t.organization_id, 'org_name', o.name, 'role', s.role
      ) order by t.name)
      from public.staff_assignments s
      join public.teams t on t.id = s.team_id
      join public.organizations o on o.id = t.organization_id
      where s.person_id = v_person.id and s.status = 'active'
        and (s.valid_until is null or s.valid_until > now())
    ), '[]'::jsonb),
    'children_count', (
      select count(*) from public.guardian_relationships
      where guardian_person_id = v_person.id
        and status in ('verified','verification_required','pending')
    ),
    'pending_invitations', (
      select count(*) from public.staff_invitations
      where lower(email) = v_email and status = 'pending' and expires_at > now()
    ),
    'unread_notifications', (
      select count(*) from public.notifications
      where recipient_account_id = v_uid and read_at is null
    )
  );
end
$$;
