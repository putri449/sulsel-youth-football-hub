-- ============ SFE Foundation: checked write paths & field-allowlist projections ============

create function public._require_person() returns uuid language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501'; end if;
  select id into v from persons where account_id = auth.uid();
  if v is null then raise exception 'Profil akun belum siap. Muat ulang halaman.'; end if;
  return v;
end $$;

create function public._audit(_action text, _rtype text, _rid uuid, _org uuid, _subject uuid, _ctx jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_pid uuid; v_name text;
begin
  select id, full_name into v_pid, v_name from persons where account_id = auth.uid();
  insert into audit_logs (actor_account_id, actor_person_id, actor_name, action, resource_type, resource_id, organization_id, subject_person_id, context)
  values (auth.uid(), v_pid, v_name, _action, _rtype, _rid, _org, _subject, coalesce(_ctx, '{}'::jsonb));
end $$;

create function public._notify(_account uuid, _kind text, _title text, _body text, _link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _account is null then return; end if;
  insert into notifications (recipient_account_id, kind, title, body, link) values (_account, _kind, _title, _body, _link);
end $$;

create function public._notify_org_admins(_org uuid, _kind text, _title text, _body text, _link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (recipient_account_id, kind, title, body, link)
  select distinct p.account_id, _kind, _title, _body, _link
  from memberships m join persons p on p.id = m.person_id
  where m.organization_id = _org and m.role in ('OWN','OADM') and m.status = 'active' and p.account_id is not null
    and p.account_id is distinct from auth.uid();
end $$;

create function public._notify_role(_role text, _kind text, _title text, _body text, _link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (recipient_account_id, kind, title, body, link)
  select account_id, _kind, _title, _body, _link from role_assignments
  where role = _role and status = 'active' and account_id is distinct from auth.uid();
end $$;

create function public._notify_guardians(_player uuid, _kind text, _title text, _body text, _link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (recipient_account_id, kind, title, body, link)
  select distinct p.account_id, _kind, _title, _body, _link
  from guardian_relationships g join persons p on p.id = g.guardian_person_id
  where g.player_person_id = _player and g.status in ('verified','verification_required','pending')
    and p.account_id is not null and p.account_id is distinct from auth.uid();
end $$;

create function public._gen_football_id() returns text language plpgsql security definer set search_path = public as $$
declare a constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; r text; i int;
begin
  loop
    r := 'SFE-';
    for i in 1..8 loop r := r || substr(a, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from player_profiles where football_id = r);
  end loop;
  return r;
end $$;

create function public._age_on(_dob date, _on date) returns int language sql immutable as $$
  select extract(year from age(_on, _dob))::int
$$;

-- ---------- identity ----------
create function public.bootstrap_me() returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_email text := lower(auth.jwt() ->> 'email'); v_person persons; v_name text; r record;
begin
  if v_uid is null then raise exception 'Anda harus masuk terlebih dahulu.' using errcode = '42501'; end if;
  select * into v_person from persons where account_id = v_uid;
  if v_person.id is null then
    v_name := coalesce(nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''),
                       nullif(trim(auth.jwt() -> 'user_metadata' ->> 'name'), ''), split_part(v_email, '@', 1));
    if v_name is null or char_length(v_name) < 2 then v_name := 'Pengguna SFE'; end if;
    insert into persons (account_id, full_name, email) values (v_uid, left(v_name, 120), v_email) returning * into v_person;
    perform _audit('akun.dibuat', 'person', v_person.id, null, null);
  end if;
  for r in select * from platform_role_invites where lower(email) = v_email and status = 'pending' loop
    insert into role_assignments (account_id, role, granted_by_account, reason)
      values (v_uid, r.role, r.created_by_account, r.reason) on conflict do nothing;
    update platform_role_invites set status = 'claimed', claimed_at = now() where id = r.id;
    insert into audit_logs (actor_account_id, actor_name, action, resource_type, resource_id, context)
      values (r.created_by_account, 'Undangan peran', 'peran.diberikan', 'role_assignment', v_person.id, jsonb_build_object('role', r.role, 'via', 'undangan'));
    perform _notify(v_uid, 'peran', 'Peran baru aktif', 'Anda mendapat peran platform ' || r.role || '.', '/beranda');
  end loop;
  return jsonb_build_object(
    'person', jsonb_build_object('id', v_person.id, 'full_name', v_person.full_name, 'email', v_person.email,
      'phone', v_person.phone, 'birth_date', v_person.birth_date, 'regency', v_person.regency),
    'platform_roles', coalesce((select jsonb_agg(role order by role) from role_assignments
      where account_id = v_uid and status = 'active' and (valid_until is null or valid_until > now())), '[]'::jsonb),
    'memberships', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'organization_id', o.id, 'role', m.role,
        'org_name', o.name, 'org_type', o.org_type, 'org_status', o.status) order by o.name)
      from memberships m join organizations o on o.id = m.organization_id
      where m.person_id = v_person.id and m.status = 'active' and (m.valid_until is null or m.valid_until > now())), '[]'::jsonb),
    'team_assignments', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'team_id', t.id, 'team_name', t.name,
        'organization_id', t.organization_id, 'org_name', o.name, 'role', s.role) order by t.name)
      from staff_assignments s join teams t on t.id = s.team_id join organizations o on o.id = t.organization_id
      where s.person_id = v_person.id and s.status = 'active' and (s.valid_until is null or s.valid_until > now())), '[]'::jsonb),
    'children_count', (select count(*) from guardian_relationships where guardian_person_id = v_person.id
      and status in ('verified','verification_required','pending')),
    'pending_invitations', (select count(*) from staff_invitations where lower(email) = v_email and status = 'pending' and expires_at > now()),
    'unread_notifications', (select count(*) from notifications where recipient_account_id = v_uid and read_at is null)
  );
end $$;

create function public.update_my_profile(_full_name text, _phone text, _birth_date date, _regency text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person();
begin
  if char_length(trim(_full_name)) < 2 then raise exception 'Nama lengkap minimal 2 karakter.'; end if;
  if _birth_date is not null and _age_on(_birth_date, current_date) < 18 then
    raise exception 'Akun hanya untuk pengguna dewasa (18 tahun ke atas). Profil anak dibuat oleh orang tua/wali.';
  end if;
  update persons set full_name = trim(_full_name), phone = nullif(trim(_phone), ''), birth_date = _birth_date,
    regency = nullif(trim(_regency), ''), updated_at = now() where id = v_me;
  perform _audit('profil.diperbarui', 'person', v_me, null, null);
end $$;

-- ---------- guardian, player, consent ----------
create function public.create_child_profile(_full_name text, _birth_date date, _gender text, _regency text,
  _relation_type text, _position text, _dominant_foot text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_child uuid; v_fid text; r record; v_cr uuid;
begin
  if char_length(trim(_full_name)) < 2 then raise exception 'Nama anak minimal 2 karakter.'; end if;
  if _birth_date is null or _birth_date > current_date then raise exception 'Tanggal lahir tidak valid.'; end if;
  if _age_on(_birth_date, current_date) >= 18 then raise exception 'Profil pemain anak hanya untuk usia di bawah 18 tahun.'; end if;
  if _age_on(_birth_date, current_date) < 4 then raise exception 'Usia minimal pemain adalah 4 tahun.'; end if;
  if exists (select 1 from persons p join guardian_relationships g on g.player_person_id = p.id
             where g.guardian_person_id = v_me and lower(p.full_name) = lower(trim(_full_name)) and p.birth_date = _birth_date
               and g.status not in ('rejected','revoked')) then
    raise exception 'Profil anak dengan nama dan tanggal lahir yang sama sudah Anda buat.';
  end if;
  insert into persons (full_name, birth_date, gender, regency, is_minor, created_by_account)
    values (trim(_full_name), _birth_date, _gender, nullif(trim(_regency), ''), true, auth.uid()) returning id into v_child;
  v_fid := _gen_football_id();
  insert into player_profiles (person_id, football_id, position, dominant_foot)
    values (v_child, v_fid, nullif(_position, ''), nullif(_dominant_foot, ''));
  insert into guardian_relationships (guardian_person_id, player_person_id, relation_type, status, is_creator)
    values (v_me, v_child, _relation_type, 'verification_required', true);
  for r in select * from consent_purposes loop
    insert into consent_records (player_person_id, purpose_code, status, notice_version)
      values (v_child, r.code, 'pending', r.notice_version) returning id into v_cr;
    insert into consent_history (consent_record_id, player_person_id, purpose_code, from_status, to_status, notice_version, actor_person_id, actor_authority)
      values (v_cr, v_child, r.code, 'not_requested', 'pending', r.notice_version, v_me, 'sistem');
  end loop;
  perform _audit('pemain.profil_dibuat', 'player_profile', v_child, null, v_child, jsonb_build_object('football_id', v_fid));
  return v_child;
end $$;

create function public.update_child_football_profile(_player uuid, _position text, _dominant_foot text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person();
begin
  if _player not in (select my_child_ids()) then raise exception 'Anda tidak berwenang atas profil ini.' using errcode = '42501'; end if;
  update player_profiles set position = nullif(_position, ''), dominant_foot = nullif(_dominant_foot, ''), updated_at = now() where person_id = _player;
  perform _audit('pemain.profil_diperbarui', 'player_profile', _player, null, _player);
end $$;

create function public.set_consent(_player uuid, _purpose text, _grant boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_rel guardian_relationships; v_cr consent_records; v_new text; v_p consent_purposes; r record;
begin
  select * into v_rel from guardian_relationships where guardian_person_id = v_me and player_person_id = _player
    and (status = 'verified' or (is_creator and status in ('pending','verification_required')));
  if v_rel.id is null then raise exception 'Hanya wali yang sah dapat mengatur persetujuan anak ini.' using errcode = '42501'; end if;
  select * into v_p from consent_purposes where code = _purpose;
  if v_p.code is null then raise exception 'Tujuan persetujuan tidak dikenal.'; end if;
  select * into v_cr from consent_records where player_person_id = _player and purpose_code = _purpose for update;
  if _grant then v_new := 'granted';
  elsif v_cr.status = 'granted' then v_new := 'withdrawn';
  else v_new := 'denied'; end if;
  if v_cr.id is null then
    insert into consent_records (player_person_id, purpose_code, status, notice_version, decided_by_person, decided_at)
      values (_player, _purpose, v_new, v_p.notice_version, v_me, now()) returning * into v_cr;
    insert into consent_history (consent_record_id, player_person_id, purpose_code, from_status, to_status, notice_version, actor_person_id, actor_authority)
      values (v_cr.id, _player, _purpose, 'not_requested', v_new, v_p.notice_version, v_me,
        case when v_rel.status = 'verified' then 'wali_terverifikasi' else 'wali_pembuat_profil' end);
  else
    if v_cr.status = v_new then return; end if;
    update consent_records set status = v_new, notice_version = v_p.notice_version, decided_by_person = v_me, decided_at = now() where id = v_cr.id;
    insert into consent_history (consent_record_id, player_person_id, purpose_code, from_status, to_status, notice_version, actor_person_id, actor_authority)
      values (v_cr.id, _player, _purpose, v_cr.status, v_new, v_p.notice_version, v_me,
        case when v_rel.status = 'verified' then 'wali_terverifikasi' else 'wali_pembuat_profil' end);
  end if;
  perform _audit('consent.' || v_new, 'consent_record', v_cr.id, null, _player, jsonb_build_object('purpose', _purpose, 'notice_version', v_p.notice_version));
  -- penarikan persetujuan keanggotaan menghentikan pemrosesan yang bergantung padanya
  if _purpose = 'keanggotaan' and v_new in ('withdrawn','denied') then
    for r in select * from affiliations where player_person_id = _player and status = 'active' loop
      update roster_entries set status = 'ended', valid_until = now(), end_reason = 'Persetujuan keanggotaan ditarik wali'
        where player_person_id = _player and organization_id = r.organization_id and status = 'active';
      update affiliations set status = 'suspended', review_note = 'Persetujuan keanggotaan ditarik wali', updated_at = now() where id = r.id;
      perform _audit('afiliasi.ditangguhkan', 'affiliation', r.id, r.organization_id, _player, jsonb_build_object('alasan', 'consent ditarik'));
      perform _notify_org_admins(r.organization_id, 'consent', 'Persetujuan keanggotaan ditarik',
        'Wali menarik persetujuan keanggotaan seorang pemain. Pemain dikeluarkan dari roster dan afiliasinya ditangguhkan.', '/organisasi/' || r.organization_id);
    end loop;
    update affiliations set status = 'rejected', review_note = 'Persetujuan keanggotaan ditarik wali', updated_at = now()
      where player_person_id = _player and status in ('requested','pending_review');
  end if;
end $$;

create function public.request_affiliation(_player uuid, _org uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_org organizations; v_id uuid;
begin
  if _player not in (select my_child_ids()) then raise exception 'Anda tidak berwenang atas profil ini.' using errcode = '42501'; end if;
  select * into v_org from organizations where id = _org;
  if v_org.id is null or v_org.status <> 'verified' or v_org.org_type not in ('klub','ssb','akademi') then
    raise exception 'Organisasi belum terverifikasi atau tidak menerima pemain.';
  end if;
  if not exists (select 1 from consent_records where player_person_id = _player and purpose_code = 'keanggotaan' and status = 'granted') then
    raise exception 'Berikan dulu persetujuan "Keanggotaan & roster" untuk anak ini.';
  end if;
  if exists (select 1 from affiliations where player_person_id = _player and organization_id = _org and status in ('requested','pending_review','active')) then
    raise exception 'Anak ini sudah punya pengajuan atau afiliasi aktif di organisasi tersebut.';
  end if;
  insert into affiliations (player_person_id, organization_id, status, requested_by_person)
    values (_player, _org, 'pending_review', v_me) returning id into v_id;
  perform _audit('afiliasi.diajukan', 'affiliation', v_id, _org, _player);
  perform _notify_org_admins(_org, 'afiliasi', 'Pengajuan pemain baru', 'Seorang wali mengajukan anaknya bergabung dengan ' || v_org.name || '.', '/organisasi/' || _org);
  return v_id;
end $$;

create function public.review_affiliation(_id uuid, _approve boolean, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_a affiliations; v_org organizations;
begin
  select * into v_a from affiliations where id = _id for update;
  if v_a.id is null or not is_org_admin(v_a.organization_id) then raise exception 'Pengajuan tidak ditemukan.' using errcode = '42501'; end if;
  if v_a.status not in ('requested','pending_review') then raise exception 'Pengajuan ini sudah diproses.'; end if;
  select * into v_org from organizations where id = v_a.organization_id;
  if v_org.status <> 'verified' then raise exception 'Organisasi tidak dalam status terverifikasi.'; end if;
  if _approve then
    if not exists (select 1 from consent_records where player_person_id = v_a.player_person_id and purpose_code = 'keanggotaan' and status = 'granted') then
      raise exception 'Persetujuan keanggotaan dari wali tidak aktif.';
    end if;
    update affiliations set status = 'active', reviewed_by_person = v_me, review_note = nullif(trim(_note), ''), started_at = now(), updated_at = now() where id = _id;
    perform _audit('afiliasi.disetujui', 'affiliation', _id, v_a.organization_id, v_a.player_person_id);
    perform _notify_guardians(v_a.player_person_id, 'afiliasi', 'Pengajuan diterima', v_org.name || ' menerima pengajuan anak Anda.', '/anak/' || v_a.player_person_id);
  else
    if coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasan penolakan.'; end if;
    update affiliations set status = 'rejected', reviewed_by_person = v_me, review_note = trim(_note), updated_at = now() where id = _id;
    perform _audit('afiliasi.ditolak', 'affiliation', _id, v_a.organization_id, v_a.player_person_id);
    perform _notify_guardians(v_a.player_person_id, 'afiliasi', 'Pengajuan ditolak', v_org.name || ' menolak pengajuan: ' || trim(_note), '/anak/' || v_a.player_person_id);
  end if;
end $$;

create function public.end_affiliation(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_a affiliations; v_by_guardian boolean;
begin
  select * into v_a from affiliations where id = _id for update;
  if v_a.id is null then raise exception 'Afiliasi tidak ditemukan.' using errcode = '42501'; end if;
  v_by_guardian := v_a.player_person_id in (select my_child_ids());
  if not v_by_guardian and not is_org_admin(v_a.organization_id) then raise exception 'Afiliasi tidak ditemukan.' using errcode = '42501'; end if;
  if v_a.status not in ('active','suspended','requested','pending_review') then raise exception 'Afiliasi ini sudah berakhir.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasannya.'; end if;
  update roster_entries set status = 'ended', valid_until = now(), end_reason = 'Afiliasi diakhiri'
    where player_person_id = v_a.player_person_id and organization_id = v_a.organization_id and status = 'active';
  update affiliations set status = 'ended', ended_at = now(), end_reason = trim(_reason), updated_at = now() where id = _id;
  perform _audit('afiliasi.diakhiri', 'affiliation', _id, v_a.organization_id, v_a.player_person_id, jsonb_build_object('oleh', case when v_by_guardian then 'wali' else 'organisasi' end));
  if v_by_guardian then
    perform _notify_org_admins(v_a.organization_id, 'afiliasi', 'Afiliasi pemain diakhiri wali', trim(_reason), '/organisasi/' || v_a.organization_id);
  else
    perform _notify_guardians(v_a.player_person_id, 'afiliasi', 'Afiliasi anak diakhiri organisasi', trim(_reason), '/anak/' || v_a.player_person_id);
  end if;
end $$;

-- ---------- organizations ----------
create function public.create_organization(_name text, _org_type text, _regency text, _address text, _phone text, _email text, _description text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_id uuid;
begin
  if char_length(trim(_name)) < 3 then raise exception 'Nama organisasi minimal 3 karakter.'; end if;
  if coalesce(trim(_regency), '') = '' then raise exception 'Pilih kabupaten/kota.'; end if;
  insert into organizations (name, org_type, regency, address, contact_phone, contact_email, description, created_by_person)
    values (trim(_name), _org_type, trim(_regency), nullif(trim(_address), ''), nullif(trim(_phone), ''), nullif(trim(_email), ''), nullif(trim(_description), ''), v_me)
    returning id into v_id;
  insert into memberships (organization_id, person_id, role) values (v_id, v_me, 'OWN');
  insert into organization_reviews (organization_id, from_status, to_status, actor_person_id, note) values (v_id, null, 'draft', v_me, 'Pengajuan dibuat');
  perform _audit('organisasi.dibuat', 'organization', v_id, v_id, null);
  return v_id;
end $$;

create function public.update_organization(_id uuid, _name text, _org_type text, _regency text, _address text, _phone text, _email text, _description text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_o organizations;
begin
  select * into v_o from organizations where id = _id for update;
  if v_o.id is null or not is_org_admin(_id) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status in ('draft','rejected') then
    update organizations set name = trim(_name), org_type = _org_type, regency = trim(_regency), address = nullif(trim(_address), ''),
      contact_phone = nullif(trim(_phone), ''), contact_email = nullif(trim(_email), ''), description = nullif(trim(_description), ''), updated_at = now() where id = _id;
  elsif v_o.status = 'verified' then
    -- nama, tipe, dan wilayah organisasi terverifikasi hanya berubah lewat alur koreksi
    update organizations set address = nullif(trim(_address), ''), contact_phone = nullif(trim(_phone), ''),
      contact_email = nullif(trim(_email), ''), description = nullif(trim(_description), ''), updated_at = now() where id = _id;
  else
    raise exception 'Data organisasi tidak dapat diubah saat sedang ditinjau atau ditangguhkan.';
  end if;
  perform _audit('organisasi.diperbarui', 'organization', _id, _id, null);
end $$;

create function public.submit_organization(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_o organizations;
begin
  select * into v_o from organizations where id = _id for update;
  if v_o.id is null or not is_org_admin(_id) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status not in ('draft','rejected') then raise exception 'Pengajuan sudah dikirim.'; end if;
  if not exists (select 1 from documents where subject_type = 'organization' and subject_id = _id and status <> 'rejected') then
    raise exception 'Unggah minimal satu dokumen pendukung sebelum mengirim pengajuan.';
  end if;
  update organizations set status = 'submitted', submitted_at = now(), status_note = null, updated_at = now() where id = _id;
  update documents set status = 'under_review' where subject_type = 'organization' and subject_id = _id and status = 'uploaded';
  insert into organization_reviews (organization_id, from_status, to_status, actor_person_id, note) values (_id, v_o.status, 'submitted', v_me, 'Pengajuan dikirim');
  perform _audit('organisasi.diajukan', 'organization', _id, _id, null);
  perform _notify_role('VER', 'verifikasi', 'Pengajuan organisasi baru', v_o.name || ' menunggu verifikasi.', '/verifikasi');
end $$;

create function public.review_organization(_id uuid, _action text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_o organizations; v_new text;
begin
  if not has_platform_role('VER') then raise exception 'Hanya Verifier SFE yang dapat meninjau organisasi.' using errcode = '42501'; end if;
  select * into v_o from organizations where id = _id for update;
  if v_o.id is null then raise exception 'Organisasi tidak ditemukan.'; end if;
  if exists (select 1 from memberships where organization_id = _id and person_id = v_me and status = 'active') then
    raise exception 'Pemisahan tugas: Anda anggota organisasi ini sehingga tidak boleh meninjaunya.';
  end if;
  if _action = 'start_review' and v_o.status = 'submitted' then v_new := 'under_review';
  elsif _action = 'verify' and v_o.status in ('submitted','under_review') then v_new := 'verified';
  elsif _action = 'reject' and v_o.status in ('submitted','under_review') then v_new := 'rejected';
  elsif _action = 'suspend' and v_o.status = 'verified' then v_new := 'suspended';
  elsif _action = 'reinstate' and v_o.status = 'suspended' then v_new := 'verified';
  else raise exception 'Perubahan status tidak diizinkan dari status saat ini.'; end if;
  if v_new in ('rejected','suspended') and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasannya.'; end if;
  update organizations set status = v_new, status_note = nullif(trim(_note), ''),
    verified_at = case when v_new = 'verified' then coalesce(verified_at, now()) else verified_at end, updated_at = now() where id = _id;
  insert into organization_reviews (organization_id, from_status, to_status, actor_person_id, note) values (_id, v_o.status, v_new, v_me, nullif(trim(_note), ''));
  perform _audit('organisasi.status_' || v_new, 'organization', _id, _id, null, jsonb_build_object('dari', v_o.status));
  perform _notify_org_admins(_id, 'verifikasi', 'Status organisasi: ' ||
    case v_new when 'under_review' then 'sedang ditinjau' when 'verified' then 'terverifikasi' when 'rejected' then 'ditolak' else 'ditangguhkan' end,
    coalesce(nullif(trim(_note), ''), v_o.name), '/organisasi/' || _id);
end $$;

create function public.invite_staff(_org uuid, _email text, _role text, _team uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_o organizations; v_id uuid; v_email text := lower(trim(_email)); v_target uuid;
begin
  select * into v_o from organizations where id = _org;
  if v_o.id is null or not is_org_admin(_org) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status <> 'verified' then raise exception 'Undangan staf hanya tersedia setelah organisasi terverifikasi.'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Alamat email tidak valid.'; end if;
  if _role not in ('OADM','COA','TST') then raise exception 'Peran tidak valid.'; end if;
  if _role = 'OADM' and not exists (select 1 from memberships where organization_id = _org and person_id = v_me and role = 'OWN' and status = 'active') then
    raise exception 'Hanya pemilik organisasi yang dapat mengundang admin.';
  end if;
  if _team is not null and (_role = 'OADM' or not exists (select 1 from teams where id = _team and organization_id = _org and status = 'active')) then
    raise exception 'Tim tidak valid untuk undangan ini.';
  end if;
  if exists (select 1 from staff_invitations where organization_id = _org and lower(email) = v_email and role = _role and status = 'pending' and expires_at > now()) then
    raise exception 'Undangan untuk email dan peran ini masih menunggu jawaban.';
  end if;
  insert into staff_invitations (organization_id, email, role, team_id, invited_by_person) values (_org, v_email, _role, _team, v_me) returning id into v_id;
  perform _audit('anggota.diundang', 'staff_invitation', v_id, _org, null, jsonb_build_object('role', _role));
  select account_id into v_target from persons where lower(email) = v_email and account_id is not null limit 1;
  perform _notify(v_target, 'undangan', 'Undangan bergabung', v_o.name || ' mengundang Anda sebagai ' ||
    case _role when 'OADM' then 'admin organisasi' when 'COA' then 'pelatih' else 'staf tim' end || '.', '/organisasi');
  return v_id;
end $$;

create function public.revoke_invitation(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_i staff_invitations;
begin
  perform _require_person();
  select * into v_i from staff_invitations where id = _id for update;
  if v_i.id is null or not is_org_admin(v_i.organization_id) then raise exception 'Undangan tidak ditemukan.' using errcode = '42501'; end if;
  if v_i.status <> 'pending' then raise exception 'Undangan sudah dijawab.'; end if;
  update staff_invitations set status = 'revoked', responded_at = now() where id = _id;
  perform _audit('anggota.undangan_dicabut', 'staff_invitation', _id, v_i.organization_id, null);
end $$;

create function public.my_invitations() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'role', i.role, 'organization_id', o.id, 'org_name', o.name,
    'org_type', o.org_type, 'team_name', t.name, 'expires_at', i.expires_at, 'created_at', i.created_at) order by i.created_at desc), '[]'::jsonb)
  from staff_invitations i join organizations o on o.id = i.organization_id left join teams t on t.id = i.team_id
  where lower(i.email) = lower(auth.jwt() ->> 'email') and i.status = 'pending' and i.expires_at > now()
$$;

create function public.respond_invitation(_id uuid, _accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_i staff_invitations; v_o organizations;
begin
  select * into v_i from staff_invitations where id = _id for update;
  if v_i.id is null or lower(v_i.email) <> lower(auth.jwt() ->> 'email') then raise exception 'Undangan tidak ditemukan.' using errcode = '42501'; end if;
  if v_i.status <> 'pending' or v_i.expires_at <= now() then raise exception 'Undangan sudah tidak berlaku.'; end if;
  select * into v_o from organizations where id = v_i.organization_id;
  if not _accept then
    update staff_invitations set status = 'declined', responded_at = now() where id = _id;
    perform _audit('anggota.undangan_ditolak', 'staff_invitation', _id, v_i.organization_id, null);
    perform _notify_org_admins(v_i.organization_id, 'undangan', 'Undangan ditolak', v_i.email || ' menolak undangan.', '/organisasi/' || v_i.organization_id);
    return;
  end if;
  if v_o.status <> 'verified' then raise exception 'Organisasi sedang tidak aktif.'; end if;
  insert into memberships (organization_id, person_id, role, invited_by_person) values (v_i.organization_id, v_me, v_i.role, v_i.invited_by_person) on conflict do nothing;
  if v_i.team_id is not null and v_i.role in ('COA','TST') then
    insert into staff_assignments (team_id, organization_id, person_id, role) values (v_i.team_id, v_i.organization_id, v_me, v_i.role) on conflict do nothing;
  end if;
  if v_i.role = 'COA' then insert into coach_profiles (person_id) values (v_me) on conflict do nothing; end if;
  update staff_invitations set status = 'accepted', responded_at = now() where id = _id;
  perform _audit('anggota.bergabung', 'membership', _id, v_i.organization_id, null, jsonb_build_object('role', v_i.role));
  perform _notify_org_admins(v_i.organization_id, 'undangan', 'Undangan diterima', v_i.email || ' bergabung sebagai ' || v_i.role || '.', '/organisasi/' || v_i.organization_id);
end $$;

create function public.end_membership(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_m memberships; v_self boolean; v_acc uuid;
begin
  select * into v_m from memberships where id = _id for update;
  if v_m.id is null then raise exception 'Keanggotaan tidak ditemukan.' using errcode = '42501'; end if;
  v_self := v_m.person_id = v_me;
  if not v_self and not is_org_admin(v_m.organization_id) then raise exception 'Keanggotaan tidak ditemukan.' using errcode = '42501'; end if;
  if v_m.status <> 'active' then raise exception 'Keanggotaan sudah berakhir.'; end if;
  if v_m.role = 'OWN' then
    if (select count(*) from memberships where organization_id = v_m.organization_id and role = 'OWN' and status = 'active') <= 1 then
      raise exception 'Organisasi harus memiliki minimal satu pemilik.';
    end if;
  end if;
  if v_m.role in ('OWN','OADM') and not v_self and not exists (select 1 from memberships where organization_id = v_m.organization_id and person_id = v_me and role = 'OWN' and status = 'active') then
    raise exception 'Hanya pemilik organisasi yang dapat mencabut admin.';
  end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasannya.'; end if;
  update memberships set status = 'ended', ended_at = now(), valid_until = now(), end_reason = trim(_reason) where id = _id;
  if v_m.role in ('COA','TST') then
    update staff_assignments set status = 'ended', ended_at = now(), valid_until = now()
      where person_id = v_m.person_id and organization_id = v_m.organization_id and role = v_m.role and status = 'active';
  end if;
  perform _audit('anggota.dicabut', 'membership', _id, v_m.organization_id, null, jsonb_build_object('role', v_m.role, 'alasan', trim(_reason)));
  if not v_self then
    select account_id into v_acc from persons where id = v_m.person_id;
    perform _notify(v_acc, 'anggota', 'Keanggotaan diakhiri', 'Peran ' || v_m.role || ' Anda di sebuah organisasi telah diakhiri.', '/organisasi');
  end if;
end $$;

-- ---------- teams, staff, roster ----------
create function public.create_team(_org uuid, _name text, _age_group uuid, _season int)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_o organizations; v_id uuid;
begin
  perform _require_person();
  select * into v_o from organizations where id = _org;
  if v_o.id is null or not is_org_admin(_org) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
  if v_o.status <> 'verified' then raise exception 'Tim hanya dapat dibuat setelah organisasi terverifikasi.'; end if;
  if char_length(trim(_name)) < 2 then raise exception 'Nama tim minimal 2 karakter.'; end if;
  insert into teams (organization_id, name, age_group_id, season_year) values (_org, trim(_name), _age_group, _season) returning id into v_id;
  perform _audit('tim.dibuat', 'team', v_id, _org, null);
  return v_id;
end $$;

create function public.archive_team(_team uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_t teams;
begin
  perform _require_person();
  select * into v_t from teams where id = _team for update;
  if v_t.id is null or not is_org_admin(v_t.organization_id) then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
  update roster_entries set status = 'ended', valid_until = now(), end_reason = 'Tim diarsipkan' where team_id = _team and status = 'active';
  update staff_assignments set status = 'ended', ended_at = now(), valid_until = now() where team_id = _team and status = 'active';
  update teams set status = 'archived', updated_at = now() where id = _team;
  perform _audit('tim.diarsipkan', 'team', _team, v_t.organization_id, null);
end $$;

create function public.assign_staff(_team uuid, _person uuid, _role text)
returns void language plpgsql security definer set search_path = public as $$
declare v_t teams; v_acc uuid;
begin
  perform _require_person();
  select * into v_t from teams where id = _team;
  if v_t.id is null or not is_org_admin(v_t.organization_id) then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
  if v_t.status <> 'active' then raise exception 'Tim sudah diarsipkan.'; end if;
  if not exists (select 1 from memberships where organization_id = v_t.organization_id and person_id = _person and role = _role and status = 'active') then
    raise exception 'Orang ini belum menjadi pelatih/staf aktif di organisasi.';
  end if;
  if exists (select 1 from staff_assignments where team_id = _team and person_id = _person and role = _role and status = 'active') then
    raise exception 'Sudah ditugaskan di tim ini.';
  end if;
  insert into staff_assignments (team_id, organization_id, person_id, role) values (_team, v_t.organization_id, _person, _role);
  perform _audit('penugasan.dibuat', 'staff_assignment', _team, v_t.organization_id, null, jsonb_build_object('role', _role));
  select account_id into v_acc from persons where id = _person;
  perform _notify(v_acc, 'penugasan', 'Penugasan tim baru', 'Anda ditugaskan ke tim ' || v_t.name || '.', '/tim/' || _team);
end $$;

create function public.end_staff_assignment(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_s staff_assignments;
begin
  perform _require_person();
  select * into v_s from staff_assignments where id = _id for update;
  if v_s.id is null or not is_org_admin(v_s.organization_id) then raise exception 'Penugasan tidak ditemukan.' using errcode = '42501'; end if;
  update staff_assignments set status = 'ended', ended_at = now(), valid_until = now() where id = _id and status = 'active';
  perform _audit('penugasan.diakhiri', 'staff_assignment', _id, v_s.organization_id, null);
end $$;

create function public.add_to_roster(_team uuid, _player uuid, _jersey int)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_t teams; v_ag age_groups; v_p persons; v_id uuid; v_age int;
begin
  select * into v_t from teams where id = _team;
  if v_t.id is null or not is_org_admin(v_t.organization_id) then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
  if v_t.status <> 'active' then raise exception 'Tim sudah diarsipkan.'; end if;
  if not exists (select 1 from affiliations where player_person_id = _player and organization_id = v_t.organization_id and status = 'active') then
    raise exception 'Pemain belum berafiliasi aktif dengan organisasi ini.';
  end if;
  if not exists (select 1 from guardian_relationships where player_person_id = _player and status = 'verified') then
    raise exception 'Hubungan wali pemain ini belum diverifikasi SFE. Minta wali mengunggah bukti hubungan.';
  end if;
  if not exists (select 1 from consent_records where player_person_id = _player and purpose_code = 'keanggotaan' and status = 'granted') then
    raise exception 'Persetujuan keanggotaan dari wali tidak aktif.';
  end if;
  select * into v_p from persons where id = _player;
  select * into v_ag from age_groups where id = v_t.age_group_id;
  v_age := v_t.season_year - extract(year from v_p.birth_date)::int;
  if v_age > v_ag.max_age then
    raise exception 'Usia pemain (% tahun pada musim %) melebihi batas % .', v_age, v_t.season_year, v_ag.code;
  end if;
  if exists (select 1 from roster_entries where team_id = _team and player_person_id = _player and status = 'active') then
    raise exception 'Pemain sudah ada di roster tim ini.';
  end if;
  if _jersey is not null and exists (select 1 from roster_entries where team_id = _team and jersey_number = _jersey and status = 'active') then
    raise exception 'Nomor punggung % sudah dipakai di tim ini.', _jersey;
  end if;
  insert into roster_entries (team_id, organization_id, player_person_id, jersey_number, added_by_person)
    values (_team, v_t.organization_id, _player, _jersey, v_me) returning id into v_id;
  perform _audit('roster.ditambahkan', 'roster_entry', v_id, v_t.organization_id, _player, jsonb_build_object('tim', v_t.name));
  perform _notify_guardians(_player, 'roster', 'Masuk roster tim', 'Anak Anda masuk roster tim ' || v_t.name || '.', '/anak/' || _player);
  return v_id;
end $$;

create function public.remove_from_roster(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_r roster_entries; v_t teams;
begin
  perform _require_person();
  select * into v_r from roster_entries where id = _id for update;
  if v_r.id is null or not is_org_admin(v_r.organization_id) then raise exception 'Data roster tidak ditemukan.' using errcode = '42501'; end if;
  if v_r.status <> 'active' then raise exception 'Pemain sudah tidak di roster.'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasannya.'; end if;
  select * into v_t from teams where id = v_r.team_id;
  update roster_entries set status = 'ended', valid_until = now(), end_reason = trim(_reason) where id = _id;
  perform _audit('roster.dikeluarkan', 'roster_entry', _id, v_r.organization_id, v_r.player_person_id, jsonb_build_object('tim', v_t.name));
  perform _notify_guardians(v_r.player_person_id, 'roster', 'Keluar dari roster', 'Anak Anda dikeluarkan dari roster tim ' || v_t.name || ': ' || trim(_reason), '/anak/' || v_r.player_person_id);
end $$;

-- ---------- projections (field allowlist) ----------
create function public.org_players(_org uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_org_admin(_org) then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'affiliation_id', a.id, 'status', a.status, 'player_person_id', p.id, 'full_name', p.full_name,
      'football_id', pp.football_id, 'birth_year', extract(year from p.birth_date)::int, 'gender', p.gender, 'position', pp.position,
      'guardian_name', (select g2.full_name from guardian_relationships g join persons g2 on g2.id = g.guardian_person_id
                        where g.player_person_id = p.id and g.guardian_person_id = a.requested_by_person limit 1),
      'guardian_verified', exists (select 1 from guardian_relationships g where g.player_person_id = p.id and g.status = 'verified'),
      'consent_membership', exists (select 1 from consent_records c where c.player_person_id = p.id and c.purpose_code = 'keanggotaan' and c.status = 'granted'),
      'review_note', a.review_note, 'end_reason', a.end_reason, 'created_at', a.created_at, 'started_at', a.started_at, 'ended_at', a.ended_at,
      'teams', coalesce((select jsonb_agg(jsonb_build_object('roster_id', r.id, 'team_id', t.id, 'team_name', t.name, 'jersey_number', r.jersey_number))
                from roster_entries r join teams t on t.id = r.team_id
                where r.player_person_id = p.id and r.organization_id = _org and r.status = 'active'), '[]'::jsonb)
    ) order by a.created_at desc)
    from affiliations a join persons p on p.id = a.player_person_id join player_profiles pp on pp.person_id = p.id
    where a.organization_id = _org), '[]'::jsonb);
end $$;

create function public.org_members(_org uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_org_admin(_org) then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'membership_id', m.id, 'person_id', p.id, 'full_name', p.full_name, 'email', p.email, 'role', m.role, 'status', m.status,
      'valid_from', m.valid_from, 'ended_at', m.ended_at, 'end_reason', m.end_reason,
      'teams', coalesce((select jsonb_agg(jsonb_build_object('assignment_id', s.id, 'team_id', t.id, 'team_name', t.name))
                from staff_assignments s join teams t on t.id = s.team_id
                where s.person_id = p.id and s.organization_id = _org and s.role = m.role and s.status = 'active'), '[]'::jsonb)
    ) order by (m.status = 'active') desc, m.role, p.full_name)
    from memberships m join persons p on p.id = m.person_id where m.organization_id = _org), '[]'::jsonb);
end $$;

create function public.team_detail(_team uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_t teams; v_admin boolean; v_staff boolean;
begin
  perform _require_person();
  select * into v_t from teams where id = _team;
  if v_t.id is null then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
  v_admin := is_org_admin(v_t.organization_id);
  v_staff := _team in (select my_team_ids());
  if not v_admin and not v_staff then raise exception 'Tim tidak ditemukan.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'team', jsonb_build_object('id', v_t.id, 'name', v_t.name, 'season_year', v_t.season_year, 'status', v_t.status, 'organization_id', v_t.organization_id,
      'org_name', (select name from organizations where id = v_t.organization_id),
      'age_group', (select code from age_groups where id = v_t.age_group_id),
      'max_age', (select max_age from age_groups where id = v_t.age_group_id)),
    'can_manage', v_admin,
    'roster', coalesce((select jsonb_agg(jsonb_build_object('roster_id', r.id, 'player_person_id', p.id, 'full_name', p.full_name,
        'football_id', pp.football_id, 'birth_year', extract(year from p.birth_date)::int, 'position', pp.position,
        'jersey_number', r.jersey_number, 'since', r.valid_from) order by r.jersey_number nulls last, p.full_name)
      from roster_entries r join persons p on p.id = r.player_person_id join player_profiles pp on pp.person_id = p.id
      where r.team_id = _team and r.status = 'active'), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('assignment_id', s.id, 'person_id', p.id, 'full_name', p.full_name, 'role', s.role, 'since', s.valid_from) order by s.role, p.full_name)
      from staff_assignments s join persons p on p.id = s.person_id where s.team_id = _team and s.status = 'active'), '[]'::jsonb),
    'eligible_players', case when v_admin then coalesce((select jsonb_agg(jsonb_build_object('player_person_id', p.id, 'full_name', p.full_name,
        'football_id', pp.football_id, 'birth_year', extract(year from p.birth_date)::int,
        'guardian_verified', exists (select 1 from guardian_relationships g where g.player_person_id = p.id and g.status = 'verified'),
        'consent_membership', exists (select 1 from consent_records c where c.player_person_id = p.id and c.purpose_code = 'keanggotaan' and c.status = 'granted')) order by p.full_name)
      from affiliations a join persons p on p.id = a.player_person_id join player_profiles pp on pp.person_id = p.id
      where a.organization_id = v_t.organization_id and a.status = 'active'
        and not exists (select 1 from roster_entries r where r.team_id = _team and r.player_person_id = p.id and r.status = 'active')), '[]'::jsonb) else '[]'::jsonb end,
    'available_staff', case when v_admin then coalesce((select jsonb_agg(jsonb_build_object('person_id', p.id, 'full_name', p.full_name, 'role', m.role) order by p.full_name)
      from memberships m join persons p on p.id = m.person_id
      where m.organization_id = v_t.organization_id and m.role in ('COA','TST') and m.status = 'active'
        and not exists (select 1 from staff_assignments s where s.team_id = _team and s.person_id = p.id and s.role = m.role and s.status = 'active')), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- ---------- coach profile & documents ----------
create function public.upsert_coach_profile(_bio text, _years int, _specialization text, _claimed_license text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person();
begin
  insert into coach_profiles (person_id, bio, experience_years, specialization, claimed_license)
    values (v_me, nullif(trim(_bio), ''), _years, nullif(trim(_specialization), ''), nullif(trim(_claimed_license), ''))
  on conflict (person_id) do update set bio = excluded.bio, experience_years = excluded.experience_years,
    specialization = excluded.specialization, claimed_license = excluded.claimed_license, updated_at = now();
  perform _audit('pelatih.profil_diperbarui', 'coach_profile', v_me, null, null);
end $$;

create function public.register_document(_subject_type text, _subject_id uuid, _doc_type text, _title text, _storage_path text,
  _mime text, _size bigint, _issuer text, _issued_on date, _expires_on date)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_id uuid; v_org uuid; v_status text := 'under_review'; v_o organizations;
begin
  if split_part(_storage_path, '/', 1) <> auth.uid()::text then raise exception 'Lokasi berkas tidak valid.' using errcode = '42501'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'documents' and name = _storage_path) then raise exception 'Berkas belum terunggah.'; end if;
  if _subject_type = 'organization' then
    select * into v_o from organizations where id = _subject_id;
    if v_o.id is null or not is_org_admin(_subject_id) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
    v_org := _subject_id;
    if v_o.status in ('draft','rejected') then v_status := 'uploaded'; end if;
  elsif _subject_type = 'guardian_relationship' then
    if not exists (select 1 from guardian_relationships where id = _subject_id and guardian_person_id = v_me) then
      raise exception 'Hubungan wali tidak ditemukan.' using errcode = '42501';
    end if;
    update guardian_relationships set status = 'verification_required', updated_at = now() where id = _subject_id and status = 'pending';
  elsif _subject_type = 'coach_credential' then
    if _subject_id <> v_me then raise exception 'Dokumen pelatih hanya untuk profil sendiri.' using errcode = '42501'; end if;
    insert into coach_profiles (person_id) values (v_me) on conflict do nothing;
  else raise exception 'Jenis dokumen tidak dikenal.'; end if;
  insert into documents (owner_account_id, owner_person_id, subject_type, subject_id, organization_id, doc_type, title, storage_path, mime_type, size_bytes, issuer, issued_on, expires_on, status)
    values (auth.uid(), v_me, _subject_type, _subject_id, v_org, _doc_type, trim(_title), _storage_path, _mime, _size, nullif(trim(_issuer), ''), _issued_on, _expires_on, v_status)
    returning id into v_id;
  perform _audit('dokumen.diunggah', 'document', v_id, v_org, null, jsonb_build_object('jenis', _doc_type, 'subjek', _subject_type));
  if v_status = 'under_review' then
    perform _notify_role('VER', 'verifikasi', 'Dokumen baru menunggu tinjauan', trim(_title), '/verifikasi');
  end if;
  return v_id;
end $$;

create function public._can_read_document(_d public.documents) returns boolean language sql stable security definer set search_path = public as $$
  select _d.owner_account_id = auth.uid()
    or (_d.subject_type = 'organization' and is_org_admin(_d.organization_id))
    or (has_platform_role('VER') and (_d.status in ('under_review','uploaded') or _d.reviewed_by_person = my_person_id()))
$$;

-- dipakai kebijakan storage: signed URL hanya bisa dibuat oleh pihak yang berwenang atas dokumennya
create function public.can_read_document_path(_path text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from documents d where d.storage_path = _path and _can_read_document(d))
$$;

-- memeriksa wewenang, mencatat audit akses, lalu mengembalikan lokasi berkas untuk signed URL berumur pendek
create function public.access_document(_id uuid) returns text language plpgsql security definer set search_path = public as $$
declare v_d documents; v_subject uuid;
begin
  perform _require_person();
  select * into v_d from documents where id = _id;
  if v_d.id is null or not _can_read_document(v_d) then
    insert into audit_logs (actor_account_id, action, resource_type, resource_id, outcome) values (auth.uid(), 'dokumen.akses_ditolak', 'document', _id, 'denied');
    return null;
  end if;
  if v_d.subject_type = 'guardian_relationship' then
    select player_person_id into v_subject from guardian_relationships where id = v_d.subject_id;
  end if;
  perform _audit('dokumen.diakses', 'document', _id, v_d.organization_id, v_subject, jsonb_build_object('jenis', v_d.doc_type));
  return v_d.storage_path;
end $$;

create function public.review_document(_id uuid, _approve boolean, _source text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_d documents;
begin
  if not has_platform_role('VER') then raise exception 'Hanya Verifier SFE yang dapat meninjau dokumen.' using errcode = '42501'; end if;
  select * into v_d from documents where id = _id for update;
  if v_d.id is null then raise exception 'Dokumen tidak ditemukan.'; end if;
  if v_d.owner_person_id = v_me then raise exception 'Pemisahan tugas: Anda tidak boleh meninjau dokumen sendiri.'; end if;
  if v_d.status not in ('uploaded','under_review') then raise exception 'Dokumen sudah ditinjau.'; end if;
  if _approve and coalesce(trim(_source), '') = '' then raise exception 'Sebutkan sumber/cara verifikasi.'; end if;
  if not _approve and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasan penolakan.'; end if;
  update documents set status = case when _approve then 'verified' else 'rejected' end, verification_source = nullif(trim(_source), ''),
    reviewed_by_person = v_me, reviewed_at = now(), review_note = nullif(trim(_note), '') where id = _id;
  perform _audit(case when _approve then 'dokumen.diverifikasi' else 'dokumen.ditolak' end, 'document', _id, v_d.organization_id, null);
  perform _notify(v_d.owner_account_id, 'dokumen', case when _approve then 'Dokumen diverifikasi' else 'Dokumen ditolak' end,
    v_d.title || coalesce(': ' || nullif(trim(_note), ''), ''), case v_d.subject_type when 'coach_credential' then '/pelatih' when 'organization' then '/organisasi/' || v_d.subject_id else '/anak' end);
end $$;

create function public.review_guardian(_id uuid, _approve boolean, _source text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_g guardian_relationships; v_acc uuid;
begin
  if not has_platform_role('VER') then raise exception 'Hanya Verifier SFE yang dapat memverifikasi hubungan wali.' using errcode = '42501'; end if;
  select * into v_g from guardian_relationships where id = _id for update;
  if v_g.id is null then raise exception 'Hubungan wali tidak ditemukan.'; end if;
  if v_g.guardian_person_id = v_me then raise exception 'Pemisahan tugas: Anda tidak boleh memverifikasi hubungan wali sendiri.'; end if;
  if v_g.status not in ('pending','verification_required') then raise exception 'Hubungan wali ini sudah diproses.'; end if;
  if _approve then
    if not exists (select 1 from documents where subject_type = 'guardian_relationship' and subject_id = _id and status <> 'rejected') then
      raise exception 'Belum ada bukti hubungan yang diunggah wali.';
    end if;
    if coalesce(trim(_source), '') = '' then raise exception 'Sebutkan sumber/cara verifikasi.'; end if;
    update guardian_relationships set status = 'verified', verified_by_person = v_me, verified_at = now(), verification_source = trim(_source),
      review_note = nullif(trim(_note), ''), updated_at = now() where id = _id;
    update documents set status = 'verified', verification_source = trim(_source), reviewed_by_person = v_me, reviewed_at = now()
      where subject_type = 'guardian_relationship' and subject_id = _id and status in ('uploaded','under_review');
  else
    if coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasan penolakan.'; end if;
    update guardian_relationships set status = 'rejected', verified_by_person = v_me, verified_at = now(), review_note = trim(_note), updated_at = now() where id = _id;
    update documents set status = 'rejected', reviewed_by_person = v_me, reviewed_at = now(), review_note = trim(_note)
      where subject_type = 'guardian_relationship' and subject_id = _id and status in ('uploaded','under_review');
  end if;
  perform _audit(case when _approve then 'wali.diverifikasi' else 'wali.ditolak' end, 'guardian_relationship', _id, null, v_g.player_person_id);
  select account_id into v_acc from persons where id = v_g.guardian_person_id;
  perform _notify(v_acc, 'wali', case when _approve then 'Hubungan wali terverifikasi' else 'Verifikasi wali ditolak' end,
    coalesce(nullif(trim(_note), ''), 'Status hubungan wali Anda diperbarui.'), '/anak/' || v_g.player_person_id);
end $$;

create function public.verifier_queue() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not has_platform_role('VER') then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'organizations', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'org_type', o.org_type, 'regency', o.regency,
        'address', o.address, 'contact_phone', o.contact_phone, 'contact_email', o.contact_email, 'description', o.description,
        'status', o.status, 'submitted_at', o.submitted_at, 'applicant_name', p.full_name,
        'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'doc_type', d.doc_type, 'status', d.status) order by d.created_at)
          from documents d where d.subject_type = 'organization' and d.subject_id = o.id), '[]'::jsonb)) order by o.submitted_at)
      from organizations o join persons p on p.id = o.created_by_person where o.status in ('submitted','under_review')), '[]'::jsonb),
    'verified_organizations', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'org_type', o.org_type, 'regency', o.regency, 'status', o.status) order by o.name)
      from organizations o where o.status in ('verified','suspended')), '[]'::jsonb),
    'guardians', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'guardian_name', gp.full_name, 'relation_type', g.relation_type,
        'child_name', cp.full_name, 'child_birth_year', extract(year from cp.birth_date)::int, 'created_at', g.created_at,
        'documents', (select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'doc_type', d.doc_type, 'status', d.status) order by d.created_at)
          from documents d where d.subject_type = 'guardian_relationship' and d.subject_id = g.id and d.status <> 'rejected')) order by g.created_at)
      from guardian_relationships g join persons gp on gp.id = g.guardian_person_id join persons cp on cp.id = g.player_person_id
      where g.status in ('pending','verification_required')
        and exists (select 1 from documents d where d.subject_type = 'guardian_relationship' and d.subject_id = g.id and d.status <> 'rejected')), '[]'::jsonb),
    'credentials', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'doc_type', d.doc_type, 'issuer', d.issuer,
        'issued_on', d.issued_on, 'expires_on', d.expires_on, 'owner_name', p.full_name, 'created_at', d.created_at) order by d.created_at)
      from documents d join persons p on p.id = d.owner_person_id where d.subject_type = 'coach_credential' and d.status = 'under_review'), '[]'::jsonb),
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'case_number', c.case_number, 'subject_type', c.subject_type,
        'subject_name', case c.subject_type when 'person' then (select full_name from persons where id = c.subject_id) else (select name from organizations where id = c.subject_id) end,
        'field_name', c.field_name, 'current_value', c.current_value, 'proposed_value', c.proposed_value, 'reason', c.reason,
        'requester_name', p.full_name, 'created_at', c.created_at) order by c.created_at)
      from correction_requests c join persons p on p.id = c.requester_person_id where c.status = 'submitted'), '[]'::jsonb)
  );
end $$;

-- ---------- privacy, corrections, safeguarding ----------
create function public.create_privacy_request(_subject uuid, _type text, _description text)
returns text language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_case text;
begin
  if _subject <> v_me and _subject not in (select my_child_ids()) then raise exception 'Anda hanya dapat mengajukan untuk diri sendiri atau anak yang Anda wakili.' using errcode = '42501'; end if;
  v_case := 'PRV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('privacy_case_seq')::text, 5, '0');
  insert into privacy_requests (case_number, requester_account_id, requester_person_id, subject_person_id, request_type, description)
    values (v_case, auth.uid(), v_me, _subject, _type, trim(_description));
  perform _audit('privasi.permintaan_dibuat', 'privacy_request', null, null, case when _subject <> v_me then _subject end, jsonb_build_object('nomor', v_case, 'jenis', _type));
  perform _notify_role('GOV', 'privasi', 'Permintaan privasi baru', v_case, '/platform');
  return v_case;
end $$;

create function public.handle_privacy_request(_id uuid, _status text, _resolution text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r privacy_requests;
begin
  if not has_platform_role('GOV') then raise exception 'Hanya Petugas Privasi yang dapat menangani permintaan ini.' using errcode = '42501'; end if;
  select * into v_r from privacy_requests where id = _id for update;
  if v_r.id is null then raise exception 'Permintaan tidak ditemukan.'; end if;
  if v_r.status in ('completed','rejected') then raise exception 'Permintaan sudah ditutup.'; end if;
  if _status not in ('in_review','completed','rejected') then raise exception 'Status tidak valid.'; end if;
  if _status in ('completed','rejected') and coalesce(trim(_resolution), '') = '' then raise exception 'Tuliskan hasil penanganan.'; end if;
  update privacy_requests set status = _status, handled_by_person = v_me, resolution = nullif(trim(_resolution), ''), updated_at = now() where id = _id;
  perform _audit('privasi.status_' || _status, 'privacy_request', _id, null, null, jsonb_build_object('nomor', v_r.case_number));
  perform _notify(v_r.requester_account_id, 'privasi', 'Permintaan privasi ' || v_r.case_number,
    case _status when 'in_review' then 'Sedang ditinjau.' when 'completed' then 'Selesai ditangani.' else 'Tidak dapat dipenuhi.' end, '/profil');
end $$;

create function public.create_correction_request(_subject_type text, _subject_id uuid, _field text, _proposed text, _reason text)
returns text language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_case text; v_current text; v_p persons; v_o organizations;
begin
  if _subject_type = 'person' then
    if _subject_id not in (select my_child_ids()) then raise exception 'Koreksi hanya untuk anak yang Anda wakili.' using errcode = '42501'; end if;
    if _field not in ('full_name','birth_date','gender','regency') then raise exception 'Kolom tidak dapat dikoreksi.'; end if;
    select * into v_p from persons where id = _subject_id;
    v_current := case _field when 'full_name' then v_p.full_name when 'birth_date' then v_p.birth_date::text when 'gender' then v_p.gender else v_p.regency end;
    if _field = 'birth_date' then perform _proposed::date; end if;
    if _field = 'gender' and _proposed not in ('L','P') then raise exception 'Jenis kelamin tidak valid.'; end if;
  elsif _subject_type = 'organization' then
    if not is_org_admin(_subject_id) then raise exception 'Organisasi tidak ditemukan.' using errcode = '42501'; end if;
    if _field not in ('name','org_type','regency') then raise exception 'Kolom tidak dapat dikoreksi.'; end if;
    select * into v_o from organizations where id = _subject_id;
    v_current := case _field when 'name' then v_o.name when 'org_type' then v_o.org_type else v_o.regency end;
    if _field = 'org_type' and _proposed not in ('klub','ssb','akademi','eo','asosiasi') then raise exception 'Tipe organisasi tidak valid.'; end if;
  else raise exception 'Subjek tidak dikenal.'; end if;
  if exists (select 1 from correction_requests where subject_type = _subject_type and subject_id = _subject_id and field_name = _field and status = 'submitted') then
    raise exception 'Sudah ada permintaan koreksi untuk data ini yang menunggu tinjauan.';
  end if;
  v_case := 'KOR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('correction_case_seq')::text, 5, '0');
  insert into correction_requests (case_number, requester_account_id, requester_person_id, subject_type, subject_id, field_name, current_value, proposed_value, reason)
    values (v_case, auth.uid(), v_me, _subject_type, _subject_id, _field, v_current, trim(_proposed), trim(_reason));
  perform _audit('koreksi.diajukan', 'correction_request', null, case when _subject_type = 'organization' then _subject_id end,
    case when _subject_type = 'person' then _subject_id end, jsonb_build_object('nomor', v_case, 'kolom', _field));
  perform _notify_role('VER', 'koreksi', 'Permintaan koreksi data baru', v_case, '/verifikasi');
  return v_case;
end $$;

create function public.review_correction(_id uuid, _approve boolean, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_c correction_requests;
begin
  if not has_platform_role('VER') then raise exception 'Hanya Verifier SFE yang dapat meninjau koreksi.' using errcode = '42501'; end if;
  select * into v_c from correction_requests where id = _id for update;
  if v_c.id is null then raise exception 'Permintaan tidak ditemukan.'; end if;
  if v_c.requester_person_id = v_me then raise exception 'Pemisahan tugas: Anda tidak boleh meninjau permintaan sendiri.'; end if;
  if v_c.status <> 'submitted' then raise exception 'Permintaan sudah diproses.'; end if;
  if not _approve and coalesce(trim(_note), '') = '' then raise exception 'Tuliskan alasan penolakan.'; end if;
  if _approve then
    if v_c.subject_type = 'person' then
      if v_c.field_name = 'full_name' then update persons set full_name = v_c.proposed_value, updated_at = now() where id = v_c.subject_id;
      elsif v_c.field_name = 'birth_date' then update persons set birth_date = v_c.proposed_value::date, updated_at = now() where id = v_c.subject_id;
      elsif v_c.field_name = 'gender' then update persons set gender = v_c.proposed_value, updated_at = now() where id = v_c.subject_id;
      else update persons set regency = v_c.proposed_value, updated_at = now() where id = v_c.subject_id; end if;
    else
      if v_c.field_name = 'name' then update organizations set name = v_c.proposed_value, updated_at = now() where id = v_c.subject_id;
      elsif v_c.field_name = 'org_type' then update organizations set org_type = v_c.proposed_value, updated_at = now() where id = v_c.subject_id;
      else update organizations set regency = v_c.proposed_value, updated_at = now() where id = v_c.subject_id; end if;
    end if;
  end if;
  update correction_requests set status = case when _approve then 'approved' else 'rejected' end, reviewed_by_person = v_me,
    review_note = nullif(trim(_note), ''), reviewed_at = now() where id = _id;
  perform _audit(case when _approve then 'koreksi.disetujui' else 'koreksi.ditolak' end, 'correction_request', _id,
    case when v_c.subject_type = 'organization' then v_c.subject_id end, case when v_c.subject_type = 'person' then v_c.subject_id end,
    jsonb_build_object('nomor', v_c.case_number, 'kolom', v_c.field_name, 'nilai_lama', v_c.current_value, 'nilai_baru', v_c.proposed_value));
  perform _notify(v_c.requester_account_id, 'koreksi', 'Koreksi ' || v_c.case_number || case when _approve then ' disetujui' else ' ditolak' end,
    nullif(trim(_note), ''), case when v_c.subject_type = 'person' then '/anak/' || v_c.subject_id else '/organisasi/' || v_c.subject_id end);
end $$;

create function public.create_safeguarding_report(_category text, _description text, _org uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_case text;
begin
  perform _require_person();
  v_case := 'SFG-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('safeguarding_case_seq')::text, 5, '0');
  insert into safeguarding_reports (case_number, reporter_account_id, category, description, organization_id)
    values (v_case, auth.uid(), _category, trim(_description), _org);
  -- audit tidak menyimpan isi laporan
  perform _audit('safeguarding.laporan_dibuat', 'safeguarding_report', null, null, null, jsonb_build_object('nomor', v_case));
  perform _notify_role('GOV', 'safeguarding', 'Laporan safeguarding baru', v_case, '/platform');
  return v_case;
end $$;

create function public.update_safeguarding_status(_id uuid, _status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := _require_person(); v_r safeguarding_reports;
begin
  if not has_platform_role('GOV') then raise exception 'Hanya Petugas Safeguarding yang dapat menangani laporan.' using errcode = '42501'; end if;
  if _status not in ('in_review','closed') then raise exception 'Status tidak valid.'; end if;
  select * into v_r from safeguarding_reports where id = _id for update;
  if v_r.id is null then raise exception 'Laporan tidak ditemukan.'; end if;
  update safeguarding_reports set status = _status, handled_by_person = v_me, updated_at = now() where id = _id;
  perform _audit('safeguarding.status_' || _status, 'safeguarding_report', _id, null, null, jsonb_build_object('nomor', v_r.case_number));
  perform _notify(v_r.reporter_account_id, 'safeguarding', 'Laporan ' || v_r.case_number,
    case _status when 'in_review' then 'Laporan Anda sedang ditangani.' else 'Laporan Anda telah ditutup.' end, '/bantuan');
end $$;

create function public.gov_queue() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not has_platform_role('GOV') then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'privacy', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'case_number', r.case_number, 'request_type', r.request_type,
        'description', r.description, 'status', r.status, 'due_at', r.due_at, 'created_at', r.created_at, 'resolution', r.resolution,
        'requester_name', p.full_name, 'for_child', r.subject_person_id <> r.requester_person_id) order by r.created_at desc)
      from privacy_requests r join persons p on p.id = r.requester_person_id), '[]'::jsonb),
    'safeguarding', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'case_number', s.case_number, 'category', s.category,
        'description', s.description, 'status', s.status, 'created_at', s.created_at,
        'org_name', (select name from organizations where id = s.organization_id)) order by s.created_at desc)
      from safeguarding_reports s), '[]'::jsonb));
end $$;

-- ---------- platform administration ----------
create function public.grant_platform_role(_email text, _role text, _reason text)
returns text language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(_email)); v_acc uuid; v_pid uuid;
begin
  perform _require_person();
  if not has_platform_role('PAD') then raise exception 'Hanya Admin Platform yang dapat memberi peran.' using errcode = '42501'; end if;
  if _role not in ('SUP','VER','PAD','GOV','FIN','AUD','AST','ASV') then raise exception 'Peran tidak valid.'; end if;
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

create function public.revoke_platform_role(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_r role_assignments;
begin
  perform _require_person();
  if not has_platform_role('PAD') then raise exception 'Hanya Admin Platform yang dapat mencabut peran.' using errcode = '42501'; end if;
  if coalesce(trim(_reason), '') = '' then raise exception 'Tuliskan alasan pencabutan.'; end if;
  select * into v_r from role_assignments where id = _id for update;
  if v_r.id is null or v_r.status <> 'active' then raise exception 'Peran tidak ditemukan.'; end if;
  if v_r.role = 'PAD' and (select count(*) from role_assignments where role = 'PAD' and status = 'active') <= 1 then
    raise exception 'Harus ada minimal satu Admin Platform aktif.';
  end if;
  update role_assignments set status = 'revoked', revoked_at = now(), revoked_by_account = auth.uid(), revoke_reason = trim(_reason) where id = _id;
  perform _audit('peran.dicabut', 'role_assignment', _id, null, null, jsonb_build_object('role', v_r.role, 'alasan', trim(_reason)));
  perform _notify(v_r.account_id, 'peran', 'Peran dicabut', 'Peran platform ' || v_r.role || ' Anda dicabut.', '/beranda');
end $$;

create function public.revoke_platform_invite(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require_person();
  if not has_platform_role('PAD') then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  update platform_role_invites set status = 'revoked' where id = _id and status = 'pending';
  perform _audit('peran.undangan_dicabut', 'platform_role_invite', _id, null, null);
end $$;

-- metadata peran dan angka agregat saja; tidak ada data anak
create function public.platform_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (has_platform_role('PAD') or has_platform_role('AUD')) then raise exception 'Akses ditolak.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'roles', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'role', r.role, 'status', r.status, 'full_name', p.full_name, 'email', p.email,
        'reason', r.reason, 'created_at', r.created_at, 'revoked_at', r.revoked_at) order by (r.status = 'active') desc, r.role, p.full_name)
      from role_assignments r left join persons p on p.account_id = r.account_id), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'role', i.role, 'created_at', i.created_at) order by i.created_at desc)
      from platform_role_invites i where i.status = 'pending'), '[]'::jsonb),
    'stats', jsonb_build_object(
      'accounts', (select count(*) from persons where account_id is not null),
      'players', (select count(*) from player_profiles),
      'organizations', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from organizations group by status) s),
      'teams', (select count(*) from teams where status = 'active'),
      'active_rosters', (select count(*) from roster_entries where status = 'active')));
end $$;

-- ---------- storage read policy for documents others may review ----------
create policy documents_read_authorized on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (select public.can_read_document_path(name)));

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

-- ---------- index every remaining foreign key column ----------
do $$
declare c record;
begin
  for c in
    select con.conrelid::regclass as tbl, cl.relname as tname, a.attname as col
    from pg_constraint con
    join pg_class cl on cl.oid = con.conrelid
    join pg_namespace n on n.oid = cl.relnamespace
    join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
    where con.contype = 'f' and n.nspname = 'public' and array_length(con.conkey, 1) = 1
      and not exists (select 1 from pg_index i where i.indrelid = con.conrelid and i.indkey[0] = con.conkey[1])
  loop
    execute format('create index if not exists %I on %s (%I)', c.tname || '_' || c.col || '_fk_idx', c.tbl, c.col);
  end loop;
end $$;
