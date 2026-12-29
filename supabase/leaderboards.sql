-- Midgard Chronicles — leaderboards (Phase S4)
-- Run after supabase/schema.sql

-- Total world-boss kills per hero (from the bestiary jsonb)
create or replace view leaderboard_levels as
select
  h.name,
  p.display_name,
  h.class_id,
  h.base_lv,
  h.job_lv,
  h.updated_at
from heroes h
left join profiles p on p.id = h.user_id
order by h.base_lv desc, h.job_lv desc
limit 50;

create or replace view leaderboard_bosses as
select
  h.name,
  p.display_name,
  h.base_lv,
  coalesce((
    select sum((h.data -> 'bestiary' -> boss ->> 'kills')::int)
    from jsonb_array_elements_text(
      '["garmr","vidofnir","mokkurkalfi","grendr","skogsra","hildisvini","draugr-jarl","nidthogg","hrym","hrungnir","geri","jotun-king","surtr","logi","hel","naglfar","aptrgangr","nabrokur"]'::jsonb
    ) as boss
  ), 0) as boss_kills,
  h.updated_at
from heroes h
left join profiles p on p.id = h.user_id
order by boss_kills desc
limit 50;

create or replace view leaderboard_bestiary as
select
  h.name,
  p.display_name,
  coalesce((select count(*) from jsonb_object_keys(h.data -> 'bestiary')), 0) as discovered,
  h.base_lv,
  h.updated_at
from heroes h
left join profiles p on p.id = h.user_id
order by discovered desc
limit 50;

grant select on leaderboard_levels to anon, authenticated;
grant select on leaderboard_bosses to anon, authenticated;
grant select on leaderboard_bestiary to anon, authenticated;
