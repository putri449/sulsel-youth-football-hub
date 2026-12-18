-- Add a lightweight projection for the match-official workspace selector.

create function public.my_officiating_count() returns integer
language sql stable security definer
set search_path = public
as $$
  select count(*)::int
  from public.match_officials
  where person_id = public._require_person()
    and status in ('assigned','accepted')
$$;

revoke all on function public.my_officiating_count() from public, anon;
grant execute on function public.my_officiating_count() to authenticated;
