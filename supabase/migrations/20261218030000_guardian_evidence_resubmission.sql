create function public.resubmit_guardian_evidence(_relationship uuid) returns void language plpgsql security definer set search_path=public as $$
declare v_me uuid := _require_person(); v_g guardian_relationships;
begin
 select * into v_g from guardian_relationships where id=_relationship for update;
 if v_g.id is null or v_g.guardian_person_id <> v_me then raise exception 'Hubungan wali tidak ditemukan.' using errcode='42501'; end if;
 if v_g.status in ('pending','verification_required','verified') then return; end if;
 if v_g.status <> 'rejected' then raise exception 'Status hubungan ini tidak dapat diajukan ulang melalui unggah bukti.'; end if;
 if not exists (select 1 from documents where subject_type='guardian_relationship' and subject_id=_relationship and owner_person_id=v_me and status='under_review' and created_at > coalesce(v_g.verified_at,v_g.updated_at)) then raise exception 'Unggah bukti baru setelah penolakan sebelum mengajukan ulang.'; end if;
 update guardian_relationships set status='verification_required',updated_at=now() where id=_relationship;
 perform _audit('wali.bukti_diajukan_ulang','guardian_relationship',_relationship,null,v_g.player_person_id);
end $$;
revoke all on function public.resubmit_guardian_evidence(uuid) from public,anon;
grant execute on function public.resubmit_guardian_evidence(uuid) to authenticated,service_role;