-- Restore bootstrap projections and enforce verified, auditable registration.

create or replace function public.is_active_account() returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.persons p
    join auth.users u on u.id = p.account_id
    where p.account_id = auth.uid()
      and p.registration_status = 'active'
      and p.onboarding_completed_at is not null
      and u.email_confirmed_at is not null
      and exists (
        select 1 from public.account_consents c
        where c.account_id = p.account_id
          and c.terms_version = '2026-12'
          and c.privacy_version = '2026-12'
      )
  )
$$;
revoke all on function public.is_active_account() from public, anon;
grant execute on function public.is_active_account() to authenticated, service_role;

create or replace function public.my_person_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.persons
  where account_id = auth.uid() and public.is_active_account()
$$;

create or replace function public.has_platform_role(_role text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_active_account() and exists (
    select 1 from public.role_assignments
    where account_id = auth.uid() and role = _role and status = 'active'
      and (valid_until is null or valid_until > now())
  )
$$;

create or replace function public._require_person() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null then
    raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501';
  end if;
  if not public.is_active_account() then
    raise exception 'Akun belum aktif atau tidak memiliki persetujuan yang berlaku.' using errcode = '42501';
  end if;
  select id into v from public.persons where account_id = auth.uid();
  if v is null then raise exception 'Profil akun belum siap. Muat ulang halaman.'; end if;
  return v;
end
$$;

do $$
declare v_table record;
begin
  for v_table in
    select tablename from pg_tables
    where schemaname = 'public' and rowsecurity
  loop
    execute format('drop policy if exists active_account_required on public.%I', v_table.tablename);
    execute format(
      'create policy active_account_required on public.%I as restrictive for all to authenticated using (public.is_active_account()) with check (public.is_active_account())',
      v_table.tablename
    );
  end loop;
end
$$;

drop policy if exists active_account_required on storage.objects;
create policy active_account_required on storage.objects as restrictive for all to authenticated
  using (public.is_active_account())
  with check (public.is_active_account());

create or replace function public.my_invitations() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_active_account() then coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id, 'role', i.role, 'organization_id', o.id, 'org_name', o.name,
    'org_type', o.org_type, 'team_name', t.name, 'expires_at', i.expires_at,
    'created_at', i.created_at
  ) order by i.created_at desc), '[]'::jsonb) else '[]'::jsonb end
  from public.staff_invitations i
  join public.organizations o on o.id = i.organization_id
  left join public.teams t on t.id = i.team_id
  where lower(i.email) = lower(auth.jwt() ->> 'email')
    and i.status = 'pending' and i.expires_at > now()
$$;

create index if not exists account_consents_lookup_idx
  on public.account_consents (account_id, terms_version, privacy_version);

update public.persons p
set
  registration_status = case
    when p.registration_status = 'suspended' then 'suspended'
    when u.email_confirmed_at is null then 'pending_email'
    when p.birth_date is null or p.onboarding_completed_at is null then 'pending_profile'
    when not exists (
      select 1 from public.account_consents c
      where c.account_id = p.account_id
        and c.terms_version = '2026-12'
        and c.privacy_version = '2026-12'
    ) then 'pending_consent'
    else 'active'
  end,
  email_verified_at = u.email_confirmed_at
from auth.users u
where p.account_id = u.id;

update public.persons p
set registration_status = 'pending_email', email_verified_at = null
where p.account_id is not null
  and not exists (select 1 from auth.users u where u.id = p.account_id)
  and p.registration_status <> 'suspended';

drop function public.complete_registration(text, date, text, text, text, text);

create function public.complete_registration(
  _full_name text,
  _birth_date date,
  _phone text,
  _regency text,
  _adult_declaration boolean,
  _terms_accepted boolean,
  _privacy_accepted boolean,
  _terms_version text,
  _privacy_version text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_person persons;
  v_email text;
  v_email_confirmed_at timestamptz;
  r record;
begin
  if v_uid is null then
    raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501';
  end if;

  select lower(coalesce(u.email, '')), u.email_confirmed_at
  into v_email, v_email_confirmed_at
  from auth.users u where u.id = v_uid;
  if not found or v_email = '' or v_email_confirmed_at is null then
    raise exception 'Verifikasi email wajib diselesaikan sebelum melanjutkan.' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(_full_name, ''))) < 2 then
    raise exception 'Nama lengkap minimal 2 karakter.';
  end if;
  if _birth_date is null or extract(year from age(current_date, _birth_date)) < 18 then
    raise exception 'Registrasi hanya untuk pengguna berusia 18 tahun ke atas.';
  end if;
  if _adult_declaration is distinct from true
     or _terms_accepted is distinct from true
     or _privacy_accepted is distinct from true then
    raise exception 'Pernyataan usia dan persetujuan wajib diterima.' using errcode = '42501';
  end if;
  if _terms_version is distinct from '2026-12'
     or _privacy_version is distinct from '2026-12' then
    raise exception 'Versi ketentuan atau privasi sudah tidak berlaku.' using errcode = '22023';
  end if;

  select * into v_person from public.persons where account_id = v_uid for update;
  if v_person.id is not null and v_person.registration_status = 'suspended' then
    raise exception 'Akun ditangguhkan.' using errcode = '42501';
  end if;

  if v_person.id is null then
    insert into public.persons (
      account_id, full_name, email, phone, birth_date, regency,
      is_minor, registration_status, email_verified_at, onboarding_completed_at, adult_verified_method
    ) values (
      v_uid, trim(_full_name), v_email, nullif(trim(coalesce(_phone, '')), ''), _birth_date,
      nullif(trim(coalesce(_regency, '')), ''), false, 'active', v_email_confirmed_at, now(), 'self_declaration'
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
        email_verified_at = v_email_confirmed_at,
        onboarding_completed_at = now(),
        adult_verified_method = 'self_declaration',
        updated_at = now()
    where id = v_person.id
    returning * into v_person;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    v_uid::text || ':2026-12:2026-12', 0
  ));
  insert into public.account_consents (
    account_id, person_id, terms_version, privacy_version, adult_declaration
  )
  select v_uid, v_person.id, '2026-12', '2026-12', true
  where not exists (
    select 1 from public.account_consents c
    where c.account_id = v_uid
      and c.terms_version = '2026-12'
      and c.privacy_version = '2026-12'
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
      'terms_version', '2026-12',
      'privacy_version', '2026-12',
      'adult_declaration', true
    )
  );

  return jsonb_build_object(
    'person_id', v_person.id,
    'registration_status', 'active',
    'onboarding_completed', true
  );
end
$$;

revoke all on function public.complete_registration(text, date, text, text, boolean, boolean, boolean, text, text)
  from public, anon;
grant execute on function public.complete_registration(text, date, text, text, boolean, boolean, boolean, text, text)
  to authenticated;

create or replace function public.bootstrap_me() returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_email_confirmed_at timestamptz;
  v_person persons;
  r record;
begin
  if v_uid is null then
    raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501';
  end if;

  select lower(coalesce(u.email, '')), u.email_confirmed_at
  into v_email, v_email_confirmed_at
  from auth.users u where u.id = v_uid;
  if not found or v_email = '' then
    raise exception 'Akun autentikasi tidak ditemukan.' using errcode = '42501';
  end if;

  select * into v_person from public.persons where account_id = v_uid for update;
  if v_person.id is null then
    insert into public.persons (
      account_id, full_name, email, is_minor, registration_status, email_verified_at
    ) values (
      v_uid,
      coalesce(nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''), split_part(v_email, '@', 1), 'Pengguna SFE'),
      v_email,
      false,
      case when v_email_confirmed_at is null then 'pending_email' else 'pending_profile' end,
      v_email_confirmed_at
    ) returning * into v_person;
    perform public._audit('akun.dibuat', 'person', v_person.id, null, null);
  end if;

  if v_person.registration_status = 'suspended' then
    raise exception 'Akun ditangguhkan.' using errcode = '42501';
  end if;

  update public.persons p
  set email = v_email,
      email_verified_at = v_email_confirmed_at,
      registration_status = case
        when v_email_confirmed_at is null then 'pending_email'
        when p.birth_date is null or p.onboarding_completed_at is null then 'pending_profile'
        when not exists (
          select 1 from public.account_consents c
          where c.account_id = v_uid
            and c.terms_version = '2026-12'
            and c.privacy_version = '2026-12'
        ) then 'pending_consent'
        else 'active'
      end,
      updated_at = now()
  where p.id = v_person.id
  returning * into v_person;

  if v_person.registration_status = 'active' then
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
      'regency', v_person.regency,
      'registration_status', v_person.registration_status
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

revoke all on function public.bootstrap_me() from public, anon;
grant execute on function public.bootstrap_me() to authenticated;
