-- Үйірмелер (жеке дерек жоқ). Миграциядан кейін бір рет.
insert into pbl_clubs (id, name, short, color, room, topics) values
  ('o', 'Информатика олимпиадасы', 'Олимпиада', '#2f5bff', null, '{Графтар,ДП,Жолдар,"Бинарлық іздеу",Математика,Ашкөз,Ағаштар}'),
  ('r', 'Робототехника', 'Робототехника', '#ff7a1a', null, '{}'),
  ('v', 'VibeCoders', 'VibeCoders', '#0fb5a6', null, '{}')
on conflict (id) do nothing;
