-- psql -v ON_ERROR_STOP=1 -f stubs.sql -f ../migrations/001_pbl.sql -f rls_test.sql
-- Ойдан шығарылған адамдар: T1 (олимпиада мұғалімі), T2 (робототехника), A (оқушы, жауапты), B (оқушы), C (басқа үйірме оқушысы).
\set T1 '''00000000-0000-0000-0000-0000000000a1'''
\set T2 '''00000000-0000-0000-0000-0000000000a2'''
\set A  '''00000000-0000-0000-0000-0000000000b1'''
\set B  '''00000000-0000-0000-0000-0000000000b2'''
\set C  '''00000000-0000-0000-0000-0000000000b3'''
insert into auth.users values (:T1), (:T2), (:A), (:B), (:C);
insert into pbl_people (id, role, name, cls, grade) values (:T1, 'teacher', 'Мұғалім 1', null, null), (:T2, 'teacher', 'Мұғалім 2', null, null),
  (:A, 'student', 'Оқушы А', '8B', 8), (:B, 'student', 'Оқушы Б', '8A', 8), (:C, 'student', 'Оқушы В', '9A', 9);
insert into pbl_clubs (id, name, short) values ('o', 'Олимпиада', 'Олимпиада'), ('r', 'Робототехника', 'Робо'), ('v', 'VibeCoders', 'VC');
insert into pbl_club_teachers values ('o', :T1), ('r', :T2);
insert into pbl_teams (id, club_id, name, responsible_id) values ('t8', 'o', '8', :A), ('fll', 'r', 'FLL', :C);
insert into pbl_team_members values ('t8', :A), ('t8', :B), ('fll', :C);
insert into pbl_competitions values ('c1', 'o', 'OPE', pbl_today() + 2, 'Онлайн', '{7,8}'), ('c9', 'o', 'Облыс', pbl_today() + 5, '', '{9,10}');
insert into pbl_tasks (id, club_id, team_id, title, due, kind, max) values ('a2', 'o', 't8', 'Графтар', pbl_today() + 3, 'personal', 5), ('a4', 'r', 'fll', 'Робот', pbl_today() + 3, 'personal', 10);

create function pg_temp.as_user(u uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', u::text, false) $$;
create function pg_temp.fails(q text) returns void language plpgsql as $$
begin begin execute q; exception when others then raise notice 'ok: %', sqlerrm; return; end; raise exception 'күтілген қате болмады: %', q; end $$;

set role authenticated;

-- B оқушы: өз командасын көреді, робототехниканы көрмейді
select pg_temp.as_user(:B);
do $$ begin
  assert (select count(*) from pbl_teams) = 1, 'B тек t8 командасын көру керек';
  assert (select count(*) from pbl_people where role = 'student') = 2, 'B тек командаластарын көреді';
  assert (select count(*) from pbl_tasks) = 1;
  assert (select count(*) from pbl_competitions) = 2;
end $$;
select pbl_toggle_registration('c1');
select pg_temp.fails($q$ select pbl_toggle_registration('c9') $q$);   -- 9-сыныпқа арналған
select pbl_submit_task('a2', 'шешім', null);
select pg_temp.fails($q$ select pbl_submit_task('a4', 'x', null) $q$);  -- басқа команда
select pg_temp.fails($q$ select pbl_check_task('a2', auth.uid(), 5, '', false) $q$);  -- оқушы баға қоймайды
select pg_temp.fails($q$ select pbl_submit_attendance('x1', 't8', '{}') $q$);  -- жауапты емес
select pg_temp.fails($q$ insert into pbl_solves (student_id, date, topic) values (auth.uid(), now(), 'x') $q$);  -- кестеге тікелей жазу жоқ
select pg_temp.fails($q$ update pbl_people set vc_level = 9 $q$);
select pg_temp.fails($q$ select pbl_link_github('bad name!') $q$);
select pbl_link_github('student-b');

-- A жауапты оқушы: қатысу жібереді, B-ның жұмысын бағалайды, өзінікін емес
select pg_temp.as_user(:A);
select pbl_submit_attendance('at1', 't8', jsonb_build_object(:A, 'p', :B, 'l'));
select pg_temp.fails(format($q$ select pbl_submit_attendance('at2', 't8', '{"%s": "p"}') $q$, :C));  -- командада жоқ
select pbl_resp_grade('a2', :B, 4, 'жақсы', false);
select pg_temp.fails(format($q$ select pbl_resp_grade('a2', '%s', 5, '', false) $q$, :A));
do $$ begin assert (select count(*) from pbl_registrations) = 0, 'A басқаның тіркелуін көрмейді'; end $$;

-- C басқа үйірме: t8 деректерін көрмейді
select pg_temp.as_user(:C);
do $$ begin
  assert (select count(*) from pbl_attendance) = 0;
  assert (select count(*) from pbl_submissions) = 0;
end $$;

-- T2 мұғалім олимпиаданы растай алмайды, T1 растайды
select pg_temp.as_user(:T2);
select pg_temp.fails($q$ select pbl_confirm_attendance('at1') $q$);
do $$ begin assert (select count(*) from pbl_teams) = 1; end $$;
select pg_temp.as_user(:T1);
do $$ begin assert (select count(*) from pbl_registrations) = 1, 'мұғалім үйірмесінің тіркелуін көреді'; end $$;
select pbl_confirm_attendance('at1', null);
select pbl_check_task('a2', :B, 9, '', false);
do $$ begin
  assert (select status from pbl_attendance where id = 'at1') = 'confirmed';
  assert (select score from pbl_submissions where task_id = 'a2') = 5, 'баға ең көп ұпайдан аспайды';
  assert (select resp_score from pbl_submissions where task_id = 'a2') = 4, 'екі баға қатар тұрады';
end $$;
select pbl_add_task('n1', 'o', 't8', 'Жаңа', pbl_today() + 7, 'team', 10);
select pg_temp.fails($q$ select pbl_add_task('n2', 'r', 'fll', 'x', pbl_today(), 'team', 1) $q$);
select pbl_set_responsible('t8', :B);
select pg_temp.fails(format($q$ select pbl_set_registrations('c9', array['%s']::uuid[]) $q$, :B));  -- 8-сынып 9-сыныптың жарысына емес
select pbl_set_registrations('c1', array[:A, :B]::uuid[]);

-- PR: автор өзі мақұлдамайды, мақұлдаусыз біріктірілмейді
reset role;
insert into pbl_tasks (id, club_id, team_id, title, due, kind, max, source) values ('g1', 'o', 't8', 'Сайт', pbl_today(), 'personal', 20, 'github');
insert into pbl_submissions (task_id, student_id, status, pr) values ('g1', :A, 'submitted', 3);
set role authenticated;
select pg_temp.as_user(:A);
select pg_temp.fails(format($q$ select pbl_approve_pr('g1', '%s') $q$, :A));
select pg_temp.as_user(:B);
select pg_temp.fails(format($q$ select pbl_merge_pr('g1', '%s') $q$, :A));
select pbl_approve_pr('g1', :A);
select pbl_merge_pr('g1', :A);
do $$ begin assert (select merged from pbl_submissions where task_id = 'g1'); end $$;

-- Кірмеген адам ештеңе көрмейді
reset role; set role anon;
select pg_temp.fails($q$ select count(*) from pbl_people $q$);
select pg_temp.fails($q$ select pbl_add_solve('x', 'y') $q$);
reset role;
\echo 'RLS тексерісі өтті'
