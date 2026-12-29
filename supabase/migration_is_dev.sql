-- is_dev flag: gates the Settings save tools (Export / Import / Wipe)
alter table profiles add column if not exists is_dev boolean not null default false;

-- flag the developer account(s) — add more UPDATE lines as needed
update profiles set is_dev = true
where id in (select id from auth.users where email in ('qa-check@midgard.dev'));

-- also create profiles for any accounts that registered pre-trigger (safety sweep)
insert into profiles (id, display_name, is_dev)
select u.id, split_part(u.email, '@', 1), false
from auth.users u
left join profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;
