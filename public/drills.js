/* ================= Drills (page 11): speaking drills for speed and clarity ================= */
// Speed words flashes a text one word at a time at a set pace. The drills use the same text (a doc in read mode,
// pasted text, or the built-in sample). A drill timer, a WPM test with your average, and focus mode.
VIEWS.push('drills');
ICONS.drill = '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>';

const DR_SAMPLE = {
  title: 'Sample text',
  items: [
    { k: 'tag', t: 'Practice text: read it at your top clear speed.' },
    { k: 'read', t: 'Every speech in a round is a race against the clock, so the debater who can say more in the same time, clearly, has more room to answer arguments, extend evidence and explain why their impacts outweigh. Speed is not a gimmick; it is a skill built the same way runners build endurance, with short daily sessions that push a little past comfort and then return to control.' },
    { k: 'tag', t: 'Clarity comes first, then pace.' },
    { k: 'read', t: 'A judge who cannot hear the words cannot flow them, and an argument that is not on the flow does not exist at the end of the round. That is why every drill starts slow, with each consonant finished and each vowel full, and only then speeds up. When the words start to blur, slow down for a sentence, find the rhythm again, and build back up instead of pushing through the mumble.' },
    { k: 'tag', t: 'Breathing sets the ceiling on speed.' },
    { k: 'read', t: 'Most speakers run out of air long before they run out of words. Breathe from the stomach, take quick breaths at natural pauses such as the end of a tag or the start of a new card, and never wait until the lungs are empty. A steady breathing pattern lets the voice stay even across a whole speech, which keeps the end of the rebuttal as clear as the beginning.' },
    { k: 'tag', t: 'Analytics should sound as fast as cards.' },
    { k: 'read', t: 'Reading evidence is easier than speaking in your own words, because the words are already on the page. Practice blocks and analytics out loud until they flow without filler, so the jump from a card to an argument you make yourself does not cost time. The goal is one smooth voice from the first word of the speech to the last.' },
  ],
};
const DR_TWISTERS = [
  'Red leather, yellow leather, red leather, yellow leather.',
  'Unique New York, unique New York, you know you need unique New York.',
  'Six slippery snails slid slowly seaward.',
  'Truly rural, truly rural, truly rural.',
  'Toy boat, toy boat, toy boat, toy boat.',
  'Irish wristwatch, Swiss wristwatch, Irish wristwatch.',
  'Fresh French fried fish, fresh French fried fish.',
  'The sixth sick sheikh’s sixth sheep’s sick.',
  'Which wristwatches are Swiss wristwatches?',
  'Peggy Babcock, Peggy Babcock, Peggy Babcock.',
  'A proper copper coffee pot, a proper copper coffee pot.',
  'Specific Pacific, specific Pacific, specific Pacific.',
  'Thin sticks, thick bricks, thin sticks, thick bricks.',
  'Statistical analysis of the deterrence literature substantially undermines the probability calculus.',
  'Ontological insecurity epistemologically overdetermines securitization discourse.',
  'Counterplan competitiveness requires mutual exclusivity or net benefits, not mere textual distinction.',
];
// The drills, after a routine many fast debaters use: a warmup, card drills, analytics, then stamina.
const DR_DRILLS = [
  { id: 'over', name: 'Overenunciation', mins: 3.5, how: 'Read slowly and exaggerate every sound: finish each consonant, open your mouth wide on every vowel. It should feel too careful. This builds the clarity you keep at full speed.' },
  { id: 'pen', name: 'Pen drill', mins: 3.5, how: 'Hold a pen sideways between your teeth and read as clearly as you can. Your mouth has to work harder to be understood. Then take the pen out and read the same text at speed: notice how much crisper it is.' },
  { id: 'crutch', name: 'Filler word', mins: 3.5, how: 'Say the filler word between every word of the text. It trains your mouth to move fast and keeps you from slurring words together. Change the word to switch it up.' },
  { id: 'back', name: 'Backwards', mins: 3.5, how: 'The text is in reverse word order. With no sentences to lean on, your eyes have to take in every word, which builds the visual processing that lets you read ahead.' },
  { id: 'normal', name: 'Normal speed', mins: 3.5, how: 'Read at your top clear speed. Keep the clarity from the drills before. If you start to blur, slow down for a sentence, then build back up.' },
  { id: 'twist', name: 'Tongue twisters', mins: 3, how: 'Say each one until it is perfect three times in a row, then speed up. Long, many-syllable words train you for K and theory blocks.' },
  { id: 'stamina', name: 'Stamina', mins: 8, how: 'Spread through the whole text without stopping, and time it. No breaks: the point is to stay clear when you are tired, like the end of a 2NR.' },
];
const DR_ROUTINE = ['over', 'crutch', 'back', 'normal'];

const DR = ui.drill = ui.drill || { tab: 'speed', i: 0, playing: false, drill: 'over', timer: { total: 210, left: 210, run: false, at: 0 }, test: null, routine: null };
const drS = () => { S.drill = S.drill || {}; const d = S.drill; d.wpm = d.wpm || 300; d.chunk = d.chunk || 1; d.tests = d.tests || []; d.crutch = d.crutch || 'watermelon'; if (d.focus === undefined) d.focus = true; return d; };
const drDoc = () => (S.drill && S.drill.doc && S.drill.doc.items && S.drill.doc.items.length ? S.drill.doc : DR_SAMPLE);
// The words, in order, each with whether it's in a tag.
function drWords() {
  const doc = drDoc(); if (DR._w && DR._wdoc === doc) return DR._w;
  const w = [];
  for (const it of doc.items) for (const x of String(it.t).split(/\s+/).filter(Boolean)) w.push({ t: x, tag: it.k === 'tag' });
  DR._w = w; DR._wdoc = doc; return w;
}
const drText = () => drDoc().items.map(it => it.t).join('\n\n');
const drFmt = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function renderDrills() {
  const d = drS(), v = $('#v-drills'), doc = drDoc(), words = drWords();
  document.documentElement.classList.toggle('drillfocus', !!d.focus);
  v.innerHTML = `<header class="vh"><div><div class="lbl">Speed and clarity</div><h1>Drills</h1></div>
      <div class="tools"><button class="btn" data-dr="focus">${d.focus ? 'Leave focus' : 'Focus'} <kbd>Esc</kbd></button></div></header>
    <div class="drsrc">
      <span class="lbl">Text</span><b>${esc(doc.title)}</b><span class="lbl">${words.length.toLocaleString()} words${doc.mode ? ' · ' + esc(doc.mode) : ''}</span>
      <span class="grow"></span>
      <label class="btn">Load a doc<input type="file" id="drFile" accept=".docx,.txt,.md,.pdf" hidden></label>
      <button class="btn" data-dr="paste">Paste text</button>
      ${S.drill && S.drill.doc ? '<button class="link" data-dr="sample">Use the sample</button>' : ''}
    </div>
    ${seg('drtab', [['speed', 'Speed words'], ['drills', 'Drills'], ['test', 'WPM test'], ['timer', 'Timer']], DR.tab)}
    <div id="drBody" class="drbody"></div>`;
  drBody();
}
function drBody() {
  const el = $('#drBody'); if (!el) return;
  const t = DR.tab;
  el.innerHTML = t === 'speed' ? drSpeedHTML() : t === 'drills' ? drDrillsHTML() : t === 'test' ? drTestHTML() : drTimerHTML();
  if (t === 'speed') drShow();
}

/* --- A: Speed words --- */
function drSpeedHTML() {
  const d = drS(), n = drWords().length;
  return `<div class="drflash" id="drFlash" aria-live="off"><div class="drctx" id="drCtx"></div><div class="drword" id="drWord"></div><div class="drguide" aria-hidden="true"></div></div>
    <div class="drprog"><i id="drProg"></i></div>
    <div class="drctl">
      <button class="btn" data-dr="back" title="Back 10 words (←)">‹ 10</button>
      <button class="btn solid drplay" data-dr="play">${DR.playing ? 'Pause' : 'Play'} <kbd>Space</kbd></button>
      <button class="btn" data-dr="fwd" title="Forward 10 words (→)">10 ›</button>
      <button class="btn" data-dr="restart">Start over</button>
      <span class="grow"></span>
      <span class="lbl" id="drPos"></span>
    </div>
    <div class="drset">
      <label><span class="lbl">Speed: <b id="drWpmV">${d.wpm}</b> words a minute</span><input type="range" id="drWpm" min="100" max="900" step="10" value="${d.wpm}"></label>
      <label><span class="lbl">Words at a time</span>${seg('drchunk', [['1', '1'], ['2', '2'], ['3', '3']], String(d.chunk))}</label>
      <label><span class="lbl">Ramp up</span>${seg('drramp', [['off', 'Off'], ['on', '+10 every 100 words']], d.ramp ? 'on' : 'off')}</label>
    </div>
    <p class="note">Read each word aloud as it flashes. Start where you’re clear and push up 10–20 words a minute at a time. ↑ ↓ change speed. The whole text at this speed takes ${drFmt(n / d.wpm * 60)}.</p>`;
}
function drShow() {
  const w = drWords(), d = drS(), el = $('#drWord'); if (!el) return;
  DR.i = Math.min(Math.max(0, DR.i), Math.max(0, w.length - 1));
  const chunk = w.slice(DR.i, DR.i + d.chunk);
  if (d.chunk === 1 && chunk[0]) {
    // a pivot letter in red so the eye stays put
    const x = chunk[0].t, p = Math.min(x.length - 1, Math.max(0, Math.floor((x.length - 1) * 0.35)));
    el.innerHTML = `<span class="drl">${esc(x.slice(0, p))}</span><span class="drp">${esc(x[p] || '')}</span><span class="drr">${esc(x.slice(p + 1))}</span>`;
  } else el.innerHTML = `<span class="drc">${esc(chunk.map(c => c.t).join(' '))}</span>`;
  el.classList.toggle('tag', !!(chunk[0] && chunk[0].tag));
  $('#drCtx').textContent = chunk[0] && chunk[0].tag ? 'Tag' : '';
  $('#drProg').style.width = (w.length ? (DR.i / w.length) * 100 : 0) + '%';
  $('#drPos').textContent = `${DR.i.toLocaleString()} of ${w.length.toLocaleString()} · ${drFmt((w.length - DR.i) / d.wpm * 60)} left`;
  const pb = $('[data-dr=play]'); if (pb) pb.innerHTML = `${DR.playing ? 'Pause' : 'Play'} <kbd>Space</kbd>`;
}
function drTick() {
  clearTimeout(DR.to); if (!DR.playing) return;
  const w = drWords(), d = drS();
  if (DR.i + d.chunk >= w.length) { DR.playing = false; DR.i = w.length - 1; drShow(); toast('Done: the whole text at ' + d.wpm + ' wpm'); return; }
  const cur = w[DR.i]; let ms = 60000 / d.wpm * d.chunk;
  if (cur && /[.!?;:]$/.test(cur.t)) ms *= 1.6; else if (cur && /,$/.test(cur.t)) ms *= 1.25;
  DR.i += d.chunk;
  if (d.ramp && Math.floor(DR.i / 100) > Math.floor((DR.i - d.chunk) / 100)) { d.wpm = Math.min(900, d.wpm + 10); const r = $('#drWpm'); if (r) { r.value = d.wpm; $('#drWpmV').textContent = d.wpm; } }
  drShow(); DR.to = setTimeout(drTick, ms);
}
function drPlay(on) { DR.playing = on === undefined ? !DR.playing : on; if (DR.playing && DR.i >= drWords().length - 1) DR.i = 0; drShow(); if (DR.playing) DR.to = setTimeout(drTick, 250); else { clearTimeout(DR.to); save(); } }

/* --- B: Drills from the doc --- */
function drDrillText(id) {
  const d = drS();
  if (id === 'twist') return `<ol class="drtw">${DR_TWISTERS.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
  const paras = drDoc().items;
  const p = it => `<p class="${it.k === 'tag' ? 'drtag' : ''}">${it.t}</p>`;
  if (id === 'crutch') return paras.map(it => p({ k: it.k, t: esc(it.t).split(/\s+/).filter(Boolean).join(` <i class="drfill">${esc(d.crutch)}</i> `) })).join('');
  if (id === 'back') return paras.map(it => p({ k: it.k, t: esc(it.t).split(/\s+/).filter(Boolean).reverse().join(' ') })).slice().reverse().join('');
  return paras.map(it => p({ k: it.k, t: esc(it.t) })).join('');
}
function drDrillsHTML() {
  const d = drS(), dr = DR_DRILLS.find(x => x.id === DR.drill) || DR_DRILLS[0], ro = DR.routine;
  return `<div class="drdrills">
    <div class="drlist">${DR_DRILLS.map(x => `<button class="drli ${x.id === dr.id ? 'on' : ''}" data-drill="${x.id}"><b>${esc(x.name)}</b><span class="lbl">${drFmt(x.mins * 60)}</span></button>`).join('')}
      <div class="drroutine"><div class="lbl h">Daily routine · 15 min</div><p class="note">Four card drills back to back, 3:30 each: overenunciation, filler word, backwards, normal. The timer moves you to the next one.</p>
        <button class="btn ${ro ? '' : 'solid'}" data-dr="routine">${ro ? 'Stop the routine' : 'Start the routine'}</button></div>
      <p class="note">Do 15 minutes a day, 30 in the weeks before a tournament. Card drills, analytics and stamina work best at different times of day.</p></div>
    <div class="drmain">
      <div class="drhead"><div><div class="lbl">${ro ? `Routine · ${ro.step + 1} of ${DR_ROUTINE.length}` : 'Drill'}</div><h2>${esc(dr.name)}</h2></div>${drMiniTimer()}</div>
      <p class="drhow">${esc(dr.how)}</p>
      ${dr.id === 'crutch' ? `<div class="drcrutch"><span class="lbl">Filler word</span>${seg('drcrutch', ['watermelon', 'and', 'now', 'especially', 'ad hoc'].map(x => [x, x]), d.crutch)}</div>` : ''}
      <div class="drtext ${dr.id}">${drDrillText(dr.id)}</div>
    </div></div>`;
}
function drMiniTimer() {
  const tm = DR.timer;
  return `<div class="drmini"><b id="drMiniT">${drFmt(tm.left)}</b><button class="btn solid" data-dr="tgo">${tm.run ? 'Pause' : 'Start'}</button><button class="btn" data-dr="treset">Reset</button></div>`;
}
function drPickDrill(id, keepTimer) {
  DR.drill = id; const dr = DR_DRILLS.find(x => x.id === id);
  if (!keepTimer && dr) drSetTimer(dr.mins * 60);
  drBody();
}

/* --- C: Timer (on this page only) --- */
function drSetTimer(secs) { const tm = DR.timer; tm.total = tm.left = secs; tm.run = false; clearInterval(DR.tiv); drPaintTimer(); }
function drTimerGo(on) {
  const tm = DR.timer; tm.run = on === undefined ? !tm.run : on;
  clearInterval(DR.tiv);
  if (tm.run) { if (tm.left <= 0) tm.left = tm.total; tm.at = Date.now(); const start = tm.left; DR.tiv = setInterval(() => { tm.left = start - (Date.now() - tm.at) / 1000; if (tm.left <= 0) { tm.left = 0; tm.run = false; clearInterval(DR.tiv); drBeep(); drTimerDone(); } drPaintTimer(); }, 200); }
  drPaintTimer();
}
function drTimerDone() {
  const ro = DR.routine;
  if (ro && DR.tab === 'drills') {
    ro.step++;
    if (ro.step >= DR_ROUTINE.length) { DR.routine = null; S.drill.routines = (S.drill.routines || 0) + 1; save(); toast('Routine done. Nice work.'); drBody(); return; }
    drPickDrill(DR_ROUTINE[ro.step]); toast('Next: ' + DR_DRILLS.find(x => x.id === DR_ROUTINE[ro.step]).name); drTimerGo(true); return;
  }
  toast('Time');
}
function drPaintTimer() {
  const tm = DR.timer, a = $('#drMiniT'), b = $('#drBigT');
  if (a) a.textContent = drFmt(tm.left);
  if (b) b.textContent = drFmt(tm.left);
  $$('[data-dr=tgo]').forEach(x => x.textContent = tm.run ? 'Pause' : tm.left < tm.total && tm.left > 0 ? 'Resume' : 'Start');
  const ring = $('#drRing'); if (ring) ring.style.setProperty('--p', tm.total ? (1 - tm.left / tm.total) : 0);
  const big = $('.drbig'); if (big) big.classList.toggle('low', tm.run && tm.left <= 10);
}
function drBeep() {
  try { const A = window.AudioContext || window.webkitAudioContext, c = new A(); [0, .25, .5].forEach(t => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.18, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t + .2); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + .22); }); } catch { }
}
function drTimerHTML() {
  const tm = DR.timer;
  return `<div class="drtimer">
    <div class="drbig" id="drRing"><b id="drBigT">${drFmt(tm.left)}</b></div>
    <div class="drctl"><button class="btn solid" data-dr="tgo">${tm.run ? 'Pause' : 'Start'} <kbd>Space</kbd></button><button class="btn" data-dr="treset">Reset</button></div>
    <div class="drpre">${[[60, '1:00'], [120, '2:00'], [180, '3:00'], [210, '3:30'], [300, '5:00'], [480, '8:00'], [900, '15:00']].map(([s, l]) => `<button class="chip ${tm.total === s ? 'on' : ''}" data-drt="${s}">${l}</button>`).join('')}
      <form id="drCustom" class="drcustom" autocomplete="off"><input placeholder="m:ss" aria-label="Custom time" size="5"><button class="btn">Set</button></form></div>
    <p class="note">This timer is just for drills: it doesn’t touch your speech timer or the Tracker. It beeps when time is up.</p></div>`;
}

/* --- E: WPM test --- */
function drPassage() {
  // about 250 words from the text, starting at a paragraph
  const items = drDoc().items.filter(it => it.k !== 'tag'), all = [];
  for (const it of items) all.push(...String(it.t).split(/\s+/).filter(Boolean));
  if (!DR.pass || DR.passDoc !== drDoc()) { const start = all.length > 300 ? Math.floor(Math.random() * (all.length - 260)) : 0; DR.pass = all.slice(start, start + 250); DR.passDoc = drDoc(); }
  return DR.pass;
}
function drTestHTML() {
  const d = drS(), t = DR.test, words = drPassage(), tests = d.tests.slice(-30);
  const avg = tests.length ? Math.round(tests.slice(-10).reduce((a, x) => a + x.wpm, 0) / Math.min(10, tests.length)) : 0;
  const best = tests.length ? Math.max(...tests.map(x => x.wpm)) : 0, max = Math.max(best, 100);
  const state = !t || t.result ? 'ready' : t.end ? 'pick' : 'run';
  return `<div class="drtest">
    <div class="drstats">
      <div class="tnstat"><b>${avg || '—'}</b><span>average wpm (last ${Math.min(10, tests.length) || 10})</span></div>
      <div class="tnstat"><b>${best || '—'}</b><span>best</span></div>
      <div class="tnstat"><b>${tests.length ? tests[tests.length - 1].wpm : '—'}</b><span>last</span></div>
      <div class="tnstat"><b>${d.tests.length}</b><span>tests</span></div>
      <div class="drbars" aria-label="Your last tests">${tests.map(x => `<i style="height:${Math.round(x.wpm / max * 100)}%" title="${x.wpm} wpm · ${new Date(x.at).toLocaleDateString()}"></i>`).join('')}</div>
    </div>
    <div class="drctl">
      ${state === 'ready' ? `<button class="btn solid" data-dr="tstart">Start reading <kbd>Space</kbd></button><button class="btn" data-dr="tnew">Another passage</button>` : ''}
      ${state === 'run' ? `<button class="btn solid" data-dr="tstop">Stop <kbd>Space</kbd></button><b class="drclock" id="drClock">0:00</b>` : ''}
      ${state === 'pick' ? `<span>Click the last word you read${t.all ? '' : ''}.</span><button class="btn" data-dr="tall">I read it all</button><button class="link" data-dr="tcancel">Cancel</button>` : ''}
      ${t && t.result ? `<span class="drres"><b>${t.result.wpm}</b> wpm · ${t.result.words} words in ${drFmt(t.result.secs)}</span>` : ''}
    </div>
    <div class="drpass ${state}">${words.map((w, i) => `<span data-dw="${i}" class="${t && t.result && i < t.result.words ? 'read' : ''}">${esc(w)}</span>`).join(' ')}</div>
    <p class="note">Read the passage aloud at your top clear speed. Stop when you reach the end or want to stop, then click the last word you read. Your average is of your last 10 tests.${d.tests.length ? ' <button class="link" data-dr="tclear">Clear history</button>' : ''}</p>
  </div>`;
}
function drTestStart() { DR.test = { start: Date.now() }; drBody(); DR.civ = setInterval(() => { const c = $('#drClock'); if (c && DR.test && !DR.test.end) c.textContent = drFmt((Date.now() - DR.test.start) / 1000); }, 250); }
function drTestStop() { clearInterval(DR.civ); if (DR.test) DR.test.end = Date.now(); drBody(); }
function drTestPick(n) {
  const t = DR.test; if (!t || !t.end) return;
  const secs = (t.end - t.start) / 1000; if (secs < 3) { toast('That was under 3 seconds: try again'); DR.test = null; return drBody(); }
  const wpm = Math.round(n / (secs / 60)), d = drS();
  t.result = { wpm, words: n, secs }; d.tests.push({ at: Date.now(), wpm, words: n, secs: Math.round(secs) }); if (d.tests.length > 200) d.tests = d.tests.slice(-200);
  save(); const keep = t.result; DR.test = { result: keep }; drBody(); DR.test = null; DR.pass = null;
}

/* --- Load a doc in read mode, or paste text --- */
async function drLoadFile(file) {
  if (!file) return;
  if (file.size > 25e6) return toast('That file is over 25 MB');
  toast('Reading ' + file.name + '…');
  const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(file); }).catch(() => '');
  const r = await api('POST', '/api/drill/doc', { name: file.name, data: b64 }).catch(e => ({ error: e.message }));
  if (r.error || !r.items || !r.items.length) return toast(r.error || 'Couldn’t find any text in that file');
  drSetDoc({ title: r.title || file.name, items: r.items, mode: r.mode });
  toast(r.mode === 'read mode' ? 'Loaded in read mode: tags and highlighted words' : 'Loaded');
}
function drSetDoc(doc) { drS().doc = doc; DR.i = 0; DR.pass = null; DR._w = null; DR.playing = false; clearTimeout(DR.to); save(); renderDrills(); }
function drPaste() {
  openDrawer(`<div class="lbl">Drills</div><h2>Paste text</h2>
    <form id="drPasteF"><label><span class="lbl">Title</span><input name="title" placeholder="e.g. Politics DA 1NC"></label>
    <label><span class="lbl">Text (a blank line starts a new paragraph)</span><textarea name="text" rows="14" placeholder="Paste a card, a block or anything to read"></textarea></label>
    <div class="actions"><button class="btn solid">Use this text</button></div></form>`, 'drill');
  $('#drPasteF').onsubmit = e => {
    e.preventDefault(); const f = e.target, text = f.text.value.trim(); if (!text) return;
    const items = text.split(/\n\s*\n/).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean).map(t => ({ k: 'read', t: t.slice(0, 20000) }));
    closeDrawer(); drSetDoc({ title: f.title.value.trim() || 'Pasted text', items: items.slice(0, 2000) });
  };
}

/* --- Focus: the drills are the only thing on screen --- */
const _drGo = go;
go = function (v) { if (v !== 'drills') { document.documentElement.classList.remove('drillfocus'); if (DR.playing) drPlay(false); } return _drGo(v); };
RENDERERS.drills = renderDrills;

(function bindDrills() {
  const v = $('#v-drills');
  v.addEventListener('click', e => {
    const sb = e.target.closest('[data-seg] button');
    if (sb) {
      const k = sb.parentElement.dataset.seg, val = sb.dataset.v, d = drS();
      if (k === 'drtab') { if (DR.playing) drPlay(false); DR.tab = val; $$('[data-seg=drtab] button').forEach(b => b.classList.toggle('on', b === sb)); return drBody(); }
      if (k === 'drchunk') { d.chunk = +val; save(); return drBody(); }
      if (k === 'drramp') { d.ramp = val === 'on'; save(); return drBody(); }
      if (k === 'drcrutch') { d.crutch = val; save(); return drBody(); }
    }
    const dl = e.target.closest('[data-drill]'); if (dl) { DR.routine = null; return drPickDrill(dl.dataset.drill); }
    const dt = e.target.closest('[data-drt]'); if (dt) { drSetTimer(+dt.dataset.drt); return drBody(); }
    const dw = e.target.closest('[data-dw]'); if (dw && DR.test && DR.test.end) return drTestPick(+dw.dataset.dw + 1);
    const a = e.target.closest('[data-dr]')?.dataset.dr; if (!a) return;
    if (a === 'focus') { const d = drS(); d.focus = !d.focus; save(); return renderDrills(); }
    if (a === 'paste') return drPaste();
    if (a === 'sample') { delete S.drill.doc; DR.i = 0; DR.pass = null; DR._w = null; save(); return renderDrills(); }
    if (a === 'play') return drPlay();
    if (a === 'back') { DR.i -= 10; return drShow(); }
    if (a === 'fwd') { DR.i += 10; return drShow(); }
    if (a === 'restart') { DR.i = 0; return drShow(); }
    if (a === 'tgo') return drTimerGo();
    if (a === 'treset') { DR.routine = null; return drSetTimer(DR.timer.total); }
    if (a === 'routine') { if (DR.routine) { DR.routine = null; drSetTimer(DR.timer.total); return drBody(); } DR.routine = { step: 0 }; drPickDrill(DR_ROUTINE[0]); return drTimerGo(true); }
    if (a === 'tstart') return drTestStart();
    if (a === 'tstop') return drTestStop();
    if (a === 'tall') return drTestPick(drPassage().length);
    if (a === 'tcancel') { DR.test = null; return drBody(); }
    if (a === 'tnew') { DR.pass = null; return drBody(); }
    if (a === 'tclear') { if (confirm('Clear your WPM test history?')) { drS().tests = []; save(); drBody(); } return; }
  });
  v.addEventListener('input', e => { if (e.target.id === 'drWpm') { drS().wpm = +e.target.value; $('#drWpmV').textContent = e.target.value; drShow(); } });
  v.addEventListener('change', e => { if (e.target.id === 'drWpm') save(); if (e.target.id === 'drFile') drLoadFile(e.target.files[0]); });
  v.addEventListener('submit', e => {
    if (e.target.id !== 'drCustom') return; e.preventDefault();
    const s = $('input', e.target).value.trim(), m = s.match(/^(\d+)(?::(\d{1,2}))?$/); if (!m) return toast('Type minutes, or m:ss');
    drSetTimer(m[2] !== undefined ? +m[1] * 60 + +m[2] : +m[1] * 60); drBody();
  });
  // drag a file onto the page
  v.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  v.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) { e.preventDefault(); drLoadFile(f); } });
  document.addEventListener('keydown', e => {
    if (ui.view !== 'drills' || e.metaKey || e.ctrlKey || e.altKey || drawer.classList.contains('on')) return;
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (e.key === 'Escape') { const d = drS(); if (d.focus) { d.focus = false; save(); renderDrills(); } return; }
    if (e.key === ' ') {
      e.preventDefault();
      if (DR.tab === 'speed') return drPlay();
      if (DR.tab === 'timer' || DR.tab === 'drills') return drTimerGo();
      if (DR.tab === 'test') return DR.test && !DR.test.end ? drTestStop() : !DR.test ? drTestStart() : null;
    }
    if (DR.tab === 'speed') {
      if (e.key === 'ArrowLeft') { e.preventDefault(); DR.i -= 10; drShow(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); DR.i += 10; drShow(); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const d = drS(); d.wpm = Math.max(100, Math.min(900, d.wpm + (e.key === 'ArrowUp' ? 10 : -10))); const r = $('#drWpm'); if (r) { r.value = d.wpm; $('#drWpmV').textContent = d.wpm; } drShow(); }
    }
  }, true);
})();
