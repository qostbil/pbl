(function () {
  const P = window.PBL;
  const KEY = 'pbl-demo-v1', UKEY = 'pbl-user';
  // localStorage жоқ не тыйым салынған браузерде жадта ғана сақталады.
  const mem = {};
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    del: (k) => { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } },
  };
  // Supabase бапталса, деректер базадан; әйтпесе демо (браузердің localStorage-ы).
  const cfg = window.PBL_CONFIG || {};
  const DB = cfg.supabaseUrl && cfg.supabaseKey && window.supabase && window.PBL_DB;
  let S = DB ? null : load();
  let me = DB ? null : JSON.parse(store.get(UKEY) || 'null');
  let uid = null;
  const draft = {}; // жауапты оқушының сақталмаған белгілері, teamId → marks

  function load() {
    try { const s = JSON.parse(store.get(KEY)); if (s && s.version === 2) return s; } catch (e) { /* бүлінген болса, жаңадан */ }
    return window.PBL_SEED();
  }
  const save = () => { if (!DB) store.set(KEY, JSON.stringify(S)); };
  // Экранда бірден өзгереді, базаға фонда жазылады; база қабылдамаса, деректер қайта жүктеледі.
  const sync = (fn, args) => DB && DB.call(fn, args).catch((e) => { toast('Сақталмады: ' + (e.message || 'қате')); reload(); });
  async function reload() {
    try { uid = await DB.userId(); ({ S, me } = uid ? await DB.load(uid) : { S: null, me: null }); }
    catch (e) { S = null; me = null; toast('Базаға қосылмады: ' + (e.message || 'қате')); }
    render();
  }

  // ---------- көмекшілер ----------
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'];
  const DAYS = ['Жексенбі', 'Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі'];
  const dmy = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MON[m - 1]}`; };
  const rel = (iso) => { const n = P.daysFrom(iso); return n === 0 ? 'бүгін' : n === 1 ? 'ертең' : n === -1 ? 'кеше' : dmy(iso); };
  const AV = ['#2f5bff', '#ff7a1a', '#0fb5a6', '#e5484d', '#7a5af8', '#12a150', '#3b4456'];
  const av = (name, i = 0, cls = '') => `<span class="av ${cls}" style="background:${AV[i % AV.length]}" aria-hidden="true">${esc(name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</span>`;
  const avS = (sid, cls = '') => av(P.student(S, sid)?.name ?? '?', S.students.findIndex((s) => s.id === sid), cls);
  const nm = (sid) => esc(P.student(S, sid)?.name ?? '—');
  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    task: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8"/>',
    team: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M6.5 20c.6-3.4 2.8-5 5.5-5s4.9 1.6 5.5 5"/>',
    chk: '<path d="M4 12l5 5 11-11"/>', plus: '<path d="M12 5v14M5 12h14"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', users: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>',
  };
  const ic = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const clubDot = (cid) => `<span class="club" style="background:${P.club(S, cid).color}" aria-hidden="true"></span>`;
  const empty = (t) => `<div class="empty">${t}</div>`;

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.append(t); setTimeout(() => t.remove(), 2600);
  }

  // Форма терезесі: fields HTML, onSubmit(FormData) → false болса жабылмайды.
  function ask(title, fields, okText, onSubmit) {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><h3>${title}</h3>${fields}<div class="row"><button class="btn g" value="cancel" formnovalidate>Бас тарту</button><button class="btn" value="ok">${okText}</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { if (d.returnValue === 'ok') { onSubmit(new FormData(d.querySelector('form')), d); save(); render(); } d.remove(); });
    d.showModal();
  }

  // ---------- рөлдер мен кіру ----------
  const ACCOUNTS = [
    { role: 'student', id: 's1', sub: '8B · оқушы', hint: 'Өз сабағы, тапсырмалары мен жарыстары' },
    { role: 'resp', id: 's2', sub: '8A · жауапты оқушы', hint: 'Командасының қатысуы мен тапсырмалары' },
    { role: 'teacher', id: 'nurlan', sub: 'Олимпиада мұғалімі', hint: 'Бір үйірменің беті' },
    { role: 'teacher', id: 'bagdaulet', sub: '3 үйірме мұғалімі', hint: 'Барлық үйірменің шолуы' },
  ];
  const accName = (a) => (a.role === 'teacher' ? P.teacher(S, a.id).name : P.student(S, a.id).name);
    const home = () => !me ? '#login' : me.role === 'student' ? '#s' : me.role === 'resp' ? '#r' : '#m';

  function viewLogin() {
    if (DB) return `<div class="login"><div class="logo"><i>PBL</i>PBL</div>
      <h1>Үйірмелер мен жобалар бір жерде</h1>
      <p>Мұғалім берген логин мен құпиясөзбен кіріңіз. Мұғалімдер email-мен кіреді.</p>
      <form class="c" id="signin" style="max-width:360px;margin:0 auto;display:grid;gap:10px;text-align:left">
        <label>Логин<input name="login" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>
        <label>Құпиясөз<input name="password" type="password" required autocomplete="current-password"></label>
        <button class="btn">Кіру</button></form>
      <p class="k">Құпиясөзді ұмытсаңыз, мұғаліміңізге айтыңыз.</p></div>`;
    return `<div class="login"><div class="logo"><i>PBL</i>PBL</div>
      <h1>Үйірмелер мен жобалар бір жерде</h1>
      <p>Project Based Learning [жобаға негізделген оқыту]. Олимпиада, робототехника және VibeCoders. Бұл демо нұсқа: аккаунтты таңдап кіріңіз. Барлық аттар мен сандар үлгі ғана.</p>
      <div class="accounts">${ACCOUNTS.map((a, i) => `<button class="acc" data-act="login" data-i="${i}">${av(accName(a), i)}<span><b>${esc(accName(a))}</b><small>${a.sub}</small><small>${a.hint}</small></span></button>`).join('')}</div>
      <p style="margin-top:24px"><button class="btn g sm" data-act="reset">Демо деректерді басынан бастау</button></p></div>`;
  }

  // ---------- қаңқа ----------
  function shell(navItems, body, extraNav = '') {
    const route = location.hash;
    const on = (h) => route === h || (h.length > 3 && route.startsWith(h + '-'));
    const acc = ACCOUNTS.find((a) => a.role === me.role && a.id === me.id) || { ...me, sub: me.role === 'teacher' ? 'мұғалім' : 'оқушы' };
    const links = navItems.map(([h, k, t, n]) => `<a href="${h}" class="${on(h) ? 'on' : ''}" ${on(h) ? 'aria-current="page"' : ''}>${ic(k)}${t}${n ? `<span class="cnt">${n}</span>` : ''}</a>`).join('');
    return `<div class="app">
      <header class="top"><a class="logo" href="${home()}"><i>PBL</i>PBL</a><span class="sp"></span>
        <div class="me">${av(accName(acc), Math.max(0, ACCOUNTS.indexOf(acc)))}<div>${esc(accName(acc))}<small>${acc.sub}</small></div></div>
        <button class="out" data-act="logout">Шығу</button></header>
      <nav class="nav" aria-label="Мәзір">${links}${extraNav}</nav>
      <main class="body" id="main">${body}</main>
      <nav class="tabbar" aria-label="Мәзір">${navItems.slice(0, 5).map(([h, k, t]) => `<a href="${h}" class="${on(h) ? 'on' : ''}">${ic(k)}${t}</a>`).join('')}</nav>
    </div>`;
  }

  // ---------- оқушы ----------
  const taskChip = (task, sid) => {
    const st = P.taskState(S, task, sid), sub = P.subOf(S, task, sid), d = P.daysFrom(task.due);
    if (st === 'checked') return `<span class="chip ok">${sub.score} / ${task.max}</span>`;
    if (st === 'redo') return '<span class="chip bad">қайта жасау</span>';
    if (st === 'submitted') return '<span class="chip b">тексеруде</span>';
    if (st === 'late') return '<span class="chip bad">мерзімі өтті</span>';
    return `<span class="chip ${d <= 1 ? 'w' : ''}">${rel(task.due)}</span>`;
  };
  const taskSub = (task, sid) => {
    const sub = P.subOf(S, task, sid), c = P.club(S, task.clubId).short;
    const kind = task.kind === 'team' ? 'командалық' : 'жеке';
    const rem = P.remindersFor(S, sid).some((r) => r.taskId === task.id) && !sub ? ' · жауапты оқушы еске салды' : '';
    const gh = task.source === 'github' ? ` · GitHub issue #${task.issue}` : '';
    return `${c} · ${kind}${gh}${sub?.comment ? ' · мұғалім пікірі: ' + esc(sub.comment) : ''}${sub?.respComment ? ' · жауапты оқушы: ' + esc(sub.respComment) : ''}${rem}`;
  };
  const ghUrl = (t, sub) => `https://github.com/${t.repo}/${sub?.pr ? 'pull/' + sub.pr : 'issues/' + t.issue}`;
  const ghLink = (t, sub, label) => `<a class="btn g sm" href="${esc(ghUrl(t, sub))}" target="_blank" rel="noopener">${label || (sub?.pr ? 'PR #' + sub.pr : 'Issue #' + t.issue)} ↗</a>`;
  const extLink = (url, label) => /^https?:\/\//.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label || url)}</a>` : esc(url || '');
  const compRow = (c, sid, withBtn = true) => {
    const [, cm, cd] = c.date.split('-').map(Number), reg = c.registered.includes(sid);
    const btn = !withBtn ? '' : reg ? `<button class="chip ok" data-act="reg" data-c="${c.id}" style="border:0" title="Тіркеуден шығу">тіркелдім</button>` : `<button class="btn sm" data-act="reg" data-c="${c.id}">Тіркелу</button>`;
    return `<div class="li"><div class="date"><div><b>${cd}</b><br><small>${MON[cm - 1]}</small></div></div><div class="t">${esc(c.title)}<small>${esc(c.place)} · ${P.club(S, c.clubId).short}</small></div>${btn}</div>`;
  };

  function studentNav(sid) {
    const open = P.tasksFor(S, sid).filter((t) => ['todo', 'redo', 'late'].includes(P.taskState(S, t, sid))).length;
    const items = [['#s', 'home', 'Басты бет'], ['#s-tasks', 'task', 'Тапсырмалар', open || ''], ['#s-comps', 'cup', 'Жарыстар'], ['#s-team', 'team', 'Командам']];
    const clubs = P.clubIdsOf(S, sid).map((c) => `<a href="#s-team">${`<span class="dot" style="background:${P.club(S, c).color}"></span>`}${P.club(S, c).short}</a>`).join('');
    return { items, extra: `<h6>Үйірмелерім</h6>${clubs}` };
  }

  function viewStudentHome(sid) {
    const st = P.student(S, sid), teams = P.teamsOf(S, sid), clubs = P.clubIdsOf(S, sid);
    const ns = P.nextSession(S, teams.map((t) => t.id));
    const inOlymp = clubs.includes('o');
    const lv = P.level(S, sid), att = P.attendanceStats(S, sid);
    const week = [...Array(7)].map((_, i) => S.solves.filter((x) => x.studentId === sid && P.daysFrom(x.date) === i - 6).length);
    const nsText = ns ? `${ns.at.toDateString() === new Date().toDateString() ? 'Бүгін' : DAYS[ns.at.getDay()]} ${ns.time} · ${P.club(S, ns.clubId).short} · ${P.club(S, ns.clubId).room}` : 'Сабақ кестесі жоқ';
    const tasks = P.tasksFor(S, sid).filter((t) => P.taskState(S, t, sid) !== 'checked' || P.daysFrom(t.due) >= -7).slice(0, 4);
    const comps = P.competitionsFor(S, sid).slice(0, 3);
    const prog = S.progress[sid] || {};
    const weak = Object.entries(prog).sort((a, b) => a[1] - b[1])[0];
    return `
    <div class="hello"><h3>Қайырлы күн, ${esc(st.name.split(' ')[0])}</h3><span class="chip b">${ic('cal')}${esc(nsText)}</span><span class="sp"></span>
      ${inOlymp ? `<button class="btn" data-act="solve">${ic('plus')}Шығарған есепті қосу</button>` : ''}</div>
    ${inOlymp ? `<div class="c s4" style="display:flex;gap:16px;align-items:center"><div class="ring" style="background:conic-gradient(var(--b) ${lv.pct}%,var(--b2) 0)"><i>${lv.pct}%</i></div><div><div class="k">Деңгейім</div><div class="big">${lv.name}</div><div class="k">${lv.next ? `${lv.next} деңгейіне ${lv.left} есеп қалды` : 'Ең жоғары деңгей'}</div></div></div>
    <div class="c s4"><div class="k">Осы аптада шығарылды</div><div class="big">${week.reduce((a, b) => a + b, 0)} есеп</div><div class="spark" aria-hidden="true">${week.map((v, j) => `<span class="${j === 6 ? 't' : ''}" style="height:${6 + v * 12}px"></span>`).join('')}</div></div>` : ''}
    <div class="c ${inOlymp ? 's4' : 's6'}"><div class="k">Сабаққа қатысу</div><div class="big">${att.pct ?? '—'}${att.pct != null ? '%' : ''}</div><div class="bar" style="margin:10px 0 8px"><span style="width:${att.pct || 0}%"></span></div><div class="k">${att.total ? `${att.total} сабақтың ${att.came}-іне келдім` : 'Әзірге расталған белгі жоқ'}</div></div>
    <div class="c s7"><h4>Тапсырмалар <a href="#s-tasks">Барлығы</a></h4>${tasks.map((t) => `<div class="li">${clubDot(t.clubId)}<div class="t">${esc(t.title)}<small>${taskSub(t, sid)}</small></div>${taskChip(t, sid)}</div>`).join('') || empty('Тапсырма жоқ')}</div>
    <div class="c s5"><h4>Маған арналған жарыстар <a href="#s-comps">Барлығы</a></h4>${comps.map((c) => compRow(c, sid)).join('') || empty('Алдағы жарыс жоқ')}</div>
    ${inOlymp ? `<div class="c s7"><h4>Тақырыптар картасы ${weak ? `<span class="k">Келесі тақырып: ${esc(weak[0].toLowerCase())}</span>` : ''}</h4>${Object.entries(prog).map(([t, p]) => `<div class="trow"><span>${esc(t)}</span><div class="bar"><span style="width:${p}%"></span></div><b>${p}%</b></div>`).join('') || empty('Әзірге дерек жоқ')}</div>` : ''}
    ${clubs.includes('v') ? vcBlock(sid) : ''}
    <div class="c s5"><h4>Командам <a href="#s-team">Ашу</a></h4>${teams.map((t) => `<div class="li"><div class="avs">${t.memberIds.slice(0, 5).map((m) => avS(m)).join('')}</div><div class="t">${esc(t.name)}<small>${t.memberIds.length} мүше · жауапты: ${nm(t.responsibleId)}</small></div>${clubDot(t.clubId)}</div>`).join('')}</div>`;
  }

  // VibeCoders: GitHub байланысы, деңгейлер жолы және қазіргі деңгей.
  function vcBlock(sid) {
    const st = P.student(S, sid), cur = P.levelOf(S, sid), L = window.PBL_LEVELS;
    const gh = st.github ? `<span class="chip ok">GitHub: ${esc(st.github)}</span>`
      : `<div class="banner" style="background:var(--v,#0fb5a6)"><div class="t"><b>GitHub-ты байланыстыр</b><small>VibeCoders тапсырмалары GitHub Issues-тен келеді</small></div><button class="btn" data-act="ghlink">Байланыстыру</button></div>`;
    const path = L.map((l) => `<div class="trow" style="grid-template-columns:28px minmax(0,1fr) auto"><b style="color:${l.n < cur ? 'var(--ok)' : l.n === cur ? 'var(--b)' : 'var(--mu)'}">${l.n < cur ? '✓' : l.n}</b><span ${l.n > cur ? 'class="k"' : ''}>${esc(l.title)}${l.note ? ` <span class="k">(${esc(l.note)})</span>` : ''}</span>${l.n === cur ? '<span class="chip b">қазір</span>' : ''}</div>`).join('');
    const lv = L[cur - 1], w = S.levelWork[sid];
    let task = '';
    if (lv.criteria) {
      const ai = w?.ai ? `<div class="mem" style="margin-top:10px"><b>ЖИ тексеруі <span class="chip w">үлгі нәтиже</span></b>${lv.criteria.map((c, i) => `<div class="trow" style="grid-template-columns:minmax(0,1fr) 42px"><span>${esc(c.t)}<br><span class="k">${esc(w.ai.comments[i])}</span></span><b>${w.ai.scores[i]} / ${c.max}</b></div>`).join('')}<div class="k">Соңғы бағаны мұғалім не жауапты оқушы растайды.</div></div>` : '';
      const state = !w ? '' : w.status === 'checked' ? `<span class="chip ok">${w.score} / 20</span>` : w.status === 'redo' ? '<span class="chip bad">қайта жасау</span>' : '<span class="chip b">тексеруде</span>';
      task = `<h5 style="margin:14px 0 6px">Тапсырма ${state}</h5><ol style="margin:0;padding-left:18px">${lv.criteria.map((c) => `<li>${esc(c.t)} · ${c.max} ұпай</li>`).join('')}</ol>
        ${w ? `<div class="k" style="margin-top:6px">Жіберілгені: ${extLink(w.url)}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" data-act="lvlsend">${w ? 'Қайта жіберу' : 'Жұмысты жіберу'}</button>${w && w.status !== 'checked' ? `<button class="btn g sm" data-act="aicheck" ${P.aiLeft(S, sid) <= 0 ? 'disabled' : ''}>ЖИ-мен тексеру (бүгін ${P.aiLeft(S, sid)} рет қалды)</button>` : ''}</div>${ai}`;
    } else task = `<p class="k">Тапсырмасы: ${esc(lv.make)}. Критерийлері кейін қосылады.</p>`;
    return `<div class="c s7"><h4>VibeCoders: ${cur}-деңгей, ${esc(lv.title)} ${gh}</h4>
      ${lv.lesson ? `<h5 style="margin:0 0 4px">Қысқа сабақ</h5><p style="margin:0 0 8px">${esc(lv.lesson)}</p><h5 style="margin:0 0 4px">Мысал</h5><p style="margin:0" class="k">${esc(lv.example)}</p>` : `<p style="margin:0">Не білесіз: ${esc(lv.know)}</p>`}
      ${task}</div>
    <div class="c s5"><h4>Деңгейлер жолы</h4>${path}<p class="k" style="margin:8px 0 0">Өте алмасаңыз да, үйірмеде қалып, өз қарқыныңызбен жүресіз.</p></div>
    <div class="c s12"><h4>Үйірменің алғашқы жұмыстары</h4>${S.firstWorks.map((f) => `<div class="li">${avS(f.studentId, 's')}<div class="t">${nm(f.studentId)}<small>${esc(f.title)}</small></div>${extLink(f.url, 'Ашу ↗')}</div>`).join('')}</div>`;
  }

  function viewStudentTasks(sid) {
    const tasks = P.tasksFor(S, sid);
    return `<div class="hello"><h3>Тапсырмалар</h3></div>
    <div class="c s12">${tasks.map((t) => {
      const st = P.taskState(S, t, sid);
      const canSend = st === 'todo' || st === 'late' || st === 'redo';
      const act = t.source === 'github' ? ghLink(t, P.subOf(S, t, sid)) : canSend ? `<button class="btn sm" data-act="send" data-t="${t.id}">Жіберу</button>` : '';
      return `<div class="li">${clubDot(t.clubId)}<div class="t">${esc(t.title)}<small>${taskSub(t, sid)} · мерзімі ${dmy(t.due)}</small></div>${taskChip(t, sid)}${act}</div>`;
    }).join('') || empty('Тапсырма жоқ')}</div>
    <p class="k s12">VibeCoders тапсырмалары GitHub Issues-тен келеді: жұмысты GitHub-та pull request етіп жібересіз.</p>`;
  }

  function viewStudentComps(sid) {
    const st = P.student(S, sid);
    return `<div class="hello"><h3>Маған арналған жарыстар</h3><span class="chip">${st.grade}-сынып · ${P.clubIdsOf(S, sid).map((c) => P.club(S, c).short).join(', ')}</span></div>
    <div class="c s12">${P.competitionsFor(S, sid).map((c) => compRow(c, sid)).join('') || empty('Сыныбыңызға және үйірмеңізге арналған алдағы жарыс жоқ')}</div>
    <p class="k s12">Тізім сыныбыңызға, үйірмеңізге және командаңызға қарай сүзіледі.</p>`;
  }

  function viewStudentTeam(sid) {
    return `<div class="hello"><h3>Командам</h3></div>` + P.teamsOf(S, sid).map((t) => {
      const ns = P.nextSession(S, [t.id]);
      return `<div class="c s6"><h4>${esc(t.name)} <span class="chip">${clubDot(t.clubId)}${P.club(S, t.clubId).short}</span></h4>
        <div class="k" style="margin-bottom:8px">${ns ? `Келесі сабақ: ${DAYS[ns.at.getDay()]} ${ns.time} · ${P.club(S, t.clubId).room}` : ''}</div>
        ${t.memberIds.map((m) => `<div class="li">${avS(m, 's')}<div class="t">${nm(m)}<small>${esc(P.student(S, m).cls)}</small></div>${m === t.responsibleId ? '<span class="chip b">жауапты оқушы</span>' : ''}</div>`).join('')}</div>`;
    }).join('');
  }

  // ---------- жауапты оқушы ----------
  function respNav(sid) {
    return { items: [['#r', 'chk', 'Қатысу'], ['#r-team', 'team', 'Командам'], ['#r-review', 'task', 'Тексеру', P.respQueue(S, sid).length || ''], ['#s', 'home', 'Менің бетім'], ['#s-tasks', 'task', 'Тапсырмалар'], ['#s-comps', 'cup', 'Жарыстар']], extra: '' };
  }
  const respTeam = (sid) => {
    const teams = P.responsibleTeams(S, sid);
    return teams.find((t) => t.id === (draft._team || '')) || teams[0];
  };
  const teamSelect = (sid, t) => {
    const teams = P.responsibleTeams(S, sid);
    return teams.length > 1 ? `<label>Команда<select data-act="pickteam">${teams.map((x) => `<option value="${x.id}" ${x === t ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : '';
  };

  function viewRespAttendance(sid) {
    const t = respTeam(sid);
    if (!t) return `<div class="c s12">${empty('Сіз әзірге ешбір команданың жауапты оқушысы емессіз.')}</div>`;
    const today = P.today();
    const rec = S.attendance.filter((a) => a.teamId === t.id && a.date === today).sort((a) => (a.status === 'pending' ? -1 : 1))[0];
    const marks = draft[t.id] || (draft[t.id] = rec ? { ...rec.marks } : Object.fromEntries(t.memberIds.map((m) => [m, 'p'])));
    const cnt = (k) => Object.values(marks).filter((v) => v === k).length;
    const ns = P.nextSession(S, [t.id]);
    const state = rec?.status === 'confirmed' ? '<span class="chip ok">Мұғалім растады</span>' : rec ? '<span class="chip w">Мұғалім растауын күтуде</span>' : '';
    return `<div class="phonecol">
      <div><div class="k">${esc(t.name)} · ${ns ? ns.time : ''} · ${dmy(today)}</div><h3 style="margin:4px 0 0;font-size:20px">Бүгінгі қатысу</h3></div>
      ${teamSelect(sid, t)}
      ${state}
      <div class="sum"><div><b style="color:var(--ok)">${cnt('p')}</b>келді</div><div><b style="color:var(--warn)">${cnt('l')}</b>кешікті</div><div><b style="color:var(--bad)">${cnt('a')}</b>жоқ</div></div>
      <div class="mem">${t.memberIds.map((m) => `<div class="r">${avS(m, 's')}<span style="flex:1;font-size:13px" id="n-${m}">${nm(m)}</span></div>
        <div class="seg" role="group" aria-labelledby="n-${m}">${[['p', 'Келді'], ['l', 'Кешікті'], ['a', 'Жоқ']].map(([k, x]) => `<button class="${k}" aria-pressed="${marks[m] === k}" data-act="mark" data-m="${m}" data-v="${k}">${x}</button>`).join('')}</div>`).join('')}</div>
      <div class="k" style="text-align:center">Мұғалім растағанша белгі алдын ала тұрады</div>
      <button class="btn wide" data-act="sendatt" data-team="${t.id}" ${rec?.status === 'confirmed' ? 'disabled' : ''}>${ic('chk')}${rec ? 'Өзгерісті мұғалімге жіберу' : 'Мұғалімге жіберу'}</button>
    </div>`;
  }

  function viewRespTeam(sid) {
    const t = respTeam(sid);
    if (!t) return `<div class="c s12">${empty('Команда жоқ')}</div>`;
    const tasks = S.tasks.filter((x) => x.teamId === t.id && P.daysFrom(x.due) >= -3);
    const today = P.today();
    return `<div class="phonecol">
      <div><div class="k">Жауапты оқушы · ${nm(sid)}</div><h3 style="margin:4px 0 0;font-size:20px">${esc(t.name)}</h3></div>
      ${teamSelect(sid, t)}
      ${tasks.map((task) => {
        const miss = P.missing(S, task), sent = t.memberIds.length - miss.length;
        return `<div class="c"><h4>${esc(task.title)} <span class="chip">${dmy(task.due)}</span></h4>
          <div class="bar" style="margin-bottom:6px"><span style="width:${(sent / t.memberIds.length) * 100}%"></span></div>
          <div class="k">${t.memberIds.length} мүшенің ${sent}-і жіберді</div>
          ${miss.map((m) => {
            const done = S.reminders.some((r) => r.taskId === task.id && r.studentId === m && r.date === today);
            return `<div class="li">${avS(m, 's')}<div class="t">${nm(m)}</div><button class="btn g sm" data-act="remind" data-t="${task.id}" data-m="${m}" ${done ? 'disabled' : ''}>${done ? 'Еске салынды' : 'Еске салу'}</button></div>`;
          }).join('')}</div>`;
      }).join('') || `<div class="c">${empty('Ашық тапсырма жоқ')}</div>`}
      ${t.clubId === 'o' ? (() => {
        const rows = t.memberIds.map((m) => [m, P.solvesOf(S, m, 7).length]).sort((a, b) => b[1] - a[1]);
        const mx = Math.max(1, ...rows.map((r) => r[1]));
        return `<div class="c"><h4>Апталық есеп</h4>${rows.map(([m, v]) => `<div class="trow" style="grid-template-columns:96px minmax(0,1fr) 24px"><span>${nm(m)}</span><div class="bar"><span style="width:${(v / mx) * 100}%"></span></div><b>${v}</b></div>`).join('')}</div>`;
      })() : ''}
      <p class="k">Баға мен ұпай қоймайсыз, тапсырма бермейсіз және басқалардың жұмысын ашпайсыз. Белгілеріңізді мұғалім растайды.</p>
    </div>`;
  }

  // Тексеру жолы: мұғалім мен жауапты оқушыға ортақ. PR GitHub-та ашылады.
  function reviewRow({ task, sid, sub }, who) {
    const isT = who === 'teacher', col = P.club(S, task.clubId).color, by = me.id;
    const age = sub.at ? rel(sub.at) : '';
    const what = sub.pr ? `PR #${sub.pr} · ${sub.approvals.length ? 'мақұлдағандар: ' + sub.approvals.map((a) => (P.student(S, a) ? nm(a) : esc(P.teacher(S, a)?.name || a))).join(', ') : 'әлі мақұлданбаған'}`
      : sub.video ? `Бейне: ${extLink(sub.video, 'ашу ↗')}` : task.level ? `Сайт: ${extLink(sub.url, 'ашу ↗')}${sub.ai ? ` · ЖИ (үлгі): ${sub.ai.scores.reduce((a, b) => a + b, 0)} / 20` : ''}` : esc(sub.note || '');
    const scores = sub.respScore != null ? ` · жауапты оқушы бағасы: ${sub.respScore} / ${task.max}` : '';
    let acts;
    if (sub.pr) {
      const merge = P.canMerge(sub, sid, by, isT);
      acts = `${ghLink(task, sub, 'GitHub-та ашу')}${!isT && !sub.approvals.includes(by) ? `<button class="btn g sm" data-act="approve" data-t="${task.id}" data-m="${sid}">Мақұлдау</button>` : ''}<button class="btn g sm" data-act="redopr" data-t="${task.id}" data-m="${sid}">Түзетуге қайтару</button><button class="btn sm" data-act="merge" data-t="${task.id}" data-m="${sid}" ${merge ? '' : 'disabled title="Алдымен басқа біреу мақұлдауы керек"'}>Merge</button>`;
    } else acts = `<button class="btn g sm" data-act="${isT ? 'check' : 'rgrade'}" data-t="${task.id}" data-m="${sid}">${isT ? 'Тексеру' : 'Бағалау'}</button>`;
    return `<div class="li" style="flex-wrap:wrap"><span class="club" style="background:${col}" title="${esc(P.club(S, task.clubId).short)}"></span>${avS(sid, 's')}<div class="t">${nm(sid)} <span class="k">· ${age}</span><small>${esc(task.title)} · ${what}${scores}</small></div><span style="display:flex;gap:6px;flex-wrap:wrap">${acts}</span></div>`;
  }

  function viewRespReview(sid) {
    const q = P.respQueue(S, sid);
    return `<div class="phonecol">
      <div><div class="k">Жауапты оқушы · ${nm(sid)}</div><h3 style="margin:4px 0 0;font-size:20px">Тексеруге келгендер</h3></div>
      <div class="c">${q.map((x) => reviewRow(x, 'resp')).join('') || empty('Тексеретін жұмыс жоқ')}</div>
      <p class="k">Өз жұмысыңызды тексермейсіз. Merge үшін автордан басқа біреудің мақұлдауы керек. Сіз қойған баға мұғалімнің бағасымен қатар тұрады, журналға мұғалімнің бағасы барады.</p>
    </div>`;
  }

  // ---------- мұғалім ----------
  const myClubs = () => P.teacher(S, me.id).clubIds;
  function teacherNav() {
    const pend = (c) => P.pendingAttendance(S, [c]).length + P.reviewQueue(S, [c]).length;
    const items = [['#m', 'chart', 'Барлық үйірме', P.reviewQueue(S, myClubs()).length || '']];
    myClubs().forEach((c) => items.push([`#club-${c}`, c === 'r' ? 'cal' : c === 'v' ? 'task' : 'cup', P.club(S, c).short, pend(c) || '']));
    return { items, extra: '' };
  }
  const heatColor = (p) => ['#eef1f8', '#c9d5ff', '#7d98ff', '#2f5bff'][p >= 75 ? 3 : p >= 50 ? 2 : p >= 25 ? 1 : 0];
  const clubTeams = (cid) => S.teams.filter((t) => t.clubId === cid);
  const clubStudents = (cid) => [...new Set(clubTeams(cid).flatMap((t) => t.memberIds))];

  function attBanner(a) {
    const t = P.team(S, a.teamId), v = Object.values(a.marks), n = (k) => v.filter((x) => x === k).length;
    return `<div class="banner">${avS(a.by)}<div class="t"><b>${nm(a.by)} ${a.date === P.today() ? 'бүгінгі' : dmy(a.date)} қатысуды жіберді</b><small>${esc(t.name)} · ${n('p')} келді, ${n('l')} кешікті, ${n('a')} жоқ</small></div>
      <button class="btn g" data-act="editatt" data-a="${a.id}">Өзгерту</button><button class="btn" data-act="confatt" data-a="${a.id}">${ic('chk')}Растау</button></div>`;
  }
    const compTable = (cid) => {
    const list = S.competitions.filter((c) => c.clubId === cid).sort((a, b) => a.date.localeCompare(b.date));
    return `<div class="tw"><table class="tbl"><thead><tr><th>Жарыс</th><th>Күні</th><th>Сыныптар</th><th>Тіркелді</th><th></th></tr></thead><tbody>${list.map((c) => `<tr><td>${esc(c.title)}<div class="k">${esc(c.place)}</div></td><td>${dmy(c.date)}</td><td>${c.grades.join(', ')}</td><td>${c.registered.length ? c.registered.map(nm).join(', ') : '—'}</td><td>${P.daysFrom(c.date) >= 0 ? `<button class="btn g sm" data-act="regmany" data-c="${c.id}">Тіркеу</button>` : '<span class="chip">өтті</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  };

  function viewClub(cid, tab = 'overview') {
    if (!myClubs().includes(cid)) return `<div class="c s12">${empty('Бұл үйірме сізге қатысты емес.')}</div>`;
    const c = P.club(S, cid), teams = clubTeams(cid), studs = clubStudents(cid);
    const pend = P.pendingAttendance(S, [cid]), queue = P.reviewQueue(S, [cid]);
    const tabs = [['overview', 'Шолу'], ['students', 'Оқушылар'], ['tasks', 'Тапсырмалар'], ...(cid === 'v' ? [['levels', 'Деңгейлер']] : []), ['comps', 'Жарыстар'], ['resp', 'Жауапты оқушылар']];
    const head = `<div class="hello"><span class="club" style="background:${c.color};width:14px;height:14px"></span><h3>${esc(c.name)}</h3><span class="chip b">${teams.length} команда · ${studs.length} оқушы</span><span class="sp"></span>
      <button class="btn g" data-act="addcomp" data-club="${cid}">${ic('plus')}Жарыс қосу</button>${cid === 'v' ? '<span class="chip">Тапсырмалар GitHub Issues-тен келеді</span>' : `<button class="btn" data-act="addtask" data-club="${cid}">${ic('plus')}Тапсырма беру</button>`}</div>
      <nav class="tabs" aria-label="Үйірме бөлімдері">${tabs.map(([k, t]) => `<a href="#club-${cid}-${k}" class="${k === tab ? 'on' : ''}">${t}</a>`).join('')}</nav>`;
    const weekSolves = studs.reduce((n, s) => n + P.solvesOf(S, s, 7).length, 0);
    let body = '';
    if (tab === 'overview') {
      body = pend.map(attBanner).join('') +
        [['Оқушылар', studs.length, `${teams.length} команда`],
          cid === 'o' ? ['Осы аптада есеп', weekSolves, 'барлық команда'] : ['Тапсырмалар', S.tasks.filter((t) => t.clubId === cid).length, 'берілген'],
          ['Қатысу', (P.teamAttendancePct(S, teams.map((t) => t.id)) ?? '—') + '%', 'расталған сабақтар'],
          ['Тексеру керек', queue.length, 'жіберілген жұмыс']].map(([a, b, d]) => `<div class="c s3"><div class="k">${a}</div><div class="big">${b}</div><div class="k">${d}</div></div>`).join('') +
        (cid === 'o' ? teams.map((t) => `<div class="c s8"><h4>${esc(t.name)}: тақырыптар</h4><div class="tw"><div class="heat" style="--n:${c.topics.length}"><em></em>${c.topics.map((x) => `<em title="${esc(x)}">${esc(x)}</em>`).join('')}${t.memberIds.map((m) => `<em class="n">${nm(m)}</em>` + c.topics.map((x) => { const p = S.progress[m]?.[x] ?? 0; return `<span style="background:${heatColor(p)}" title="${nm(m)}, ${esc(x)}: ${p}%"></span>`; }).join('')).join('')}</div></div><div class="k" style="margin-top:10px">Түсі қанық болған сайын тақырып жақсы меңгерілген.</div></div>`).join('') : '') +
        `<div class="c s4"><h4>Тексеру кезегі <a href="#club-${cid}-tasks">${queue.length}</a></h4>${queue.slice(0, 4).map((x) => reviewRow(x, 'teacher')).join('') || empty('Тексеретін жұмыс жоқ')}</div>
         <div class="c s8"><h4>Жарыстарға тіркеу <a href="#club-${cid}-comps">Барлығы</a></h4>${compTable(cid)}</div>
         <div class="c s4"><h4>Жауапты оқушылар <a href="#club-${cid}-resp">Басқару</a></h4>${teams.map((t) => `<div class="li">${avS(t.responsibleId)}<div class="t">${nm(t.responsibleId)}<small>${esc(t.name)}</small></div></div>`).join('')}</div>`;
    } else if (tab === 'students') {
      body = (DB ? `<div class="c s12"><button class="btn" data-act="addstudent" data-club="${cid}">${ic('plus')}Оқушы қосу</button> <span class="k">Логин мен құпиясөзді сайт жасайды, оқушыға сіз бересіз.</span></div>` : '') + `<div class="c s12"><div class="tw"><table class="tbl"><thead><tr><th>Оқушы</th><th>Сынып</th><th>Команда</th>${cid === 'o' ? '<th>Деңгей</th><th>Есеп</th>' : ''}<th>Қатысу</th></tr></thead><tbody>${studs.map((s) => {
        const st = P.student(S, s), at = P.attendanceStats(S, s), lv = P.level(S, s);
        return `<tr><td style="display:flex;gap:8px;align-items:center">${avS(s, 's')}${nm(s)}</td><td>${esc(st.cls)}</td><td>${teams.filter((t) => t.memberIds.includes(s)).map((t) => esc(t.name)).join(', ')}</td>${cid === 'o' ? `<td>${lv.name}</td><td>${lv.solved}</td>` : ''}<td>${at.pct ?? '—'}${at.pct != null ? '%' : ''}</td></tr>`;
      }).join('')}</tbody></table></div></div>`;
    } else if (tab === 'tasks') {
      const tasks = S.tasks.filter((t) => t.clubId === cid);
      body = `<div class="c s7"><h4>Берілген тапсырмалар</h4>${tasks.map((t) => { const tm = P.team(S, t.teamId); const sent = tm.memberIds.length - P.missing(S, t).length; return `<div class="li">${clubDot(cid)}<div class="t">${esc(t.title)}<small>${esc(tm.name)} · ${t.kind === 'team' ? 'командалық' : 'жеке'} · ${t.max} ұпай · ${sent}/${tm.memberIds.length} жіберді</small></div><span class="chip ${P.daysFrom(t.due) < 0 ? '' : 'b'}">${dmy(t.due)}</span></div>`; }).join('') || empty('Тапсырма әлі берілмеген')}</div>
        <div class="c s5"><h4>Тексеру кезегі</h4>${queue.map((x) => reviewRow(x, 'teacher')).join('') || empty('Тексеретін жұмыс жоқ')}</div>`;
    } else if (tab === 'levels') {
      body = `<div class="c s12"><div class="tw"><table class="tbl"><thead><tr><th>Оқушы</th><th>GitHub</th><th>Деңгей</th><th>1-деңгей жұмысы</th></tr></thead><tbody>${studs.map((s) => { const w = S.levelWork[s], st = P.student(S, s), l = P.levelOf(S, s);
        return `<tr><td>${nm(s)}</td><td>${st.github ? esc(st.github) : '<span class="chip w">байланыспаған</span>'}</td><td>${l}. ${esc(window.PBL_LEVELS[l - 1].title)}</td><td>${w ? `${extLink(w.url, 'сайт ↗')} · ${w.status === 'checked' ? w.score + ' / 20' : w.status === 'redo' ? 'қайта жасау' : 'тексеруде'}` : '—'}</td></tr>`; }).join('')}</tbody></table></div></div>
        <div class="c s12"><h4>Алғашқы жұмыстар</h4>${S.firstWorks.map((f) => `<div class="li">${avS(f.studentId, 's')}<div class="t">${nm(f.studentId)}<small>${esc(f.title)}</small></div>${extLink(f.url, 'Ашу ↗')}</div>`).join('')}</div>`;
    } else if (tab === 'comps') {
      body = `<div class="c s12">${compTable(cid)}</div>`;
    } else if (tab === 'resp') {
      body = teams.map((t) => `<div class="c s6"><h4>${esc(t.name)}</h4><label>Жауапты оқушы<select data-act="setresp" data-team="${t.id}">${t.memberIds.map((m) => `<option value="${m}" ${m === t.responsibleId ? 'selected' : ''}>${nm(m)}</option>`).join('')}</select></label>
        <p class="k">Жауапты оқушы команданың қатысуын белгілейді және тапсырма жібермегендерге еске салады. Белгісін сіз растайсыз.</p></div>`).join('');
    }
    return head + body;
  }

  // Мұғалімнің бір беті: барлық үйірме осында, әр үйірменің тапсырмалары өз блогында.
  function viewMulti() {
    const cids = myClubs();
    const now = new Date(), dow = now.getDay() || 7;
    const monday = new Date(now); monday.setDate(now.getDate() - dow + 1);
    const days = [1, 2, 3, 4, 5].map((d) => { const x = new Date(monday); x.setDate(monday.getDate() + d - 1); return x; });
    const al = P.alerts(S, cids), queue = P.reviewQueue(S, cids);
    const resp = S.teams.filter((t) => cids.includes(t.clubId));
    const pend = P.pendingAttendance(S, cids);
    return `<div class="hello"><h3>${cids.length > 1 ? 'Барлық үйірмелер' : esc(P.club(S, cids[0]).name)}</h3><span class="chip b">${cids.length} үйірме · ${new Set(cids.flatMap(clubStudents)).size} оқушы</span><span class="chip">Апта: ${dmy(P.isoLocal(days[0]))} – ${dmy(P.isoLocal(days[4]))}</span></div>
    ${pend.map(attBanner).join('')}
    <div class="c s8"><h4>Маған тексеруге келгендер <span class="k">ең ескісі жоғарыда</span></h4>${queue.map((x) => reviewRow(x, 'teacher')).join('') || empty('Тексеретін жұмыс жоқ')}</div>
    <div class="c s4"><h4>Назар аудару керек</h4>${al.map((a) => { const col = P.club(S, a.clubId).color; return `<div class="alert"><span class="ai" style="background:color-mix(in srgb,${col} 14%,#fff);color:${col}">${esc(a.icon)}</span><div>${esc(a.text)}<div class="k">${P.club(S, a.clubId).short} · ${esc(a.sub)}</div></div></div>`; }).join('') || empty('Бәрі тәртіпте')}</div>
    ${cids.map((cid) => { const c = P.club(S, cid), tm = clubTeams(cid), tasks = S.tasks.filter((t) => t.clubId === cid);
      return `<section class="ch s4" aria-label="${esc(c.name)}"><div class="hd" style="background:${c.color}"><b>${esc(c.name)}</b><small>${clubStudents(cid).length} оқушы · ${tm.length} команда · қатысу ${P.teamAttendancePct(S, tm.map((t) => t.id)) ?? '—'}%</small></div>
        <div style="padding:4px 16px 8px"><div class="k" style="margin-top:8px">Тапсырмалар${cid === 'v' ? ' · GitHub Issues-тен' : ''}</div>${tasks.map((t) => { const tt = P.team(S, t.teamId), total = t.source === 'github' && t.kind !== 'team' ? t.assignees.length : tt.memberIds.length, sent = total - P.missing(S, t).length;
          return `<div class="li"><div class="t">${esc(t.title)}<small>${esc(tt.name)} · ${sent}/${total} жіберді${t.source === 'github' ? ' · issue #' + t.issue : ''}</small></div><span class="chip ${P.daysFrom(t.due) < 0 ? '' : 'b'}">${dmy(t.due)}</span></div>`; }).join('') || empty('Тапсырма жоқ')}</div>
        <div class="ft">${cid === 'v' ? '<span class="k">Жаңа тапсырма GitHub-та issue болып ашылады</span>' : `<button class="btn g sm" data-act="addtask" data-club="${cid}">${ic('plus')}Тапсырма беру</button>`}<a href="#club-${cid}" style="font-weight:500">Үйірме беті →</a></div></section>`; }).join('')}
    <div class="c s8"><h4>Осы апта</h4><div class="week">${days.map((d) => { const ev = S.sessions.filter((x) => x.day === d.getDay() && cids.includes(x.clubId)).sort((a, b) => a.time.localeCompare(b.time));
      return `<div class="day ${d.toDateString() === now.toDateString() ? 'today' : ''}"><h5>${DAYS[d.getDay()].slice(0, 2)}<small>${dmy(P.isoLocal(d))}</small></h5>${ev.map((x) => `<div class="ev" style="border-color:${P.club(S, x.clubId).color}"><b>${x.time}</b>${P.club(S, x.clubId).short} · ${esc(P.team(S, x.teamId).name)}</div>`).join('')}</div>`; }).join('')}</div></div>
    <div class="c s4"><h4>Жауапты оқушылар</h4>${resp.map((t) => `<div class="li">${avS(t.responsibleId, 's')}<div class="t">${nm(t.responsibleId)}<small>${esc(t.name)}</small></div>${clubDot(t.clubId)}</div>`).join('')}</div>`;
  }

  // ---------- маршрут ----------
  function render() {
    const app = document.getElementById('app');
    const parts = location.hash.replace(/^#/, '').split('-').filter((x) => x && x !== 'login');
    if (DB && S === undefined) { app.innerHTML = '<div class="login"><p>Жүктелуде…</p></div>'; return; }
    if (DB && uid && !me) { app.innerHTML = `<div class="login"><h1>Аккаунт әлі қосылмаған</h1><p>Мұғаліміңіз сізді үйірмеге қосқаннан кейін кіре аласыз.</p><button class="btn g" data-act="logout">Шығу</button></div>`; return; }
    if (!me) { app.innerHTML = viewLogin(); document.title = 'PBL · Кіру'; return; }
    if (!parts.length) { location.replace(home()); return; }
    const [a, b, c] = parts;
    let nav, body;
    const studentId = me.role === 'teacher' ? null : me.id;
    if (a === 's' && studentId) {
      nav = me.role === 'resp' ? respNav(studentId) : studentNav(studentId);
      body = b === 'tasks' ? viewStudentTasks(studentId) : b === 'comps' ? viewStudentComps(studentId) : b === 'team' ? viewStudentTeam(studentId) : viewStudentHome(studentId);
    } else if (a === 'r' && me.role === 'resp') {
      nav = respNav(studentId); body = b === 'team' ? viewRespTeam(studentId) : b === 'review' ? viewRespReview(studentId) : viewRespAttendance(studentId);
    } else if (a === 'm' && me.role === 'teacher') {
      nav = teacherNav(); body = viewMulti();
    } else if (a === 'club' && me.role === 'teacher') {
      nav = teacherNav(); body = viewClub(b, c);
    } else { location.replace(home()); return; }
    app.innerHTML = shell(nav.items, body, nav.extra);
    document.title = 'PBL';
  }

  // ---------- әрекеттер ----------
  const marksForm = (teamId, marks) => P.team(S, teamId).memberIds.map((m) => `<label>${nm(m)}<select name="${m}">${[['p', 'Келді'], ['l', 'Кешікті'], ['a', 'Жоқ']].map(([k, t]) => `<option value="${k}" ${marks[m] === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('');
  const in2w = () => P.isoLocal(new Date(Date.now() + 7 * 864e5));

  const gradeArgs = (t, el, f) => ({ p_task: t.id, p_student: el.dataset.m, p_score: Number(f.get('score')) || 0, p_comment: f.get('comment').trim(), p_redo: !!f.get('redo') });
  const prArgs = (el) => ({ p_task: el.dataset.t, p_author: el.dataset.m });

  const ACTS = {
    signin: async () => { const f = new FormData(document.getElementById('signin'));
      try { await DB.signIn(f.get('login'), f.get('password')); location.hash = ''; await reload(); } catch (e) { toast('Логин не құпиясөз қате'); } },
    login: (el) => { const acc = ACCOUNTS[el.dataset.i]; me = { role: acc.role, id: acc.id }; store.set(UKEY, JSON.stringify(me)); location.hash = home(); render(); },
    logout: async () => { if (DB) { await DB.signOut(); uid = null; } me = null; store.del(UKEY); location.hash = '#login'; render(); },
    reset: () => { S = window.PBL_SEED(); save(); toast('Демо деректер басынан басталды'); render(); },
    reg: (el) => { P.toggleRegister(S, el.dataset.c, me.id); sync('toggle_registration', { p_comp: el.dataset.c }); save(); render(); },
    solve: () => ask('Шығарған есепті қосу', `<label>Тақырып<select name="topic">${P.club(S, 'o').topics.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label><label>Сайт<select name="site"><option>Codeforces</option><option>eolymp</option><option>acmp</option><option>Басқа</option></select></label>`, 'Қосу',
      (f) => { P.addSolve(S, me.id, f.get('topic'), f.get('site')); sync('add_solve', { p_topic: f.get('topic'), p_site: f.get('site') }); toast('Есеп қосылды'); }),
    send: (el) => { const t = S.tasks.find((x) => x.id === el.dataset.t);
      const vid = t.clubId === 'r';
      ask(`«${esc(t.title)}» жіберу`, vid ? '<label>Бейне сілтемесі (YouTube не Google Drive)<input name="video" type="url" required placeholder="https://..."></label><label>Түсініктеме<textarea name="note" rows="2"></textarea></label>' : '<label>Сілтеме не қысқа түсініктеме<textarea name="note" rows="3" placeholder="Шешім сілтемесі не қысқа түсініктеме"></textarea></label>', 'Жіберу',
        (f) => { const note = f.get('note').trim(), video = vid ? f.get('video').trim() : null;
          P.submitTask(S, t.id, me.id, note, video || undefined); sync('submit_task', { p_task: t.id, p_note: note, p_video: video }); toast('Жұмыс мұғалімге жіберілді'); }); },
    mark: (el) => { const t = respTeam(me.id); draft[t.id][el.dataset.m] = el.dataset.v; render(); },
    sendatt: (el) => { const a = P.submitAttendance(S, el.dataset.team, draft[el.dataset.team], me.id); sync('submit_attendance', { p_id: a.id, p_team: a.teamId, p_marks: a.marks }); save(); toast('Мұғалімге растауға жіберілді'); render(); },
    remind: (el) => { P.remind(S, el.dataset.t, el.dataset.m, me.id); sync('remind', { p_task: el.dataset.t, p_student: el.dataset.m }); save(); toast(`${P.student(S, el.dataset.m).name} оқушыға еске салынды`); render(); },
    confatt: (el) => { P.confirmAttendance(S, el.dataset.a); sync('confirm_attendance', { p_id: el.dataset.a, p_marks: null }); save(); toast('Қатысу расталды'); render(); },
    editatt: (el) => { const a = S.attendance.find((x) => x.id === el.dataset.a);
      ask('Қатысуды өзгертіп растау', marksForm(a.teamId, a.marks), 'Растау', (f) => { const marks = Object.fromEntries(f); P.confirmAttendance(S, a.id, marks); sync('confirm_attendance', { p_id: a.id, p_marks: marks }); toast('Қатысу расталды'); }); },
    check: (el) => { const t = el.dataset.t === 'L1' ? P.LEVEL_TASK : S.tasks.find((x) => x.id === el.dataset.t), sub = P.subFor(S, t.id, el.dataset.m);
      const info = [sub.note && `Оқушы жазғаны: ${esc(sub.note)}`, sub.video && `Бейне: ${extLink(sub.video)}`, sub.url && `Сайт: ${extLink(sub.url)}`, sub.prompt && `Промпт: ${esc(sub.prompt)}`,
        sub.ai && `ЖИ (үлгі): ${sub.ai.scores.join(' + ')} = ${sub.ai.scores.reduce((a, b) => a + b, 0)} / 20`,
        sub.respScore != null && `Жауапты оқушы бағасы: ${sub.respScore} / ${t.max}${sub.respComment ? ' · ' + esc(sub.respComment) : ''}`].filter(Boolean);
      ask(`${nm(el.dataset.m)} · ${esc(t.title)}`, `${info.map((x) => `<p class="k" style="margin:0">${x}</p>`).join('')}<p class="k" style="margin:0">Журналға сіздің бағаңыз барады.</p><label>Ұпай (ең көбі ${t.max})<input name="score" type="number" min="0" max="${t.max}" required></label><label>Пікір<textarea name="comment" rows="3"></textarea></label><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="redo" style="min-height:auto">Қайта жасауға қайтару</label>`, 'Сақтау',
        (f) => { P.checkTask(S, t.id, el.dataset.m, f.get('score'), f.get('comment').trim(), f.get('redo')); sync('check_task', gradeArgs(t, el, f)); toast(P.gradeGap(t.max, P.subFor(S, t.id, el.dataset.m)) ? 'Тексерілді. Екі баға қатты өзгеше, белгі қойылды.' : 'Тексерілді'); }); },
    rgrade: (el) => { const t = el.dataset.t === 'L1' ? P.LEVEL_TASK : S.tasks.find((x) => x.id === el.dataset.t), sub = P.subFor(S, t.id, el.dataset.m);
      ask(`${nm(el.dataset.m)} · ${esc(t.title)}`, `${sub.video ? `<p class="k" style="margin:0">Бейне: ${extLink(sub.video)}</p>` : ''}${sub.url ? `<p class="k" style="margin:0">Сайт: ${extLink(sub.url)}</p>` : ''}<label>Ұпай (ең көбі ${t.max})<input name="score" type="number" min="0" max="${t.max}" required></label><label>Пікір<textarea name="comment" rows="3"></textarea></label><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="redo" style="min-height:auto">Түзетуге қайтару</label><p class="k" style="margin:0">Бағаңыз мұғалімнің бағасымен қатар тұрады.</p>`, 'Сақтау',
        (f) => { P.respGrade(S, t.id, el.dataset.m, f.get('score'), f.get('comment').trim(), f.get('redo')); sync('resp_grade', gradeArgs(t, el, f)); toast('Бағаңыз сақталды'); }); },
    approve: (el) => { const ok = P.approvePR(S, el.dataset.t, el.dataset.m, me.id); if (ok) sync('approve_pr', prArgs(el)); toast(ok ? 'Мақұлдадыңыз. Демо: нақтысы GitHub-та жасалады.' : 'Өз жұмысыңызды мақұлдай алмайсыз'); save(); render(); },
    merge: (el) => { const ok = P.mergePR(S, el.dataset.t, el.dataset.m, me.id, me.role === 'teacher'); if (ok) sync('merge_pr', prArgs(el)); toast(ok ? 'Біріктірілді деп белгіленді. Демо: нақты Merge GitHub-та.' : 'Merge үшін автордан басқа біреудің мақұлдауы керек'); save(); render(); },
    redopr: (el) => { P.subFor(S, el.dataset.t, el.dataset.m).status = 'redo'; sync('return_pr', prArgs(el)); save(); toast('Түзетуге қайтарылды'); render(); },
    ghlink: () => ask('GitHub-ты байланыстыру', '<label>GitHub логиніңіз<input name="gh" required maxlength="39" autocomplete="username" placeholder="мысалы, aruzhan-t"></label><p class="k" style="margin:0">Демо: нақты нұсқада GitHub арқылы кіресіз.</p>', 'Байланыстыру',
      (f) => toast(P.linkGithub(S, me.id, f.get('gh').trim()) && (sync('link_github', { p_login: f.get('gh').trim() }), true) ? 'GitHub байланысты' : 'Логин дұрыс емес: тек әріп, сан және сызықша')),
    lvlsend: () => ask('1-деңгей жұмысын жіберу', '<label>Сайттың жарияланған сілтемесі<input name="url" type="url" required placeholder="https://..."></label><label>Қолданған промптыңыз<textarea name="prompt" rows="4" required></textarea></label>', 'Жіберу',
      (f) => toast(P.submitLevelWork(S, me.id, f.get('url').trim(), f.get('prompt').trim()) && (sync('submit_level_work', { p_url: f.get('url').trim(), p_prompt: f.get('prompt').trim() }), true) ? 'Жіберілді. Енді ЖИ-мен тексеріп көре аласыз.' : 'Сілтеме https:// деп басталуы керек')),
    aicheck: () => { const r = P.aiCheck(S, me.id, window.PBL_LEVELS[0].criteria); if (r) sync('save_ai_check', { p_ai: r }); save(); toast(r ? 'ЖИ тексерді (үлгі нәтиже)' : 'Бүгінгі тексеру шегі бітті'); render(); },
    addtask: (el) => { const cid = el.dataset.club;
      ask('Тапсырма беру', `<label>Атауы<input name="title" required maxlength="120"></label><label>Команда<select name="team">${clubTeams(cid).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><label>Түрі<select name="kind"><option value="personal">Жеке</option><option value="team">Командалық</option></select></label><label>Мерзімі<input name="due" type="date" required value="${in2w()}"></label><label>Ең көп ұпай<input name="max" type="number" min="1" value="10" required></label>`, 'Беру',
        (f) => { const t = P.addTask(S, { clubId: cid, teamId: f.get('team'), title: f.get('title').trim(), due: f.get('due'), kind: f.get('kind'), max: f.get('max') });
          sync('add_task', { p_id: t.id, p_club: cid, p_team: t.teamId, p_title: t.title, p_due: t.due, p_kind: t.kind, p_max: t.max }); toast('Тапсырма берілді'); }); },
    addcomp: (el) => { const cid = el.dataset.club;
      ask('Жарыс қосу', `<label>Атауы<input name="title" required maxlength="120"></label><label>Күні<input name="date" type="date" required value="${in2w()}"></label><label>Орны<input name="place" placeholder="Онлайн, Қостанай…"></label><fieldset style="border:0;padding:0;margin:0"><legend class="k">Сыныптар</legend>${[7, 8, 9, 10, 11].map((g) => `<label style="display:inline-flex;gap:4px;align-items:center;margin-right:10px;color:var(--ink)"><input type="checkbox" name="g" value="${g}" checked style="min-height:auto">${g}</label>`).join('')}</fieldset>`, 'Қосу',
        (f) => { const c = P.addCompetition(S, { clubId: cid, title: f.get('title').trim(), date: f.get('date'), place: f.get('place').trim(), grades: f.getAll('g').map(Number) });
          sync('add_competition', { p_id: c.id, p_club: cid, p_title: c.title, p_date: c.date, p_place: c.place, p_grades: c.grades }); toast('Жарыс қосылды. Оған сәйкес оқушылар көреді.'); }); },
    addstudent: (el) => { const cid = el.dataset.club;
      ask('Оқушы қосу', `<label>Аты-жөні<input name="name" required maxlength="80"></label><label>Сынып<input name="cls" required maxlength="4" placeholder="8B"></label><label>Команда<select name="team">${clubTeams(cid).map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><label>Логин (кіші латын әріптері)<input name="login" required pattern="[a-z0-9][a-z0-9._\-]{2,30}" autocapitalize="none" spellcheck="false" placeholder="aruzhan.t"></label>`, 'Қосу',
        (f) => DB.createStudent({ name: f.get('name').trim(), cls: f.get('cls').trim(), team: f.get('team'), login: f.get('login').trim().toLowerCase() })
          .then((x) => { ask('Оқушының кіру деректері', `<p>Логин: <b>${esc(x.login)}</b></p><p>Құпиясөз: <b>${esc(x.password)}</b></p><p class="k" style="margin:0">Құпиясөз тек қазір көрінеді, оқушыға беріңіз.</p>`, 'Түсіндім', () => {}); reload(); })
          .catch((e) => toast(e.message || 'Қосылмады'))); },
    regmany: (el) => { const c = S.competitions.find((x) => x.id === el.dataset.c);
      const elig = clubStudents(c.clubId).filter((s) => c.grades.includes(P.student(S, s).grade));
      ask(`${esc(c.title)}: тіркеу`, elig.map((s) => `<label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="s" value="${s}" ${c.registered.includes(s) ? 'checked' : ''} style="min-height:auto">${nm(s)} · ${esc(P.student(S, s).cls)}</label>`).join('') || empty('Бұл сыныптарда үйірме оқушысы жоқ'), 'Сақтау',
        (f) => { c.registered = f.getAll('s'); sync('set_registrations', { p_comp: c.id, p_students: c.registered }); toast('Тіркеу сақталды'); }); },
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && el.tagName !== 'SELECT' && ACTS[el.dataset.act]) { e.preventDefault(); ACTS[el.dataset.act](el); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.act === 'pickteam') { draft._team = el.value; render(); }
    if (el.dataset.act === 'setresp') { P.setResponsible(S, el.dataset.team, el.value); sync('set_responsible', { p_team: el.dataset.team, p_student: el.value }); save(); toast('Жауапты оқушы ауыстырылды'); render(); }
  });
  document.addEventListener('submit', (e) => { if (e.target.id === 'signin') { e.preventDefault(); ACTS.signin(); } });
  window.addEventListener('hashchange', render);
  if (DB) { DB.connect(cfg); S = undefined; render(); reload(); } else render();
})();
