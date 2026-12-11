'use strict';
/* ================= utils ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtDate = s => parseYmd(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}${m ? ':' + pad(m) : ''}${h < 12 ? 'a' : 'p'}`; };
const fmtClock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
const fmtHM = ms => { const m = Math.round(ms / 60000); const h = Math.floor(m / 60); return h ? `${h}h ${pad(m % 60)}m` : `${m}m`; };
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const localISO = d => `${ymd(d)}T${hhmm(d)}:00`;

async function api(method, url, body) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status });
  return j;
}

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

function seg(name, opts, val) {
  return `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === val ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
const segVal = el => ($('button.on', el) || {}).dataset?.v;
// generic segmented-control clicks
document.addEventListener('click', e => {
  const b = e.target.closest('.seg button'); if (!b) return;
  $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b));
});

/* ================= state ================= */
const DEFAULT = () => ({
  version: 1, tasks: [], boards: [], nodes: [], edges: [], sessions: [], timer: null, deletedEvents: [],
  settings: { pushCalendar: 'primary', pushTasks: true, hiddenCals: [], weeklyGoal: 10 },
});
let S = DEFAULT();
const G = { configured: false, connected: false, events: [], calendars: [], lastSync: null, syncing: false, error: null, range: null };
const ui = { view: 'tasks', taskFilter: 'all', showDone: false, calMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1), boardId: null, sel: null, mapQuery: '', drawer: null };

let saveT, pending = false, saving = false;
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('debate-desk') : null;
function save() {
  pending = true; clearTimeout(saveT);
  saveT = setTimeout(flush, 250);
}
async function flush() {
  if (saving) { saveT = setTimeout(flush, 100); return; }
  saving = true; pending = false;
  try { await api('PUT', '/api/state', S); bc && bc.postMessage('saved'); }
  catch (e) { toast('Save failed: ' + e.message); pending = true; }
  saving = false;
}
// another window of the app saved: reload so the two never overwrite each other
bc && (bc.onmessage = async () => {
  if (pending || saving || drag) return;
  try { await load(); if (!document.activeElement?.closest('input,textarea,select')) renderView(); } catch { }
});
window.addEventListener('beforeunload', () => { if (pending) navigator.sendBeacon('/api/state', new Blob([JSON.stringify(S)], { type: 'application/json' })); });

async function load() {
  const d = await api('GET', '/api/state');
  S = Object.assign(DEFAULT(), d || {});
  S.settings = Object.assign(DEFAULT().settings, (d && d.settings) || {});
  if (!S.boards.length) seedBoard();
}

function seedBoard() {
  const b = { id: uid(), name: 'Topic research', view: { x: 80, y: 90, k: 1 } };
  S.boards.push(b);
  const n = (type, title, x, y, body = '') => { const o = { id: uid(), boardId: b.id, type, title, body, url: '', x, y }; S.nodes.push(o); return o; };
  const topic = n('topic', 'Resolved: (this year’s topic)', 380, 220, 'Click any box to edit it.');
  const aff = n('aff', '1AC — Advantage 1', 60, 60, 'Plan text, internal links, impact.');
  const neg = n('neg', 'Neg — Disad', 760, 60, 'Uniqueness · link · impact.');
  const card = n('card', 'Card: solvency advocate', 40, 360, 'Tag / cite / paste the card text here. Add the source link below.');
  const q = n('question', 'What’s their best answer?', 760, 380);
  n('note', 'Double-click empty space to add a box. Drag the ○ on a box to connect it.', 360, 470);
  const e = (from, to, kind = 'link', label = '') => S.edges.push({ id: uid(), boardId: b.id, from: from.id, to: to.id, kind, label });
  e(topic, aff); e(topic, neg); e(card, aff, 'link', 'supports'); e(q, neg, 'answer', 'answers');
  save();
}

/* ================= navigation ================= */
const VIEWS = ['tasks', 'calendar', 'map', 'tracker'];
function go(v) {
  ui.view = v;
  $$('.nav .v').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
  renderView();
}
function renderView() {
  ({ tasks: renderTasks, calendar: renderCalendar, map: renderMap, tracker: renderTracker })[ui.view]();
  renderNav();
}

/* ================= drawer ================= */
const drawer = $('#drawer');
function dropEmptyNode() {
  const id = (ui.drawer || '').startsWith('node:') && ui.drawer.slice(5);
  const n = id && S.nodes.find(x => x.id === id);
  if (n && n.fresh && !n.title.trim() && !n.body.trim() && !n.url.trim() && !S.tasks.some(t => t.nodeId === id)) {
    S.nodes = S.nodes.filter(x => x !== n); S.edges = S.edges.filter(e => e.from !== id && e.to !== id); save(); return true;
  }
  return false;
}
function openDrawer(html, kind) {
  if (ui.drawer !== kind && dropEmptyNode() && ui.view === 'map') setTimeout(renderMap);
  ui.drawer = kind || null;
  drawer.onclick = null;
  drawer.innerHTML = `<button class="x" data-close title="Close (Esc)">×</button>` + html;
  drawer.classList.add('on');
  drawer.scrollTop = 0;
}
function closeDrawer() {
  const dropped = dropEmptyNode();
  drawer.classList.remove('on'); ui.drawer = null;
  if (ui.sel || dropped) { ui.sel = null; if (ui.view === 'map') renderMap(); }
}
drawer.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeDrawer(); });

// bind [data-f] inputs in the drawer to an object
function bindFields(obj, onChange) {
  $$('[data-f]', drawer).forEach(el => {
    const f = el.dataset.f;
    el.addEventListener(el.tagName === 'SELECT' || el.type === 'date' || el.type === 'time' || el.type === 'checkbox' ? 'change' : 'input', () => {
      obj[f] = el.type === 'number' ? Number(el.value) || 0 : el.type === 'checkbox' ? el.checked : el.value;
      onChange(f);
    });
  });
  $$('[data-seg]', drawer).forEach(el => el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    obj[el.dataset.seg] = b.dataset.v; onChange(el.dataset.seg);
  }));
}

/* ================= tasks ================= */
const SYNC_FIELDS = ['title', 'date', 'time', 'dur', 'notes', 'done', 'cat'];
function addTask(t) {
  const task = Object.assign({ id: uid(), title: '', date: '', time: '', dur: 30, cat: 'debate', notes: '', done: false, nodeId: '', created: Date.now(), dirty: true }, t);
  S.tasks.push(task); save(); queueSync(); return task;
}
function deleteTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  if (t.gcalId) S.deletedEvents.push({ calendarId: t.gcalCal || 'primary', eventId: t.gcalId });
  S.tasks = S.tasks.filter(x => x !== t);
  if (ui.drawer === 'task:' + id) closeDrawer();
  save(); queueSync(); renderView();
}
function toggleTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  t.done = !t.done; t.doneAt = t.done ? Date.now() : null; t.dirty = true;
  save(); queueSync(); renderView();
  if (ui.drawer === 'task:' + id) openTask(id);
}
const taskSort = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99').localeCompare(b.time || '99') || a.created - b.created;

function taskRow(t) {
  const meta = [];
  if (t.date) meta.push(`<span>${t.date === today() ? 'Today' : fmtDate(t.date)}${t.time ? ' · ' + fmtTime(t.time) : ''}</span>`);
  meta.push(`<span class="tag ${t.cat === 'debate' ? 'd' : ''}">${t.cat === 'debate' ? 'Debate' : 'Other'}</span>`);
  if (t.nodeId) { const n = S.nodes.find(x => x.id === t.nodeId); if (n) meta.push('<span>◇ ' + esc(n.title.slice(0, 28)) + '</span>'); }
  if (t.gcalId) meta.push('<span>↻ Google</span>');
  return `<div class="task ${t.done ? 'done' : ''}" data-id="${t.id}">
    <button class="check" data-act="toggle" title="Done"></button>
    <div class="t-main" data-act="open"><div class="t-title">${esc(t.title)}</div><div class="t-meta">${meta.join('')}</div></div>
    <button class="icon" data-act="track" title="Start timer on this">▶</button>
    <button class="icon" data-act="del" title="Delete">×</button></div>`;
}

function renderTasks() {
  $('#todayLbl').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const f = ui.taskFilter, td = today();
  const all = S.tasks.filter(t => f === 'all' || t.cat === f).sort(taskSort);
  const open = all.filter(t => !t.done);
  const groups = [
    ['Overdue', open.filter(t => t.date && t.date < td)],
    ['Today', open.filter(t => t.date === td)],
    ['Upcoming', open.filter(t => t.date && t.date > td)],
    ['Anytime', open.filter(t => !t.date)],
  ];
  const done = all.filter(t => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  let html = groups.filter(([, l]) => l.length).map(([name, l]) =>
    `<div class="group"><div class="lbl"><span>${name}</span><span>${l.length}</span></div>${l.map(taskRow).join('')}</div>`).join('');
  if (!open.length) html = `<div class="empty">Nothing open. Add a task above.</div>`;
  if (done.length) html += `<div class="group"><div class="lbl"><span>Done · ${done.length}</span><button data-act="showdone">${ui.showDone ? 'hide' : 'show'}</button></div>${ui.showDone ? done.slice(0, 100).map(taskRow).join('') : ''}</div>`;
  $('#taskList').innerHTML = html;
}

function onTaskListClick(e) {
  const a = e.target.closest('[data-act]'); if (!a) return;
  if (a.dataset.act === 'showdone') { ui.showDone = !ui.showDone; return renderTasks(); }
  const id = a.closest('[data-id]')?.dataset.id; if (!id) return;
  const t = S.tasks.find(x => x.id === id);
  ({
    toggle: () => toggleTask(id),
    open: () => openTask(id),
    del: () => deleteTask(id),
    track: () => { startTimer(t.title, t.cat, t.id); toast('Timer started: ' + t.title); },
  })[a.dataset.act]?.();
}

function openTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  const nodeOpts = S.nodes.map(n => `<option value="${n.id}" ${t.nodeId === n.id ? 'selected' : ''}>${esc(boardName(n.boardId))} / ${esc(n.title || 'Untitled')}</option>`).join('');
  const g = t.gcalId ? 'On Google Calendar' : (G.connected && S.settings.pushTasks ? (t.date ? 'Will sync to Google Calendar' : 'Add a date to put it on Google Calendar') : '');
  openDrawer(`
    <div class="lbl">Task</div>
    <textarea class="big" data-f="title" rows="2">${esc(t.title)}</textarea>
    <div class="row2"><label><span class="lbl">Date</span><input type="date" data-f="date" value="${t.date || ''}"></label>
      <label><span class="lbl">Time</span><input type="time" data-f="time" value="${t.time || ''}"></label></div>
    <div class="row2"><label><span class="lbl">Duration (min)</span><input type="number" min="5" step="5" data-f="dur" value="${t.dur || 30}"></label>
      <label><span class="lbl">Category</span>${seg('cat', [['debate', 'Debate'], ['other', 'Other']], t.cat)}</label></div>
    <label><span class="lbl">Notes</span><textarea data-f="notes" rows="7" placeholder="Links, card ideas, what to cut…">${esc(t.notes)}</textarea></label>
    <label><span class="lbl">Linked map box</span><select data-f="nodeId"><option value="">— none —</option>${nodeOpts}</select></label>
    ${g ? `<div class="note">${g}</div>` : ''}
    <div class="actions">
      <button class="btn solid" data-a="done">${t.done ? 'Mark not done' : 'Mark done'}</button>
      <button class="btn" data-a="track">▶ Track time</button>
      ${t.nodeId ? '<button class="btn" data-a="node">Open on map</button>' : ''}
      <button class="btn ghost" data-a="del">Delete</button>
    </div>`, 'task:' + id);
  bindFields(t, f => {
    if (SYNC_FIELDS.includes(f)) { t.dirty = true; queueSync(); }
    save(); if (ui.view !== 'map') renderView();
  });
  drawer.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'done') toggleTask(id);
    if (a === 'del') deleteTask(id);
    if (a === 'track') { startTimer(t.title, t.cat, t.id); toast('Timer started'); }
    if (a === 'node') { const n = S.nodes.find(x => x.id === t.nodeId); if (n) { ui.boardId = n.boardId; go('map'); focusNode(n); openNode(n.id); } }
  };
}

/* ================= calendar ================= */
function calEvents() { return G.events.filter(e => !(e.taskId && S.tasks.some(t => t.id === e.taskId)) && !S.settings.hiddenCals.includes(e.calendarId)); }
function eventOnDay(e, day) { return e.allDay ? e.start <= day && day < e.end : ymd(new Date(e.start)) === day; }
function dayItems(day, evs) {
  const tasks = S.tasks.filter(t => t.date === day).sort(taskSort);
  const es = evs.filter(e => eventOnDay(e, day)).sort((a, b) => (b.allDay - a.allDay) || a.start.localeCompare(b.start));
  return { tasks, es };
}

function renderCalendar() {
  const m = ui.calMonth;
  $('#calTitle').textContent = m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  $('#calSub').textContent = G.connected ? `Calendar · ${G.calendars.length} Google calendar${G.calendars.length === 1 ? '' : 's'}` : 'Calendar · Google not connected';
  const start = new Date(m); start.setDate(1 - m.getDay());
  const evs = calEvents(), td = today();
  let html = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const day = ymd(d);
    const { tasks, es } = dayItems(day, evs);
    const items = [
      ...es.filter(e => e.allDay).map(e => `<div class="it ad" data-ev="${esc(e.calendarId)}|${esc(e.id)}">${esc(e.title)}</div>`),
      ...tasks.map(t => `<div class="it tk ${t.done ? 'done' : ''}" data-task="${t.id}">${t.time ? `<b>${fmtTime(t.time)}</b>` : ''}${esc(t.title)}</div>`),
      ...es.filter(e => !e.allDay).map(e => `<div class="it" data-ev="${esc(e.calendarId)}|${esc(e.id)}"><b>${fmtTime(hhmm(new Date(e.start)))}</b>${esc(e.title)}</div>`),
    ];
    const max = 4;
    html += `<div class="cell ${d.getMonth() !== m.getMonth() ? 'out' : ''} ${day === td ? 'today' : ''}" data-day="${day}">
      <div class="dn">${d.getDate()}</div><div class="items">${items.slice(0, max).join('')}${items.length > max ? `<div class="more">+${items.length - max} more</div>` : ''}</div></div>`;
  }
  $('#calGrid').innerHTML = html;
}

function findEvent(key) { const i = key.indexOf('|'); const c = key.slice(0, i), id = key.slice(i + 1); return G.events.find(e => e.calendarId === c && e.id === id); }
function eventHtml(e) {
  const s = new Date(e.start), en = new Date(e.end);
  const when = e.allDay ? 'All day' : `${fmtTime(hhmm(s))} – ${fmtTime(hhmm(en))}`;
  return `<div class="evt"><div class="lbl">${esc(e.calendar)} · ${when}</div><div><b>${esc(e.title)}</b></div>${e.location ? `<div>${esc(e.location)}</div>` : ''}${safeUrl(e.link) ? `<a href="${esc(e.link)}" target="_blank" rel="noopener">Open in Google Calendar ↗</a>` : ''}</div>`;
}

function openDay(day) {
  const { tasks, es } = dayItems(day, calEvents());
  openDrawer(`
    <div class="lbl">Day</div><h2>${parseYmd(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
    <form id="dayAdd" class="stack" autocomplete="off">
      <input name="title" placeholder="Add a task on this day — Enter">
      <div class="row2"><input type="time" name="time">${seg('cat', [['debate', 'Debate'], ['other', 'Other']], 'debate')}</div>
    </form>
    <div><div class="lbl h">Tasks · ${tasks.length}</div><div class="list" id="dayTasks">${tasks.map(taskRow).join('') || '<div class="empty" style="padding:8px 0">None</div>'}</div></div>
    <div><div class="lbl h">Google Calendar · ${es.length}</div>${es.map(eventHtml).join('') || `<div class="empty" style="padding:8px 0">${G.connected ? 'No events' : 'Not connected'}</div>`}</div>`, 'day:' + day);
  $('#dayAdd').addEventListener('submit', ev => {
    ev.preventDefault(); const f = ev.target; const title = f.title.value.trim(); if (!title) return;
    addTask({ title, date: day, time: f.time.value, cat: segVal($('[data-seg=cat]', f)) });
    renderView(); openDay(day); $('#dayAdd input').focus();
  });
  $('#dayTasks').addEventListener('click', e => { onTaskListClick(e); if (ui.drawer === 'day:' + day && !e.target.closest('[data-act=open]')) openDay(day); });
}

/* ================= map ================= */
const NODE_TYPES = [['topic', 'Topic'], ['aff', 'Aff'], ['neg', 'Neg'], ['card', 'Card'], ['question', 'Question'], ['note', 'Note']];
const boardName = id => (S.boards.find(b => b.id === id) || {}).name || '?';
function curBoard() { let b = S.boards.find(x => x.id === ui.boardId); if (!b) { if (!S.boards.length) { S.boards.push({ id: uid(), name: 'Board 1', view: { x: 80, y: 80, k: 1 } }); save(); } b = S.boards[0]; } ui.boardId = b.id; b.view = b.view || { x: 80, y: 80, k: 1 }; return b; }
const stage = $('#stage'), world = $('#world');

function nodeHtml(n) {
  const openTasks = S.tasks.filter(t => t.nodeId === n.id && !t.done).length;
  let host = ''; if (n.url) { try { host = new URL(n.url).hostname.replace(/^www\./, ''); } catch { host = n.url.slice(0, 30); } }
  const q = ui.mapQuery.toLowerCase();
  const dim = q && !(`${n.title} ${n.body} ${n.url}`.toLowerCase().includes(q));
  const sel = ui.sel && ui.sel.kind === 'node' && ui.sel.id === n.id;
  const label = (NODE_TYPES.find(x => x[0] === n.type) || ['', 'Note'])[1];
  const body = n.body ? n.body.slice(0, 120) + (n.body.length > 120 ? '…' : '') : '';
  return `<div class="node t-${n.type} ${sel ? 'sel' : ''} ${dim ? 'dim' : ''} ${q && !dim ? 'hit' : ''}" data-id="${n.id}" style="left:${n.x}px;top:${n.y}px">
    <div class="nt">${label}${openTasks ? ` · ${openTasks} task${openTasks > 1 ? 's' : ''}` : ''}</div>
    <div class="nh">${esc(n.title || 'Untitled')}</div>${body ? `<div class="nb">${esc(body)}</div>` : ''}${host ? `<div class="nu">${esc(host)}</div>` : ''}
    <span class="port" title="Drag to connect"></span></div>`;
}

const DEFS = `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#000"/></marker></defs>`;
function renderMap() {
  const b = curBoard();
  $('#boardSel').innerHTML = S.boards.map(x => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  world.innerHTML = `<svg class="edges" id="edges"></svg>` + S.nodes.filter(n => n.boardId === b.id).map(nodeHtml).join('');
  applyView(); drawEdges();
}
function applyView() {
  const v = curBoard().view;
  world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`;
  stage.style.backgroundPosition = `${v.x}px ${v.y}px`;
  stage.style.backgroundSize = `${24 * v.k}px ${24 * v.k}px`;
}
function box(el) { const x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight; return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }; }
function clip(B, tx, ty, padd = 5) {
  const dx = tx - B.cx, dy = ty - B.cy; if (!dx && !dy) return { x: B.cx, y: B.cy };
  const s = Math.min(dx ? (B.w / 2 + padd) / Math.abs(dx) : Infinity, dy ? (B.h / 2 + padd) / Math.abs(dy) : Infinity);
  return { x: B.cx + dx * s, y: B.cy + dy * s };
}
function drawEdges(tmp) {
  const svg = $('#edges'); if (!svg) return;
  const els = {}; $$('.node', world).forEach(el => { els[el.dataset.id] = el; });
  let html = DEFS;
  for (const ed of S.edges.filter(x => x.boardId === ui.boardId)) {
    const a = els[ed.from], c = els[ed.to]; if (!a || !c) continue;
    const A = box(a), C = box(c), p1 = clip(A, C.cx, C.cy, 2), p2 = clip(C, A.cx, A.cy, 6);
    const sel = ui.sel && ui.sel.kind === 'edge' && ui.sel.id === ed.id;
    const xy = `x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"`;
    html += `<g class="edge ${ed.kind || 'link'} ${sel ? 'sel' : ''}" data-edge="${ed.id}"><line class="hit" ${xy}/><line class="ln" ${xy} marker-end="url(#arr)"/>${ed.label ? `<text x="${(p1.x + p2.x) / 2}" y="${(p1.y + p2.y) / 2}">${esc(ed.label)}</text>` : ''}</g>`;
  }
  if (tmp) html += `<line class="tmp" x1="${tmp.x1}" y1="${tmp.y1}" x2="${tmp.x2}" y2="${tmp.y2}"/>`;
  svg.innerHTML = html;
}
function toWorld(e) { const r = stage.getBoundingClientRect(), v = curBoard().view; return { x: (e.clientX - r.left - v.x) / v.k, y: (e.clientY - r.top - v.y) / v.k }; }

function addNode(x, y, type = 'aff') {
  const n = { id: uid(), boardId: curBoard().id, type, title: '', body: '', url: '', x: Math.round(x), y: Math.round(y), fresh: true };
  S.nodes.push(n); save(); ui.sel = { kind: 'node', id: n.id }; renderMap(); openNode(n.id, true); return n;
}
function deleteNode(id) {
  S.nodes = S.nodes.filter(n => n.id !== id);
  S.edges = S.edges.filter(e => e.from !== id && e.to !== id);
  S.tasks.forEach(t => { if (t.nodeId === id) t.nodeId = ''; });
  ui.sel = null; save(); closeDrawer(); renderMap();
}
function deleteEdge(id) { S.edges = S.edges.filter(e => e.id !== id); ui.sel = null; save(); closeDrawer(); renderMap(); }
function focusNode(n) {
  const b = curBoard(); const r = stage.getBoundingClientRect();
  b.view.x = r.width / 2 - (n.x + 100) * b.view.k; b.view.y = r.height / 2 - (n.y + 30) * b.view.k; ui.sel = { kind: 'node', id: n.id }; renderMap();
}
function fitMap() {
  const els = $$('.node', world); if (!els.length) return;
  const bs = els.map(box); const x0 = Math.min(...bs.map(b => b.x)), y0 = Math.min(...bs.map(b => b.y)), x1 = Math.max(...bs.map(b => b.x + b.w)), y1 = Math.max(...bs.map(b => b.y + b.h));
  const r = stage.getBoundingClientRect(), v = curBoard().view;
  v.k = clamp(Math.min((r.width - 160) / (x1 - x0), (r.height - 200) / (y1 - y0)), 0.3, 1.4);
  v.x = (r.width - (x1 - x0) * v.k) / 2 - x0 * v.k; v.y = (r.height - (y1 - y0) * v.k) / 2 - y0 * v.k + 10;
  applyView(); save();
}

function openNode(id, focus) {
  const n = S.nodes.find(x => x.id === id); if (!n) return;
  const linked = S.tasks.filter(t => t.nodeId === id).sort(taskSort);
  openDrawer(`
    <div class="lbl">Map box · ${esc(boardName(n.boardId))}</div>
    <textarea class="big" data-f="title" rows="2" placeholder="Title / tag">${esc(n.title)}</textarea>
    <label><span class="lbl">Type</span>${seg('type', NODE_TYPES, n.type)}</label>
    <label><span class="lbl">Notes / card text</span><textarea data-f="body" rows="9" placeholder="Cite, card text, warrants, analytics…">${esc(n.body)}</textarea></label>
    <label><span class="lbl">Source link</span><input data-f="url" placeholder="https://…" value="${esc(n.url)}"></label>
    ${safeUrl(n.url) ? `<a href="${esc(safeUrl(n.url))}" target="_blank" rel="noopener" style="font:12px var(--mono)">Open source ↗</a>` : ''}
    <div><div class="lbl h">Tasks for this box · ${linked.length}</div><div class="list" id="nodeTasks">${linked.map(taskRow).join('')}</div>
      <form id="nodeTaskAdd" autocomplete="off" style="margin-top:10px"><input placeholder="+ Add a research task — Enter" style="width:100%"></form></div>
    <div class="actions"><button class="btn ghost" data-a="del">Delete box</button></div>`, 'node:' + id);
  bindFields(n, () => { delete n.fresh; save(); const el = $(`.node[data-id="${id}"]`, world); if (el) { el.outerHTML = nodeHtml(n); drawEdges(); } });
  $('#nodeTaskAdd').addEventListener('submit', e => {
    e.preventDefault(); const inp = $('input', e.target); const title = inp.value.trim(); if (!title) return;
    addTask({ title, cat: 'debate', nodeId: id }); openNode(id); renderMap(); $('#nodeTaskAdd input').focus();
  });
  $('#nodeTasks').addEventListener('click', e => { onTaskListClick(e); if (!e.target.closest('[data-act=open]') && ui.drawer === 'node:' + id) { openNode(id); renderMap(); } });
  drawer.onclick = e => { if (e.target.closest('[data-a=del]') && confirm('Delete this box?')) deleteNode(id); };
  if (focus) $('textarea.big', drawer)?.focus({ preventScroll: true });
}
function openEdge(id) {
  const ed = S.edges.find(x => x.id === id); if (!ed) return;
  const t = x => (S.nodes.find(n => n.id === x) || {}).title || 'Untitled';
  openDrawer(`
    <div class="lbl">Connection</div><h2 style="font-size:16px">${esc(t(ed.from))} → ${esc(t(ed.to))}</h2>
    <label><span class="lbl">Style</span>${seg('kind', [['link', 'Supports — solid'], ['answer', 'Answers — dashed']], ed.kind || 'link')}</label>
    <label><span class="lbl">Label</span><input data-f="label" placeholder="e.g. turns, links, solves" value="${esc(ed.label || '')}"></label>
    <div class="actions"><button class="btn" data-a="rev">Reverse direction</button><button class="btn ghost" data-a="del">Delete connection</button></div>`, 'edge:' + id);
  bindFields(ed, () => { save(); drawEdges(); });
  drawer.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'rev') { [ed.from, ed.to] = [ed.to, ed.from]; save(); drawEdges(); openEdge(id); }
    if (a === 'del') deleteEdge(id);
  };
}

let drag = null;
stage.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const port = e.target.closest('.port'), nodeEl = e.target.closest('.node'), edgeEl = e.target.closest('[data-edge]');
  const v = curBoard().view, p = toWorld(e);
  if (port && nodeEl) drag = { kind: 'link', from: nodeEl.dataset.id };
  else if (nodeEl) { const n = S.nodes.find(x => x.id === nodeEl.dataset.id); drag = { kind: 'node', n, el: nodeEl, dx: p.x - n.x, dy: p.y - n.y, sx: e.clientX, sy: e.clientY, moved: false }; }
  else if (edgeEl) { ui.sel = { kind: 'edge', id: edgeEl.dataset.edge }; drawEdges(); $$('.node.sel', world).forEach(x => x.classList.remove('sel')); openEdge(edgeEl.dataset.edge); return; }
  else { drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, ox: v.x, oy: v.y, moved: false }; stage.classList.add('panning'); }
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => {
  if (!drag) return;
  const v = curBoard().view;
  if (drag.kind === 'pan') {
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 3) drag.moved = true;
    v.x = drag.ox + e.clientX - drag.sx; v.y = drag.oy + e.clientY - drag.sy; applyView();
  } else if (drag.kind === 'node') {
    if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 4) return;
    drag.moved = true; const p = toWorld(e);
    drag.n.x = Math.round(p.x - drag.dx); drag.n.y = Math.round(p.y - drag.dy);
    drag.el.style.left = drag.n.x + 'px'; drag.el.style.top = drag.n.y + 'px'; drawEdges();
  } else if (drag.kind === 'link') {
    const el = $(`.node[data-id="${drag.from}"]`, world), A = box(el), p = toWorld(e), s = clip(A, p.x, p.y, 2);
    drawEdges({ x1: s.x, y1: s.y, x2: p.x, y2: p.y });
  }
});
stage.addEventListener('pointerup', e => {
  if (!drag) return; const d = drag; drag = null; stage.classList.remove('panning');
  if (d.kind === 'pan') { if (!d.moved && ui.sel) closeDrawer(); save(); }
  else if (d.kind === 'node') {
    if (d.moved) save();
    else { ui.sel = { kind: 'node', id: d.n.id }; $$('.node', world).forEach(x => x.classList.toggle('sel', x === d.el)); drawEdges(); openNode(d.n.id); }
  } else if (d.kind === 'link') {
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node');
    const to = target && target.dataset.id;
    if (to && to !== d.from && !S.edges.some(x => x.from === d.from && x.to === to)) {
      S.edges.push({ id: uid(), boardId: ui.boardId, from: d.from, to, kind: 'link', label: '' }); save();
    } else if (!to) { // dropped on empty space: create a connected box there
      const p = toWorld(e), from = d.from, n = addNode(p.x - 60, p.y - 20, 'card');
      S.edges.push({ id: uid(), boardId: ui.boardId, from, to: n.id, kind: 'link', label: '' }); save(); renderMap(); return;
    }
    drawEdges();
  }
});
stage.addEventListener('dblclick', e => { if (e.target.closest('.node,[data-edge]')) return; const p = toWorld(e); addNode(p.x - 70, p.y - 20); });
stage.addEventListener('wheel', e => {
  e.preventDefault();
  const v = curBoard().view, r = stage.getBoundingClientRect();
  const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, dx = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
  if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-clamp(dy, -40, 40) * 0.01));
  else { v.x -= e.shiftKey && !dx ? dy : dx; v.y -= e.shiftKey && !dx ? 0 : dy; applyView(); } clearTimeout(stage._t); stage._t = setTimeout(save, 400);
}, { passive: false });

function zoomAt(mx, my, f) {
  const v = curBoard().view, k2 = clamp(v.k * f, 0.2, 2.5);
  v.x = mx - (mx - v.x) * (k2 / v.k); v.y = my - (my - v.y) * (k2 / v.k); v.k = k2;
  applyView(); clearTimeout(stage._t); stage._t = setTimeout(save, 400);
}
const zoomCenter = f => { const r = stage.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, f); };

/* ================= tracker ================= */
function startTimer(label, cat, taskId) {
  if (S.timer) stopTimer(true);
  S.timer = { start: Date.now(), label: label || 'Untitled work', cat: cat || 'debate', taskId: taskId || null };
  save(); renderView();
}
function stopTimer(silent) {
  const t = S.timer; if (!t) return;
  const end = Date.now();
  if (end - t.start >= 30000) S.sessions.push({ id: uid(), label: t.label, cat: t.cat, taskId: t.taskId, start: t.start, end });
  else if (!silent) toast('Under 30 seconds — not logged');
  S.timer = null; save(); if (!silent) renderView();
}
const sessDay = s => ymd(new Date(s.start));
const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
function totals(filter) { return S.sessions.filter(filter).reduce((a, s) => a + (s.end - s.start), 0) + (S.timer && filter({ ...S.timer, end: Date.now() }) ? Date.now() - S.timer.start : 0); }

function renderTracker() {
  const t = S.timer;
  $('.timer').classList.toggle('run', !!t);
  $('#tBtn').textContent = t ? 'Stop' : 'Start';
  $('#tBtn').classList.toggle('solid', true);
  if (t) { if (document.activeElement !== $('#tLabel')) $('#tLabel').value = t.label; $$('#tCat button').forEach(b => b.classList.toggle('on', b.dataset.v === t.cat)); }
  tick();
  const td = today(), ws = weekStart().getTime();
  const tToday = totals(s => sessDay(s) === td), tWeek = totals(s => s.start >= ws);
  const dWeek = totals(s => s.start >= ws && s.cat === 'debate');
  const goal = S.settings.weeklyGoal || 0, pct = goal ? clamp(dWeek / (goal * 3600000), 0, 1) : 0;
  $('#stats').innerHTML = `
    <div class="stat"><div class="lbl">Today</div><div class="n">${fmtHM(tToday)}</div></div>
    <div class="stat"><div class="lbl">This week</div><div class="n">${fmtHM(tWeek)}</div></div>
    <div class="stat"><div class="lbl">Debate share · week</div><div class="n">${tWeek ? Math.round(dWeek / tWeek * 100) : 0}%</div></div>
    <div class="stat"><div class="lbl">Debate goal · ${goal}h</div><div class="n">${Math.round(pct * 100)}%</div><div class="bar"><i style="width:${pct * 100}%"></i></div></div>`;
  if (document.activeElement !== $('#goal')) $('#goal').value = goal;
  $('#manual').date.value ||= td;

  // 14-day chart
  const days = [...Array(14)].map((_, i) => addDays(td, i - 13));
  const data = days.map(d => ({ d, deb: totals(s => sessDay(s) === d && s.cat === 'debate'), oth: totals(s => sessDay(s) === d && s.cat !== 'debate') }));
  const maxH = Math.max(2, ...data.map(x => (x.deb + x.oth) / 3600000));
  const W = 840, H = 170, bw = W / 14, top = 18, base = H - 22, sc = (base - top) / maxH;
  let bars = '';
  data.forEach((x, i) => {
    const hd = x.deb / 3600000 * sc, ho = x.oth / 3600000 * sc, X = i * bw + bw * 0.22, w = bw * 0.56, dt = parseYmd(x.d);
    if (hd) bars += `<rect x="${X}" y="${base - hd}" width="${w}" height="${hd}" fill="#000"/>`;
    if (ho) bars += `<rect x="${X + .5}" y="${base - hd - ho + .5}" width="${w - 1}" height="${Math.max(0, ho - 1)}" fill="url(#hatch)" stroke="#000"/>`;
    const tot = x.deb + x.oth;
    if (tot >= 180000) bars += `<text x="${X + w / 2}" y="${base - hd - ho - 5}" text-anchor="middle">${(tot / 3600000).toFixed(1)}</text>`;
    bars += `<text x="${X + w / 2}" y="${H - 6}" text-anchor="middle" ${x.d === td ? 'font-weight="700"' : 'opacity=".6"'}>${'SMTWTFS'[dt.getDay()]} ${dt.getDate()}</text>`;
  });
  $('#chart').innerHTML = `<div class="lbl h" style="display:flex;justify-content:space-between"><span>Last 14 days · hours</span><span>■ debate &nbsp; ▨ other</span></div>
    <svg viewBox="0 0 ${W} ${H}"><defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#fff"/><line x1="0" y1="0" x2="0" y2="5" stroke="#000" stroke-width="1.4"/></pattern></defs>
    <line x1="0" x2="${W}" y1="${base + .5}" y2="${base + .5}" stroke="#000"/>${bars}</svg>`;

  // log
  const byDay = {};
  [...S.sessions].sort((a, b) => b.start - a.start).slice(0, 120).forEach(s => { (byDay[sessDay(s)] ||= []).push(s); });
  $('#log').innerHTML = Object.entries(byDay).map(([d, l]) => `<div class="day"><div class="dh"><span>${d === td ? 'Today' : fmtDate(d)}</span><span>${fmtHM(l.reduce((a, s) => a + s.end - s.start, 0))}</span></div>
    ${l.map(s => `<div class="sess" data-id="${s.id}"><span class="tm">${fmtTime(hhmm(new Date(s.start)))}–${fmtTime(hhmm(new Date(s.end)))}</span><span class="lb">${esc(s.label)}</span><span class="c ${s.cat === 'debate' ? 'd' : ''}">${s.cat === 'debate' ? 'Deb' : 'Oth'}</span><span class="du">${fmtHM(s.end - s.start)}</span><button class="icon" data-del title="Delete">×</button></div>`).join('')}</div>`).join('')
    || '<div class="empty">No time logged yet. Press Start, or ▶ on any task.</div>';
}
function tick() {
  const t = S.timer;
  if (ui.view === 'tracker') $('#clock').textContent = fmtClock(t ? Date.now() - t.start : 0);
  const nt = $('#navTimer');
  nt.hidden = !t;
  if (t) nt.innerHTML = `<b>${fmtClock(Date.now() - t.start)}</b><span>${esc(t.label)}</span>`;
}

/* ================= google sync ================= */
function eventFor(t) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const r = {
    summary: (t.done ? '✓ ' : '') + t.title,
    description: `${t.notes ? t.notes + '\n\n' : ''}[${t.cat === 'debate' ? 'Debate' : 'Task'}] — from Debate Desk`,
    extendedProperties: { private: { ddTaskId: t.id } },
  };
  if (t.time) {
    const s = new Date(`${t.date}T${t.time}`), e = new Date(s.getTime() + (t.dur || 30) * 60000);
    r.start = { dateTime: localISO(s), timeZone: tz, date: null }; r.end = { dateTime: localISO(e), timeZone: tz, date: null };
  } else { r.start = { date: t.date, dateTime: null, timeZone: null }; r.end = { date: addDays(t.date, 1), dateTime: null, timeZone: null }; }
  return r;
}

let syncT;
function queueSync() { if (!G.connected) return; clearTimeout(syncT); syncT = setTimeout(() => sync(), 2500); }

async function gStatus() {
  try { const s = await api('GET', '/api/google/status'); G.configured = s.configured; G.connected = s.connected; G.redirect = s.redirect; } catch { }
  renderNav();
}

async function sync() {
  if (!G.connected) return;
  if (G.syncing) { queueSync(); return; }
  G.syncing = true; G.error = null; renderNav();
  try {
    if (S.settings.pushTasks) {
      for (const t of [...S.tasks]) {
        if (t.date && t.title && (t.dirty || !t.gcalId)) {
          const sent = JSON.stringify(eventFor(t));
          const r = await api('POST', '/api/google/upsert', { calendarId: t.gcalCal || S.settings.pushCalendar, eventId: t.gcalId, resource: JSON.parse(sent) });
          t.gcalId = r.id; t.gcalCal = r.calendarId; t.gUpdated = r.updated;
          t.dirty = JSON.stringify(eventFor(t)) !== sent || !t.date; // edited while we were sending
          if (!S.tasks.includes(t)) S.deletedEvents.push({ calendarId: r.calendarId, eventId: r.id });
        } else if (!t.date && t.gcalId) {
          S.deletedEvents.push({ calendarId: t.gcalCal || 'primary', eventId: t.gcalId }); t.gcalId = null; t.gUpdated = null;
        }
      }
    }
    while (S.deletedEvents.length) { await api('POST', '/api/google/delete', S.deletedEvents[0]); S.deletedEvents.shift(); }
    save();
    await pull();
    G.lastSync = new Date();
  } catch (e) {
    G.error = e.message;
    if (e.status === 401) G.connected = false;
  }
  G.syncing = false;
  if (ui.view === 'map') renderNav(); else renderView();
}

async function pull(around = ui.calMonth) {
  const min = new Date(around.getFullYear(), around.getMonth() - 1, 1), max = new Date(around.getFullYear(), around.getMonth() + 4, 1);
  const r = await api('GET', `/api/google/events?timeMin=${encodeURIComponent(min.toISOString())}&timeMax=${encodeURIComponent(max.toISOString())}`);
  G.events = r.events; G.calendars = r.calendars; G.range = [min, max];
  // two-way: if a task's event was edited in Google, bring the change back
  let changed = false;
  for (const ev of r.events) {
    if (!ev.taskId) continue;
    const t = S.tasks.find(x => x.id === ev.taskId);
    if (!t || t.dirty || !t.gUpdated || !(ev.updated > t.gUpdated)) continue;
    t.title = ev.title.replace(/^✓ /, ''); t.done = ev.title.startsWith('✓ ');
    if (ev.allDay) { t.date = ev.start; t.time = ''; }
    else { const s = new Date(ev.start); t.date = ymd(s); t.time = hhmm(s); t.dur = Math.max(5, Math.round((new Date(ev.end) - s) / 60000)); }
    t.gUpdated = ev.updated; t.gcalCal = ev.calendarId; changed = true;
  }
  if (changed) save();
}

function renderNav() {
  const up = $('#upd');
  if (G.update && G.update.update) { up.hidden = false; up.innerHTML = `Update available · v${esc(G.update.latest)}<br><span>Close the app, then double-click <b>${navigator.platform.startsWith('Win') ? 'update.bat' : 'update.command'}</b></span>`; }
  const g = $('#gbox');
  if (!G.configured) { g.innerHTML = `<div class="gs"><span class="dot"></span>Google Calendar</div><div class="glinks"><button class="link" data-g="setup">Set up sync</button></div>`; return; }
  if (!G.connected) {
    g.innerHTML = `<div class="gs"><span class="dot"></span>Google · not connected</div><div class="glinks"><a href="/auth/google">Connect</a></div>${G.error ? `<div class="err">${esc(G.error)}</div>` : ''}`; return;
  }
  const when = G.syncing ? 'syncing…' : G.lastSync ? 'synced ' + fmtTime(hhmm(G.lastSync)) : 'connected';
  g.innerHTML = `<div class="gs"><span class="dot ${G.syncing ? 'spin' : 'on'}"></span>Google · ${when}</div>
    <div class="glinks"><button class="link" data-g="sync">Sync now</button><button class="link" data-g="settings">Settings</button></div>${G.error ? `<div class="err">⚠ ${esc(G.error)}</div>` : ''}`;
}

function openGoogleSetup() {
  openDrawer(`
    <div class="lbl">Google Calendar</div><h2>Connect your calendars</h2>
    <p>Debate Desk talks to Google directly from your computer. Google needs you to create a free “OAuth client” once (about 5 minutes):</p>
    <ol>
      <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">console.cloud.google.com</a> and create a project (any name).</li>
      <li>Go to <b>APIs &amp; Services → Library</b>, search <b>Google Calendar API</b>, click <b>Enable</b>.</li>
      <li>Go to <b>Google Auth Platform → Branding / Audience</b> (the “OAuth consent screen”). Choose <b>External</b>, fill in an app name and your email, and add yourself under <b>Test users</b>.</li>
      <li>Go to <b>Clients → Create client</b>. Type: <b>Desktop app</b>. Click <b>Download JSON</b>.</li>
      <li>Rename the file to <code>google-credentials.json</code> and put it in the Debate Desk folder (next to <code>server.js</code>).</li>
      <li>Restart Debate Desk, then click <b>Connect</b> here.</li>
    </ol>
    <div class="note">Google shows an “unverified app” screen — that’s your own app; click Continue. In “Testing” mode Google makes you reconnect every 7 days; on the Audience page click “Publish app” to avoid that.</div>
    <div class="actions"><button class="btn solid" data-a="check">I added the file — check again</button></div>`, 'gsetup');
  drawer.onclick = async e => { if (e.target.closest('[data-a=check]')) { await gStatus(); if (G.configured) { closeDrawer(); toast('Found it. Click Connect.'); } else toast('Not found yet — restart the app after adding the file'); } };
}

function openGoogleSettings() {
  const writable = G.calendars.filter(c => c.writable);
  openDrawer(`
    <div class="lbl">Google Calendar</div><h2>Sync settings</h2>
    <label class="chk"><input type="checkbox" id="gsPush" ${S.settings.pushTasks ? 'checked' : ''}>Put tasks that have a date on Google Calendar</label>
    <label><span class="lbl">Add tasks to calendar</span><select id="gsCal">${writable.map(c => `<option value="${esc(c.id)}" ${c.id === S.settings.pushCalendar || (S.settings.pushCalendar === 'primary' && c.primary) ? 'selected' : ''}>${esc(c.name)}${c.primary ? ' (main)' : ''}</option>`).join('')}</select></label>
    <div><div class="lbl h">Show these calendars</div>${G.calendars.map(c => `<label class="chk"><input type="checkbox" data-cal="${esc(c.id)}" ${S.settings.hiddenCals.includes(c.id) ? '' : 'checked'}>${esc(c.name)}</label>`).join('') || '<p>Sync first to load your calendars.</p>'}</div>
    <div class="note">Changes you make to a task’s event in Google (time, title, ✓) come back into Debate Desk on the next sync. Syncs every 5 minutes and after each edit.</div>
    <div class="actions"><button class="btn" data-a="sync">Sync now</button><button class="btn ghost" data-a="disc">Disconnect</button></div>`, 'gsettings');
  $('#gsPush').onchange = e => { S.settings.pushTasks = e.target.checked; save(); queueSync(); };
  $('#gsCal').onchange = e => { const c = G.calendars.find(x => x.id === e.target.value); S.settings.pushCalendar = c && c.primary ? 'primary' : e.target.value; save(); };
  $$('[data-cal]', drawer).forEach(cb => cb.onchange = () => {
    const id = cb.dataset.cal; S.settings.hiddenCals = S.settings.hiddenCals.filter(x => x !== id); if (!cb.checked) S.settings.hiddenCals.push(id); save(); renderView();
  });
  drawer.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'sync') sync();
    if (a === 'disc' && confirm('Disconnect Google Calendar? Your tasks stay here.')) {
      await api('POST', '/api/google/disconnect'); G.connected = false; G.events = []; closeDrawer(); renderView();
    }
  };
}

/* ================= wiring ================= */
function bindStatic() {
  $$('.nav .v').forEach(b => b.onclick = () => go(b.dataset.view));
  $('#taskFilter').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ui.taskFilter = b.dataset.v; renderTasks(); } });
  $('#taskList').addEventListener('click', onTaskListClick);
  $('#addTask').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target; const title = f.title.value.trim(); if (!title) return;
    addTask({ title, date: f.date.value || (f.time.value ? today() : ''), time: f.time.value, cat: segVal($('[data-seg=cat]', f)) });
    f.title.value = ''; f.time.value = ''; f.date.value = ''; renderTasks();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || e.isComposing) return;
    const f = e.target.form; if (!f || f.id === 'manual') return;
    e.preventDefault(); f.requestSubmit();
  });

  $('#calPrev').onclick = () => moveMonth(-1);
  $('#calNext').onclick = () => moveMonth(1);
  $('#calToday').onclick = () => { const n = new Date(); ui.calMonth = new Date(n.getFullYear(), n.getMonth(), 1); moveMonth(0); };
  $('#calGrid').addEventListener('click', e => {
    const tk = e.target.closest('[data-task]'); if (tk) return openTask(tk.dataset.task);
    const ev = e.target.closest('[data-ev]'); if (ev) { const x = findEvent(ev.dataset.ev); if (x) return openDrawer(`<div class="lbl">Google Calendar event</div>${eventHtml(x)}`, 'event'); }
    const c = e.target.closest('[data-day]'); if (c) openDay(c.dataset.day);
  });

  $('#boardSel').onchange = e => { ui.boardId = e.target.value; ui.sel = null; closeDrawer(); renderMap(); };
  $('#boardNew').onclick = () => { const name = prompt('Name for the new board (e.g. “Neg — Politics DA”)'); if (!name) return; const b = { id: uid(), name, view: { x: 120, y: 120, k: 1 } }; S.boards.push(b); ui.boardId = b.id; save(); renderMap(); };
  $('#boardRen').onclick = () => { const b = curBoard(); const name = prompt('Rename board', b.name); if (name) { b.name = name; save(); renderMap(); } };
  $('#boardDel').onclick = () => {
    const b = curBoard(); if (!confirm(`Delete board “${b.name}” and everything on it?`)) return;
    const ids = new Set(S.nodes.filter(n => n.boardId === b.id).map(n => n.id));
    S.nodes = S.nodes.filter(n => !ids.has(n.id)); S.edges = S.edges.filter(e => e.boardId !== b.id);
    S.tasks.forEach(t => { if (ids.has(t.nodeId)) t.nodeId = ''; });
    S.boards = S.boards.filter(x => x !== b); ui.boardId = null; closeDrawer(); save(); renderMap();
  };
  $('#nodeAdd').onclick = () => { const r = stage.getBoundingClientRect(), v = curBoard().view; addNode((r.width / 2 - v.x) / v.k - 70, (r.height / 2 - v.y) / v.k - 20); };
  $('#mapFit').onclick = fitMap;
  $('#zoomIn').onclick = () => zoomCenter(1.25);
  $('#zoomOut').onclick = () => zoomCenter(0.8);
  $('#mapSearch').oninput = e => { ui.mapQuery = e.target.value.trim(); renderMap(); };

  $('#tBtn').onclick = () => { if (S.timer) stopTimer(); else startTimer($('#tLabel').value.trim(), segVal($('#tCat'))); if (!S.timer) $('#tLabel').value = ''; };
  $('#tLabel').addEventListener('keydown', e => { if (e.key === 'Enter') $('#tBtn').click(); });
  $('#tLabel').addEventListener('input', e => { if (S.timer) { S.timer.label = e.target.value; save(); } });
  $('#tCat').addEventListener('click', () => { if (S.timer) { S.timer.cat = segVal($('#tCat')); save(); } });
  $('#navTimer').onclick = () => go('tracker');
  $('#goal').oninput = e => { S.settings.weeklyGoal = Number(e.target.value) || 0; save(); renderTracker(); };
  $('#manual').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target; const d = parseYmd(f.date.value); d.setHours(12);
    S.sessions.push({ id: uid(), label: f.label.value.trim(), cat: segVal($('[data-seg=cat]', f)), start: d.getTime(), end: d.getTime() + Number(f.min.value) * 60000 });
    f.label.value = ''; f.min.value = ''; save(); renderTracker(); toast('Added');
  });
  $('#log').addEventListener('click', e => { if (!e.target.closest('[data-del]')) return; const id = e.target.closest('[data-id]').dataset.id; S.sessions = S.sessions.filter(s => s.id !== id); save(); renderTracker(); });

  $('#gbox').addEventListener('click', e => {
    const a = e.target.closest('[data-g]')?.dataset.g;
    if (a === 'setup') openGoogleSetup(); if (a === 'sync') sync(); if (a === 'settings') openGoogleSettings();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (drawer.classList.contains('on')) closeDrawer(); return; }
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) go(VIEWS[e.key - 1]);
    else if (e.key === 'n') { e.preventDefault(); go('tasks'); $('#addTitle').focus(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && ui.view === 'map' && ui.sel) {
      e.preventDefault();
      if (ui.sel.kind === 'node' && confirm('Delete this box?')) deleteNode(ui.sel.id);
      else if (ui.sel.kind === 'edge') deleteEdge(ui.sel.id);
    }
  });
  window.addEventListener('resize', () => ui.view === 'map' && applyView());
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS.includes(h) && h !== ui.view) go(h); });
}

function moveMonth(n) {
  ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() + n, 1);
  renderCalendar();
  if (G.connected && G.range && (ui.calMonth < G.range[0] || new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() + 1, 1) > G.range[1])) pull().then(renderCalendar).catch(e => toast(e.message));
}

(async function init() {
  try { await load(); } catch (e) { toast('Could not load data: ' + e.message); }
  bindStatic();
  const h = location.hash.slice(1);
  go(VIEWS.includes(h) ? h : 'tasks');
  const qs = new URLSearchParams(location.search);
  if (qs.has('connected')) toast('Google Calendar connected');
  if (qs.has('gerror')) toast('Google sign-in cancelled: ' + qs.get('gerror'));
  if (location.search) history.replaceState(null, '', '/' + location.hash);
  await gStatus();
  api('GET', '/api/update-check').then(u => { G.update = u; renderNav(); }).catch(() => { });
  if (G.connected) sync();
  setInterval(() => sync(), 5 * 60 * 1000);
  setInterval(tick, 1000);
  setInterval(() => { if (ui.view === 'tracker' && S.timer && document.activeElement?.tagName !== 'INPUT') renderTracker(); }, 30000);
})();
