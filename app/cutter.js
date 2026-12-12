/* ---------------- Cut: make a card from an article, with no AI ---------------- */
// Paste a link (or open a PDF, Word or text file, or paste the text). Podium pulls out the article and the cite
// details, and you cut it the way you would in Verbatim: select words, then underline, emphasize or highlight them.
// What you don't underline shrinks, as on a real card. Then copy it, send it to CardMirror or save it in a Word file.
// It lives in Debate prep's Cut a card tab (see renderPrep in app.js).
const cutHere = () => ui.view === 'prep' && ui.prepTab === 'cutting' && !!$('#cutRoot');
const cu = ui.cut = ui.cut || { busy: false, files: null, hist: [], details: false };
// A paragraph's marks are a string with one digit per character: the card flags (1 underline, 2 bold, 4 highlight).
const CUT_KEYS = { F9: 'u', F10: 'e', F11: 'h', F12: 'x', u: 'u', e: 'e', h: 'h', x: 'x' };

function cutDraft() { return S.cut && S.cut.paras ? S.cut : null; }
const cutLast = n => String(n).replace(/\(.*?\)/g, '').replace(/,.*$/, '').trim().split(/\s+/).filter(w => !/^(jr\.?|sr\.?|ii|iii|iv|phd|md)$/i.test(w)).pop() || '';
function cutDate(d) {
  if (!d) return '';
  const t = new Date(/^\d{4}-\d\d-\d\d$/.test(d) ? d + 'T12:00:00' : d);
  return isNaN(t) ? String(d) : `${t.getMonth() + 1}-${t.getDate()}-${t.getFullYear()}`;
}
// "Smith 24", "Smith & Lee 24", "Smith et al. 24" and the rest of the cite, in brackets.
function cutCite(src) {
  const a = (src.authors || []).filter(Boolean), y = (() => { const t = cutDate(src.date).match(/(\d{4})$/); return t ? t[1].slice(2) : 'ND'; })();
  const who = a.length === 0 ? (src.site || 'Unknown') : a.length === 1 ? cutLast(a[0]) : a.length === 2 ? `${cutLast(a[0])} & ${cutLast(a[1])}` : `${cutLast(a[0])} et al.`;
  const parts = [a.join(', ') + (src.quals ? ', ' + src.quals : ''), src.title ? `“${src.title.replace(/[.,]$/, '')}”` : '', src.site, cutDate(src.date), src.url].filter(Boolean);
  const ini = ((S.settings || {}).cutInitials || '').trim();
  return { bold: `${who} ${y}`, rest: ` [${parts.join(', ')}]${ini ? ' ' + ini : ''}` };
}
function cutNew(src, paras, runs) {
  const old = cutDraft();
  S.cut = { tag: old ? old.tag : '', src: { authors: [], date: '', title: '', site: '', url: '', quals: '', ...src }, paras: paras.map((t, i) => ({ t, f: runs && runs[i] ? cutFlagsFromRuns(runs[i], t.length) : '0'.repeat(t.length) })) };
  S.cut.cite = cutCite(S.cut.src); cu.hist = []; save(); renderCut();
}
function cutFlagsFromRuns(runs, n) {
  let s = ''; for (const [f, t] of runs) s += String(f & 7).repeat(String(t).replace(/\s+/g, ' ').length);
  return (s + '0'.repeat(n)).slice(0, n); // the server tidied the spaces; close enough for marks you already made
}
// The draft as a card for cards.js, CardMirror and Word.
function cutCard() {
  const d = cutDraft(); if (!d) return null;
  const runs = [];
  d.paras.forEach((p, i) => {
    if (i) runs.push([0, '\n']);
    let k = 0; while (k < p.t.length) { let j = k; while (j < p.t.length && p.f[j] === p.f[k]) j++; runs.push([+p.f[k], p.t.slice(k, j)]); k = j; }
  });
  const c = d.cite || {}, cite = (c.bold || '') + (c.rest || '');
  return { tag: d.tag || '', cite, citeRuns: [[2, c.bold || ''], [0, c.rest || '']].filter(r => r[1]), runs };
}
const cutCls = f => (f & 1 ? (f & 2 ? 'cm-emph' : 'cm-u') : f & 2 ? 'cm-b' : 'cm-sm') + (f & 4 ? ' cm-hl' : '');
function cutParaHTML(p, i) {
  let h = '', k = 0;
  while (k < p.t.length) { let j = k; while (j < p.t.length && p.f[j] === p.f[k]) j++; h += `<span class="${cutCls(+p.f[k])}" data-o="${k}">${esc(p.t.slice(k, j))}</span>`; k = j; }
  return `<p class="cm-body" data-p="${i}"><button class="cutx" data-cx="${i}" title="Take out this paragraph" aria-label="Take out paragraph ${i + 1}" tabindex="-1">×</button>${h}</p>`;
}
function cutStats(d) {
  let read = 0, hl = 0;
  for (const p of d.paras) for (const w of p.t.matchAll(/\S+/g)) { const f = +p.f[w.index]; if (f & 4) hl++; if (f & 1) read++; }
  return hl ? `${hl} word${hl === 1 ? '' : 's'} highlighted · about ${Math.max(1, Math.round(hl / 4.5))} s to read at 270 wpm` : read ? `${read} word${read === 1 ? '' : 's'} underlined · highlight what you’ll read` : '';
}

function renderCut() {
  const v = $('#cutRoot'), d = cutDraft(); if (!v) return;
  v.innerHTML = `<div class="cutsrc">
      <input id="cutUrl" type="url" placeholder="Paste a link to an article or PDF" value="${esc(d ? d.src.url : '')}" autocomplete="off" spellcheck="false" aria-label="Link to an article">
      <button class="btn solid" data-cut="fetch" ${cu.busy ? 'disabled' : ''}>${cu.busy ? 'Getting it…' : 'Get article'}</button>
      <span class="lbl">or</span>
      <button class="btn" data-cut="open">Open a file</button>
      <button class="btn" data-cut="paste">Paste text</button>
      <input id="cutFileIn" type="file" accept=".pdf,.docx,.txt,.md,.html,.htm" hidden>
    </div>
    ${d ? cutEditor(d) : `<div class="empty cutempty">Get an article from a link, open a PDF or Word file, or paste text you copied.<br>
      Then select words in the card and press <kbd>F9</kbd> or <kbd>U</kbd> to underline, <kbd>F10</kbd> or <kbd>E</kbd> to emphasize,
      <kbd>F11</kbd> or <kbd>H</kbd> to highlight, and <kbd>F12</kbd> or <kbd>X</kbd> to clear, as in Verbatim.</div>`}`;
}
function cutEditor(d) {
  const s = d.src, c = d.cite || {};
  const lists = (S.fileLists || []).flatMap(l => l.parts.filter(p => !p.done).map(p => [`${l.id}:${p.id}`, `${l.name}: ${p.text}`]));
  return `<div class="cuttools" role="toolbar" aria-label="Cutting">
      <button class="btn" data-cut="u" title="Underline the selection (F9 or U)"><u>Underline</u> <kbd>F9</kbd></button>
      <button class="btn" data-cut="e" title="Emphasize the selection (F10 or E)"><b class="cutemph">Emphasis</b> <kbd>F10</kbd></button>
      <button class="btn" data-cut="h" title="Highlight the selection (F11 or H)"><span class="cuthl">Highlight</span> <kbd>F11</kbd></button>
      <button class="btn" data-cut="x" title="Clear the selection (F12 or X)">Clear <kbd>F12</kbd></button>
      <span class="sep"></span>
      <button class="btn" data-cut="undo" ${cu.hist.length ? '' : 'disabled'} title="Undo (Cmd/Ctrl+Z)">Undo</button>
      <button class="btn" data-cut="trim" title="Take out the paragraphs before your first mark and after your last">Trim</button>
      <span class="grow"></span>
      <span class="lbl" id="cutStat">${cutStats(d)}</span>
      <button class="link" data-cut="discard">Start over</button>
    </div>
    <div class="cutfields">
      <input id="cutTag" class="cuttag" placeholder="Tag: what the card proves" value="${esc(d.tag || '')}" aria-label="Tag">
      <div class="cutcite"><input id="cutCB" value="${esc(c.bold || '')}" aria-label="Cite: author and year" title="Author and year (bold)">
        <input id="cutCR" value="${esc(c.rest || '')}" aria-label="Rest of the cite" title="The rest of the cite"></div>
      <button class="link" data-cut="details">${cu.details ? 'Hide cite details' : 'Cite details'}</button>
      ${cu.details ? `<div class="cutdet">
        <label>Authors (one per line)<textarea id="cdA" rows="2">${esc((s.authors || []).join('\n'))}</textarea></label>
        <label>Qualifications<input id="cdQ" value="${esc(s.quals || '')}" placeholder="Professor of economics at …"></label>
        <label>Date<input id="cdD" value="${esc(s.date || '')}"></label>
        <label>Title<input id="cdT" value="${esc(s.title || '')}"></label>
        <label>Site or journal<input id="cdS" value="${esc(s.site || '')}"></label>
        <label>Link<input id="cdU" value="${esc(s.url || '')}"></label>
        <label>Your initials<input id="cdI" value="${esc((S.settings || {}).cutInitials || '')}" placeholder="Added at the end of the cite"></label>
        <button class="btn" data-cut="recite">Rebuild the cite from these</button></div>` : ''}
    </div>
    <div class="cmcard cutcard" id="cutBox" aria-label="The card. Select words, then underline, emphasize or highlight them.">
      <h4 class="cm-tag">${esc(d.tag || 'Tag')}</h4>
      <p class="cm-citep"><b class="cm-cite">${esc(c.bold || '')}</b><span class="cm-citerest">${esc(c.rest || '')}</span></p>
      ${d.paras.map(cutParaHTML).join('')}
    </div>
    <div class="cutout">
      <button class="btn solid" data-cut="copy">Copy card</button>
      <button class="btn" data-cut="cm">Send to CardMirror</button>
      <span class="sep"></span>
      <input id="cutFile" list="cutFileList" placeholder="Word file to save it in (pick one, or type a new name)" value="${esc(cu.file || '')}" aria-label="Word file to save the card in" autocomplete="off" spellcheck="false">
      <datalist id="cutFileList">${(cu.files ? cu.files.files : []).map(f => `<option value="${esc(f)}">`).join('')}</datalist>
      <select id="cutFolder" aria-label="Folder for a new file" ${cu.files && cu.files.folders.length && cu.file && !cu.files.files.includes(cu.file) ? '' : 'hidden'}>${(cu.files ? cu.files.folders : []).map(f => `<option value="${esc(f)}" ${f === cu.folder ? 'selected' : ''}>in ${esc(f.split(/[\\/]/).slice(-2).join('/'))}</option>`).join('')}</select>
      <button class="btn" data-cut="save">Save to file</button>
      ${lists.length ? `<select id="cutPart" aria-label="Check off a part of a file checklist"><option value="">Check off a part (optional)</option>${lists.map(([k, n]) => `<option value="${k}" ${k === cu.part ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
    </div>
    ${cu.files && !cu.files.folders.length ? '<p class="note">To save cards into Word files, add your folders on the Files page first.</p>' : ''}`;
}
function cutRepaint() { // just the card and the stats, so the page doesn't jump
  const d = cutDraft(), box = $('#cutBox'); if (!d || !box) return renderCut();
  $$('[data-p]', box).forEach(x => x.remove());
  box.insertAdjacentHTML('beforeend', d.paras.map(cutParaHTML).join(''));
  const st = $('#cutStat'); if (st) st.textContent = cutStats(d);
  const u = $('[data-cut="undo"]'); if (u) u.disabled = !cu.hist.length;
}

// Where in the text a point of the selection is: [paragraph, offset].
function cutPos(node, off) {
  const el = node.nodeType === 3 ? node.parentElement : node, p = el.closest && el.closest('[data-p]');
  if (!p) return null;
  if (node.nodeType === 3) { const sp = el.closest('[data-o]'); return [+p.dataset.p, sp ? +sp.dataset.o + off : 0]; }
  if (el === p) { const kids = [...p.childNodes].slice(off).map(k => k.dataset && k.dataset.o).filter(x => x !== undefined); const d = cutDraft(); return [+p.dataset.p, kids.length ? +kids[0] : d.paras[+p.dataset.p].t.length]; }
  const sp = el.closest('[data-o]'); return [+p.dataset.p, sp ? +sp.dataset.o + (off ? sp.textContent.length : 0) : 0];
}
function cutMark(op) {
  const d = cutDraft(), sel = getSelection(), box = $('#cutBox');
  if (!d || !sel.rangeCount || sel.isCollapsed || !box) return toast('Select words in the card first');
  const r = sel.getRangeAt(0);
  if (!box.contains(r.commonAncestorContainer)) return toast('Select words in the card first');
  let a = cutPos(r.startContainer, r.startOffset), b = cutPos(r.endContainer, r.endOffset);
  const ps = $$('[data-p]', box);
  if (!a) a = [ps.length && r.intersectsNode(ps[0]) ? 0 : d.paras.length, 0];
  if (!b) b = [d.paras.length - 1, d.paras[d.paras.length - 1].t.length];
  if (a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1])) return toast('Select words in the card first');
  // whole words, as Word does when you drag across them
  const ta = d.paras[a[0]].t, tb = d.paras[b[0]].t;
  while (a[1] > 0 && /\S/.test(ta[a[1] - 1]) && /\S/.test(ta[a[1]] || ' ')) a[1]--;
  while (b[1] < tb.length && /\S/.test(tb[b[1]]) && /\S/.test(tb[b[1] - 1] || ' ')) b[1]++;
  const spans = []; for (let i = a[0]; i <= b[0]; i++) spans.push([i, i === a[0] ? a[1] : 0, i === b[0] ? b[1] : d.paras[i].t.length]);
  const chars = spans.flatMap(([i, s, e]) => [...d.paras[i].f.slice(s, e)].map((f, k) => [+f, d.paras[i].t[s + k]])).filter(([, ch]) => /\S/.test(ch)).map(([f]) => f);
  const all = test => chars.length && chars.every(test);
  const fn = op === 'x' ? () => 0
    : op === 'u' ? (all(f => f & 1 && !(f & 2)) ? f => f & 4 : f => (f | 1) & ~2)
    : op === 'e' ? (all(f => (f & 3) === 3) ? f => f & ~2 : f => f | 3)
    : (all(f => f & 4) ? f => f & ~4 : f => f | 5); // highlighting underlines too, as cut cards are
  cu.hist.push(JSON.stringify(d.paras)); if (cu.hist.length > 60) cu.hist.shift();
  for (const [i, s, e] of spans) { const p = d.paras[i]; p.f = p.f.slice(0, s) + [...p.f.slice(s, e)].map(f => String(fn(+f))).join('') + p.f.slice(e); }
  save(); sel.removeAllRanges(); cutRepaint();
}
function cutUndo() { const d = cutDraft(); if (!d || !cu.hist.length) return; d.paras = JSON.parse(cu.hist.pop()); save(); cutRepaint(); }
function cutTrim() {
  const d = cutDraft(); if (!d) return;
  const marked = p => /[1-7]/.test(p.f), first = d.paras.findIndex(marked);
  if (first < 0) return toast('Underline what you’ll read first, then Trim takes out the rest');
  let last = d.paras.length - 1; while (!marked(d.paras[last])) last--;
  cu.hist.push(JSON.stringify(d.paras)); d.paras = d.paras.slice(first, last + 1); save(); cutRepaint();
  toast('Took out the paragraphs before and after what you marked');
}
async function cutFiles() { try { cu.files = await api('GET', './api/cut/files'); if (!cu.folder) cu.folder = cu.files.folders[0]; } catch { cu.files = { folders: [], files: [] }; } if (cutHere() && cutDraft()) { const keep = cutKeep(); renderCut(); cutRestore(keep); } }
const cutKeep = () => ({ y: $('#v-prep').scrollTop, a: document.activeElement && document.activeElement.id });
const cutRestore = k => { $('#v-prep').scrollTop = k.y; if (k.a && $('#' + k.a)) $('#' + k.a).focus(); };

async function cutFetch() {
  const url = $('#cutUrl').value.trim(); if (!url) return $('#cutUrl').focus();
  const d = cutDraft();
  if (d && d.paras.some(p => /[1-7]/.test(p.f)) && !confirm('Start a new card from this link? The card you’re cutting will be replaced.')) return;
  cu.busy = true; renderCut();
  let r; try { r = await api('POST', './api/cut/fetch', { url }); } catch { r = { error: 'Couldn’t reach Podium’s server.' }; }
  cu.busy = false;
  if (r.paras && r.paras.length) { cutNew(r, r.paras); if (r.error) toast(r.error, 6000); else toast(`Got ${r.paras.length} paragraphs${r.authors && r.authors.length ? '' : '. No author found: add one in Cite details'}`, 4000); }
  else { renderCut(); $('#cutUrl').value = url; toast(r.error || 'Couldn’t find the article’s text', 7000); }
}
function cutOpenFile(file) {
  if (!file) return;
  if (file.size > 18e6) return toast('That file is too big (18 MB at most)');
  const fr = new FileReader();
  fr.onload = async () => {
    const data = String(fr.result).split(',')[1] || '';
    cu.busy = true; renderCut();
    let r; try { r = await api('POST', './api/cut/file', { name: file.name, data }); } catch { r = { error: 'Couldn’t read that file.' }; }
    cu.busy = false;
    if (r.paras && r.paras.length) { cutNew({ title: r.title || '', authors: r.authors || [], date: r.date || '', site: r.site || '', url: r.url || '' }, r.paras, r.runs); toast(`Opened ${file.name}`); }
    else { renderCut(); toast(r.error || 'No text in that file', 7000); }
  };
  fr.readAsDataURL(file);
}
function cutPaste() {
  openDrawer(`<div class="lbl">Cut a card</div><h2>Paste the article</h2>
    <p class="note">Copy the article’s text from your browser or a PDF and paste it here. Blank lines split paragraphs.</p>
    <label><span class="lbl">Article text</span><textarea id="cutPasteT" rows="16" placeholder="Paste here"></textarea></label>
    <label><span class="lbl">Link (for the cite)</span><input id="cutPasteU" placeholder="https://…"></label>
    <div class="actions"><button class="btn solid" id="cutPasteGo">Use this text</button></div>`, 'cut');
  setTimeout(() => $('#cutPasteT').focus());
  $('#cutPasteGo').onclick = () => {
    const t = $('#cutPasteT').value.replace(/\r/g, '');
    let paras = t.split(/\n\s*\n/).map(p => p.replace(/-\n(?=[a-z])/g, '').replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    if (paras.length === 1 && t.split('\n').filter(x => x.trim()).length > 3) paras = t.split('\n').map(x => x.trim()).filter(Boolean);
    if (!paras.length) return toast('Paste some text first');
    const u = $('#cutPasteU').value.trim(); let site = ''; try { site = u ? new URL(u).hostname.replace(/^www\./, '') : ''; } catch { }
    closeDrawer(); cutNew({ url: u, site }, paras);
  };
}
function cutCheckOff(fileName) {
  const k = ($('#cutPart') || {}).value; if (!k) return '';
  const [lid, pid] = k.split(':'), l = (S.fileLists || []).find(x => x.id === lid), p = l && l.parts.find(x => x.id === pid);
  if (!p) return '';
  p.done = true; p.doneAt = Date.now(); if (fileName && !p.note) p.note = fileName; cu.part = ''; save();
  return ` Checked off ${p.text} in ${l.name}.`;
}
async function cutSaveFile() {
  const card = cutCard(); if (!card.tag.trim()) { toast('Write a tag first'); return $('#cutTag').focus(); }
  let f = ($('#cutFile').value || '').trim(); if (!f) { toast('Pick a Word file, or type a name for a new one'); return $('#cutFile').focus(); }
  if (!cu.files || !cu.files.files.includes(f)) {
    const dir = ($('#cutFolder') || {}).value; if (!dir) return toast('Add your folders on the Files page first');
    if (!/[\\/]/.test(f)) f = dir + (dir.includes('\\') ? '\\' : '/') + f.replace(/[\\/:*?"<>|]/g, '-');
    if (!/\.docx$/i.test(f)) f += '.docx';
  }
  const r = await api('POST', './api/cut/save', { card, file: f, block: f.split(/[\\/]/).pop().replace(/\.docx$/i, '') }).catch(() => ({ error: 'Couldn’t reach Podium’s server.' }));
  if (r.error) return toast(r.error, 6000);
  cu.file = r.file; const name = r.file.split(/[\\/]/).pop();
  toast((r.created ? `Made ${name} with your card.` : `Added the card to the end of ${name}.`) + cutCheckOff(name), 5000);
  cutFiles();
}
async function cutSendCM() {
  const card = cutCard(); if (!card.tag.trim()) { toast('Write a tag first'); return $('#cutTag').focus(); }
  const r = await api('POST', './api/cut/cardmirror', { card }).catch(() => ({ ok: false, error: 'not-running' }));
  const why = { 'not-running': 'Open CardMirror first.', 'no-speech': 'Open or make a speech doc in CardMirror first.', 'old-cardmirror': 'Update CardMirror to send whole cards (or use Copy card and paste).' };
  if (r.ok) toast(r.pending ? 'Allow Podium in CardMirror, then send again.' : `Sent to ${r.title || 'your speech doc'}.` + cutCheckOff(''), 4000);
  else toast(why[r.error] || 'CardMirror didn’t take it: ' + (r.error || 'unknown error'), 6000);
}

document.addEventListener('click', e => {
  if (!cutHere()) return;
  const x = e.target.closest('[data-cx]');
  if (x) { const d = cutDraft(); cu.hist.push(JSON.stringify(d.paras)); d.paras.splice(+x.dataset.cx, 1); save(); return cutRepaint(); }
  const t = e.target.closest('[data-cut]'); if (!t) return;
  const a = t.dataset.cut;
  if (a === 'fetch') return cutFetch();
  if (a === 'open') return $('#cutFileIn').click();
  if (a === 'paste') return cutPaste();
  if ('uehx'.includes(a) && a.length === 1) return cutMark(a);
  if (a === 'undo') return cutUndo();
  if (a === 'trim') return cutTrim();
  if (a === 'discard') { if (confirm('Throw away this card and start over?')) { S.cut = null; cu.hist = []; save(); renderCut(); } return; }
  if (a === 'details') { cu.details = !cu.details; return renderCut(); }
  if (a === 'recite') {
    const d = cutDraft();
    Object.assign(d.src, { authors: $('#cdA').value.split('\n').map(s => s.trim()).filter(Boolean), quals: $('#cdQ').value.trim(), date: $('#cdD').value.trim(), title: $('#cdT').value.trim(), site: $('#cdS').value.trim(), url: $('#cdU').value.trim() });
    S.settings = S.settings || {}; S.settings.cutInitials = $('#cdI').value.trim();
    d.cite = cutCite(d.src); save(); return renderCut();
  }
  if (a === 'copy') { const c = cutCard(); if (!c.tag.trim()) toast('Tip: write a tag first'); return copyCard(c).then(ok => ok && toast('Copied. Paste it into Word or CardMirror.')); }
  if (a === 'cm') return cutSendCM();
  if (a === 'save') return cutSaveFile();
});
// keep mouse-down on the toolbar from dropping the selection in the card
document.addEventListener('mousedown', e => { if (cutHere() && e.target.closest('.cuttools [data-cut]')) e.preventDefault(); });
document.addEventListener('input', e => {
  if (!cutHere()) return; const d = cutDraft(); if (!d) return;
  if (e.target.id === 'cutTag') { d.tag = e.target.value; $('#cutBox .cm-tag').textContent = d.tag || 'Tag'; save(); }
  if (e.target.id === 'cutCB' || e.target.id === 'cutCR') { d.cite = { bold: $('#cutCB').value, rest: $('#cutCR').value }; $('#cutBox .cm-cite').textContent = d.cite.bold; $('#cutBox .cm-citerest').textContent = d.cite.rest; save(); }
  if (e.target.id === 'cutFile') { cu.file = e.target.value; const fo = $('#cutFolder'); if (fo) fo.hidden = !(cu.files && cu.files.folders.length && cu.file && !cu.files.files.includes(cu.file.trim())); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'cutFileIn') { cutOpenFile(e.target.files[0]); e.target.value = ''; }
  if (e.target.id === 'cutFolder') cu.folder = e.target.value;
  if (e.target.id === 'cutPart') cu.part = e.target.value;
});
document.addEventListener('keydown', e => {
  if (!cutHere() || drawer.classList.contains('on')) return;
  if (e.key === 'Enter' && e.target.id === 'cutUrl') { e.preventDefault(); return cutFetch(); }
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input,textarea')) { e.preventDefault(); e.stopImmediatePropagation(); return cutUndo(); }
  const op = CUT_KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (!op || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key.length === 1 && e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (!cutDraft()) return;
  e.preventDefault(); e.stopImmediatePropagation(); cutMark(op);
}, true);

