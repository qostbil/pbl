// Демо деректер. Нақты оқушылар емес: аттар мен сандар үлгі ғана.
// shortcut: деректер браузердің localStorage-ында тұрады, әр құрылғыда бөлек; ортақ база керек болғанда Supabase-ке көшіру.
(function (root) {
  const day = 864e5;
  const iso = (n) => { const d = new Date(Date.now() + n * day); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  function seed() {
    return {
      version: 2,
      clubs: [
        { id: 'o', name: 'Информатика олимпиадасы', short: 'Олимпиада', color: '#2f5bff', room: '214-кабинет',
          topics: ['Графтар', 'ДП', 'Жолдар', 'Бинарлық іздеу', 'Математика', 'Ашкөз', 'Ағаштар'] },
        { id: 'r', name: 'Робототехника', short: 'Робототехника', color: '#ff7a1a', room: 'Робототехника кабинеті', topics: [] },
        { id: 'v', name: 'VibeCoders', short: 'VibeCoders', color: '#0fb5a6', room: '305-кабинет', topics: [] },
      ],
      // day: 1 = дүйсенбі ... 5 = жұма
      sessions: [
        { clubId: 'r', teamId: 'fll', day: 1, time: '15:00' },
        { clubId: 'o', teamId: 't8', day: 1, time: '16:00' },
        { clubId: 'v', teamId: 'k24', day: 2, time: '15:00' },
        { clubId: 'o', teamId: 't7', day: 3, time: '16:00' },
        { clubId: 'r', teamId: 'fll', day: 4, time: '15:00' },
        { clubId: 'v', teamId: 'k24', day: 4, time: '16:00' },
        { clubId: 'o', teamId: 't8', day: 5, time: '16:00' },
      ],
      teachers: [
        { id: 'bagdaulet', name: 'Бағдаулет ағай', clubIds: ['o', 'r', 'v'] },
        { id: 'nurlan', name: 'Нұрлан ағай', clubIds: ['o'] },
      ],
      students: [
        { id: 's1', github: 'aruzhan-t', solvedBefore: 200, name: 'Аружан Т.', cls: '8B', grade: 8 },
        { id: 's2', solvedBefore: 170, name: 'Әлихан Б.', cls: '8A', grade: 8 },
        { id: 's3', solvedBefore: 95, name: 'Дана С.', cls: '8B', grade: 8 },
        { id: 's4', solvedBefore: 70, name: 'Ерасыл М.', cls: '8C', grade: 8 },
        { id: 's5', solvedBefore: 22, name: 'Нұрислам К.', cls: '8A', grade: 8 },
        { id: 's6', solvedBefore: 60, name: 'Айбек С.', cls: '8B', grade: 8 },
        { id: 's7', solvedBefore: 40, name: 'Айгерім Ж.', cls: '7A', grade: 7 },
        { id: 's8', solvedBefore: 15, name: 'Мирас Ә.', cls: '7B', grade: 7 },
        { id: 's9', name: 'Темірлан Ж.', cls: '9A', grade: 9 },
        { id: 's10', name: 'Мадина Қ.', cls: '9B', grade: 9 },
        { id: 's11', name: 'Санжар О.', cls: '10A', grade: 10 },
        { id: 's12', github: 'akbota-n', name: 'Ақбота Н.', cls: '10B', grade: 10 },
        { id: 's13', github: 'bekzat-u', name: 'Бекзат Ү.', cls: '10A', grade: 10 },
      ],
      teams: [
        { id: 't8', clubId: 'o', name: '8-сынып командасы', memberIds: ['s1', 's2', 's3', 's4', 's5', 's6'], responsibleId: 's2' },
        { id: 't7', clubId: 'o', name: '7-сынып командасы', memberIds: ['s7', 's8'], responsibleId: 's7' },
        { id: 'fll', clubId: 'r', name: 'FLL командасы', memberIds: ['s9', 's10', 's11', 's4'], responsibleId: 's9' },
        { id: 'k24', clubId: 'v', name: '«Код-24»', memberIds: ['s12', 's13', 's1', 's3'], responsibleId: 's12' },
      ],
      competitions: [
        { id: 'c1', clubId: 'o', title: 'OPE-3', date: iso(2), place: 'Онлайн', grades: [7, 8], registered: ['s1', 's2', 's3', 's7'] },
        { id: 'c2', clubId: 'o', title: 'Облыстық олимпиада', date: iso(13), place: 'Қостанай · 4 күн', grades: [8, 9, 10, 11], registered: ['s1', 's2'] },
        { id: 'c3', clubId: 'v', title: 'Мектепішілік веб-жоба байқауы', date: iso(52), place: 'Командамен', grades: [7, 8, 9, 10, 11], registered: [] },
        { id: 'c4', clubId: 'r', title: 'FLL аймақтық кезеңі', date: iso(30), place: 'Астана', grades: [9, 10, 11], registered: ['s9', 's10', 's11'] },
        { id: 'c5', clubId: 'o', title: 'Республикалық олимпиада', date: iso(90), place: 'кейін', grades: [9, 10, 11], registered: [] },
      ],
      // VibeCoders тапсырмалары GitHub Issues-тен келеді (source: 'github'), сайт оларды тек көрсетеді.
      tasks: [
        { id: 'a1', clubId: 'v', teamId: 'k24', title: 'Асхана мәзірінің сайты', due: iso(1), kind: 'team', max: 20,
          source: 'github', repo: 'vibecoders-demo/menu-site', issue: 7, assignees: ['s12', 's13', 's1', 's3'],
          subs: { s12: { status: 'submitted', pr: 3, approvals: [], at: iso(-2) } } },
        { id: 'a2', clubId: 'o', teamId: 't8', title: 'Графтар бойынша 5 есеп', due: iso(4), kind: 'personal', max: 5,
          subs: { s1: { status: 'submitted', at: iso(-1) }, s2: { status: 'checked', score: 5 }, s3: { status: 'submitted', at: iso(-3) }, s6: { status: 'submitted', at: iso(0) } } },
        { id: 'a3', clubId: 'v', teamId: 'k24', title: 'Мектеп сайтының басты беті', due: iso(-3), kind: 'personal', max: 20,
          source: 'github', repo: 'vibecoders-demo/school-site', issue: 12, assignees: ['s1', 's13'],
          subs: { s1: { status: 'checked', score: 11, respScore: 12, comment: 'Мәзір телефонда сыймай тұр', pr: 5, approvals: ['s12'] }, s13: { status: 'redo', score: 11, pr: 6, approvals: [] } } },
        { id: 'a4', clubId: 'r', teamId: 'fll', title: 'Сызық бойымен жүретін робот', due: iso(2), kind: 'personal', max: 10,
          subs: { s10: { status: 'submitted', video: 'https://youtu.be/demo-line-1', at: iso(-4), respScore: 8 }, s4: { status: 'submitted', video: 'https://drive.google.com/demo-line-2', at: iso(-1) } } },
      ],
      // VibeCoders деңгейлері: оқушының қазіргі деңгейі (1-ден басталады)
      vcLevel: { s1: 2, s12: 3, s13: 1, s3: 1 },
      // 1-деңгей жұмыстары сайт арқылы жіберіледі (GitHub 2-деңгейде үйретіледі)
      levelWork: {
        s13: { url: 'https://bekzat-u.github.io/lyceum', prompt: 'Лицейге арналған үш бөлімді сайт жаса: біз туралы, үйірмелер, байланыс.', status: 'submitted', at: iso(-2) },
      },
      // Оқушылардың алғашқы жұмыстары (1-деңгей), сайтта сілтемесімен көрінеді
      firstWorks: [
        { studentId: 's1', title: 'Лицей сайты', url: 'https://aruzhan-t.github.io/lyceum' },
        { studentId: 's12', title: 'Лицей сайты', url: 'https://akbota-n.github.io/lyceum-site' },
        { studentId: 's13', title: 'Лицей сайты (жұмыс үстінде)', url: 'https://bekzat-u.github.io/lyceum' },
      ],
      aiChecks: [],
      // marks: p = келді, l = кешікті, a = жоқ
      attendance: [
        { id: 'at1', teamId: 't8', date: iso(-7), by: 's2', status: 'confirmed', marks: { s1: 'p', s2: 'p', s3: 'p', s4: 'l', s5: 'a', s6: 'p' } },
        { id: 'at2', teamId: 't8', date: iso(-4), by: 's2', status: 'confirmed', marks: { s1: 'p', s2: 'p', s3: 'p', s4: 'p', s5: 'a', s6: 'p' } },
        { id: 'at3', teamId: 'fll', date: iso(-3), by: 's9', status: 'confirmed', marks: { s9: 'p', s10: 'p', s11: 'a', s4: 'p' } },
        { id: 'at4', teamId: 'fll', date: iso(-1), by: 's9', status: 'confirmed', marks: { s9: 'p', s10: 'l', s11: 'a', s4: 'p' } },
        { id: 'at5', teamId: 'k24', date: iso(-2), by: 's12', status: 'confirmed', marks: { s12: 'p', s13: 'p', s1: 'p', s3: 'l' } },
      ],
      solves: [
        ...['s1', 's1', 's1', 's1', 's2', 's2', 's2', 's3', 's3', 's4', 's6', 's7'].map((sid, i) => ({
          studentId: sid, date: iso(-(i % 6)), topic: ['Графтар', 'ДП', 'Жолдар', 'Математика'][i % 4], site: 'Codeforces',
        })),
      ],
      // топик бойынша меңгеру пайызы
      progress: {
        s1: { 'Графтар': 80, 'ДП': 60, 'Жолдар': 45, 'Бинарлық іздеу': 30, 'Математика': 70, 'Ашкөз': 50, 'Ағаштар': 40 },
        s2: { 'Графтар': 75, 'ДП': 50, 'Жолдар': 30, 'Бинарлық іздеу': 70, 'Математика': 55, 'Ашкөз': 25, 'Ағаштар': 45 },
        s3: { 'Графтар': 55, 'ДП': 70, 'Жолдар': 50, 'Бинарлық іздеу': 50, 'Математика': 30, 'Ашкөз': 10, 'Ағаштар': 20 },
        s4: { 'Графтар': 25, 'ДП': 5, 'Жолдар': 45, 'Бинарлық іздеу': 30, 'Математика': 75, 'Ашкөз': 45, 'Ағаштар': 5 },
        s5: { 'Графтар': 20, 'ДП': 15, 'Жолдар': 5, 'Бинарлық іздеу': 5, 'Математика': 25, 'Ашкөз': 5, 'Ағаштар': 5 },
        s6: { 'Графтар': 50, 'ДП': 45, 'Жолдар': 30, 'Бинарлық іздеу': 45, 'Математика': 50, 'Ашкөз': 25, 'Ағаштар': 20 },
        s7: { 'Графтар': 40, 'ДП': 20, 'Жолдар': 35, 'Бинарлық іздеу': 25, 'Математика': 60, 'Ашкөз': 30, 'Ағаштар': 10 },
        s8: { 'Графтар': 20, 'ДП': 10, 'Жолдар': 25, 'Бинарлық іздеу': 15, 'Математика': 40, 'Ашкөз': 10, 'Ағаштар': 5 },
      },
      reminders: [],
    };
  }

  const C5 = (t) => ({ t, max: 5 });
  // Деңгейлер: әр деңгей түсіндіруден басталады (қысқа сабақ, мысал), сосын критерийлері бар тапсырма.
  const VC_LEVELS = [
    { n: 1, title: 'Лицей сайты', know: 'Сайттың бөліктері, ЖИ-мен сайт жасау', make: 'Лицей сайты, жарияланған сілтемесімен',
      lesson: 'Сайт беттерден, бөлімдерден және мәзірден тұрады. ЖИ-ге не керегін нақты жазсаңыз, ол сайттың алғашқы нұсқасын жасап береді.',
      example: '«Лицейге арналған үш бөлімді сайт жаса: біз туралы, үйірмелер, байланыс. Телефонда да дұрыс көрінсін.»',
      criteria: [C5('Сайт жарияланған сілтеме арқылы ашылады'), C5('Телефонда да, компьютерде де дұрыс көрінеді'), C5('Мазмұны бар: лицей туралы, байланыс, кемінде 3 бөлім'), C5('Қолданған промпт қоса жіберілген')] },
    { n: 2, title: 'GitHub', know: 'Репо, commit', make: 'Жобаны репоға салып, GitHub Pages-те жариялау' },
    { n: 3, title: 'ЖИ-мен промпт жазу', know: 'Жақсы промпттың құрылымы', make: 'Промпт арқылы жасалған жұмыс' },
    { n: 4, title: 'Деректер қоры', know: 'Кесте, жазба, сұраныс', make: 'Supabase кестесі бар жоба', note: 'орны ұсыныс' },
    { n: 5, title: 'API', know: 'API не, кілттерді құпия сақтау', make: 'API қолданатын жоба' },
    { n: 6, title: 'MCP', know: 'MCP не, қалай қосылады', make: 'MCP қолданатын шағын жоба' },
    { n: 7, title: 'Рөлдер', know: 'Дизайнер, frontend, backend, тестер, жоба жетекшісі, клиент менеджері', make: 'Әр рөлді шағын тапсырмада сынап, біреуін таңдау' },
    { n: 8, title: 'Командалық жұмыс', know: 'Pull request арқылы бірге жұмыс', make: 'Командамен ортақ жоба' },
    { n: 9, title: 'Тапсырыс алатын команда', know: 'Нақты тапсырыспен жұмыс', make: 'Нақты тапсырыс орындайтын командаға қосылу', note: 'атауы ашық' },
  ];
  root.PBL_SEED = seed;
  root.PBL_LEVELS = VC_LEVELS;
  if (typeof module !== 'undefined') module.exports = { seed, VC_LEVELS };
})(typeof window !== 'undefined' ? window : globalThis);
