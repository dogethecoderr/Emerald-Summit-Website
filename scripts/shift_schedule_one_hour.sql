-- Moves every track one hour later. Run once, in the Supabase SQL editor.
-- Publish the matching src/models/summitDay.ts change at the same time.
-- It stops without changing anything if the first track no longer starts at 09:30,whc
-- so running it twice is safe. Undo: swap the two hours in the check and use - interval.
begin;

do $$
begin
  if (select min(start_time) from public.sessions) is distinct from '09:30' then
    raise exception 'The first track does not start at 09:30, so the schedule may already have moved. Nothing changed.';
  end if;
end $$;

-- This trigger sends exhibiting teams a "Schedule change" note per moved track.
-- Every track moves together, so no overlap changes.
alter table public.sessions disable trigger sessions_notify_exhibit_time;

update public.sessions
   set start_time = to_char(start_time::time + interval '1 hour', 'HH24:MI'),
       end_time   = to_char(end_time::time + interval '1 hour', 'HH24:MI')
 where start_time <> '' and end_time <> '';

alter table public.sessions enable trigger sessions_notify_exhibit_time;

-- "A teammate will be away" notes quote times: rewrite the ones that exist.
select private.refresh_exhibit_away(t.team_id, t.user_id)
  from (select distinct r.team_id, r.user_id
          from public.registrations r
          join public.sessions s on s.id = r.session_id and s.team_exhibit
         where r.team_id is not null) t;

commit;

select start_time, end_time, discipline_id, title from public.sessions order by start_time, title;
