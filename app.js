'use strict';
/* Chunk: big homework, in small bites.
   Put in what's due, break it into small steps, and Chunk spreads the steps over the days before the deadline.
   Today shows one step to do now. Everything stays on this device (localStorage). */

// Optional note shown on the welcome screen (e.g. from a parent). Leave '' for none.
const GIFT_NOTE = '';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'chunk.v1';
const pad = n => String(n).padStart(2, '0');
const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseK = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const todayK = () => dkey(new Date());
const addK = (k, n) => { const d = parseK(k); d.setDate(d.getDate() + n); return dkey(d); };
const diffK = (a, b) => { const x = parseK(a), y = parseK(b); return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / 864e5); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtK = k => { const d = parseK(k); return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
const relK = k => { const n = diffK(todayK(), k); if (n === 0) return 'today'; if (n === 1) return 'tomorrow'; if (n === -1) return 'yesterday'; if (n < 0) return fmtK(k); if (n < 7) return WDL[parseK(k).getDay()]; return fmtK(k); };
const dueTxt = x => { const n = diffK(todayK(), x.due); return n < 0 ? 'was due ' + relK(x.due) : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : n < 7 ? 'due ' + WDL[parseK(x.due).getDay()] : 'due ' + fmtK(x.due) + ' (' + n + ' days)'; };
const minTxt = m => m < 60 ? m + ' min' : (Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : ''));

/* ---------- state ---------- */
const SUBJECTS = ['English', 'Maths', 'Science', 'History', 'Geography', 'Languages', 'Art', 'Other'];
const COLORS = ['#d9578f', '#3b8fd9', '#2fa06c', '#e07f2a', '#8a68d6', '#c9a227', '#2ba8a3', '#c4574a', '#6b7a99'];
const fresh = () => ({ v: 1, onboarded: false, name: '', tasks: [], subjects: SUBJECTS.slice(), cap: 60, off: [], early: 1, theme: null, tab: 'today' });
let S;
try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Couldn’t save. Storage may be full or blocked.'); } };
const T = id => S.tasks.find(x => x.id === id);
const findStep = sid => { for (const x of S.tasks) { const i = x.steps.findIndex(s => s.id === sid); if (i > -1) return { x, s: x.steps[i], i }; } return null; };
const subjColor = n => { const i = S.subjects.indexOf(n); if (i > -1) return COLORS[i % COLORS.length]; let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const sj = n => `<span class="sj"><span class="dot" style="background:${subjColor(n)}"></span>${esc(n)}</span>`;
const left = x => x.steps.filter(s => !s.done);

/* ---------- planner ----------
   Earliest deadline first. Each assignment's steps are spread evenly from today to its last work day
   (the due date minus "finish early" days), skipping days off and staying under the daily minutes.
   If there's no room, steps land on the last day and the assignment is marked tight. */
let PLAN = { at: {}, tight: new Set(), load: {}, order: [] };
const isOff = k => S.off.includes(parseK(k).getDay());
const lastDay = x => { const t0 = todayK(), l = addK(x.due, -S.early); if (l >= t0) return l; return x.due > t0 ? addK(x.due, -1) : t0; };
const plan = () => {
  const t0 = todayK(), at = {}, load = {}, tight = new Set();
  const add = (k, m) => { load[k] = (load[k] || 0) + m; };
  for (const x of S.tasks) for (const s of x.steps) if (s.done && s.at === t0) add(t0, s.min);
  const order = S.tasks.filter(x => x.st === 'open').sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.c - b.c);
  for (const x of order) for (const s of x.steps) if (!s.done && s.now === t0) { at[s.id] = t0; add(t0, s.min); }
  for (const x of order) {
    const todo = x.steps.filter(s => !s.done && !at[s.id]);
    if (!todo.length) continue;
    const last = lastDay(x);
    let days = [];
    for (let k = t0; k <= last; k = addK(k, 1)) if (!isOff(k)) days.push(k);
    if (!days.length) days = [last];
    const D = days.length, n = todo.length;
    let prev = 0;
    todo.forEach((s, i) => {
      let idx = Math.max(prev, Math.floor(i * D / n));
      if (s.nb) while (idx < D - 1 && days[idx] < s.nb) idx++;
      while (idx < D - 1 && (load[days[idx]] || 0) + s.min > S.cap) idx++;
      let k = days[idx];
      if (s.nb && k < s.nb) { k = s.nb; if (k >= x.due) tight.add(x.id); }
      if ((load[k] || 0) + s.min > S.cap + 10) tight.add(x.id);
      add(k, s.min); at[s.id] = k; prev = idx;
    });
  }
  PLAN = { at, tight, load, order };
};
const stepsOn = k => { const out = []; for (const x of PLAN.order) x.steps.forEach((s, i) => { if (!s.done && PLAN.at[s.id] === k) out.push({ x, s, i }); }); return out; };
const doneOn = k => { const out = []; for (const x of S.tasks) x.steps.forEach((s, i) => { if (s.done && s.at === k) out.push({ x, s, i }); }); return out; };

/* ---------- step templates ---------- */
const TYPES = {
  essay: ['Essay or writing', [['Read the task and highlight what they actually want', 10], ['Dump every idea you have (messy is fine)', 15], ['Find 3 quotes or facts to use', 20], ['Plan each paragraph in one line', 15], ['Write the intro (rough is fine)', 20], ['Write paragraph 1', 20], ['Write paragraph 2', 20], ['Write paragraph 3', 20], ['Write the conclusion', 15], ['Read it out loud and fix what sounds off', 15], ['Check against the task, then submit', 10]]],
  test: ['Test or exam', [['Find out exactly what’s on it', 10], ['Get all your notes in one place', 10], ['Make flashcards for the first half', 20], ['Make flashcards for the second half', 20], ['Quiz yourself and sort into know / don’t know', 15], ['Do a set of practice questions', 20], ['Redo the ones you got wrong', 15], ['Quick run through the don’t-knows', 10]]],
  project: ['Project or presentation', [['Read the brief and the mark scheme', 10], ['Pick your topic or angle', 10], ['Research, round 1', 20], ['Research, round 2', 20], ['Sketch the plan or layout', 15], ['Make it: part 1', 25], ['Make it: part 2', 25], ['Make it: part 3', 25], ['Finishing touches', 20], ['Check it against the mark scheme', 10]]],
  sheet: ['Worksheet or questions', [['Open it and read every question', 5], ['Do the first half', 20], ['Do the rest', 20], ['Check it and hand in or pack it', 5]]],
  reading: ['Reading', [['Read part 1', 20], ['Read part 2', 20], ['Read part 3', 20], ['Write down 3 things worth remembering', 10]]],
  other: ['Something else', [['Work out what the first step is', 5], ['Do the first part', 20], ['Do the rest', 20], ['Check it and hand in', 5]]],
};
const mkSteps = type => TYPES[type][1].map(([t, min]) => ({ id: uid(), t, min, done: false }));

/* ---------- icons ---------- */
const svg = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  now: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  week: svg('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  stack: svg('<rect x="4" y="4" width="16" height="5" rx="2"/><rect x="4" y="11" width="11" height="4" rx="1.5"/><rect x="4" y="17" width="6" height="3" rx="1.2"/>'),
  check: svg('<path d="M5 12.5 10 17 19 7"/>', 2.8),
  play: svg('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>', 2.2),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', 1.6),
};

/* ---------- toast + celebration ---------- */
const toast = (t, undo) => {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(t)}</span><button type="button">${undo ? 'Undo' : ''}</button>`;
  el.querySelector('button').onclick = () => { if (undo) undo(); el.classList.remove('show'); };
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), undo ? 5000 : 2600);
};
const burst = (n = 18) => {
  const fx = $('#fx'); fx.innerHTML = '';
  const cols = ['var(--pri)', 'var(--due)', 'var(--ok)', '#d9578f'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 160;
    const el = document.createElement('i');
    el.style.cssText = `background:${cols[i % 4]};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 60}px;--r:${Math.random() * 540 - 270}deg;animation-delay:${Math.random() * 80}ms`;
    fx.appendChild(el);
  }
  clearTimeout(burst.t); burst.t = setTimeout(() => fx.innerHTML = '', 1400);
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const DONE_LINES = ['Done. Nice one.', 'One chunk down.', 'That counts.', 'Done. Your future self says thanks.', 'Ticked off.', 'Nice. Keep going or stop here, both are fine.'];

/* ---------- actions ---------- */
const snap = () => JSON.stringify(S.tasks);
const restore = j => { S.tasks = JSON.parse(j); save(); render(); };
let cur = null; // step chosen to do now (session only)

const doneStep = sid => {
  const f = findStep(sid); if (!f) return;
  const b = snap();
  f.s.done = true; f.s.at = todayK(); f.s.now = null; f.s.nb = null;
  if (cur === sid) cur = null;
  save(); render(); burst();
  if (!left(f.x).length) {
    burst(40);
    toast(`Every step of ${f.x.title} is done. Pack it or submit it.`, () => restore(b));
  } else toast(pick(DONE_LINES), () => restore(b));
};
const undoStep = sid => { const f = findStep(sid); if (!f) return; f.s.done = false; f.s.at = null; save(); render(); };
const notToday = sid => {
  const f = findStep(sid); if (!f) return;
  const b = snap();
  f.s.nb = addK(todayK(), 1); f.s.now = null; if (cur === sid) cur = null;
  save(); render();
  toast(diffK(todayK(), f.x.due) <= 1 ? `Moved to tomorrow. ${f.x.title} is ${dueTxt(f.x)}, so it’s close.` : 'Moved. The plan shuffled around it.', () => restore(b));
};
const pull = sid => { const f = findStep(sid); if (!f) return; f.s.now = todayK(); f.s.nb = null; cur = sid; save(); render(); window.scrollTo(0, 0); toast('Getting ahead. Nice.'); };
const handIn = id => {
  const x = T(id); if (!x) return;
  const b = snap();
  x.st = 'done'; x.doneAt = todayK();
  save(); closeSheet(); burst(40);
  toast(`${x.title}: handed in.`, () => restore(b));
};

/* ---------- render ---------- */
const TABS = [['today', 'Today', I.now], ['week', 'Week', I.week], ['all', 'Homework', I.stack]];
const applyTheme = () => { if (S.theme) document.documentElement.dataset.theme = S.theme; else delete document.documentElement.dataset.theme; };
const greet = () => { const h = new Date().getHours(); const g = h < 5 ? 'Still up?' : h < 12 ? 'Morning' : h < 18 ? 'Hey' : 'Evening'; return S.name ? g + (g.endsWith('?') ? '' : ', ' + S.name) : g; };

const render = () => {
  plan(); applyTheme();
  if (!S.onboarded) { renderWelcome(); return; }
  $('#tabs').hidden = false; $('#fab').hidden = false;
  $('#tabs').innerHTML = '<div role="tablist">' + TABS.map(([k, n, ic]) => `<button type="button" role="tab" aria-selected="${S.tab === k}" data-act="tab" data-v="${k}">${ic}${n}</button>`).join('') + '</div>';
  ({ today: renderToday, week: renderWeek, all: renderAll })[S.tab]();
};
const head = (h, sub) => { $('#top').innerHTML = `<div><h1>${h}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button type="button" class="icon" data-act="settings" aria-label="Settings">${I.gear}</button>`; };

const renderWelcome = () => {
  $('#tabs').hidden = true; $('#fab').hidden = true; $('#top').innerHTML = '';
  $('#scr').innerHTML = `<div class="welcome">
  <div class="logo"><i><b></b><b></b><b></b><b></b></i>Chunk</div>
  <p class="lede">Big homework, in small bites. Put in what’s due, split it into small steps, and Chunk spreads them out so you only see what to do today.</p>
  ${GIFT_NOTE ? `<div class="gift">${esc(GIFT_NOTE)}</div>` : ''}
  <label class="lab" for="w-name">What should it call you?</label>
  <input id="w-name" class="inp" data-s="name" autocomplete="given-name" maxlength="30" value="${esc(S.name)}" placeholder="Your name (optional)">
  <div class="lab">How much homework time on a normal school day?</div>
  <div class="chips">${[30, 45, 60, 90, 120].map(m => `<button type="button" class="chip" data-act="wcap" data-v="${m}" aria-pressed="${S.cap === m}">${minTxt(m)}</button>`).join('')}</div>
  <div class="lab">Any days off? <span class="mut">No homework gets planned on these.</span></div>
  <div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="chip" data-act="woff" data-v="${d}" aria-pressed="${S.off.includes(d)}">${WD[d]}</button>`).join('')}</div>
  <div style="display:grid;gap:10px;margin-top:28px">
    <button type="button" class="btn wide" data-act="start">Add my first homework</button>
    <button type="button" class="btn line wide" data-act="examples">Look around with examples first</button>
  </div>
  <p class="mut small" style="margin-top:18px">Everything stays on this phone. No account, no ads, nobody else can see it.</p></div>`;
};

const nowCard = ({ x, s, i }) => `<section class="now" aria-label="Do this now">
  <div class="eyebrow">Do this now</div>
  <p class="nowT">${esc(s.t)}</p>
  <div class="meta">${sj(x.subj)}<span>${esc(x.title)}</span><span>Step ${i + 1} of ${x.steps.length}</span><span class="due">${dueTxt(x)}</span></div>
  <div class="row"><button type="button" class="btn" data-act="timer" data-sid="${s.id}">${I.play}Start ${s.min} min</button><button type="button" class="btn ok" data-act="done" data-sid="${s.id}">${I.check}Done</button></div>
  <div class="row2"><button type="button" class="link" data-act="split" data-sid="${s.id}">Too big? Split it</button><button type="button" class="link" data-act="nottoday" data-sid="${s.id}">Not today</button><button type="button" class="link" data-act="open" data-id="${x.id}">See all steps</button></div>
</section>`;
const stepRow = ({ x, s }, mode) => `<li class="item${s.done ? ' done' : ''}">
  <button type="button" class="ck${s.done ? ' on' : ''}" data-act="${s.done ? 'undo' : 'done'}" data-sid="${s.id}" aria-label="${s.done ? 'Not done yet' : 'Mark done'}">${I.check}</button>
  <button type="button" class="tx" data-act="${mode}" data-sid="${s.id}" data-id="${x.id}"><b>${esc(s.t)}</b><span><span class="dot" style="background:${subjColor(x.subj)}"></span>${esc(x.title)}</span></button>
  <span class="min">${s.min}m</span></li>`;

let showMore = false, showDone = false;
const renderToday = () => {
  const t0 = todayK(), todo = stepsOn(t0), done = doneOn(t0);
  const mins = todo.reduce((a, b) => a + b.s.min, 0);
  head(esc(greet()), todo.length ? `Today: ${todo.length} step${todo.length > 1 ? 's' : ''}, about ${minTxt(mins)}` : done.length ? `${done.length} done today` : 'Nothing planned for today');
  let h = '';
  const open = S.tasks.filter(x => x.st === 'open');
  // overdue first: things whose due date has passed
  for (const x of open.filter(x => x.due < t0)) h += `<div class="note"><b class="h">${esc(x.title)} ${dueTxt(x)}</b><p>${left(x).length ? `${left(x).length} step${left(x).length > 1 ? 's' : ''} left. Did you get an extension, or is it handed in?` : 'All steps done. Did you hand it in?'}</p>
    <div class="row"><button type="button" class="btn ok" data-act="handin" data-id="${x.id}">Handed in</button><button type="button" class="btn line" data-act="open" data-id="${x.id}">Change due date</button></div></div>`;
  // hand-in reminders: due today or tomorrow
  for (const x of open.filter(x => x.due >= t0 && diffK(t0, x.due) <= 1)) {
    if (!left(x).length && x.bag !== x.due) h += `<div class="note good"><b class="h">Hand in ${relK(x.due)}: ${esc(x.title)}</b><p>All steps done. Is it packed or uploaded?</p><div class="row"><button type="button" class="btn ok" data-act="bag" data-id="${x.id}">It’s ready</button><button type="button" class="btn line" data-act="handin" data-id="${x.id}">Already handed in</button></div></div>`;
    else if (left(x).length && PLAN.tight.has(x.id)) h += `<div class="note"><b class="h">${esc(x.title)} is ${dueTxt(x)}</b><p>${left(x).length} steps left, about ${minTxt(left(x).reduce((a, s) => a + s.min, 0))}. Do what you can. If it won’t all fit, asking the teacher today is better than tomorrow.</p></div>`;
  }
  if (todo.length) {
    const idx = Math.max(0, todo.findIndex(t => t.s.id === cur));
    const first = todo[idx], rest = todo.filter((_, i) => i !== idx);
    h += nowCard(first);
    if (rest.length) {
      const shown = showMore ? rest : rest.slice(0, 2);
      h += `<h3>Then</h3><ul class="list">${shown.map(t => stepRow(t, 'pick')).join('')}</ul>`;
      if (rest.length > shown.length) h += `<button type="button" class="more" style="margin-top:8px" data-act="more">${rest.length - shown.length} more today</button>`;
    }
  } else if (open.length) {
    const next = PLAN.order.flatMap(x => x.steps.filter(s => !s.done && PLAN.at[s.id] > t0).map(s => ({ x, s, k: PLAN.at[s.id] }))).sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : 0)[0];
    h += `<div class="clear"><div class="disp">${done.length ? 'That’s today done.' : 'Nothing for today.'}</div><p class="mut">${done.length ? 'You can stop here. Everything else is planned for later days.' : 'Everything is planned for later days. Enjoy it.'}</p>
      ${next ? `<button type="button" class="btn soft" data-act="pull" data-sid="${next.s.id}">Get ahead: ${esc(next.s.t)}</button>` : ''}</div>`;
  } else {
    h += `<div class="clear" style="background:var(--priSoft)"><div class="disp" style="color:var(--pri)">No homework in here yet.</div><p class="mut">Add what’s due and when. Chunk will split it up and plan it.</p><button type="button" class="btn" data-act="add">Add homework</button></div>`;
  }
  if (done.length) {
    h += `<h3>Done today (${done.length})</h3>`;
    h += showDone || !todo.length ? `<ul class="list">${done.map(t => stepRow(t, 'open')).join('')}</ul>` : `<button type="button" class="more" data-act="showdone">Show what you did</button>`;
  }
  $('#scr').innerHTML = h;
};

const renderWeek = () => {
  const t0 = todayK();
  head('This week', `Up to ${minTxt(S.cap)} a day. Change it in settings.`);
  let h = '';
  for (let i = 0; i < 7; i++) {
    const k = addK(t0, i), steps = stepsOn(k), dn = i === 0 ? doneOn(k) : [];
    const dues = S.tasks.filter(x => x.st === 'open' && x.due === k);
    const load = PLAN.load[k] || 0;
    const name = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WDL[parseK(k).getDay()];
    h += `<section class="day"><div class="dayh"><b>${name} <span class="mut" style="font-family:var(--body);font-size:14px;font-weight:400">${parseK(k).getDate()} ${MON[parseK(k).getMonth()]}</span></b><span>${isOff(k) && !load ? 'Day off' : load ? minTxt(load) : ''}</span></div>`;
    if (load) h += `<div class="bar load${load > S.cap ? ' over' : ''}"><i style="width:${Math.min(100, load / S.cap * 100)}%"></i></div>`;
    if (dues.length) h += `<div class="chips" style="margin-bottom:8px">${dues.map(x => `<button type="button" class="pill" style="border:0" data-act="open" data-id="${x.id}">Due: ${esc(x.title)}</button>`).join('')}</div>`;
    if (steps.length || dn.length) h += `<ul>${dn.map(({ x, s }) => `<li class="dn"><span class="dot" style="background:${subjColor(x.subj)}"></span><span>${esc(s.t)}</span></li>`).join('')}${steps.map(({ x, s }) => `<li><span class="dot" style="background:${subjColor(x.subj)}"></span><span>${esc(s.t)} <small>${esc(x.title)} · ${s.min}m</small></span></li>`).join('')}</ul>`;
    else if (!dues.length) h += `<div class="off">${isOff(k) ? 'Nothing planned. Rest.' : 'Nothing planned.'}</div>`;
    h += '</section>';
  }
  const later = Object.entries(PLAN.at).filter(([, k]) => k > addK(t0, 6)).length;
  if (later) h += `<p class="mut small" style="margin-top:14px">${later} more step${later > 1 ? 's' : ''} planned after this week.</p>`;
  $('#scr').innerHTML = h;
};

const hwCard = x => {
  const n = x.steps.length, d = n - left(x).length, pct = n ? d / n * 100 : 0;
  const tight = PLAN.tight.has(x.id);
  return `<button type="button" class="hw" data-act="open" data-id="${x.id}"><div class="t">${esc(x.title)}</div>
  <div class="m">${sj(x.subj)}<span class="due">${dueTxt(x)}</span>${x.ex ? '<span class="pill ex">Example</span>' : ''}${tight ? '<span class="pill">Tight</span>' : ''}${x.st === 'open' && n && d === n ? '<span class="pill ok">Ready to hand in</span>' : ''}</div>
  <div class="bar"><i style="width:${pct}%"></i></div><div class="p"><span>${d} of ${n} steps</span><span>${minTxt(left(x).reduce((a, s) => a + s.min, 0))} left</span></div></button>`;
};
let showHanded = false;
const renderAll = () => {
  const open = PLAN.order, gone = S.tasks.filter(x => x.st === 'done').sort((a, b) => a.doneAt < b.doneAt ? 1 : -1);
  head('Homework', open.length ? `${open.length} on the go` : 'Nothing due');
  let h = '';
  if (S.tasks.some(x => x.ex)) h += `<div class="note calm"><b class="h">These are examples</b><p>Have a poke around. Clear them when you’re ready to add your own.</p><div class="row"><button type="button" class="btn" data-act="clearex">Clear examples</button></div></div>`;
  if (open.some(x => PLAN.tight.has(x.id))) h += `<div class="note"><b class="h">Some of this is tight</b><p>There’s more to do than fits in your days before it’s due. Options: do an extra step on a free day, make some steps shorter, or ask the teacher early.</p></div>`;
  h += open.length ? open.map(hwCard).join('') : `<div class="clear"><div class="disp">All clear.</div><p class="mut">Nothing due. Tap Homework to add something.</p></div>`;
  if (gone.length) {
    h += `<h3>Handed in (${gone.length})</h3>`;
    h += showHanded ? `<ul class="list">${gone.map(x => `<li class="item done"><span class="ck on">${I.check}</span><button type="button" class="tx" data-act="open" data-id="${x.id}"><b>${esc(x.title)}</b><span>${esc(x.subj)} · ${x.doneAt ? fmtK(x.doneAt) : ''}</span></button></li>`).join('')}</ul>` : `<button type="button" class="more" data-act="showhanded">Show</button>`;
  }
  $('#scr').innerHTML = h;
};

/* ---------- sheets ---------- */
const sheet = html => { $('#sheetIn').innerHTML = `<button type="button" class="xbtn" data-act="close" aria-label="Close">${I.x}</button>` + html; $('#sheet').classList.add('open'); $('#sheetIn').scrollTop = 0; };
const closeSheet = () => { $('#sheet').classList.remove('open'); $('#sheetIn').innerHTML = ''; draft = null; render(); };

// add / edit homework
let draft = null;
const MINS = [5, 10, 15, 20, 25, 30, 45];
const newDraft = () => ({ id: null, title: '', subj: S.subjects[0] || 'Other', due: '', type: null, steps: [], edited: false });
const editDraft = x => ({ id: x.id, title: x.title, subj: x.subj, due: x.due, type: x.type, steps: x.steps.map(s => Object.assign({}, s)), st: x.st, ex: x.ex });
const previewTxt = d => {
  const steps = d.steps.filter(s => s.t.trim() && !s.done);
  if (!d.due || !steps.length) return '';
  const t0 = todayK(), mins = steps.reduce((a, s) => a + s.min, 0);
  const last = lastDay(d);
  let days = 0; for (let k = t0; k <= last; k = addK(k, 1)) if (!isOff(k)) days++;
  days = Math.max(1, days);
  return `${steps.length} steps, about ${minTxt(mins)} in total. Spread over ${days} day${days > 1 ? 's' : ''}, that’s roughly ${minTxt(Math.max(5, Math.round(mins / days / 5) * 5))} a day.`;
};
const formSheet = (err = '') => {
  const d = draft, isNew = !d.id, t0 = todayK();
  const dues = [1, 2, 3, 4, 5, 6, 7].map(n => { const k = addK(t0, n); return [k, n === 1 ? 'Tomorrow' : n === 7 ? 'Next ' + WD[parseK(k).getDay()] : WD[parseK(k).getDay()]]; });
  sheet(`<h2>${isNew ? 'New homework' : 'Edit homework'}</h2>
  <label class="lab" for="f-title">What is it?</label>
  <input id="f-title" class="inp" data-f="title" maxlength="80" value="${esc(d.title)}" placeholder="e.g. Macbeth essay">
  <div class="lab">Subject</div>
  <div class="chips">${S.subjects.map(n => `<button type="button" class="chip" data-act="fsubj" data-v="${esc(n)}" aria-pressed="${d.subj === n}"><span class="dot" style="background:${subjColor(n)}"></span>${esc(n)}</button>`).join('')}</div>
  <div class="lab">When is it due?</div>
  <div class="chips">${dues.map(([k, n]) => `<button type="button" class="chip" data-act="fdue" data-v="${k}" aria-pressed="${d.due === k}">${n}</button>`).join('')}</div>
  <input id="f-due" type="date" class="inp date" data-f="due" value="${d.due}" aria-label="Due date">
  ${isNew ? `<div class="lab">What kind of homework?</div><div class="chips">${Object.entries(TYPES).map(([k, [n]]) => `<button type="button" class="chip" data-act="ftype" data-v="${k}" aria-pressed="${d.type === k}">${n}</button>`).join('')}</div>` : ''}
  ${d.steps.length || !isNew ? `<div class="lab">Steps <span class="mut">Each one small enough to start without thinking. Tap the minutes to change them.</span></div>
  <ol class="steps" id="f-steps">${d.steps.map((s, i) => `<li class="${s.done ? 'dn' : ''}">${!isNew ? `<button type="button" class="ck${s.done ? ' on' : ''}" data-act="ftog" data-v="${i}" aria-label="Done">${I.check}</button>` : ''}<input class="inp" id="f-s${i}" data-fs="${i}" value="${esc(s.t)}" maxlength="100" aria-label="Step ${i + 1}"><button type="button" class="mins" data-act="fmin" data-v="${i}" aria-label="Minutes">${s.min}m</button><button type="button" class="rm" data-act="fdel" data-v="${i}" aria-label="Remove step">${I.x}</button></li>`).join('')}</ol>
  <button type="button" class="link" data-act="fadd" style="margin-top:6px;margin-left:-10px">+ Add a step</button>` : ''}
  <p class="preview" id="f-prev">${previewTxt(d)}</p>
  ${err ? `<p class="err" role="alert">${err}</p>` : ''}
  <button type="button" class="btn wide" data-act="fsave">${isNew ? 'Plan it' : 'Save'}</button>
  ${!isNew ? `<div class="row" style="margin-top:14px;justify-content:space-between">${d.st === 'open' ? `<button type="button" class="link" data-act="handin" data-id="${d.id}">Mark handed in</button>` : `<button type="button" class="link" data-act="reopen" data-id="${d.id}">Not handed in yet</button>`}<button type="button" class="link warn" data-act="fdelete" data-id="${d.id}">Delete</button></div>` : ''}`);
};
const saveDraft = () => {
  const d = draft;
  d.title = d.title.trim();
  if (!d.title) return formSheet('Give it a name first.');
  if (!d.due) return formSheet('Pick a due date.');
  if (!d.type && !d.id && !d.steps.length) return formSheet('Pick what kind of homework it is, so it can suggest steps.');
  let steps = d.steps.filter(s => s.t.trim()).map(s => Object.assign(s, { t: s.t.trim() }));
  if (!steps.length) steps = [{ id: uid(), t: 'Do it', min: 20, done: false }];
  const x = d.id ? T(d.id) : { id: uid(), c: Date.now(), st: 'open' };
  Object.assign(x, { title: d.title, subj: d.subj, due: d.due, type: d.type || x.type || 'other', steps });
  if (!d.id) S.tasks.push(x);
  save(); closeSheet();
  const first = x.steps.find(s => !s.done);
  if (first && PLAN.at[first.id]) toast(d.id ? 'Saved. Plan updated.' : `Planned. First step: ${relK(PLAN.at[first.id])}.`);
  else toast('Saved.');
};

const splitSheet = sid => {
  const f = findStep(sid); if (!f) return;
  const half = Math.max(5, Math.round(f.s.min / 2 / 5) * 5);
  sheet(`<h2>Split it up</h2><p class="mut">“${esc(f.s.t)}” feels like too much. What are the smaller bits? Make the first one really easy.</p>
  <div class="split">
  <label class="lab" for="sp0">First bit</label><input id="sp0" class="inp" maxlength="100" placeholder="e.g. Open the doc and write the title">
  <label class="lab" for="sp1">Then</label><input id="sp1" class="inp" maxlength="100" placeholder="e.g. Write 3 bullet points">
  <label class="lab" for="sp2">Then <span class="mut">(optional)</span></label><input id="sp2" class="inp" maxlength="100" placeholder="">
  </div><p class="err" id="sp-err" hidden>Write at least the first bit.</p>
  <p class="mut small">Each bit gets about ${half} minutes. You can change that later.</p>
  <button type="button" class="btn wide" data-act="splitsave" data-sid="${sid}" style="margin-top:8px">Split it</button>`);
  setTimeout(() => $('#sp0')?.focus(), 50);
};
const splitSave = sid => {
  const f = findStep(sid); if (!f) return;
  const parts = ['#sp0', '#sp1', '#sp2'].map(q => $(q).value.trim()).filter(Boolean);
  if (!parts.length) { $('#sp-err').hidden = false; return; }
  const per = Math.max(5, Math.round(f.s.min / parts.length / 5) * 5);
  const b = snap();
  const ns = parts.map((t, i) => ({ id: uid(), t, min: parts.length === 1 ? Math.max(5, Math.round(f.s.min / 2 / 5) * 5) : per, done: false, now: i === 0 && PLAN.at[f.s.id] === todayK() ? todayK() : null }));
  f.x.steps.splice(f.i, 1, ...ns);
  cur = ns[0].id;
  save(); closeSheet();
  toast('Split. Start with the first bit.', () => restore(b));
};

const settingsSheet = () => {
  sheet(`<h2>Settings</h2>
  <label class="lab" for="s-name">Your name</label><input id="s-name" class="inp" data-s="name" maxlength="30" value="${esc(S.name)}">
  <div class="lab">Homework time on a school day</div>
  <div class="chips">${[30, 45, 60, 90, 120, 150].map(m => `<button type="button" class="chip" data-act="scap" data-v="${m}" aria-pressed="${S.cap === m}">${minTxt(m)}</button>`).join('')}</div>
  <div class="lab">Days off</div>
  <div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="chip" data-act="soff" data-v="${d}" aria-pressed="${S.off.includes(d)}">${WD[d]}</button>`).join('')}</div>
  <div class="lab">Finish the work</div>
  <div class="chips">${[[0, 'On the due day'], [1, 'The day before'], [2, '2 days before']].map(([v, n]) => `<button type="button" class="chip" data-act="searly" data-v="${v}" aria-pressed="${S.early === v}">${n}</button>`).join('')}</div>
  <label class="lab" for="s-subj">Subjects <span class="mut">One per line</span></label>
  <textarea id="s-subj" class="inp" data-s="subjects">${esc(S.subjects.join('\n'))}</textarea>
  <div class="lab">Look</div>
  <div class="chips">${[[null, 'Match phone'], ['light', 'Light'], ['dark', 'Dark']].map(([v, n]) => `<button type="button" class="chip" data-act="stheme" data-v="${v ?? ''}" aria-pressed="${S.theme === v}">${n}</button>`).join('')}</div>
  <h3>Backup</h3>
  <p class="mut small">Everything lives on this phone only. Copy a backup and keep it somewhere safe (notes app, email to yourself).</p>
  <div class="row"><button type="button" class="btn line" data-act="backup">Copy backup</button></div>
  <label class="lab" for="s-restore">Restore a backup</label><textarea id="s-restore" class="inp" placeholder="Paste a backup here"></textarea>
  <div class="row" style="margin-top:8px"><button type="button" class="btn line" data-act="restore">Restore</button></div>
  <h3>Start over</h3>
  <button type="button" class="link warn" data-act="reset" style="margin-left:-10px">Delete everything</button>`);
};

/* ---------- focus timer ---------- */
const TIPS = ['Phone face down, other side of the room.', 'Just this step. Nothing else exists.', 'Stuck? Write one bad sentence. You can fix it later.', 'Water nearby? Good.', 'Headphones on. Something without lyrics helps some people.', 'If your brain wanders, that’s normal. Just come back.', 'Doing it badly still counts as doing it.'];
let TM = null, wake = null;
const ringHTML = () => `<div class="ring"><svg viewBox="0 0 200 200"><circle class="bg" cx="100" cy="100" r="88"/><circle class="fg" id="tm-fg" cx="100" cy="100" r="88" stroke-dasharray="552.9" stroke-dashoffset="0"/></svg><div class="tm" id="tm-t">--:--</div></div>`;
const openTimer = (sid, mins, label) => {
  const f = findStep(sid);
  stopTimer();
  TM = { sid, total: mins * 60e3, end: Date.now() + mins * 60e3, paused: null, brk: !f };
  $('#toast').classList.remove('show');
  const el = $('#focus'); el.classList.add('open');
  el.innerHTML = `<div class="eyebrow">${f ? esc(f.x.title) : 'Break'}</div><div class="ft">${f ? esc(f.s.t) : esc(label)}</div>${ringHTML()}
  <p class="tip" id="tm-tip">${f ? pick(TIPS) : 'Get up, stretch, get a drink. No phone scrolling if you can help it.'}</p>
  <div class="row">${f ? `<button type="button" class="btn ok" data-act="tmdone">${I.check}Finished it</button>` : ''}<button type="button" class="btn line" data-act="tmpause" id="tm-p">Pause</button><button type="button" class="btn line" data-act="tmplus">+5 min</button></div>
  <button type="button" class="link" data-act="tmstop" style="margin-top:12px">${f ? 'Stop for now' : 'End break'}</button>`;
  try { navigator.wakeLock?.request('screen').then(w => wake = w).catch(() => {}); } catch (e) {}
  tick(); TM.iv = setInterval(tick, 250);
  TM.tipIv = f ? setInterval(() => { const t = $('#tm-tip'); if (t) t.textContent = pick(TIPS); }, 90e3) : null;
};
const remaining = () => TM.paused ?? Math.max(0, TM.end - Date.now());
const tick = () => {
  if (!TM || TM.over) return;
  const r = remaining(), s = Math.ceil(r / 1000);
  const t = $('#tm-t'), fg = $('#tm-fg');
  if (t) t.textContent = Math.floor(s / 60) + ':' + pad(s % 60);
  if (fg) fg.style.strokeDashoffset = 552.9 * (1 - r / TM.total);
  if (r <= 0 && !TM.paused) timeUp();
};
const chime = () => { try { const A = new (window.AudioContext || window.webkitAudioContext)(); [660, 880].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; o.connect(g); g.connect(A.destination); const t = A.currentTime + i * .22; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .6); o.start(t); o.stop(t + .65); }); } catch (e) {} };
const timeUp = () => {
  const { sid, brk } = TM; clearInterval(TM.iv); clearInterval(TM.tipIv); chime(); try { navigator.vibrate?.([120, 80, 120]); } catch (e) {}
  const f = findStep(sid);
  $('#focus').innerHTML = brk ? `<div class="ft">Break’s over.</div><p class="tip">Back to it. Just the next small thing.</p><div class="row"><button type="button" class="btn" data-act="tmstop">Back to my list</button></div>`
    : `<div class="eyebrow">Time</div><div class="ft">How did it go?</div><p class="tip">${esc(f?.s.t || '')}</p>
    <div class="row" style="flex-direction:column;align-items:stretch"><button type="button" class="btn ok" data-act="tmdone">${I.check}Finished it</button><button type="button" class="btn line" data-act="tmmore">Nearly, 5 more minutes</button><button type="button" class="btn line" data-act="tmbreak">Take a 5 minute break</button></div>
    <button type="button" class="link" data-act="tmstop" style="margin-top:12px">Stop for now</button>`;
  TM.over = true;
};
const stopTimer = () => { if (TM) { clearInterval(TM.iv); clearInterval(TM.tipIv); } TM = null; try { wake?.release(); } catch (e) {} wake = null; };
const closeTimer = () => { stopTimer(); $('#focus').classList.remove('open'); $('#focus').innerHTML = ''; render(); };

/* ---------- examples ---------- */
const loadExamples = () => {
  const t0 = todayK(), wk = n => { let k = addK(t0, n); while ([0, 6].includes(parseK(k).getDay())) k = addK(k, 1); return k; }, st = (type, n) => mkSteps(type).map((s, i) => Object.assign(s, i < n ? { done: true, at: addK(t0, -1) } : {}));
  S.tasks.push(
    { id: uid(), c: Date.now(), st: 'open', ex: true, title: 'Macbeth essay', subj: 'English', due: wk(9), type: 'essay', steps: st('essay', 2) },
    { id: uid(), c: Date.now() + 1, st: 'open', ex: true, title: 'Chemistry test: bonding', subj: 'Science', due: wk(5), type: 'test', steps: st('test', 1) },
    { id: uid(), c: Date.now() + 2, st: 'open', ex: true, title: 'Algebra worksheet 4B', subj: 'Maths', due: wk(2), type: 'sheet', steps: st('sheet', 0) },
    { id: uid(), c: Date.now() + 3, st: 'open', ex: true, title: 'History poster: Cold War', subj: 'History', due: wk(14), type: 'project', steps: st('project', 0) },
  );
};

/* ---------- events ---------- */
const ACT = {
  tab: v => { S.tab = v; showMore = false; save(); render(); window.scrollTo(0, 0); },
  wcap: v => { S.cap = +v; save(); render(); },
  woff: v => { v = +v; S.off = S.off.includes(v) ? S.off.filter(d => d !== v) : [...S.off, v]; save(); render(); },
  start: () => { S.name = $('#w-name').value.trim(); S.onboarded = true; save(); render(); openAdd(); },
  examples: () => { S.name = $('#w-name').value.trim(); S.onboarded = true; loadExamples(); save(); render(); },
  clearex: () => { const b = snap(); S.tasks = S.tasks.filter(x => !x.ex); save(); render(); toast('Examples cleared.', () => restore(b)); },
  add: () => openAdd(),
  done: (v, b) => doneStep(b.dataset.sid),
  undo: (v, b) => undoStep(b.dataset.sid),
  pick: (v, b) => { cur = b.dataset.sid; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  nottoday: (v, b) => notToday(b.dataset.sid),
  pull: (v, b) => pull(b.dataset.sid),
  split: (v, b) => splitSheet(b.dataset.sid),
  splitsave: (v, b) => splitSave(b.dataset.sid),
  more: () => { showMore = true; render(); },
  showdone: () => { showDone = true; render(); },
  showhanded: () => { showHanded = true; render(); },
  bag: (v, b) => { const x = T(b.dataset.id); if (x) { x.bag = x.due; save(); render(); toast('Nice. Don’t forget it.'); } },
  handin: (v, b) => handIn(b.dataset.id),
  reopen: (v, b) => { const x = T(b.dataset.id); if (x) { x.st = 'open'; x.doneAt = null; save(); closeSheet(); toast('Back on the list.'); } },
  open: (v, b) => { const id = b.dataset.id || findStep(b.dataset.sid)?.x.id; const x = T(id); if (x) { draft = editDraft(x); formSheet(); } },
  close: () => closeSheet(),
  settings: () => settingsSheet(),
  // form
  fsubj: v => { draft.subj = v; formSheet(); },
  fdue: v => { draft.due = v; formSheet(); },
  ftype: v => { draft.type = v; if (!draft.edited) draft.steps = mkSteps(v); formSheet(); },
  fmin: (v, b) => { const s = draft.steps[+v]; s.min = MINS[(MINS.indexOf(s.min) + 1) % MINS.length] || 20; b.textContent = s.min + 'm'; draft.edited = true; $('#f-prev').textContent = previewTxt(draft); },
  fdel: v => { draft.steps.splice(+v, 1); draft.edited = true; formSheet(); },
  fadd: () => { draft.steps.push({ id: uid(), t: '', min: 15, done: false }); draft.edited = true; formSheet(); const i = draft.steps.length - 1; setTimeout(() => $('#f-s' + i)?.focus(), 30); },
  ftog: v => { const s = draft.steps[+v]; s.done = !s.done; s.at = s.done ? todayK() : null; formSheet(); },
  fsave: () => saveDraft(),
  fdelete: (v, b) => {
    if (b.dataset.armed) { const bk = snap(); S.tasks = S.tasks.filter(x => x.id !== b.dataset.id); save(); closeSheet(); toast('Deleted.', () => restore(bk)); }
    else { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; }
  },
  // settings
  scap: v => { S.cap = +v; save(); render(); settingsSheet(); },
  soff: v => { v = +v; S.off = S.off.includes(v) ? S.off.filter(d => d !== v) : [...S.off, v]; save(); render(); settingsSheet(); },
  searly: v => { S.early = +v; save(); render(); settingsSheet(); },
  stheme: v => { S.theme = v || null; save(); render(); settingsSheet(); },
  backup: () => { const j = JSON.stringify(S); const ok = () => toast('Backup copied. Paste it somewhere safe.'); try { navigator.clipboard.writeText(j).then(ok, () => { $('#s-restore').value = j; $('#s-restore').select(); toast('Couldn’t copy. It’s in the box below: select and copy it.'); }); } catch (e) { $('#s-restore').value = j; } },
  restore: () => { try { const o = JSON.parse($('#s-restore').value); if (!Array.isArray(o.tasks)) throw 0; S = Object.assign(fresh(), o); save(); closeSheet(); toast('Backup restored.'); } catch (e) { toast('That doesn’t look like a Chunk backup.'); } },
  reset: (v, b) => { if (b.dataset.armed) { try { localStorage.removeItem(KEY); } catch (e) {} S = fresh(); closeSheet(); } else { b.dataset.armed = '1'; b.textContent = 'Tap again to delete everything'; } },
  // timer
  timer: (v, b) => { const f = findStep(b.dataset.sid); if (f) openTimer(f.s.id, f.s.min); },
  tmpause: (v, b) => { if (!TM) return; if (TM.paused != null) { TM.end = Date.now() + TM.paused; TM.paused = null; b.textContent = 'Pause'; } else { TM.paused = remaining(); b.textContent = 'Resume'; } },
  tmplus: () => { if (!TM) return; if (TM.paused != null) TM.paused += 5 * 60e3; else TM.end += 5 * 60e3; TM.total += 5 * 60e3; tick(); },
  tmmore: () => { const sid = TM?.sid; if (sid) openTimer(sid, 5); },
  tmbreak: () => { const sid = TM?.sid; openTimer(null, 5, 'Break'); TM.after = sid; },
  tmdone: () => { const sid = TM?.sid; closeTimer(); if (sid) doneStep(sid); },
  tmstop: () => closeTimer(),
};
const openAdd = () => { draft = newDraft(); formSheet(); setTimeout(() => $('#f-title')?.focus(), 60); };

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const f = ACT[b.dataset.act]; if (f) f(b.dataset.v, b);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (draft && t.dataset.f) { draft[t.dataset.f] = t.value; if (t.dataset.f === 'due') { document.querySelectorAll('[data-act=fdue]').forEach(c => c.setAttribute('aria-pressed', c.dataset.v === t.value)); } const p = $('#f-prev'); if (p) p.textContent = previewTxt(draft); }
  if (draft && t.dataset.fs != null) { draft.steps[+t.dataset.fs].t = t.value; draft.edited = true; }
  if (t.dataset.s === 'name') { S.name = t.value.trim(); save(); }
  if (t.dataset.s === 'subjects') { const l = t.value.split('\n').map(x => x.trim()).filter(Boolean); if (l.length) { S.subjects = [...new Set(l)]; save(); } }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset?.fs != null) { e.preventDefault(); ACT.fadd(); }
  if (e.key === 'Escape') { if ($('#focus').classList.contains('open')) closeTimer(); else if ($('#sheet').classList.contains('open')) closeSheet(); }
});
$('#fab').onclick = () => openAdd();
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (!$('#sheet').classList.contains('open') && !$('#focus').classList.contains('open')) render(); } });

render();
if ('serviceWorker' in navigator && location.protocol === 'https:') { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
