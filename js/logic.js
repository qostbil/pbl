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

  // GitHub issue тек тағайындалған оқушының бетінде шығады.
  const tasksFor = (S, sid) =>
    S.tasks.filter((t) => (t.source === 'github' ? t.assignees.includes(sid) : team(S, t.teamId)?.memberIds.includes(sid)))
      .sort((a, b) => a.due.localeCompare(b.due));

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
    if (task.source === 'github' && task.kind !== 'team') return task.assignees.filter((id) => !task.subs[id]);
    if (task.kind === 'team') return Object.keys(task.subs).length ? [] : t.memberIds.slice();
    return t.memberIds.filter((id) => !task.subs[id]);
  }

  // 1-деңгей жұмысы сайт арқылы келеді, сондықтан кезекте бөлек жол болып тұрады.
  const LEVEL_TASK = { id: 'L1', clubId: 'v', title: '1-деңгей: Лицей сайты', max: 20, level: 1 };
  // «Маған тексеруге келгендер»: ең ескісі жоғарыда.
  function reviewQueue(S, clubIds) {
    const items = S.tasks.filter((t) => clubIds.includes(t.clubId)).flatMap((t) =>
      Object.entries(t.subs).filter(([, s]) => s.status === 'submitted').map(([sid, s]) => ({ task: t, sid, sub: s })));
    if (clubIds.includes('v'))
      for (const [sid, w] of Object.entries(S.levelWork || {})) if (w.status === 'submitted') items.push({ task: LEVEL_TASK, sid, sub: w });
    return items.sort((a, b) => (a.sub.at || '').localeCompare(b.sub.at || ''));
  }
  // Жауапты оқушы өз командасының жұмысын тексереді, бірақ өз жұмысын емес.
  const respQueue = (S, sid) => {
    const teams = responsibleTeams(S, sid);
    return reviewQueue(S, [...new Set(teams.map((t) => t.clubId))])
      .filter((x) => x.sid !== sid && teams.some((t) => t.memberIds.includes(x.sid) && (x.task.level || t.id === x.task.teamId)));
  };
  const subFor = (S, taskId, sid) => (taskId === 'L1' ? S.levelWork[sid] : S.tasks.find((t) => t.id === taskId).subs[sid]);
  const maxFor = (S, taskId) => (taskId === 'L1' ? LEVEL_TASK.max : S.tasks.find((t) => t.id === taskId).max);
  const clamp = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
  // Екі баға қатар тұрады; айырмасы ең көп ұпайдың 30%-ынан көп болса белгі шығады.
  const gradeGap = (max, sub) => sub.respScore != null && sub.score != null && Math.abs(sub.respScore - sub.score) >= max * 0.3;

  // PR ережесі: ешкім өз жұмысын өзі мақұлдамайды да, біріктірмейді де; кемінде бір мақұлдау керек.
  function approvePR(S, taskId, author, by) {
    const sub = subFor(S, taskId, author);
    if (!sub?.pr || by === author) return false;
    if (!sub.approvals.includes(by)) sub.approvals.push(by);
    return true;
  }
  const canMerge = (sub, author, by, isTeacher) =>
    !!sub?.pr && !sub.merged && by !== author && (isTeacher || sub.approvals.some((a) => a !== author));
  function mergePR(S, taskId, author, by, isTeacher) {
    const sub = subFor(S, taskId, author);
    if (!canMerge(sub, author, by, isTeacher)) return false;
    if (isTeacher && !sub.approvals.includes(by)) sub.approvals.push(by);
    sub.merged = true; sub.status = 'checked';
    return true;
  }
  function respGrade(S, taskId, sid, score, comment, redo) {
    const sub = subFor(S, taskId, sid);
    sub.respScore = clamp(score, maxFor(S, taskId)); sub.respComment = comment || '';
    if (redo) sub.status = 'redo';
  }

  // --- VibeCoders деңгейлері ---
  const levelOf = (S, sid) => S.vcLevel?.[sid] || 1;
  function linkGithub(S, sid, login) {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(login)) return false;
    student(S, sid).github = login; return true;
  }
  function submitLevelWork(S, sid, url, prompt) {
    if (!/^https?:\/\/\S+$/.test(url)) return false;
    S.levelWork[sid] = { url, prompt: prompt || '', status: 'submitted', at: today() };
    return true;
  }
  const AI_LIMIT = 3;
  const aiLeft = (S, sid) => AI_LIMIT - S.aiChecks.filter((c) => c.studentId === sid && c.date === today()).length;
  // shortcut: ЖИ тексеруі үлгі ғана, нақты API жоқ; нақтысы кілттері серверде тұратын функцияға көшеді.
  function aiCheck(S, sid, criteria) {
    const w = S.levelWork[sid];
    if (!w || aiLeft(S, sid) <= 0) return null;
    S.aiChecks.push({ studentId: sid, date: today() });
    const h = [...w.url].reduce((a, c) => a + c.charCodeAt(0), 0);
    const res = criteria.map((c, i) => {
      if (i === 0) return /^https:\/\//.test(w.url) ? [5, 'Сілтеме ашылады деп есептелді'] : [2, 'Сілтеме https арқылы ашылмайды'];
      if (i === 3) return w.prompt.trim().length >= 20 ? [5, 'Промпт қоса жіберілген'] : [0, 'Промпт жоқ не тым қысқа'];
      const v = 3 + ((h + i) % 3);
      return [v, v === 5 ? 'Талапқа сай' : i === 1 ? 'Телефонда кей бөлімдер сыймай тұр' : 'Бөлімдердің біріне мазмұн қосу керек'];
    });
    w.ai = { at: today(), scores: res.map((r) => r[0]), comments: res.map((r) => r[1]) };
    return w.ai;
  }
  function gradeLevelWork(S, sid, score, comment, redo) {
    const w = S.levelWork[sid];
    w.score = clamp(score, LEVEL_TASK.max); w.comment = comment || ''; w.status = redo ? 'redo' : 'checked';
    if (!redo) S.vcLevel[sid] = Math.max(levelOf(S, sid), 2);
  }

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
  // Робототехникада бейне сілтемесі (YouTube/Drive) жіберіледі.
  function submitTask(S, taskId, sid, note, video) {
    const t = S.tasks.find((x) => x.id === taskId);
    if (t.source === 'github') return false; // VibeCoders жұмысы GitHub-та PR болып келеді
    t.subs[sid] = { status: 'submitted', note: note || '', video: video || undefined, at: today() };
    return true;
  }
  function checkTask(S, taskId, sid, score, comment, redo) {
    if (taskId === 'L1') return gradeLevelWork(S, sid, score, comment, redo);
    const t = S.tasks.find((x) => x.id === taskId);
    t.subs[sid] = { ...t.subs[sid], status: redo ? 'redo' : 'checked', score: clamp(score, t.max), comment: comment || '' };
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
    tasksFor, subOf, taskState, missing, reviewQueue, respQueue, subFor, gradeGap, approvePR, canMerge, mergePR, respGrade,
    levelOf, linkGithub, submitLevelWork, aiLeft, aiCheck, gradeLevelWork, LEVEL_TASK, pendingAttendance, absentStreaks, alerts,
    submitAttendance, confirmAttendance, submitTask, checkTask, addSolve, toggleRegister,
    addTask, addCompetition, setResponsible, remind, remindersFor,
  };
  root.PBL = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
