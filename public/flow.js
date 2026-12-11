/* Debate Desk — flow: a keyboard-first flowing sheet with every speech, a speech
   and prep timer, automatic dropped-argument marking, and Excel/Dropbox saving.
   Loaded after app.js and uses its helpers ($, $$, esc, uid, save, toast, api, S, ui …). */

const FLOW_FORMATS = {
  hs: {
    name: 'Policy · high school (8-3-5, 8 prep)', prep: 8,
    cols: [['1AC', 'A'], ['1NC', 'N'], ['2AC', 'A'], ['2NC', 'N'], ['1NR', 'N'], ['1AR', 'A'], ['2NR', 'N'], ['2AR', 'A']],
    speeches: [['1AC', 8], ['CX of 1AC', 3, 'cx'], ['1NC', 8], ['CX of 1NC', 3, 'cx'], ['2AC', 8], ['CX of 2AC', 3, 'cx'], ['2NC', 8], ['CX of 2NC', 3, 'cx'], ['1NR', 5], ['1AR', 5], ['2NR', 5], ['2AR', 5]],
  },
  college: {
    name: 'Policy · college (9-3-6, 10 prep)', prep: 10,
    cols: [['1AC', 'A'], ['1NC', 'N'], ['2AC', 'A'], ['2NC', 'N'], ['1NR', 'N'], ['1AR', 'A'], ['2NR', 'N'], ['2AR', 'A']],
    speeches: [['1AC', 9], ['CX of 1AC', 3, 'cx'], ['1NC', 9], ['CX of 1NC', 3, 'cx'], ['2AC', 9], ['CX of 2AC', 3, 'cx'], ['2NC', 9], ['CX of 2NC', 3, 'cx'], ['1NR', 6], ['1AR', 6], ['2NR', 6], ['2AR', 6]],
  },
  ld: {
    name: 'Lincoln-Douglas (6-3-7-3-4-6-3, 4 prep)', prep: 4,
    cols: [['AC', 'A'], ['NC', 'N'], ['1AR', 'A'], ['NR', 'N'], ['2AR', 'A']],
    speeches: [['AC', 6], ['CX of AC', 3, 'cx'], ['NC', 7], ['CX of NC', 3, 'cx'], ['1AR', 4], ['NR', 6], ['2AR', 3]],
  },
};
const SHEET_KINDS = [['Case', 'A'], ['T', 'N'], ['DA', 'N'], ['CP', 'N'], ['K', 'N'], ['Theory', 'N'], ['Off-case', 'N']];

VIEWS.push('flow');
RENDERERS.flow = renderFlow;
ICONS.flow = '<rect x="3" y="4" width="18" height="16"/><path d="M9 4v16M15 4v16M5 8h2M11 11h2M17 14h2"/>';

const fmt = f => FLOW_FORMATS[f.format] || FLOW_FORMATS.hs;
const flows = () => (S.flows = S.flows || []);
const curFlow = () => flows().find(f => f.id === ui.flowId) || flows()[0] || null;
const curSheet = f => f && (f.sheets.find(s => s.id === ui.sheetId) || f.sheets[0]);
const visCols = (f, sh) => fmt(f).cols.map((c, i) => i).filter(i => !(sh.start === 'N' && i === 0));
const cellKey = (r, c) => r + ':' + c;
const cellText = (sh, r, c) => (sh.cells[cellKey(r, c)] || '');

function newSheet(name, start) { return { id: uid(), name, start, rows: 30, cells: {}, marks: {} }; }
function flowTitle(f) {
  const bits = [f.tournament, f.round && (/^\d+$/.test(f.round) ? 'R' + f.round : f.round), f.opp && 'vs ' + f.opp].filter(Boolean);
  return (bits.join(' ') || 'Untitled round') + (f.side ? ` (${f.side === 'A' ? 'Aff' : 'Neg'})` : '');
}

/* ---------- dropped arguments ---------- */
// A speech is over once the timer has moved past it, or once a later speech has
// something written in it. Until then nothing it hasn't answered counts as dropped.
function givenCols(f) {
  const F = fmt(f), given = new Set(), has = new Set();
  for (const sh of f.sheets) for (const k of Object.keys(sh.cells)) if (sh.cells[k].trim()) has.add(+k.split(':')[1]);
  const last = Math.max(-1, ...has);
  F.cols.forEach(([name], c) => {
    const si = F.speeches.findIndex(s => s[0] === name);
    if ((si > -1 && si < (f.cur || 0)) || c < last) given.add(c);
  });
  return given;
}
// The opposing speeches that answer column c: the next run of columns from the other side
// (the 2NC and 1NR together answer the 2AC).
function answerCols(f, c) {
  const cols = fmt(f).cols, side = cols[c][1], out = [];
  let i = c + 1;
  while (i < cols.length && cols[i][1] === side) i++;
  while (i < cols.length && cols[i][1] !== side) out.push(i++);
  return out;
}
function sheetDrops(f, sh, given = givenCols(f)) {
  const vis = visCols(f, sh), res = {}, maxR = sheetRows(sh);
  for (const c of vis) {
    const ans = answerCols(f, c).filter(x => vis.includes(x));
    for (let r = 0; r < maxR; r++) {
      if (!cellText(sh, r, c).trim()) continue;
      const k = cellKey(r, c), mark = sh.marks[k];
      if (mark === 'drop') { res[k] = 'drop'; continue; }
      if (mark === 'ok' || !ans.length || !ans.some(a => given.has(a))) continue;
      // this argument's rows: down to the next row that starts something new in this column or an earlier one
      let end = r + 1;
      while (end < maxR && !vis.filter(x => x <= c).some(x => cellText(sh, end, x).trim())) end++;
      let answered = false;
      for (let rr = r; rr < end && !answered; rr++) answered = ans.some(a => cellText(sh, rr, a).trim());
      if (!answered) res[k] = 'drop';
    }
  }
  return res;
}
function sheetRows(sh) {
  let max = 0; for (const k of Object.keys(sh.cells)) if (sh.cells[k]) max = Math.max(max, +k.split(':')[0] + 1);
  return Math.max(sh.rows || 30, max + 1);
}

/* ---------- render ---------- */
function renderFlow() {
  const el = $('#v-flow'), f = curFlow();
  if (f) ui.flowId = f.id;
  const keep = document.activeElement && document.activeElement.classList.contains('fc') ? { r: +document.activeElement.dataset.r, c: +document.activeElement.dataset.c, off: caretOffset(document.activeElement) } : null;
  if (!f) {
    el.innerHTML = `<header class="vh"><div><div class="lbl">Flow</div><h1>Flow</h1></div></header>
      <div class="empty">No rounds yet. Start one to flow every speech, time speeches and prep, and catch dropped arguments.</div>
      <div class="actions"><button class="btn solid" data-fa="new">${ic('plus')} New round</button></div>`;
    return;
  }
  const F = fmt(f), sh = curSheet(f); ui.sheetId = sh && sh.id;
  el.innerHTML = `
    <div class="ftop">
      <label class="sr" for="flowSel">Round</label>
      <select id="flowSel">${flows().map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${esc(flowTitle(x))}</option>`).join('')}</select>
      <button class="btn" data-fa="new">${ic('plus')} Round</button>
      <button class="btn" data-fa="details">Details</button>
      <span class="grow"></span>
      <button class="btn" data-fa="xlsx" title="Download this round as an Excel file">Download .xlsx</button>
      <button class="btn solid" data-fa="dropbox" title="Save this round to your Dropbox folder">${ic('cloud')} Save to Dropbox</button>
    </div>
    <div class="speechbar" role="group" aria-label="Speech timer">
      <div class="spchips" role="list">${F.speeches.map(([n, m, k], i) => `<button class="spc ${k || ''} ${i === (f.cur || 0) ? 'on' : i < (f.cur || 0) ? 'done' : ''}" data-sp="${i}" role="listitem" aria-current="${i === (f.cur || 0) ? 'step' : 'false'}" title="${esc(n)} · ${m} min">${esc(n.replace('CX of ', 'CX '))}</button>`).join('')}<button class="spc end ${(f.cur || 0) >= F.speeches.length ? 'on' : ''}" data-sp="${F.speeches.length}" role="listitem" title="After the last speech: shows what the last rebuttal dropped">Round over</button></div>
      <div class="ftimer">
        <div class="fclock" id="fClock" aria-live="off">${mmss(ftLeft(f))}</div>
        <div class="flbl" id="fClockLbl">${esc(ftLabel(f))}</div>
        <button class="btn solid" data-fa="go" id="fGo">${ui.ft && ui.ft.running ? 'Pause' : 'Start'}</button>
        <button class="btn" data-fa="reset">Reset</button>
        <button class="btn" data-fa="next" title="Next speech">Next ›</button>
        <span class="fsep"></span>
        <button class="btn prep ${ui.ft && ui.ft.kind === 'A' ? 'on' : ''}" data-fa="prepA">Aff prep <b id="prepA">${mmss((f.prep || {}).A ?? F.prep * 60)}</b></button>
        <button class="btn prep ${ui.ft && ui.ft.kind === 'N' ? 'on' : ''}" data-fa="prepN">Neg prep <b id="prepN">${mmss((f.prep || {}).N ?? F.prep * 60)}</b></button>
      </div>
      <div class="sr" id="fAnnounce" aria-live="assertive"></div>
    </div>
    <div class="sheettabs" role="tablist" aria-label="Sheets">
      ${f.sheets.map(s => `<button role="tab" class="stab ${s.id === sh.id ? 'on' : ''}" aria-selected="${s.id === sh.id}" data-sheet="${s.id}" title="Double-click to rename">${esc(s.name)}<span class="sside">${s.start === 'A' ? 'aff' : 'neg'}</span></button>`).join('')}
      <span class="addsheet">${SHEET_KINDS.map(([n, st]) => `<button class="link" data-addsheet="${esc(n)}" data-start="${st}">+ ${esc(n)}</button>`).join('')}</span>
      <span class="grow"></span>
      <button class="link" data-fa="sheetmenu">Sheet options</button>
    </div>
    <div class="flowwrap">
      <div class="gridscroll" id="gridScroll">${sh ? gridHtml(f, sh) : ''}</div>
      <aside class="droppanel" id="dropPanel" aria-label="Dropped arguments">${dropPanelHtml(f)}</aside>
    </div>
    <div class="fhint lbl">Enter next line · Tab answer in next speech · ⇧Tab back · ⇧Enter new line in a box · ${navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl'}+D mark dropped / not · ${navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl'}+E extended · ${navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl'}+⇧+Delete remove row</div>`;
  if (keep) focusCell(keep.r, keep.c, keep.off);
}

function gridHtml(f, sh) {
  const F = fmt(f), vis = visCols(f, sh), drops = sheetDrops(f, sh), rows = sheetRows(sh);
  const curName = (F.speeches[f.cur || 0] || [])[0];
  let h = `<table class="fgrid" role="grid" aria-label="${esc(sh.name)} flow"><thead><tr>${vis.map(c => `<th scope="col" class="${F.cols[c][1] === 'A' ? 'aff' : 'neg'} ${F.cols[c][0] === curName ? 'cur' : ''}">${esc(F.cols[c][0])}<small>${F.cols[c][1] === 'A' ? 'aff' : 'neg'}</small></th>`).join('')}</tr></thead><tbody>`;
  for (let r = 0; r < rows; r++) {
    h += '<tr>' + vis.map(c => {
      const k = cellKey(r, c), t = cellText(sh, r, c), m = sh.marks[k];
      const cls = [F.cols[c][1] === 'A' ? 'aff' : 'neg', drops[k] ? 'drop' : '', m === 'ext' ? 'ext' : '', m === 'ok' ? 'okm' : ''].join(' ');
      const desc = drops[k] ? 'dropped' : m === 'ext' ? 'extended' : '';
      return `<td class="${cls}"><div class="fc" contenteditable="plaintext-only" spellcheck="false" role="gridcell" data-r="${r}" data-c="${c}" aria-label="${esc(F.cols[c][0])}, line ${r + 1}${desc ? ', ' + desc : ''}">${esc(t)}</div></td>`;
    }).join('') + '</tr>';
  }
  return h + '</tbody></table>';
}

function dropPanelHtml(f) {
  const F = fmt(f), given = givenCols(f), byA = [], byN = [];
  for (const sh of f.sheets) {
    const d = sheetDrops(f, sh, given);
    Object.keys(d).sort((a, b) => (+a.split(':')[1] - +b.split(':')[1]) || (+a.split(':')[0] - +b.split(':')[0])).forEach(k => {
      const [r, c] = k.split(':').map(Number);
      const item = { sh, r, c, t: cellText(sh, r, c) };
      (F.cols[c][1] === 'A' ? byN : byA).push(item); // aff argument dropped by the neg, and vice versa
    });
  }
  const list = items => items.length ? `<ul>${items.map(x => `<li><button class="dropitem" data-go="${x.sh.id}:${x.r}:${x.c}"><span class="lbl">${esc(x.sh.name)} · ${esc(F.cols[x.c][0])}</span>${esc(x.t.split('\n')[0].slice(0, 90))}</button></li>`).join('')}</ul>` : '<p class="note">Nothing yet.</p>';
  return `<div class="lbl h">Dropped by the neg <span class="cnt">${byN.length}</span></div>${list(byN)}
    <div class="lbl h" style="margin-top:18px">Dropped by the aff <span class="cnt">${byA.length}</span></div>${list(byA)}
    <p class="note" style="margin-top:14px">An argument counts as dropped when the other team’s next speech has happened and nothing sits beside it in that column. ${navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl'}+D overrides a box.</p>`;
}

// refresh dropped marks without rebuilding the grid (keeps the caret where it is)
let dropT;
function refreshDrops() {
  clearTimeout(dropT);
  dropT = setTimeout(() => {
    const f = curFlow(), sh = curSheet(f); if (!f || !sh || ui.view !== 'flow') return;
    const d = sheetDrops(f, sh);
    $$('#v-flow .fc').forEach(el => {
      const k = cellKey(el.dataset.r, el.dataset.c), td = el.parentElement, m = sh.marks[k];
      td.classList.toggle('drop', !!d[k]); td.classList.toggle('ext', m === 'ext'); td.classList.toggle('okm', m === 'ok');
      const F = fmt(f); el.setAttribute('aria-label', `${F.cols[el.dataset.c][0]}, line ${+el.dataset.r + 1}${d[k] ? ', dropped' : m === 'ext' ? ', extended' : ''}`);
    });
    const p = $('#dropPanel'); if (p) p.innerHTML = dropPanelHtml(f);
  }, 250);
}

/* ---------- caret helpers ---------- */
function caretOffset(el) {
  const s = getSelection(); if (!s.rangeCount || !el.contains(s.anchorNode)) return (el.textContent || '').length;
  const r = s.getRangeAt(0).cloneRange(); r.selectNodeContents(el); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().length;
}
function setCaret(el, off) {
  el.focus();
  const len = (el.textContent || '').length; off = off == null ? len : Math.min(off, len);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, left = off;
  while ((n = w.nextNode())) { if (left <= n.length) { const r = document.createRange(); r.setStart(n, left); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; } left -= n.length; }
}
function focusCell(r, c, off) {
  const el = $(`#v-flow .fc[data-r="${r}"][data-c="${c}"]`);
  if (el) { setCaret(el, off); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
const readCell = el => (el.innerText || '').replace(/\n$/, '');

/* ---------- editing ---------- */
function insertRow(sh, at) {
  const cells = {}, marks = {};
  for (const [k, v] of Object.entries(sh.cells)) { const [r, c] = k.split(':').map(Number); cells[cellKey(r >= at ? r + 1 : r, c)] = v; }
  for (const [k, v] of Object.entries(sh.marks)) { const [r, c] = k.split(':').map(Number); marks[cellKey(r >= at ? r + 1 : r, c)] = v; }
  sh.cells = cells; sh.marks = marks; sh.rows = sheetRows(sh) + 1;
}
function deleteRow(sh, at) {
  const cells = {}, marks = {};
  for (const [k, v] of Object.entries(sh.cells)) { const [r, c] = k.split(':').map(Number); if (r !== at) cells[cellKey(r > at ? r - 1 : r, c)] = v; }
  for (const [k, v] of Object.entries(sh.marks)) { const [r, c] = k.split(':').map(Number); if (r !== at) marks[cellKey(r > at ? r - 1 : r, c)] = v; }
  sh.cells = cells; sh.marks = marks; sh.rows = Math.max(30, (sh.rows || 30) - 1);
}
function rerenderGrid(r, c, off) {
  const f = curFlow(), sh = curSheet(f);
  $('#gridScroll').innerHTML = gridHtml(f, sh);
  $('#dropPanel').innerHTML = dropPanelHtml(f);
  focusCell(r, c, off);
}
function flowEdited() { save(); refreshDrops(); queueFlowDropbox(); }

function onCellKey(e) {
  const el = e.target; if (!el.classList || !el.classList.contains('fc')) return;
  const f = curFlow(), sh = curSheet(f), vis = visCols(f, sh), r = +el.dataset.r, c = +el.dataset.c, vi = vis.indexOf(c);
  const mod = e.metaKey || e.ctrlKey, text = readCell(el), off = caretOffset(el);
  if (e.key === 'Enter' && !e.shiftKey && !mod) {
    e.preventDefault();
    if (cellText(sh, r + 1, c).trim()) { insertRow(sh, r + 1); save(); rerenderGrid(r + 1, c, 0); }
    else if (r + 1 >= sheetRows(sh)) { sh.rows = sheetRows(sh) + 10; rerenderGrid(r + 1, c, 0); }
    else focusCell(r + 1, c, 0);
  } else if (e.key === 'Enter' && mod && e.shiftKey) {
    e.preventDefault(); insertRow(sh, r); save(); rerenderGrid(r, c, 0);
  } else if (e.key === 'Tab') {
    e.preventDefault();
    const to = vis[vi + (e.shiftKey ? -1 : 1)];
    if (to != null) focusCell(r, to);
  } else if (e.key === 'ArrowUp' && (mod || !text.slice(0, off).includes('\n'))) {
    if (r > 0) { e.preventDefault(); focusCell(r - 1, c); }
  } else if (e.key === 'ArrowDown' && (mod || !text.slice(off).includes('\n'))) {
    if (r + 1 < sheetRows(sh)) { e.preventDefault(); focusCell(r + 1, c); }
  } else if (e.key === 'ArrowLeft' && (e.altKey || off === 0) && vi > 0 && !getSelection().toString()) {
    e.preventDefault(); focusCell(r, vis[vi - 1]);
  } else if (e.key === 'ArrowRight' && (e.altKey || off >= text.length) && vi < vis.length - 1 && !getSelection().toString()) {
    e.preventDefault(); focusCell(r, vis[vi + 1], 0);
  } else if (mod && (e.key === 'd' || e.key === 'D')) {
    e.preventDefault();
    if (!text.trim()) return;
    const k = cellKey(r, c), shown = !!sheetDrops(f, sh)[k];
    if (sh.marks[k] === 'drop' || sh.marks[k] === 'ok') delete sh.marks[k]; else sh.marks[k] = shown ? 'ok' : 'drop';
    flowEdited(); announce(sheetDrops(f, sh)[k] ? 'Marked dropped' : 'Marked answered');
  } else if (mod && (e.key === 'e' || e.key === 'E')) {
    e.preventDefault();
    const k = cellKey(r, c); if (sh.marks[k] === 'ext') delete sh.marks[k]; else sh.marks[k] = 'ext';
    flowEdited(); announce(sh.marks[k] === 'ext' ? 'Marked extended' : 'Unmarked');
  } else if (mod && e.shiftKey && (e.key === 'Backspace' || e.key === 'Delete')) {
    e.preventDefault(); deleteRow(sh, r); save(); rerenderGrid(Math.max(0, r - (r >= sheetRows(sh) ? 1 : 0)), c, 0);
  }
}
function announce(msg) { const a = $('#fAnnounce'); if (a) { a.textContent = ''; setTimeout(() => { a.textContent = msg; }, 30); } }

/* ---------- timer ---------- */
const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function speechLen(f) { const sp = fmt(f).speeches[f.cur || 0]; return sp ? sp[1] * 60 : 0; }
function ftLeft(f) { const t = ui.ft; if (t && t.flowId === f.id && t.kind === 'speech') return t.left; return speechLen(f); }
function ftLabel(f) { const sp = fmt(f).speeches[f.cur || 0]; return sp ? sp[0] + ' · ' + sp[1] + ' min' : 'Round over'; }
let ftInt = null;
function ftStart(kind) {
  const f = curFlow(); if (!f) return;
  if (ui.ft && ui.ft.running) ftPause();
  if (kind === 'speech' && !speechLen(f)) return toast('The round is over');
  if (kind === 'speech') { if (!ui.ft || ui.ft.kind !== 'speech' || ui.ft.flowId !== f.id) ui.ft = { flowId: f.id, kind, left: speechLen(f) }; }
  else { f.prep = f.prep || {}; const left = f.prep[kind] ?? fmt(f).prep * 60; if (left <= 0) return toast('No prep left'); ui.ft = { flowId: f.id, kind, left }; }
  ui.ft.running = true; ui.ft.last = performance.now(); ui.ft.warned = ui.ft.left <= 60;
  clearInterval(ftInt); ftInt = setInterval(ftTick, 200); ftPaint();
}
function ftPause() {
  const t = ui.ft; if (!t || !t.running) return;
  ftTick(); t.running = false; clearInterval(ftInt);
  if (t.kind !== 'speech') { const f = flows().find(x => x.id === t.flowId); if (f) { f.prep = f.prep || {}; f.prep[t.kind] = t.left; save(); } }
  ftPaint();
}
function ftTick() {
  const t = ui.ft; if (!t || !t.running) return;
  const now = performance.now(); t.left -= (now - t.last) / 1000; t.last = now;
  const f = flows().find(x => x.id === t.flowId);
  if (t.kind !== 'speech' && f) { f.prep = f.prep || {}; f.prep[t.kind] = Math.max(0, t.left); }
  if (!t.warned && t.left <= 60 && t.left > 0) { t.warned = true; announce('One minute'); beep(1); }
  if (t.left <= 0) { t.left = 0; t.running = false; clearInterval(ftInt); beep(3); announce(t.kind === 'speech' ? 'Time' : 'Prep is out'); if (t.kind !== 'speech') save(); flashTime(); }
  ftPaint();
}
function ftPaint() {
  const f = curFlow(); if (!f || ui.view !== 'flow') return;
  const t = ui.ft && ui.ft.flowId === f.id ? ui.ft : null;
  const clock = $('#fClock'); if (!clock) return;
  if (t && t.kind !== 'speech') { clock.textContent = mmss(t.left); $('#fClockLbl').textContent = (t.kind === 'A' ? 'Aff' : 'Neg') + ' prep'; }
  else { clock.textContent = mmss(ftLeft(f)); $('#fClockLbl').textContent = ftLabel(f); }
  clock.classList.toggle('low', !!t && t.left <= 30);
  $('#fGo').textContent = t && t.running && t.kind === 'speech' ? 'Pause' : 'Start';
  const P = fmt(f).prep * 60, pr = f.prep || {};
  $('#prepA').textContent = mmss(pr.A ?? P); $('#prepN').textContent = mmss(pr.N ?? P);
  $$('#v-flow .prep').forEach(b => b.classList.toggle('on', !!t && t.running && b.dataset.fa === 'prep' + t.kind));
}
function flashTime() { const c = $('#fClock'); if (c) { c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 2400); } }
let actx;
function beep(n) {
  if (S.settings.flowSound === false) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) {
      const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * 0.28;
      o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      o.start(t0); o.stop(t0 + 0.22);
    }
  } catch { }
}
function setSpeech(i) {
  const f = curFlow(); if (!f) return;
  if (ui.ft && ui.ft.running && ui.ft.kind === 'speech') ftPause();
  f.cur = Math.max(0, Math.min(i, fmt(f).speeches.length));
  if (ui.ft && ui.ft.kind === 'speech') ui.ft = null;
  save(); renderFlow();
  const name = (fmt(f).speeches[f.cur] || [''])[0], sh = curSheet(f), c = fmt(f).cols.findIndex(x => x[0] === name);
  if (c > -1 && sh && visCols(f, sh).includes(c)) { const th = $$('#v-flow th')[visCols(f, sh).indexOf(c)]; th && th.scrollIntoView({ inline: 'center', block: 'nearest' }); }
}

/* ---------- saving ---------- */
function flowExport(f) {
  const F = fmt(f);
  return {
    name: flowTitle(f) + (f.date ? ' ' + f.date : ''),
    sheets: f.sheets.map(sh => {
      const vis = visCols(f, sh), d = sheetDrops(f, sh), rows = [];
      let last = -1; for (let r = 0; r < sheetRows(sh); r++) if (vis.some(c => cellText(sh, r, c).trim())) last = r;
      for (let r = 0; r <= last; r++) rows.push(vis.map(c => { const k = cellKey(r, c), t = cellText(sh, r, c); return t.trim() ? { t, drop: !!d[k], ext: sh.marks[k] === 'ext' } : null; }));
      return { name: sh.name, cols: vis.map(c => F.cols[c][0]), rows };
    }),
  };
}
async function saveFlowDropbox(quiet) {
  const f = curFlow(); if (!f) return;
  try {
    const r = await api('POST', '/api/flows/save', flowExport(f));
    f.savedAt = Date.now(); save();
    if (!quiet) toast('Saved to ' + r.where);
  } catch (e) {
    if (quiet) return;
    if (/No Dropbox|doesn’t exist/.test(e.message)) openFolderSettings(e.message); else toast('Couldn’t save: ' + e.message);
  }
}
let fdbT;
function queueFlowDropbox() { if (S.settings.flowAutoSave === false) return; clearTimeout(fdbT); fdbT = setTimeout(() => saveFlowDropbox(true), 20000); }
async function downloadXlsx() {
  const f = curFlow(); if (!f) return;
  const r = await fetch('/api/flows/xlsx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(flowExport(f)) });
  if (!r.ok) return toast('Couldn’t make the file');
  const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob());
  a.download = flowExport(f).name.replace(/[\\\/:*?"<>|]/g, ' ') + '.xlsx'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function openFolderSettings(msg) {
  let info = {}; try { info = await api('GET', '/api/flows/folder'); } catch { }
  openDrawer(`<div class="lbl">Saving flows</div><h2>Dropbox</h2>
    ${msg ? `<p class="err">${esc(msg)}.</p>` : ''}
    <p class="note">Debate Desk saves each round as an Excel file into your Dropbox folder, so it syncs like any other Dropbox file. This needs the Dropbox app on this computer (dropbox.com/install). Debate Desk never sees your Dropbox password.</p>
    <div><div class="lbl h">Saving to</div><p class="mono">${info.ok ? esc(info.dir) : 'No Dropbox folder found yet'}</p></div>
    <label><span class="lbl">Use a different folder (paste its full path; leave empty to use Dropbox)</span><input id="flowFolderIn" value="${esc(S.settings.flowFolder || '')}" placeholder="${navigator.platform.startsWith('Win') ? 'C:\\Users\\you\\Dropbox\\Debate' : '/Users/you/Dropbox/Debate'}"></label>
    <label><span class="lbl">Save automatically while you flow</span>${seg('fauto', [['on', 'On'], ['off', 'Off']], S.settings.flowAutoSave === false ? 'off' : 'on')}</label>
    <div class="actions"><button class="btn solid" data-a="savefolder">Save setting</button><button class="btn" data-a="retry">Save this round now</button></div>`, 'flowfolder');
  $('[data-seg=fauto]', drawer).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.settings.flowAutoSave = b.dataset.v === 'on'; save(); } });
  drawer.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'savefolder') { S.settings.flowFolder = $('#flowFolderIn').value.trim(); await settle(); openFolderSettings(); toast('Saved'); }
    if (a === 'retry') { await settle(); closeDrawer(); saveFlowDropbox(); }
  };
}

/* ---------- rounds and sheets ---------- */
function openRoundForm(f) {
  const isNew = !f;
  const d = f || { tournament: '', round: '', opp: '', side: 'A', format: 'hs', judge: '', date: today() };
  openDrawer(`<div class="lbl">${isNew ? 'New round' : 'Round details'}</div><h2>${isNew ? 'Start a flow' : esc(flowTitle(f))}</h2>
    <form id="roundForm" autocomplete="off">
      <label><span class="lbl">Tournament</span><input name="tournament" value="${esc(d.tournament)}" placeholder="e.g. Glenbrooks"></label>
      <div class="row2"><label><span class="lbl">Round</span><input name="round" value="${esc(d.round)}" placeholder="e.g. 3 or Octas"></label>
        <label><span class="lbl">Date</span><input type="date" name="date" value="${esc(d.date || '')}"></label></div>
      <div class="row2"><label><span class="lbl">Opponent</span><input name="opp" value="${esc(d.opp)}" placeholder="School and team code"></label>
        <label><span class="lbl">Judge</span><input name="judge" value="${esc(d.judge)}"></label></div>
      <label><span class="lbl">Your side</span>${seg('side', [['A', 'Aff'], ['N', 'Neg']], d.side)}</label>
      <label><span class="lbl">Event and speech times</span><select name="format" ${isNew ? '' : 'disabled'}>${Object.entries(FLOW_FORMATS).map(([k, v]) => `<option value="${k}" ${k === d.format ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <div class="actions"><button class="btn solid">${isNew ? 'Start flowing' : 'Save'}</button>${isNew ? '' : '<button type="button" class="btn" data-a="delround">Delete round</button>'}</div>
    </form>`, 'round');
  $('#roundForm').addEventListener('submit', e => {
    e.preventDefault(); const fm = e.target, side = segVal($('[data-seg=side]', fm));
    const vals = { tournament: fm.tournament.value.trim(), round: fm.round.value.trim(), opp: fm.opp.value.trim(), judge: fm.judge.value.trim(), date: fm.date.value, side };
    if (isNew) {
      const nf = { id: uid(), created: Date.now(), format: fm.format.value, cur: 0, prep: {}, ...vals, sheets: [newSheet('Case', 'A')] };
      flows().unshift(nf); ui.flowId = nf.id; ui.sheetId = nf.sheets[0].id;
    } else Object.assign(f, vals);
    save(); closeDrawer(); renderFlow();
    if (isNew) setTimeout(() => focusCell(0, 0), 0);
  });
  drawer.onclick = e => {
    if (e.target.closest('[data-a=delround]') && confirm('Delete this round’s flow? Files already saved to Dropbox stay there.')) {
      S.flows = flows().filter(x => x !== f); ui.flowId = null; ui.sheetId = null; save(); closeDrawer(); renderFlow();
    }
  };
}
function openSheetMenu() {
  const f = curFlow(), sh = curSheet(f); if (!sh) return;
  openDrawer(`<div class="lbl">Sheet</div><h2>${esc(sh.name)}</h2>
    <label><span class="lbl">Name</span><input id="shName" value="${esc(sh.name)}"></label>
    <label><span class="lbl">Starts in</span>${seg('start', [['A', fmt(f).cols[0][0] + ' (aff case)'], ['N', fmt(f).cols[1][0] + ' (neg off-case)']], sh.start)}</label>
    <div class="actions"><button class="btn" data-a="left">‹ Move left</button><button class="btn" data-a="right">Move right ›</button><button class="btn" data-a="del">Delete sheet</button></div>`, 'sheet');
  $('#shName').addEventListener('input', e => { sh.name = e.target.value.trim() || sh.name; save(); renderFlow(); });
  $('[data-seg=start]', drawer).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sh.start = b.dataset.v; save(); renderFlow(); } });
  drawer.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a, i = f.sheets.indexOf(sh);
    if (a === 'left' && i > 0) { f.sheets.splice(i, 1); f.sheets.splice(i - 1, 0, sh); save(); renderFlow(); }
    if (a === 'right' && i < f.sheets.length - 1) { f.sheets.splice(i, 1); f.sheets.splice(i + 1, 0, sh); save(); renderFlow(); }
    if (a === 'del') {
      if (f.sheets.length === 1) return toast('A round needs at least one sheet');
      if (Object.values(sh.cells).some(t => t.trim()) && !confirm(`Delete the “${sh.name}” sheet?`)) return;
      f.sheets.splice(i, 1); ui.sheetId = f.sheets[Math.max(0, i - 1)].id; save(); closeDrawer(); renderFlow();
    }
  };
}

/* ---------- wiring ---------- */
(function bindFlow() {
  const v = $('#v-flow');
  v.addEventListener('click', e => {
    const fa = e.target.closest('[data-fa]')?.dataset.fa;
    if (fa === 'new') return openRoundForm();
    if (fa === 'details') return openRoundForm(curFlow());
    if (fa === 'xlsx') return downloadXlsx();
    if (fa === 'dropbox') return saveFlowDropbox();
    if (fa === 'sheetmenu') return openSheetMenu();
    if (fa === 'go') return ui.ft && ui.ft.running && ui.ft.kind === 'speech' ? ftPause() : ftStart('speech');
    if (fa === 'reset') { if (ui.ft && ui.ft.kind === 'speech') { ftPause(); ui.ft = null; } ftPaint(); return; }
    if (fa === 'next') return setSpeech((curFlow().cur || 0) + 1);
    if (fa === 'prepA' || fa === 'prepN') { const k = fa.slice(4); return ui.ft && ui.ft.running && ui.ft.kind === k ? ftPause() : ftStart(k); }
    const sp = e.target.closest('[data-sp]'); if (sp) return setSpeech(+sp.dataset.sp);
    const st = e.target.closest('[data-sheet]'); if (st) { ui.sheetId = st.dataset.sheet; renderFlow(); return; }
    const as = e.target.closest('[data-addsheet]');
    if (as) {
      const f = curFlow(), base = as.dataset.addsheet; let name = base, k = 2;
      while (f.sheets.some(s => s.name === name)) name = base + ' ' + k++;
      const sh = newSheet(name, as.dataset.start); f.sheets.push(sh); ui.sheetId = sh.id; save(); renderFlow();
      setTimeout(() => focusCell(0, visCols(f, sh)[0]), 0); return;
    }
    const go = e.target.closest('[data-go]');
    if (go) { const [sid, r, c] = go.dataset.go.split(':'); ui.sheetId = sid; renderFlow(); focusCell(+r, +c); }
  });
  v.addEventListener('dblclick', e => { if (e.target.closest('[data-sheet]')) openSheetMenu(); });
  v.addEventListener('change', e => { if (e.target.id === 'flowSel') { ui.flowId = e.target.value; ui.sheetId = null; if (ui.ft && !ui.ft.running) ui.ft = null; renderFlow(); } });
  v.addEventListener('keydown', onCellKey);
  v.addEventListener('input', e => {
    const el = e.target; if (!el.classList.contains('fc')) return;
    const sh = curSheet(curFlow()), k = cellKey(el.dataset.r, el.dataset.c), t = readCell(el);
    if (t) sh.cells[k] = t; else { delete sh.cells[k]; delete sh.marks[k]; }
    flowEdited();
  });
  v.addEventListener('paste', e => {
    const el = e.target; if (!el.classList || !el.classList.contains('fc')) return;
    e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\r\n?/g, '\n'));
  });
})();
