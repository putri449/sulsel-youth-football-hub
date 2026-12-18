-- Hardening account lifecycle and password-recovery authorization.

create or replace function public.prevent_suspended_account_reactivation()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if old.registration_status = 'suspended'
     and new.registration_status = 'active' then
    raise exception 'Akun ditangguhkan dan tidak dapat diaktifkan ulang melalui registrasi.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_suspended_account_reactivation() from public, anon, authenticated;

drop trigger if exists prevent_suspended_account_reactivation on public.persons;
create trigger prevent_suspended_account_reactivation
before update of registration_status on public.persons
for each row
execute function public.prevent_suspended_account_reactivation();

update public.persons p
set
  registration_status = case
    when p.registration_status = 'suspended' then 'suspended'
    when u.email_confirmed_at is null then 'pending_email'
    when p.birth_date is null or p.onboarding_completed_at is null then 'pending_profile'
    else 'active'
  end,
  email_verified_at = case
    when u.email_confirmed_at is not null then coalesce(p.email_verified_at, u.email_confirmed_at)
    else p.email_verified_at
  end
from auth.users u
where p.account_id = u.id;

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

  if v_person.registration_status = 'suspended' then
    raise exception 'Akun ditangguhkan.' using errcode = '42501';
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
    'children_count', (select count(*) from public.player_profiles where guardian_person_id = v_person.id),
    'pending_invitations', (select count(*) from public.staff_invitations i where lower(i.email) = v_email and i.status = 'pending' and i.expires_at > now()),
    'unread_notifications', (select count(*) from public.notifications where account_id = v_uid and read_at is null)
  );
end;
$$;

revoke all on function public.bootstrap_me() from public, anon;
grant execute on function public.bootstrap_me() to authenticated;
