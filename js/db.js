// Supabase деректер қабаты: кестелерді оқиды да, сайттың бұрынғы күйі (S) пішініне келтіреді; өзгерістер pbl_* функциялары арқылы жазылады.
(function (root) {
  const TABLES = ['pbl_people', 'pbl_clubs', 'pbl_club_teachers', 'pbl_teams', 'pbl_team_members', 'pbl_sessions', 'pbl_competitions',
    'pbl_registrations', 'pbl_tasks', 'pbl_submissions', 'pbl_level_work', 'pbl_ai_checks', 'pbl_attendance', 'pbl_solves',
    'pbl_progress', 'pbl_reminders', 'pbl_first_works'];
  // null мәндерді алып тастайды: экран «жоқ» дегенді undefined деп күтеді.
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
  const by = (rows, key) => rows.reduce((m, x) => ((m[x[key]] ||= []).push(x), m), {});

  function toState(r) {
    const members = by(r.pbl_team_members, 'team_id'), subs = by(r.pbl_submissions, 'task_id'), regs = by(r.pbl_registrations, 'competition_id');
    const teamClub = Object.fromEntries(r.pbl_teams.map((t) => [t.id, t.club_id]));
    const sub = (s) => clean({ status: s.status, note: s.note, video: s.video, pr: s.pr, approvals: s.approvals || [], merged: s.merged || undefined,
      score: s.score, comment: s.comment, respScore: s.resp_score, respComment: s.resp_comment, at: s.at });
    const progress = {};
    for (const p of r.pbl_progress) (progress[p.student_id] ||= {})[p.topic] = p.pct;
    return {
      version: 2, db: true,
      clubs: r.pbl_clubs.map((c) => ({ id: c.id, name: c.name, short: c.short, color: c.color, room: c.room || '', topics: c.topics || [] })),
      sessions: r.pbl_sessions.filter((s) => teamClub[s.team_id]).map((s) => ({ clubId: teamClub[s.team_id], teamId: s.team_id, day: s.day, time: s.time })),
      teachers: r.pbl_people.filter((p) => p.role === 'teacher').map((p) => ({ id: p.id, name: p.name,
        clubIds: r.pbl_club_teachers.filter((c) => c.teacher_id === p.id).map((c) => c.club_id) })),
      students: r.pbl_people.filter((p) => p.role === 'student').map((p) => clean({ id: p.id, name: p.name, cls: p.cls || '', grade: p.grade, github: p.github, solvedBefore: p.solved_before })),
      teams: r.pbl_teams.map((t) => clean({ id: t.id, clubId: t.club_id, name: t.name, memberIds: (members[t.id] || []).map((m) => m.student_id), responsibleId: t.responsible_id })),
      competitions: r.pbl_competitions.map((c) => ({ id: c.id, clubId: c.club_id, title: c.title, date: c.date, place: c.place || '', grades: c.grades || [],
        registered: (regs[c.id] || []).map((x) => x.student_id) })),
      tasks: r.pbl_tasks.map((t) => clean({ id: t.id, clubId: t.club_id, teamId: t.team_id, title: t.title, due: t.due, kind: t.kind, max: t.max,
        source: t.source, repo: t.repo, issue: t.issue, assignees: t.assignees || [],
        subs: Object.fromEntries((subs[t.id] || []).map((s) => [s.student_id, sub(s)])) })),
      vcLevel: Object.fromEntries(r.pbl_people.filter((p) => p.role === 'student').map((p) => [p.id, p.vc_level])),
      levelWork: Object.fromEntries(r.pbl_level_work.map((w) => [w.student_id, clean({ url: w.url, prompt: w.prompt, status: w.status, at: w.at, ai: w.ai,
        score: w.score, comment: w.comment, respScore: w.resp_score, respComment: w.resp_comment })])),
      firstWorks: r.pbl_first_works.map((f) => ({ studentId: f.student_id, title: f.title, url: f.url })),
      aiChecks: r.pbl_ai_checks.map((c) => ({ studentId: c.student_id, date: c.date })),
      attendance: r.pbl_attendance.map((a) => ({ id: a.id, teamId: a.team_id, date: a.date, by: a.by, status: a.status, marks: a.marks || {} })),
      solves: r.pbl_solves.map((s) => ({ studentId: s.student_id, date: s.date, topic: s.topic, site: s.site })),
      progress,
      reminders: r.pbl_reminders.map((x) => ({ taskId: x.task_id, studentId: x.student_id, by: x.by, date: x.date })),
    };
  }

  // Сайттағы рөл: мұғалім, бір командаға жауапты оқушы не жай оқушы.
  function roleOf(r, uid) {
    const p = r.pbl_people.find((x) => x.id === uid);
    if (!p) return null;
    return { id: uid, role: p.role === 'teacher' ? 'teacher' : r.pbl_teams.some((t) => t.responsible_id === uid) ? 'resp' : 'student' };
  }

  let sb = null, cfg = null;
  const fail = (error) => { if (error) throw error; };
  const API = {
    toState, roleOf,
    connect(c) { cfg = c; sb = root.supabase.createClient(c.supabaseUrl, c.supabaseKey); },
    email: (login) => (login.includes('@') ? login.trim() : `${login.trim().toLowerCase()}@${cfg.loginDomain}`),
    async signIn(login, password) { fail((await sb.auth.signInWithPassword({ email: API.email(login), password })).error); },
    async signOut() { await sb.auth.signOut(); },
    async userId() { const { data } = await sb.auth.getSession(); return data.session?.user?.id || null; },
    // shortcut: әр кесте бір сұраныспен, Supabase әдепкі шегі 1000 жол; қатысу мен есептер көбейгенде күн бойынша сүзу керек.
    async load(uid) {
      const res = await Promise.all(TABLES.map((t) => sb.from(t).select('*')));
      res.forEach((x) => fail(x.error));
      const rows = Object.fromEntries(TABLES.map((t, i) => [t, res[i].data]));
      return { S: toState(rows), me: roleOf(rows, uid) };
    },
    async call(fn, args) { fail((await sb.rpc('pbl_' + fn, args)).error); },
    async createStudent(body) {
      const { data, error } = await sb.functions.invoke('pbl-create-student', { body });
      if (error) { const msg = await error.context?.json?.().then((j) => j.error).catch(() => null); throw new Error(msg || error.message); }
      return data;
    },
  };
  root.PBL_DB = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
