create function public.competitions_page(_page int) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _require_person();
  return jsonb_build_object(
    'organizer_orgs', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name) order by o.name)
      from organizations o where o.status = 'verified' and o.id in (select my_admin_org_ids())), '[]'::jsonb),
    'total', (select count(*) from competitions c join organizations o on o.id=c.organization_id where (c.status <> 'draft' and o.status='verified') or is_org_admin(c.organization_id)),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'regency', c.regency, 'location', c.location,
        'start_date', c.start_date, 'end_date', c.end_date, 'status', c.status, 'org_name', o.name,
        'mine', is_org_admin(c.organization_id),
        'categories', coalesce((select jsonb_agg(ag.code order by ag.sort_order) from competition_categories cc join age_groups ag on ag.id = cc.age_group_id where cc.competition_id = c.id), '[]'::jsonb),
        'teams', (select count(*) from competition_registrations r where r.competition_id = c.id and r.status = 'approved'),
        'my_registrations', (select count(*) from competition_registrations r where r.competition_id = c.id and r.status <> 'withdrawn' and r.organization_id in (select my_admin_org_ids()))
      ) order by c.start_date desc, c.id)
      from (select c.* from competitions c join organizations o on o.id=c.organization_id where (c.status <> 'draft' and o.status='verified') or is_org_admin(c.organization_id) order by c.start_date desc,c.id limit 20 offset (greatest(coalesce(_page,1),1)-1)*20) c join organizations o on o.id=c.organization_id), '[]'::jsonb));
end $$;
revoke all on function public.competitions_page(int) from public,anon;
grant execute on function public.competitions_page(int) to authenticated,service_role;
