-- Алғашқы мұғалімді қосу. Алдымен Supabase-те Authentication > Users > Add user арқылы аккаунт жасаңыз
-- (email мен құпиясөз, «Auto confirm» қосулы). Сосын <EMAIL> мен <АТЫ> орнына өзіңіздікін қойып, SQL Editor-да іске қосыңыз.
insert into pbl_people (id, role, name) select id, 'teacher', '<АТЫ>' from auth.users where email = '<EMAIL>';
insert into pbl_club_teachers (club_id, teacher_id) select c.id, u.id from pbl_clubs c, auth.users u where u.email = '<EMAIL>';
-- Командалар мен кесте (мысал, атауларын өзгертіңіз):
-- insert into pbl_teams (id, club_id, name) values ('t8', 'o', '8-сынып командасы');
-- insert into pbl_sessions (team_id, day, time) values ('t8', 1, '16:00');
