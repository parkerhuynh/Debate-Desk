/* ---------------- Home and the ⌘K finder ---------------- */
// Home: today in one place: a tournament that's on (your next round), countdowns, tasks due,
// tournament steps due, checklists still open and your last flow.
VIEWS.push('home');
ICONS.home = '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>';
ICONS.cmd = '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>';

function renderHome() {
  const v = $('#v-home'), td = today(), wk = ymd(new Date(Date.now() + 7 * 86400000));
  const hr = new Date().getHours(), hi = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const ts = typeof tourns === 'function' ? tourns() : [];
  const live = ts.filter(tLive), ahead = upAhead().filter(t => !tLive(t)).slice(0, 3);
  const open = S.tasks.filter(t => !t.done && t.date && t.date <= wk).sort(taskSort);
  const late = open.filter(t => t.date < td), now = open.filter(t => t.date === td), soon = open.filter(t => t.date > td);
  const steps = ts.flatMap(t => tPrep(t).filter(p => !p.done && p.text && p.due && p.due <= ymd(new Date(Date.now() + 14 * 86400000))).map(p => ({ t, p }))).sort((a, b) => a.p.due.localeCompare(b.p.due));
  const lists = (S.fileLists || []).filter(l => l.parts.length && l.parts.some(p => !p.done));
  const fl = (S.flows || []).slice().sort((a, b) => (b.created || 0) - (a.created || 0))[0];
  const grp = (name, l) => l.length ? `<div class="lbl h">${name} · ${l.length}</div><div class="list">${l.map(taskRow).join('')}</div>` : '';
  v.innerHTML = `<header class="vh"><div><div class="lbl">${esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}</div><h1>${hi}</h1></div>
      <div class="tools"><button class="btn" data-h="cmdk" title="Find anything (${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'}K)">${ic('cmd')} Find anything <kbd>${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'}K</kbd></button></div></header>
    ${live.map(t => tDayHTML(t, true)).join('')}
    ${ahead.length ? `<div class="calcount homecd">${ahead.map(t => `<button class="calcd" data-tnid="${t.id}"><b>${upDays(t) > 0 ? upDays(t) : '●'}</b><span>${upDays(t) > 1 ? 'days to ' : upDays(t) === 1 ? 'day to ' : ''}${esc(t.name)}</span><span class="lbl">${esc(upDays(t) > 1 ? upFmt(t.date, t.end) : upCountText(t))}</span></button>`).join('')}</div>` : ''}
    <div class="homegrid">
      <section class="homep homet"><div class="hph"><b>Tasks</b><button class="link" data-h="tasks">All tasks</button></div>
        <form id="homeAdd" autocomplete="off"><input placeholder="Add a task for today — Enter" aria-label="Add a task for today"></form>
        <div id="homeTasks">${grp('Overdue', late)}${grp('Today', now)}${grp('Next 7 days', soon)}${open.length ? '' : '<div class="emptyx sm"><span>Nothing due this week.</span></div>'}</div></section>
      <section class="homep"><div class="hph"><b>Tournaments</b><button class="link" data-h="tourn">Open</button></div>
        ${steps.length ? `<div class="lbl h">Steps due soon</div>${steps.slice(0, 6).map(({ t, p }) => `<label class="homestep ${p.due < td ? 'late' : ''}"><input type="checkbox" data-hstep="${t.id}|${p.id}"><span>${esc(p.text)}<span class="lbl">${esc(t.name)} · ${p.due < td ? 'was due ' : 'due '}${esc(upFmt(p.due))}</span></span></label>`).join('')}` : ''}
        ${ts.length ? (steps.length ? '' : `<p class="note">${ahead.length || live.length ? 'Nothing to do before your tournaments right now.' : 'No tournaments coming up.'}</p>`) : '<p class="note">Add the tournaments you’re going to and they count down here.</p>'}
        <div class="actions"><button class="btn" data-h="upcoming">Find one on Tabroom</button></div></section>
      <section class="homep"><div class="hph"><b>File checklists</b><button class="link" data-h="tasks">Open</button></div>
        ${lists.length ? lists.slice(0, 5).map(l => { const d = l.parts.filter(p => p.done).length; return `<button class="homelist" data-h="tasks"><span>${esc(l.name)}</span><span class="fcbar"><i style="width:${Math.round(d / l.parts.length * 100)}%"></i></span><span class="lbl">${d}/${l.parts.length}</span></button>`; }).join('') : '<p class="note">No files in progress.</p>'}</section>
      <section class="homep"><div class="hph"><b>Flow</b><button class="link" data-h="flow">Open</button></div>
        ${fl ? `<button class="homelist" data-hflow="${fl.id}"><span>${esc(flowTitle(fl))}</span><span class="lbl">${esc(fl.date || '')}</span></button>` : '<p class="note">No rounds yet.</p>'}
        <div class="actions"><button class="btn" data-h="newround">${ic('plus')} New round</button></div></section>
      <section class="homep homeq"><div class="hph"><b>Jump to</b></div>
        <div class="actions"><button class="btn" data-h="cut">Cut a card</button><button class="btn" data-h="cards">Card search</button><button class="btn" data-h="files">Files</button><button class="btn" data-h="map">Research map</button></div></section>
    </div>`;
  paintIcons(v);
}
RENDERERS.home = renderHome;

(function bindHome() {
  const v = $('#v-home');
  v.addEventListener('click', e => {
    if (e.target.closest('#homeTasks')) { onTaskListClick(e); if (e.target.closest('[data-act]')) return; }
    const h = e.target.closest('[data-h]')?.dataset.h;
    if (h === 'cmdk') return openCmdk();
    if (h === 'upcoming') { tu.id = 'upcoming'; return go('tourn'); }
    if (h === 'newround') { go('flow'); return openRoundForm(); }
    if (h === 'cut') { ui.prepTab = 'cutting'; return go('prep'); }
    if (h) return go(h);
    const tn = e.target.closest('[data-tnid]'); if (tn) { tu.id = tn.dataset.tnid; return go('tourn'); }
    const hf = e.target.closest('[data-hflow],[data-tnflow]'); if (hf) { ui.flowId = hf.dataset.hflow || hf.dataset.tnflow; ui.sheetId = null; return go('flow'); }
    const a = e.target.closest('[data-tn][data-tid]'); if (a) { const t = tourns().find(x => x.id === a.dataset.tid); if (!t) return; if (a.dataset.tn === 'dayflow') return tDayFlow(t); tu.id = t.id; go('tourn'); return tEdit(t); }
  });
  v.addEventListener('change', e => {
    const s = e.target.dataset.hstep; if (!s) return;
    const [tid, pid] = s.split('|'), t = tourns().find(x => x.id === tid), p = t && (t.prep || []).find(x => x.id === pid);
    if (p) { p.done = e.target.checked; save(); setTimeout(renderHome, 250); }
  });
  v.addEventListener('submit', e => {
    if (e.target.id !== 'homeAdd') return; e.preventDefault();
    const i = $('input', e.target), title = i.value.trim(); if (!title) return;
    addTask({ title, date: today(), cat: cats()[0].id }); renderHome(); $('#homeAdd input').focus();
  });
})();

/* ---------- ⌘K: find any page, tournament, flow, checklist or action ---------- */
function cmdkItems() {
  const out = [], add = (kind, name, sub, run) => out.push({ kind, name, sub, run });
  const pages = [['home', 'Home'], ['tasks', 'Tasks'], ['calendar', 'Calendar'], ['map', 'Research map'], ['tracker', 'Tracker'], ['prep', 'Debate prep'], ['cards', 'Card search'], ['flow', 'Flow'], ['engine', 'Engine'], ['files', 'Files'], ['tourn', 'Tournaments']];
  for (const [v, n] of pages) add('Page', n, '', () => go(v));
  add('Do', 'New task', '', () => { go('tasks'); setTimeout(() => $('#addTitle')?.focus(), 30); });
  add('Do', 'New round', 'Start a flow', () => { go('flow'); openRoundForm(); });
  add('Do', 'Cut a card', 'Debate prep', () => { ui.prepTab = 'cutting'; go('prep'); });
  add('Do', 'New tournament', '', () => { go('tourn'); tEdit(); });
  add('Do', 'Find a tournament on Tabroom', 'Upcoming', () => { tu.id = 'upcoming'; go('tourn'); });
  add('Do', 'Start a file checklist', 'DA, CP, K, T…', () => { go('tasks'); setTimeout(() => $('#fcType')?.focus(), 30); });
  add('Do', 'Settings', '', () => openAppSettings());
  add('Do', 'Switch light or dark', '', () => $('#themeBtn').click());
  add('Do', (S.settings.compact ? 'Turn off' : 'Turn on') + ' compact mode', 'Tighter spacing', () => { S.settings.compact = !S.settings.compact; save(); applyA11y(); });
  add('Do', 'Full view', 'Hide the sidebar (F)', () => toggleFull());
  add('Do', 'Take the tour', '', () => typeof startTour === 'function' ? startTour() : $('[data-a=tour]')?.click());
  for (const t of (typeof tourns === 'function' ? tourns() : [])) add('Tournament', t.name, [t.date ? upFmt(t.date, t.end) : '', t.where].filter(Boolean).join(' · '), () => { tu.id = t.id; go('tourn'); });
  for (const f of (S.flows || []).slice().sort((a, b) => (b.created || 0) - (a.created || 0))) add('Flow', flowTitle(f), f.date || '', () => { ui.flowId = f.id; ui.sheetId = null; go('flow'); });
  for (const l of S.fileLists || []) add('Checklist', l.name, `${l.parts.filter(p => p.done).length}/${l.parts.length} done`, () => go('tasks'));
  for (const b of S.boards || []) add('Map', b.name, 'Research map board', () => { ui.boardId = b.id; go('map'); });
  for (const t of S.tasks.filter(t => !t.done)) add('Task', t.title, t.date ? upFmt(t.date) : '', () => openTask(t.id));
  return out;
}
const CK = { q: '', i: 0, list: [] };
function cmdkFilter(q) {
  const ws = q.toLowerCase().split(/\s+/).filter(Boolean), all = cmdkItems();
  if (!ws.length) return all.filter(x => x.kind === 'Page' || x.kind === 'Do').slice(0, 14).concat(all.filter(x => x.kind === 'Tournament' || x.kind === 'Flow').slice(0, 6));
  const sc = x => { const n = x.name.toLowerCase(), s = (x.kind + ' ' + x.sub).toLowerCase(); let v = 0; for (const w of ws) { if (n.startsWith(w)) v += 4; else if (n.includes(w)) v += 2; else if (s.includes(w)) v += 1; else return -1; } return v + (x.kind === 'Page' ? 0.5 : 0); };
  return all.map(x => [sc(x), x]).filter(([s]) => s >= 0).sort((a, b) => b[0] - a[0]).slice(0, 30).map(([, x]) => x);
}
function openCmdk() {
  if ($('#cmdk')) return;
  const box = document.createElement('div'); box.id = 'cmdk'; box.className = 'cmdk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Find anything');
  box.innerHTML = `<div class="cmdkcard"><input id="cmdkQ" placeholder="Find a page, tournament, flow, checklist or action" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="cmdkL"><div id="cmdkL" class="cmdkl" role="listbox"></div><div class="cmdkfoot lbl">↑↓ to move · Enter to open · Esc to close</div></div>`;
  document.body.appendChild(box);
  const q = $('#cmdkQ'), close = () => { box.remove(); };
  const paint = () => {
    CK.list = cmdkFilter(q.value); CK.i = Math.min(CK.i, Math.max(0, CK.list.length - 1));
    $('#cmdkL').innerHTML = CK.list.map((x, i) => `<div class="cmdki ${i === CK.i ? 'on' : ''}" role="option" aria-selected="${i === CK.i}" data-ck="${i}"><span class="tag">${esc(x.kind)}</span><b>${esc(x.name)}</b><span class="lbl">${esc(x.sub || '')}</span></div>`).join('') || '<div class="note cmdkno">Nothing matches.</div>';
    const on = $('.cmdki.on', box); if (on) on.scrollIntoView({ block: 'nearest' });
  };
  const run = i => { const x = CK.list[i]; if (!x) return; close(); x.run(); };
  q.addEventListener('input', () => { CK.i = 0; paint(); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); CK.i = Math.min(CK.list.length - 1, CK.i + 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); CK.i = Math.max(0, CK.i - 1); paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(CK.i); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  });
  box.addEventListener('click', e => { const it = e.target.closest('[data-ck]'); if (it) return run(+it.dataset.ck); if (e.target === box) close(); });
  CK.i = 0; paint(); q.focus();
}
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); return $('#cmdk') ? $('#cmdk').remove() : openCmdk(); }
  if (e.key === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest('input,textarea,select,[contenteditable]') && !$('#cmdk') && ui.view !== 'flow' && !(typeof cutHere === 'function' && cutHere())) { e.preventDefault(); go('home'); }
}, true);
