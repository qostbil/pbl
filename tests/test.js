// node tests/test.js — логика мен төрт рөлдің беттерін браузерсіз тексереді.
const assert = require('assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// --- логика ---
const { seed } = require('../js/data.js');
const P = require('../js/logic.js');
let S = seed();

// 8-сынып оқушысына тек өз үйірмесі мен сыныбының жарыстары
const ids = P.competitionsFor(S, 's1').map((c) => c.id);
assert.deepStrictEqual(ids.sort(), ['c1', 'c2', 'c3']);
assert.ok(!P.competitionsFor(S, 's7').some((c) => c.id === 'c2'), '7-сыныпқа облыстық олимпиада шықпауы керек');
assert.ok(!P.competitionsFor(S, 's9').some((c) => c.clubId === 'o'), 'Робототехника оқушысына олимпиада жарысы шықпауы керек');

// Қатысу: жауапты оқушы жібергені мұғалім растағанша есептелмейді
const before = P.attendanceStats(S, 's5');
const rec = P.submitAttendance(S, 't8', { s1: 'p', s2: 'p', s3: 'p', s4: 'p', s5: 'p', s6: 'p' }, 's2');
assert.deepStrictEqual(P.attendanceStats(S, 's5'), before);
assert.strictEqual(P.pendingAttendance(S, ['o']).length, 1);
P.submitAttendance(S, 't8', { s1: 'p', s2: 'p', s3: 'p', s4: 'p', s5: 'p', s6: 'a' }, 's2'); // қайта жіберу ескісін алмастырады
assert.strictEqual(P.pendingAttendance(S, ['o']).length, 1);
P.confirmAttendance(S, P.pendingAttendance(S, ['o'])[0].id);
assert.strictEqual(P.pendingAttendance(S, ['o']).length, 0);
assert.strictEqual(P.attendanceStats(S, 's5').came, before.came + 1);
assert.ok(rec);

// Тапсырма: командалық жұмысты бір мүше жіберсе, бәріне есептеледі
const a1 = S.tasks.find((t) => t.id === 'a1');
assert.strictEqual(P.taskState(S, a1, 's1'), 'submitted');
assert.deepStrictEqual(P.missing(S, a1), []);
const a2 = S.tasks.find((t) => t.id === 'a2');
assert.deepStrictEqual(P.missing(S, a2), ['s4', 's5']);
P.checkTask(S, 'a2', 's1', 99, 'жақсы');
assert.strictEqual(a2.subs.s1.score, 5, 'ұпай ең көп ұпайдан аспауы керек');

// Деңгей
assert.strictEqual(P.level(S, 's5').name, 'Бастаушы');
assert.strictEqual(P.level(S, 's1').name, 'Облыс');

// Жауапты оқушыны тек команда мүшесінен қоюға болады
P.setResponsible(S, 't8', 's9');
assert.strictEqual(P.team(S, 't8').responsibleId, 's2');

// --- беттер (DOM-сыз) ---
function boot(user, hash) {
  const store = { 'pbl-user': user && JSON.stringify(user) };
  const app = { innerHTML: '' };
  const ctx = {
    console, setTimeout, Date, Math, JSON, String, Number, Object, Array, Set,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] },
    location: { hash, replace(h) { this.hash = h; } },
    document: { getElementById: () => app, addEventListener() {}, title: '' },
    addEventListener() {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['js/data.js', 'js/logic.js', 'js/app.js']) vm.runInContext(read(f), ctx, { filename: f });
  return { html: app.innerHTML, ctx };
}
const views = [
  [null, '#login', 'Үйірмелер мен жобалар'],
  [{ role: 'student', id: 's1' }, '#s', 'Маған арналған жарыстар'],
  [{ role: 'student', id: 's1' }, '#s-tasks', 'тексеруде'],
  [{ role: 'student', id: 's4' }, '#s-tasks', 'Жіберу'],
  [{ role: 'student', id: 's9' }, '#s', 'Сабаққа қатысу'],
  [{ role: 'student', id: 's1' }, '#s-comps', 'OPE-3'],
  [{ role: 'student', id: 's1' }, '#s-team', 'жауапты оқушы'],
  [{ role: 'resp', id: 's2' }, '#r', 'Мұғалімге жіберу'],
  [{ role: 'resp', id: 's2' }, '#r-team', 'Еске салу'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o', 'тақырыптар'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-students', 'Деңгей'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-tasks', 'Тексеру кезегі'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-comps', 'Тіркеу'],
  [{ role: 'teacher', id: 'nurlan' }, '#club-o-resp', 'Жауапты оқушы'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#m', 'Назар аудару керек'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#club-r', 'Робототехника'],
  [{ role: 'teacher', id: 'bagdaulet' }, '#club-v', 'VibeCoders'],
];
for (const [u, h, needle] of views) {
  const { html } = boot(u, h);
  assert.ok(html.includes(needle), `${h} (${u?.id || 'кіру'}): "${needle}" жоқ`);
  assert.ok(!html.includes('href="#/'), h + ': ескі сілтеме'); assert.ok(!/undefined|NaN|\[object/.test(html), `${h} (${u?.id || 'кіру'}): бетте undefined/NaN бар`);
}
// Рөлге жатпайтын бет ашылмайды: оқушы мұғалім бетіне кіре алмайды
const { ctx } = boot({ role: 'student', id: 's1' }, '#club-o');
assert.strictEqual(ctx.location.hash, '#s');
const t1 = boot({ role: 'teacher', id: 'nurlan' }, '#club-r');
assert.ok(t1.html.includes('Бұл үйірме сізге қатысты емес'));

console.log('Барлық тексеріс өтті:', views.length, 'бет');
