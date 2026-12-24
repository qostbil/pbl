// Таза функциялар: экран да, тест те осыларды қолданады.
(function (root) {
  const DAY = 864e5;
  // Жергілікті күн (toISOString UTC береді, түнде бір күн қате болар еді).
  const isoLocal = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const today = () => isoLocal();
  const daysFrom = (iso, now = today()) => Math.round((Date.parse(iso) - Date.parse(now)) / DAY);

  const club = (S, id) => S.clubs.find((c) => c.id === id);
  const team = (S, id) => S.teams.find((t) => t.id === id);
  const student = (S, id) => S.students.find((s) => s.id === id);
  const teacher = (S, id) => S.teachers.find((t) => t.id === id);
  const teamsOf = (S, sid) => S.teams.filter((t) => t.memberIds.includes(sid));
  const clubIdsOf = (S, sid) => [...new Set(teamsOf(S, sid).map((t) => t.clubId))];
  const responsibleTeams = (S, sid) => S.teams.filter((t) => t.responsibleId === sid);

  // Оқушыға тек өз үйірмесінің және өз сыныбына арналған жарыстар көрінеді.
  function competitionsFor(S, sid) {
    const st = student(S, sid), clubs = clubIdsOf(S, sid);
    return S.competitions
      .filter((c) => clubs.includes(c.clubId) && c.grades.includes(st.grade) && daysFrom(c.date) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  // Тек мұғалім растаған белгілер есептеледі. Кешіккен де келді деп саналады.
  function attendanceStats(S, sid) {
    const recs = S.attendance.filter((a) => a.status === 'confirmed' && a.marks[sid]);
    const came = recs.filter((a) => a.marks[sid] !== 'a').length;
    return { total: recs.length, came, pct: recs.length ? Math.round((came / recs.length) * 100) : null };
  }

  function teamAttendancePct(S, teamIds) {
    let total = 0, came = 0;
    for (const a of S.attendance) {
      if (a.status !== 'confirmed' || !teamIds.includes(a.teamId)) continue;
      for (const m of Object.values(a.marks)) { total++; if (m !== 'a') came++; }
    }
    return total ? Math.round((came / total) * 100) : null;
  }

  const solvesOf = (S, sid, days = Infinity) =>
    S.solves.filter((x) => x.studentId === sid && -daysFrom(x.date) < days);
  const totalSolved = (S, sid) => (student(S, sid).solvedBefore || 0) + solvesOf(S, sid).length;

  const LEVELS = [[0, 'Бастаушы'], [50, 'Орта'], [150, 'Облыс'], [300, 'Республика']];
  function level(S, sid) {
    const n = totalSolved(S, sid);
    let i = 0;
    while (i + 1 < LEVELS.length && n >= LEVELS[i + 1][0]) i++;
    const next = LEVELS[i + 1];
    return {
      name: LEVELS[i][1], solved: n,
      next: next ? next[1] : null, left: next ? next[0] - n : 0,
      pct: next ? Math.round(((n - LEVELS[i][0]) / (next[0] - LEVELS[i][0])) * 100) : 100,
    };
  }

  // Келесі сабақ: бүгінгі өтпеген не алдағы күндердің біріншісі.
  function nextSession(S, teamIds, now = new Date()) {
    const list = S.sessions.filter((x) => teamIds.includes(x.teamId));
    let best = null;
    for (const x of list) {
      const [h, m] = x.time.split(':').map(Number);
      const d = new Date(now);
      let add = (x.day - (now.getDay() || 7) + 7) % 7;
      d.setDate(d.getDate() + add); d.setHours(h, m, 0, 0);
      if (d < now) d.setDate(d.getDate() + 7);
      if (!best || d < best.at) best = { ...x, at: d };
    }
    return best;
  }

  const tasksFor = (S, sid) =>
    S.tasks.filter((t) => team(S, t.teamId)?.memberIds.includes(sid)).sort((a, b) => a.due.localeCompare(b.due));

  // Командалық тапсырманы бір мүше жіберсе, бүкіл командаға есептеледі.
  function subOf(S, task, sid) {
    if (task.subs[sid]) return task.subs[sid];
    if (task.kind === 'team') {
      const m = team(S, task.teamId).memberIds.find((id) => task.subs[id]);
      if (m) return task.subs[m];
    }
    return null;
  }

  function taskState(S, task, sid) {
    const s = subOf(S, task, sid);
    if (s) return s.status; // submitted | checked | redo
    return daysFrom(task.due) < 0 ? 'late' : 'todo';
  }

  function missing(S, task) {
    const t = team(S, task.teamId);
    if (task.kind === 'team') return Object.keys(task.subs).length ? [] : t.memberIds.slice();
    return t.memberIds.filter((id) => !task.subs[id]);
  }

  const reviewQueue = (S, clubIds) =>
    S.tasks.filter((t) => clubIds.includes(t.clubId)).flatMap((t) =>
      Object.entries(t.subs).filter(([, s]) => s.status === 'submitted').map(([sid, s]) => ({ task: t, sid, sub: s })));

  const pendingAttendance = (S, clubIds) =>
    S.attendance.filter((a) => a.status === 'pending' && clubIds.includes(team(S, a.teamId).clubId));

  // Соңғы 3 расталған сабақтың бәріне келмеген оқушылар.
  function absentStreaks(S, teamId, n = 3) {
    const recs = S.attendance.filter((a) => a.teamId === teamId && a.status === 'confirmed')
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
    if (recs.length < n) return [];
    return team(S, teamId).memberIds.filter((sid) => recs.every((r) => r.marks[sid] === 'a'));
  }

  function alerts(S, clubIds) {
    const out = [];
    for (const a of pendingAttendance(S, clubIds)) {
      const t = team(S, a.teamId);
      out.push({ clubId: t.clubId, icon: '✓', text: 'Қатысу растауды күтуде', sub: `${t.name} · ${student(S, a.by).name}` });
    }
    for (const t of S.teams.filter((t) => clubIds.includes(t.clubId)))
      for (const sid of absentStreaks(S, t.id, 2))
        out.push({ clubId: t.clubId, icon: '!', text: `${student(S, sid).name} соңғы сабақтарға келмеді`, sub: t.name });
    for (const task of S.tasks.filter((t) => clubIds.includes(t.clubId))) {
      const d = daysFrom(task.due), miss = missing(S, task).length;
      if (d >= 0 && d <= 2 && miss) out.push({ clubId: task.clubId, icon: String(miss), text: `«${task.title}»: ${miss} оқушы әлі жібермеді`, sub: `мерзімі ${d === 0 ? 'бүгін' : d === 1 ? 'ертең' : d + ' күнде'}` });
    }
    for (const c of S.competitions.filter((c) => clubIds.includes(c.clubId))) {
      const d = daysFrom(c.date);
      if (d >= 0 && d <= 3) out.push({ clubId: c.clubId, icon: String(d), text: `${c.title} ${d ? d + ' күннен кейін' : 'бүгін'}`, sub: `${c.registered.length} оқушы тіркелген` });
    }
    return out;
  }

  // --- өзгерістер ---
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);

  // Жауапты оқушы жібереді; мұғалім растағанша белгі алдын ала тұрады.
  function submitAttendance(S, teamId, marks, by, date = today()) {
    S.attendance = S.attendance.filter((a) => !(a.teamId === teamId && a.date === date && a.status === 'pending'));
    const rec = { id: uid('at'), teamId, date, by, status: 'pending', marks: { ...marks } };
    S.attendance.push(rec);
    return rec;
  }
  function confirmAttendance(S, id, marks) {
    const a = S.attendance.find((x) => x.id === id);
    if (!a) return;
    if (marks) a.marks = { ...marks };
    // Сол күнгі бұрын расталғанын жаңасы алмастырады.
    S.attendance = S.attendance.filter((x) => x === a || !(x.teamId === a.teamId && x.date === a.date));
    a.status = 'confirmed';
  }
  function submitTask(S, taskId, sid, note) {
    const t = S.tasks.find((x) => x.id === taskId);
    t.subs[sid] = { status: 'submitted', note: note || '', at: today() };
  }
  function checkTask(S, taskId, sid, score, comment, redo) {
    const t = S.tasks.find((x) => x.id === taskId);
    const s = Math.max(0, Math.min(t.max, Number(score) || 0));
    t.subs[sid] = { ...t.subs[sid], status: redo ? 'redo' : 'checked', score: s, comment: comment || '' };
  }
  function addSolve(S, sid, topic, site) { S.solves.push({ studentId: sid, date: today(), topic, site: site || 'Codeforces' }); }
  function toggleRegister(S, compId, sid) {
    const c = S.competitions.find((x) => x.id === compId);
    c.registered = c.registered.includes(sid) ? c.registered.filter((x) => x !== sid) : [...c.registered, sid];
  }
  function addTask(S, { clubId, teamId, title, due, kind, max }) {
    const t = { id: uid('a'), clubId, teamId, title, due, kind, max: Number(max) || 10, subs: {} };
    S.tasks.push(t); return t;
  }
  function addCompetition(S, { clubId, title, date, place, grades }) {
    const c = { id: uid('c'), clubId, title, date, place, grades, registered: [] };
    S.competitions.push(c); return c;
  }
  function setResponsible(S, teamId, sid) {
    const t = team(S, teamId);
    if (t.memberIds.includes(sid)) t.responsibleId = sid;
  }
  function remind(S, taskId, sid, by) { S.reminders.push({ taskId, studentId: sid, by, date: today() }); }
  const remindersFor = (S, sid) => S.reminders.filter((r) => r.studentId === sid);

  const API = {
    today, isoLocal, daysFrom, club, team, student, teacher, teamsOf, clubIdsOf, responsibleTeams,
    competitionsFor, attendanceStats, teamAttendancePct, solvesOf, totalSolved, level, nextSession,
    tasksFor, subOf, taskState, missing, reviewQueue, pendingAttendance, absentStreaks, alerts,
    submitAttendance, confirmAttendance, submitTask, checkTask, addSolve, toggleRegister,
    addTask, addCompetition, setResponsible, remind, remindersFor,
  };
  root.PBL = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
