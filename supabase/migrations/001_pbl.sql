-- PBL платформасы: кестелер, оқу рұқсаттары (RLS) және өзгерту функциялары.
-- Барлық кесте pbl_ деп басталады, сондықтан бар жобаға да, жаңа жобаға да қосуға болады.
-- Оқу: әр кестеге RLS select саясаты. Жазу: тек төмендегі pbl_* функциялары арқылы, әрқайсысы рұқсатты өзі тексереді.

-- ---------- кестелер ----------
create table pbl_people (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('student', 'teacher')),
  name text not null,
  cls text,            -- мысалы 8B
  grade int check (grade between 1 and 12),
  github text,
  solved_before int not null default 0,
  vc_level int not null default 1 check (vc_level between 1 and 9)
);
create table pbl_clubs (
  id text primary key, name text not null, short text not null, color text not null default '#2f5bff',
  room text, topics text[] not null default '{}'
);
create table pbl_club_teachers (
  club_id text references pbl_clubs(id) on delete cascade,
  teacher_id uuid references pbl_people(id) on delete cascade,
  primary key (club_id, teacher_id)
);
create table pbl_teams (
  id text primary key default gen_random_uuid()::text,
  club_id text not null references pbl_clubs(id) on delete cascade,
  name text not null,
  responsible_id uuid references pbl_people(id) on delete set null
);
create table pbl_team_members (
  team_id text references pbl_teams(id) on delete cascade,
  student_id uuid references pbl_people(id) on delete cascade,
  primary key (team_id, student_id)
);
create table pbl_sessions (
  id bigint generated always as identity primary key,
  team_id text not null references pbl_teams(id) on delete cascade,
  day int not null check (day between 1 and 7),   -- 1 = дүйсенбі
  time text not null check (time ~ '^\d{2}:\d{2}$')
);
create table pbl_competitions (
  id text primary key default gen_random_uuid()::text,
  club_id text not null references pbl_clubs(id) on delete cascade,
  title text not null, date date not null, place text, grades int[] not null default '{}'
);
create table pbl_registrations (
  competition_id text references pbl_competitions(id) on delete cascade,
  student_id uuid references pbl_people(id) on delete cascade,
  primary key (competition_id, student_id)
);
create table pbl_tasks (
  id text primary key default gen_random_uuid()::text,
  club_id text not null references pbl_clubs(id) on delete cascade,
  team_id text not null references pbl_teams(id) on delete cascade,
  title text not null, due date not null,
  kind text not null check (kind in ('personal', 'team')),
  max int not null check (max > 0),
  source text, repo text, issue int, assignees uuid[] not null default '{}'
);
create table pbl_submissions (
  task_id text references pbl_tasks(id) on delete cascade,
  student_id uuid references pbl_people(id) on delete cascade,
  status text not null check (status in ('submitted', 'checked', 'redo')),
  note text, video text, pr int, approvals uuid[] not null default '{}', merged boolean not null default false,
  score int, comment text, resp_score int, resp_comment text, at date,
  primary key (task_id, student_id)
);
create table pbl_level_work (
  student_id uuid primary key references pbl_people(id) on delete cascade,
  url text not null, prompt text not null default '',
  status text not null check (status in ('submitted', 'checked', 'redo')),
  at date, ai jsonb, score int, comment text, resp_score int, resp_comment text
);
create table pbl_ai_checks (
  id bigint generated always as identity primary key,
  student_id uuid not null references pbl_people(id) on delete cascade, date date not null
);
create table pbl_attendance (
  id text primary key,
  team_id text not null references pbl_teams(id) on delete cascade,
  date date not null, by uuid references pbl_people(id) on delete set null,
  status text not null check (status in ('pending', 'confirmed')),
  marks jsonb not null default '{}'   -- student_id → p | l | a
);
create table pbl_solves (
  id bigint generated always as identity primary key,
  student_id uuid not null references pbl_people(id) on delete cascade,
  date date not null, topic text not null, site text not null default 'Codeforces'
);
create table pbl_progress (
  student_id uuid references pbl_people(id) on delete cascade, topic text, pct int not null check (pct between 0 and 100),
  primary key (student_id, topic)
);
create table pbl_reminders (
  id bigint generated always as identity primary key,
  task_id text not null references pbl_tasks(id) on delete cascade,
  student_id uuid not null references pbl_people(id) on delete cascade,
  by uuid references pbl_people(id) on delete set null, date date not null
);
create table pbl_first_works (
  id bigint generated always as identity primary key,
  student_id uuid not null references pbl_people(id) on delete cascade, title text not null, url text not null
);

-- ---------- кім кім ----------
-- Күндер мектеп уақытымен (UTC+5), браузердегідей.
create function pbl_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Qostanay')::date $$;
create function pbl_is_teacher() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pbl_people where id = auth.uid() and role = 'teacher') $$;
create function pbl_teaches(p_club text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pbl_club_teachers where club_id = p_club and teacher_id = auth.uid()) $$;
-- Мұғалімге өз үйірмелерінің командалары, оқушыға өзі мүше командалар.
create function pbl_my_teams() returns setof text language sql stable security definer set search_path = public as $$
  select t.id from pbl_teams t join pbl_club_teachers ct on ct.club_id = t.club_id where ct.teacher_id = auth.uid()
  union select team_id from pbl_team_members where student_id = auth.uid() $$;
create function pbl_my_clubs() returns setof text language sql stable security definer set search_path = public as $$
  select club_id from pbl_club_teachers where teacher_id = auth.uid()
  union select t.club_id from pbl_teams t join pbl_team_members m on m.team_id = t.id where m.student_id = auth.uid() $$;
create function pbl_my_students() returns setof uuid language sql stable security definer set search_path = public as $$
  select m.student_id from pbl_team_members m where m.team_id in (select pbl_my_teams())
  union select auth.uid() $$;
create function pbl_in_team(p_team text, p_student uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pbl_team_members where team_id = p_team and student_id = p_student) $$;
create function pbl_is_resp(p_team text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pbl_teams where id = p_team and responsible_id = auth.uid()) $$;
create function pbl_team_club(p_team text) returns text language sql stable security definer set search_path = public as $$
  select club_id from pbl_teams where id = p_team $$;

-- ---------- оқу рұқсаттары ----------
do $$ declare t text; begin
  foreach t in array array['pbl_people','pbl_clubs','pbl_club_teachers','pbl_teams','pbl_team_members','pbl_sessions','pbl_competitions',
    'pbl_registrations','pbl_tasks','pbl_submissions','pbl_level_work','pbl_ai_checks','pbl_attendance','pbl_solves','pbl_progress',
    'pbl_reminders','pbl_first_works'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
end $$;

create policy pbl_read on pbl_people for select to authenticated using (role = 'teacher' or id in (select pbl_my_students()));
create policy pbl_read on pbl_clubs for select to authenticated using (true);
create policy pbl_read on pbl_club_teachers for select to authenticated using (true);
create policy pbl_read on pbl_teams for select to authenticated using (id in (select pbl_my_teams()));
create policy pbl_read on pbl_team_members for select to authenticated using (team_id in (select pbl_my_teams()));
create policy pbl_read on pbl_sessions for select to authenticated using (team_id in (select pbl_my_teams()));
create policy pbl_read on pbl_competitions for select to authenticated using (club_id in (select pbl_my_clubs()));
-- Оқушы өз тіркелуін ғана көреді, мұғалім үйірмесінің бәрін.
create policy pbl_read on pbl_registrations for select to authenticated using (
  student_id = auth.uid() or pbl_teaches((select club_id from pbl_competitions c where c.id = competition_id)));
create policy pbl_read on pbl_tasks for select to authenticated using (team_id in (select pbl_my_teams()));
create policy pbl_read on pbl_submissions for select to authenticated using (
  task_id in (select id from pbl_tasks where team_id in (select pbl_my_teams())));
create policy pbl_read on pbl_level_work for select to authenticated using (student_id in (select pbl_my_students()));
create policy pbl_read on pbl_ai_checks for select to authenticated using (student_id = auth.uid() or pbl_is_teacher());
create policy pbl_read on pbl_attendance for select to authenticated using (team_id in (select pbl_my_teams()));
create policy pbl_read on pbl_solves for select to authenticated using (student_id in (select pbl_my_students()));
create policy pbl_read on pbl_progress for select to authenticated using (student_id in (select pbl_my_students()));
create policy pbl_read on pbl_reminders for select to authenticated using (student_id = auth.uid() or by = auth.uid() or pbl_is_teacher());
create policy pbl_read on pbl_first_works for select to authenticated using (student_id in (select pbl_my_students()));

-- ---------- өзгерту функциялары ----------
create function pbl_deny() returns void language plpgsql as $$ begin raise exception 'Рұқсат жоқ' using errcode = '42501'; end $$;
-- shortcut: VibeCoders үйірмесінің id-і 'v' деп бекітілген (1-деңгей жұмыстары соған жатады); бірнеше VibeCoders болса, бағанға шығару.
create function pbl_vc_club() returns text language sql immutable as $$ select 'v' $$;

create function pbl_toggle_registration(p_comp text) returns void language plpgsql security definer set search_path = public as $$
declare c pbl_competitions; begin
  select * into c from pbl_competitions where id = p_comp;
  if c.id is null or c.date < pbl_today() or c.club_id not in (select pbl_my_clubs())
     or not exists (select 1 from pbl_people where id = auth.uid() and role = 'student' and grade = any (c.grades)) then perform pbl_deny(); end if;
  if exists (select 1 from pbl_registrations where competition_id = p_comp and student_id = auth.uid())
  then delete from pbl_registrations where competition_id = p_comp and student_id = auth.uid();
  else insert into pbl_registrations values (p_comp, auth.uid()); end if;
end $$;

create function pbl_add_solve(p_topic text, p_site text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from pbl_people where id = auth.uid() and role = 'student') then perform pbl_deny(); end if;
  insert into pbl_solves (student_id, date, topic, site) values (auth.uid(), pbl_today(), left(p_topic, 80), coalesce(left(nullif(p_site, ''), 40), 'Codeforces'));
end $$;

create function pbl_submit_task(p_task text, p_note text, p_video text) returns void language plpgsql security definer set search_path = public as $$
declare t pbl_tasks; begin
  select * into t from pbl_tasks where id = p_task;
  if t.id is null or t.source = 'github' or not pbl_in_team(t.team_id, auth.uid()) then perform pbl_deny(); end if;
  if p_video is not null and p_video !~ '^https?://\S+$' then perform pbl_deny(); end if;
  delete from pbl_submissions where task_id = p_task and student_id = auth.uid();
  insert into pbl_submissions (task_id, student_id, status, note, video, at) values (p_task, auth.uid(), 'submitted', left(p_note, 2000), p_video, pbl_today());
end $$;

-- Жауапты оқушы жібереді, мұғалім растағанша есепке кірмейді.
create function pbl_submit_attendance(p_id text, p_team text, p_marks jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_is_resp(p_team) or jsonb_typeof(p_marks) <> 'object'
     or exists (select 1 from jsonb_each_text(p_marks) e where e.value not in ('p', 'l', 'a') or not pbl_in_team(p_team, e.key::uuid)) then perform pbl_deny(); end if;
  delete from pbl_attendance where team_id = p_team and date = pbl_today() and status = 'pending';
  insert into pbl_attendance values (p_id, p_team, pbl_today(), auth.uid(), 'pending', p_marks);
end $$;

create function pbl_confirm_attendance(p_id text, p_marks jsonb default null) returns void language plpgsql security definer set search_path = public as $$
declare a pbl_attendance; begin
  select * into a from pbl_attendance where id = p_id;
  if a.id is null or not pbl_teaches(pbl_team_club(a.team_id)) then perform pbl_deny(); end if;
  if p_marks is not null and exists (select 1 from jsonb_each_text(p_marks) e where e.value not in ('p', 'l', 'a') or not pbl_in_team(a.team_id, e.key::uuid)) then perform pbl_deny(); end if;
  delete from pbl_attendance where team_id = a.team_id and date = a.date and id <> a.id;
  update pbl_attendance set status = 'confirmed', marks = coalesce(p_marks, marks) where id = p_id;
end $$;

create function pbl_remind(p_task text, p_student uuid) returns void language plpgsql security definer set search_path = public as $$
declare t pbl_tasks; begin
  select * into t from pbl_tasks where id = p_task;
  if t.id is null or not (pbl_is_resp(t.team_id) or pbl_teaches(t.club_id)) or not pbl_in_team(t.team_id, p_student) then perform pbl_deny(); end if;
  insert into pbl_reminders (task_id, student_id, by, date) values (p_task, p_student, auth.uid(), pbl_today());
end $$;

-- Мұғалім бағасы журналға барады. p_task = 'L1' — VibeCoders 1-деңгей жұмысы.
create function pbl_check_task(p_task text, p_student uuid, p_score int, p_comment text, p_redo boolean) returns void language plpgsql security definer set search_path = public as $$
declare t pbl_tasks; begin
  if p_task = 'L1' then
    if not pbl_teaches(pbl_vc_club()) or not exists (select 1 from pbl_level_work where student_id = p_student) then perform pbl_deny(); end if;
    update pbl_level_work set score = greatest(0, least(20, p_score)), comment = coalesce(p_comment, ''), status = case when p_redo then 'redo' else 'checked' end where student_id = p_student;
    if not p_redo then update pbl_people set vc_level = greatest(vc_level, 2) where id = p_student; end if;
    return;
  end if;
  select * into t from pbl_tasks where id = p_task;
  if t.id is null or not pbl_teaches(t.club_id) then perform pbl_deny(); end if;
  insert into pbl_submissions (task_id, student_id, status, score, comment) values (p_task, p_student, case when p_redo then 'redo' else 'checked' end, greatest(0, least(t.max, p_score)), coalesce(p_comment, ''))
  on conflict (task_id, student_id) do update set status = excluded.status, score = excluded.score, comment = excluded.comment;
end $$;

-- Жауапты оқушы өз командасының жұмысын бағалайды, бірақ өз жұмысын емес.
create function pbl_resp_grade(p_task text, p_student uuid, p_score int, p_comment text, p_redo boolean) returns void language plpgsql security definer set search_path = public as $$
declare t pbl_tasks; begin
  if p_student = auth.uid() then perform pbl_deny(); end if;
  if p_task = 'L1' then
    if not exists (select 1 from pbl_teams tm where tm.club_id = pbl_vc_club() and tm.responsible_id = auth.uid() and pbl_in_team(tm.id, p_student)) then perform pbl_deny(); end if;
    update pbl_level_work set resp_score = greatest(0, least(20, p_score)), resp_comment = coalesce(p_comment, ''), status = case when p_redo then 'redo' else status end where student_id = p_student;
    return;
  end if;
  select * into t from pbl_tasks where id = p_task;
  if t.id is null or not pbl_is_resp(t.team_id) then perform pbl_deny(); end if;
  update pbl_submissions set resp_score = greatest(0, least(t.max, p_score)), resp_comment = coalesce(p_comment, ''), status = case when p_redo then 'redo' else status end
  where task_id = p_task and student_id = p_student;
end $$;

-- PR ережесі: ешкім өз жұмысын өзі мақұлдамайды да, біріктірмейді де.
create function pbl_approve_pr(p_task text, p_author uuid) returns void language plpgsql security definer set search_path = public as $$
declare t pbl_tasks; begin
  select * into t from pbl_tasks where id = p_task;
  if t.id is null or p_author = auth.uid() or not (pbl_in_team(t.team_id, auth.uid()) or pbl_teaches(t.club_id)) then perform pbl_deny(); end if;
  update pbl_submissions set approvals = array_append(approvals, auth.uid())
  where task_id = p_task and student_id = p_author and pr is not null and not (auth.uid() = any (approvals));
end $$;

create function pbl_merge_pr(p_task text, p_author uuid) returns void language plpgsql security definer set search_path = public as $$
declare t pbl_tasks; s pbl_submissions; teacher boolean; begin
  select * into t from pbl_tasks where id = p_task;
  select * into s from pbl_submissions where task_id = p_task and student_id = p_author;
  teacher := pbl_teaches(t.club_id);
  if t.id is null or s.pr is null or s.merged or p_author = auth.uid()
     or not (teacher or (pbl_in_team(t.team_id, auth.uid()) and exists (select 1 from unnest(s.approvals) a where a <> p_author))) then perform pbl_deny(); end if;
  update pbl_submissions set merged = true, status = 'checked',
    approvals = case when teacher and not (auth.uid() = any (approvals)) then array_append(approvals, auth.uid()) else approvals end
  where task_id = p_task and student_id = p_author;
end $$;

create function pbl_return_pr(p_task text, p_author uuid) returns void language plpgsql security definer set search_path = public as $$
declare t pbl_tasks; begin
  select * into t from pbl_tasks where id = p_task;
  if t.id is null or p_author = auth.uid() or not (pbl_is_resp(t.team_id) or pbl_teaches(t.club_id)) then perform pbl_deny(); end if;
  update pbl_submissions set status = 'redo' where task_id = p_task and student_id = p_author;
end $$;

create function pbl_link_github(p_login text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_login !~ '^[A-Za-z0-9][A-Za-z0-9-]{0,38}$' then perform pbl_deny(); end if;
  update pbl_people set github = p_login where id = auth.uid() and role = 'student';
end $$;

create function pbl_submit_level_work(p_url text, p_prompt text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_url !~ '^https?://\S+$' or pbl_vc_club() not in (select pbl_my_clubs()) or pbl_is_teacher() then perform pbl_deny(); end if;
  insert into pbl_level_work (student_id, url, prompt, status, at) values (auth.uid(), left(p_url, 500), left(coalesce(p_prompt, ''), 4000), 'submitted', pbl_today())
  on conflict (student_id) do update set url = excluded.url, prompt = excluded.prompt, status = 'submitted', at = excluded.at, ai = null, score = null, comment = null, resp_score = null, resp_comment = null;
end $$;

-- shortcut: ЖИ нәтижесі әзірге браузерде есептелген үлгі; нақты тексеру кілті серверде тұратын функцияға көшкенде, нәтижені сол функция жазады.
create function pbl_save_ai_check(p_ai jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from pbl_level_work where student_id = auth.uid())
     or (select count(*) from pbl_ai_checks where student_id = auth.uid() and date = pbl_today()) >= 3 then perform pbl_deny(); end if;
  insert into pbl_ai_checks (student_id, date) values (auth.uid(), pbl_today());
  update pbl_level_work set ai = p_ai where student_id = auth.uid();
end $$;

create function pbl_add_task(p_id text, p_club text, p_team text, p_title text, p_due date, p_kind text, p_max int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(p_club) or pbl_team_club(p_team) is distinct from p_club then perform pbl_deny(); end if;
  insert into pbl_tasks (id, club_id, team_id, title, due, kind, max) values (p_id, p_club, p_team, left(p_title, 120), p_due, p_kind, p_max);
end $$;

create function pbl_add_competition(p_id text, p_club text, p_title text, p_date date, p_place text, p_grades int[]) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(p_club) then perform pbl_deny(); end if;
  insert into pbl_competitions (id, club_id, title, date, place, grades) values (p_id, p_club, left(p_title, 120), p_date, left(p_place, 120), coalesce(p_grades, '{}'));
end $$;

create function pbl_set_registrations(p_comp text, p_students uuid[]) returns void language plpgsql security definer set search_path = public as $$
declare c pbl_competitions; begin
  select * into c from pbl_competitions where id = p_comp;
  if c.id is null or not pbl_teaches(c.club_id) or exists (
    select 1 from unnest(p_students) s where not exists (
      select 1 from pbl_team_members m join pbl_teams t on t.id = m.team_id join pbl_people p on p.id = m.student_id
      where m.student_id = s and t.club_id = c.club_id and p.grade = any (c.grades))) then perform pbl_deny(); end if;
  delete from pbl_registrations where competition_id = p_comp;
  insert into pbl_registrations select p_comp, s from (select distinct unnest(p_students) s) x;
end $$;

create function pbl_set_responsible(p_team text, p_student uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not pbl_teaches(pbl_team_club(p_team)) or not pbl_in_team(p_team, p_student) then perform pbl_deny(); end if;
  update pbl_teams set responsible_id = p_student where id = p_team;
end $$;

-- Функцияларды тек кірген адам шақырады.
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'pbl\_%' loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
