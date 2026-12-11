/* ---------------- Files: search your own folders for files and cards ---------------- */
// Add folders (Dropbox, a team drive, a backfile folder). Podium reads the Word files, PDFs and text in them
// and lists every card (tag, cite, text) so you can find a file or a card by name or by what it says.
VIEWS.push('files');
const FPOS = [['', 'All'], ['aff', 'Aff'], ['da', 'DA'], ['cp', 'CP'], ['k', 'K'], ['t', 'T'], ['theory', 'Theory'], ['case', 'Case neg'], ['impact', 'Impact turns'], ['other', 'Other']];
const fposName = k => (FPOS.find(p => p[0] === k) || [k, k])[1];
const fs_ = ui.files = ui.files || { q: '', pos: '', kind: 'all', folder: '', res: null, open: {}, stat: null, timer: null };

function fago(t) {
  if (!t) return 'never';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
}
const fshort = f => { const p = f.replace(/\\/g, '/').split('/'); return p.length > 3 ? '…/' + p.slice(-3, -1).join('/') : p.slice(0, -1).join('/'); };
// Highlight the search words in already-escaped text.
function fmark(html) {
  const terms = (fs_.q.toLowerCase().match(/"[^"]+"|\S+/g) || []).map(w => w.replace(/^"|"$/g, '')).filter(w => w.length > 1);
  if (!terms.length) return html;
  const re = new RegExp('(' + terms.map(t => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  return html.split(/(<[^>]+>)/).map(s => s.startsWith('<') ? s : s.replace(re, '<b class="hit">$1</b>')).join('');
}
// Card text: \u0001…\u0002 marks what's highlighted in the Word file.
const fcardHTML = t => esc(t || '').replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>').replace(/\n/g, '<br>');
// House format from the Word file's runs ([flags, text]; flags 1 underlined, 2 bold, 4 highlighted):
// unread text small, underlined text full size, emphasis bold, highlights yellow. Paragraphs as in the file.
function runsHTML(runs, copy) {
  const paras = [[]];
  for (const [f, t] of runs || []) {
    const parts = String(t).split('\n');
    parts.forEach((p, i) => { if (i) paras.push([]); if (p) paras[paras.length - 1].push([f, p]); });
  }
  const span = ([f, t]) => {
    const x = esc(t);
    if (copy) {
      let st = f & 1 ? 'text-decoration:underline;font-size:11pt;' : 'font-size:8pt;';
      if (f & 2) st += 'font-weight:bold;'; if (f & 4) st += 'background:yellow;';
      return `<span style="${st}">${x}</span>`;
    }
    return f ? `<span class="${f & 1 ? 'u' : 'nu'}${f & 2 ? ' b' : ''}${f & 4 ? ' hl' : ''}">${x}</span>` : `<span class="sm">${x}</span>`;
  };
  return paras.filter(p => p.length).map(p => copy ? `<p style="margin:0">${p.map(span).join('')}</p>` : `<p>${p.map(span).join('')}</p>`).join('');
}
// The cite: what's bold in the file (author and date) big and bold, the rest small.
function citeHTML(card, copy) {
  if (!card.citeRuns || !card.citeRuns.length) return esc(card.cite || '');
  return card.citeRuns.map(([f, t]) => f & 2 ? (copy ? `<b style="font-size:13pt">${esc(t)}</b>` : `<b>${esc(t)}</b>`) : (copy ? `<span style="font-size:8pt">${esc(t)}</span>` : `<span class="sm">${esc(t)}</span>`)).join('');
}

function renderFiles() {
  const v = $('#v-files'), st = fs_.stat;
  const folders = st ? st.folders : [];
  v.innerHTML = `<header class="vh"><div><div class="lbl">Search your folders</div><h1>Files</h1></div></header>
    <div class="fsbar">
      <input id="fsQ" class="fsq" type="search" placeholder="Search file names, tags, cites and card text" value="${esc(fs_.q)}" autocomplete="off" spellcheck="false" aria-label="Search files and cards">
      ${seg('fskind', [['all', 'All'], ['cards', 'Cards'], ['files', 'Files']], fs_.kind)}
    </div>
    <div class="fspos" role="group" aria-label="Filter by position">${FPOS.map(([k, n]) => `<button class="chip ${fs_.pos === k ? 'on' : ''}" data-fpos="${k}">${n}</button>`).join('')}</div>
    <div class="fsstat lbl">${!st ? 'Loading…' : st.scan && st.scan.running ? `Reading files… ${st.scan.done} of ${st.scan.total || '?'}`
      : `${st.files} file${st.files === 1 ? '' : 's'} · ${st.cards} card${st.cards === 1 ? '' : 's'} in ${folders.length} folder${folders.length === 1 ? '' : 's'} · updated ${fago(st.at)}`}
      ${fs_.folder ? `<span class="fsin">in ${esc(fs_.folder.split(/[\\/]/).pop())} <button class="link" data-fclear>show all</button></span>` : ''}
      <span class="grow"></span>
      <button class="link" data-fscan ${st && st.scan && st.scan.running ? 'disabled' : ''}>Rescan</button>
      <button class="link" data-ffolders>Folders (${folders.length})</button></div>
    <div id="fsRes" class="fsres"></div>`;
  paintFiles();
}

function paintFiles() {
  const el = $('#fsRes'); if (!el) return;
  const st = fs_.stat, r = fs_.res;
  if (st && !st.folders.length) {
    el.innerHTML = `<div class="fsempty"><p>Add the folders you keep files in: your Dropbox, a team folder or backfiles. Podium reads the Word files, PDFs and text files in them, so you can find any file or card by name or by what it says. Nothing leaves your computer.</p>
      <div class="actions"><button class="btn solid" data-fpick>Choose a folder…</button><button class="btn" data-ffolders>Type a path</button></div></div>`;
    return;
  }
  if (!fs_.q.trim() && !fs_.pos) { el.innerHTML = `<div class="empty">Type a word, a tag, an author or a file name. Put a phrase in "quotes". Pick a position to see only those files and cards.</div>`; return; }
  if (!r) { el.innerHTML = '<div class="empty">Searching…</div>'; return; }
  if (!r.results.length) { el.innerHTML = `<div class="empty">Nothing found${st && st.scan && st.scan.running ? ' yet. Still reading files.' : '. Try fewer words, or Rescan if you added files.'}</div>`; return; }
  el.innerHTML = `<div class="lbl rescount">${r.total > r.results.length ? `Top ${r.results.length} of ${r.total}` : r.total} result${r.total === 1 ? '' : 's'}</div>` + r.results.map((x, i) => x.type === 'card' ? fcardRow(x, i) : ffileRow(x, i)).join('');
}
function fcardRow(c, i) {
  const key = c.file + '#' + c.ci, open = fs_.open[key];
  const crumbs = [c.name.replace(/\.\w+$/, ''), c.pocket, c.hat, c.block].filter(Boolean).map(esc).join(' › ');
  const cite = esc(c.cite || ''), au = c.author ? esc(c.author) : '';
  return `<div class="fsr card ${open ? 'open' : ''}" data-fi="${i}">
    <div class="fshead" role="button" tabindex="0" data-fopen="${i}" aria-expanded="${!!open}">
      <span class="tag pos">${esc(fposName(c.pos))}</span>
      <div class="fsmain"><div class="ctag">${fmark(esc(c.tag || '(no tag)'))}</div>
      ${cite && !(open && open.citeRuns && open.citeRuns.length) ? `<div class="ccite">${fmark(au && cite.startsWith(au) ? '<b>' + au + '</b>' + cite.slice(au.length) : cite)}</div>` : ''}
      <div class="fscrumb">${crumbs}</div>
      ${!open && c.snippet ? `<div class="fssnip">${fmark(esc(c.snippet))}</div>` : ''}</div>
    </div>
    ${open ? `<div class="fsbody">${open === 1 ? 'Loading…' : open.error ? esc(open.error) : (open.runs && open.runs.length ? `<div class="fscard"><div class="fscite">${citeHTML(open)}</div><div class="fstext house">${runsHTML(open.runs)}</div></div>` : `<div class="fstext">${fcardHTML(open.text)}</div>`)}
      <div class="actions"><button class="btn solid" data-fcopy="${i}">Copy card</button><button class="btn" data-fofile="${i}">Open file</button><button class="btn" data-freveal="${i}">Show in folder</button></div></div>` : ''}
  </div>`;
}
function ffileRow(f, i) {
  const d = new Date(f.mtime);
  return `<div class="fsr file" data-fi="${i}">
    <span class="tag pos">${esc(fposName(f.pos))}</span>
    <div class="fsmain"><div class="ctag">${ic('doc')}${fmark(esc(f.name))}</div>
    <div class="fscrumb">${esc(fshort(f.file))} · ${f.cards ? f.cards + ' card' + (f.cards === 1 ? '' : 's') + ' · ' : ''}${d.toLocaleDateString()}</div>
    ${f.snippet ? `<div class="fssnip">${fmark(esc(f.snippet))}</div>` : ''}
    <div class="actions"><button class="btn" data-fofile="${i}">Open</button><button class="btn" data-freveal="${i}">Show in folder</button>${f.cards ? `<button class="btn" data-fin="${i}">Its cards</button>` : ''}</div></div>
  </div>`;
}

async function fstat(maybeScan) {
  try { fs_.stat = await api('GET', '/api/search/status'); } catch { return; }
  const st = fs_.stat;
  if (maybeScan && st.folders.length && !st.scan.running && (!st.at || Date.now() - st.at > 10 * 60000)) return fscan();
  if (ui.view === 'files') { const s = $('#v-files .fsstat'); s ? renderFilesKeep() : 0; }
  if (st.scan.running) { clearTimeout(fs_.poll); fs_.poll = setTimeout(() => fstat(), 900); }
  else if (fs_.wasScanning) { fs_.wasScanning = false; fsearch(); }
}
// Re-render without losing the search box's focus and cursor.
function renderFilesKeep() {
  const q = $('#fsQ'), had = q && document.activeElement === q, pos = had ? q.selectionStart : 0;
  renderFiles();
  if (had) { const n = $('#fsQ'); n.focus(); n.setSelectionRange(pos, pos); }
}
async function fscan() {
  fs_.wasScanning = true;
  try { await api('POST', '/api/search/scan'); } catch (e) { toast(e.message); }
  fstat();
}
async function fsearch() {
  if (!fs_.q.trim() && !fs_.pos) { fs_.res = null; return paintFiles(); }
  const n = ++fs_.n || (fs_.n = 1);
  const qs = new URLSearchParams({ q: fs_.q, pos: fs_.pos, kind: fs_.kind, folder: fs_.folder });
  try { const r = await api('GET', '/api/search?' + qs); if (n !== fs_.n) return; fs_.res = r; fs_.open = {}; }
  catch (e) { fs_.res = { results: [], total: 0 }; toast(e.message); }
  paintFiles();
}

async function fsetFolders(list) {
  S.settings.searchFolders = list; save(); await settle();
  fs_.res = null; await fscan(); renderFolders();
}
function renderFolders() {
  const list = (S.settings.searchFolders || []);
  openDrawer(`<div class="lbl">Files</div><h2>Folders to search</h2>
    <p class="note">Podium reads Word files (.docx), PDFs, and text files in these folders and every folder inside them. The index stays on this computer.</p>
    <div class="fsfold">${list.length ? list.map((f, i) => `<div class="fsf"><span title="${esc(f)}">&lrm;${esc(f)}&lrm;</span><button class="iconbtn" data-funfold="${i}" aria-label="Stop searching ${esc(f)}" title="Remove">×</button></div>`).join('') : '<p class="note">No folders yet.</p>'}</div>
    <div class="actions"><button class="btn solid" data-fpick>Choose a folder…</button></div>
    <label class="lbl" for="fsPath">Or type a folder’s path</label>
    <div class="fsadd"><input id="fsPath" placeholder="~/Dropbox/Debate" spellcheck="false"><button class="btn" data-faddpath>Add</button></div>
    <div id="fsSug"></div>`, 'files');
  api('GET', '/api/search/suggest').then(r => {
    const sug = r.folders.filter(f => !list.includes(f)); const el = $('#fsSug'); if (!el || !sug.length) return;
    el.innerHTML = `<div class="lbl">Suggestions</div>` + sug.map(f => `<button class="link fsug" data-faddsug="${esc(f)}">+ ${esc(f)}</button>`).join('');
  }).catch(() => { });
}
function faddFolder(p) {
  p = String(p || '').trim().replace(/[\/\\]+$/, ''); if (!p) return;
  const list = S.settings.searchFolders || [];
  if (list.includes(p)) return toast('Already in the list');
  fsetFolders([...list, p]);
}
async function fpick() {
  toast('Choose a folder in the window that opened', 6000);
  try { const r = await api('POST', '/api/search/pick'); if (r.path) faddFolder(r.path); } catch (e) { toast(e.message); }
}

async function fcopy(c, card) {
  const au = c.author || '', cite = card.cite || '';
  const html = card.runs && card.runs.length
    ? `<h4 style="font-size:13pt;font-weight:bold;margin:0">${esc(card.tag || '')}</h4><p style="margin:0">${citeHTML(card, true)}</p>${runsHTML(card.runs, true)}`
    : `<p><b>${esc(card.tag || '')}</b></p><p>${au && cite.startsWith(au) ? '<b>' + esc(au) + '</b>' + esc(cite.slice(au.length)) : esc(cite)}</p><p>${esc(card.text || '').replace(/\u0001/g, '<span style="background:yellow"><b><u>').replace(/\u0002/g, '</u></b></span>').replace(/\n/g, '</p><p>')}</p>`;
  const text = [card.tag, cite, (card.text || '').replace(/[\u0001\u0002]/g, '')].filter(Boolean).join('\n');
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
  } catch { try { await navigator.clipboard.writeText(text); } catch { return toast('Couldn’t copy'); } }
  toast('Card copied. Paste it into your speech doc.');
}

document.addEventListener('input', e => {
  if (e.target.id !== 'fsQ') return;
  fs_.q = e.target.value; clearTimeout(fs_.timer); fs_.timer = setTimeout(fsearch, 200);
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'fsPath' && e.key === 'Enter') { faddFolder(e.target.value); e.target.value = ''; }
  if (e.target.matches?.('[data-fopen]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-fpos],[data-fscan],[data-ffolders],[data-fpick],[data-funfold],[data-faddpath],[data-faddsug],[data-fopen],[data-fcopy],[data-fofile],[data-freveal],[data-fin],[data-fclear],[data-seg="fskind"] button');
  if (!t) return;
  const r = fs_.res, item = i => r && r.results[+i];
  if (t.closest('[data-seg="fskind"]')) { fs_.kind = t.dataset.v; return fsearch(); }
  if (t.dataset.fpos !== undefined) { fs_.pos = t.dataset.fpos; $$('#v-files [data-fpos]').forEach(b => b.classList.toggle('on', b === t)); return fsearch(); }
  if (t.dataset.fscan !== undefined) return fscan();
  if (t.dataset.ffolders !== undefined) return renderFolders();
  if (t.dataset.fpick !== undefined) return fpick();
  if (t.dataset.funfold !== undefined) return fsetFolders((S.settings.searchFolders || []).filter((_, i) => i !== +t.dataset.funfold));
  if (t.dataset.faddpath !== undefined) { const i = $('#fsPath'); faddFolder(i.value); return; }
  if (t.dataset.faddsug !== undefined) return faddFolder(t.dataset.faddsug);
  if (t.dataset.fclear !== undefined) { fs_.folder = ''; renderFiles(); return fsearch(); }
  if (t.dataset.fin !== undefined) { const f = item(t.dataset.fin); fs_.folder = f.file; fs_.kind = 'cards'; renderFiles(); return fsearch(); }
  if (t.dataset.fopen !== undefined) {
    const c = item(t.dataset.fopen), key = c.file + '#' + c.ci;
    if (fs_.open[key]) { delete fs_.open[key]; return paintFiles(); }
    fs_.open[key] = 1; paintFiles();
    try { fs_.open[key] = await api('GET', '/api/search/card?' + new URLSearchParams({ file: c.file, ci: c.ci })); }
    catch (err) { fs_.open[key] = { error: err.message }; }
    if (fs_.open[key]) paintFiles();
    return;
  }
  if (t.dataset.fcopy !== undefined) { const c = item(t.dataset.fcopy), card = fs_.open[c.file + '#' + c.ci]; if (card && card.text !== undefined) fcopy(c, card); return; }
  if (t.dataset.fofile !== undefined || t.dataset.freveal !== undefined) {
    const f = item(t.dataset.fofile ?? t.dataset.freveal);
    try { const res = await api('POST', '/api/search/open', { file: f.file, reveal: t.dataset.freveal !== undefined }); if (res.error) toast(res.error); } catch (err) { toast(err.message); }
  }
});

RENDERERS.files = () => { renderFiles(); fstat(true); };
