/* ================= Engine: chat with Claude and the debate-engine skill =================
   Runs Claude Code on this computer (see server.js). Chats are kept in S.engine; each keeps Claude Code's
   session id so a follow-up continues the same conversation. */
VIEWS.push('engine');
const EG = { status: null, run: null };
const eng = () => (S.engine = S.engine || { chats: [], cur: null });
const egChat = () => { const e = eng(); return e.chats.find(c => c.id === e.cur) || null; };
const EG_STARTERS = [
  ['Cut a card', 'Cut a card that says: '],
  ['2AC blocks', 'Build 2AC blocks against '],
  ['1NC shell', 'Build a 1NC shell for '],
  ['Theory', 'Write theory: '],
  ['Prep a team', 'Prep me against '],
  ['Explain', 'Explain how to answer '],
];

/* ---------- a small, safe Markdown renderer ---------- */
function egInline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
}
function egMd(src) {
  const lines = String(src || '').replace(/\r/g, '').split('\n'), out = [];
  let list = null, code = null, para = [];
  const flushPara = () => { if (para.length) { out.push('<p>' + para.map(egInline).join('<br>') + '</p>'); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.t}>` + list.items.map(i => '<li>' + egInline(i) + '</li>').join('') + `</${list.t}>`); list = null; } };
  for (const ln of lines) {
    if (code) { if (/^```/.test(ln)) { out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>'); code = null; } else code.push(ln); continue; }
    if (/^```/.test(ln)) { flushPara(); flushList(); code = []; continue; }
    let m;
    if ((m = ln.match(/^(#{1,4})\s+(.*)/))) { flushPara(); flushList(); out.push(`<h${Math.min(6, m[1].length + 2)}>${egInline(m[2])}</h${Math.min(6, m[1].length + 2)}>`); continue; }
    if ((m = ln.match(/^\s*[-*•]\s+(.*)/)) || (m = ln.match(/^\s*\d+[.)]\s+(.*)/))) {
      flushPara(); const t = /^\s*\d/.test(ln) ? 'ol' : 'ul';
      if (list && list.t !== t) flushList(); list = list || { t, items: [] }; list.items.push(m[1]); continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(ln)) { flushPara(); flushList(); out.push('<hr>'); continue; }
    if (/^>\s?/.test(ln)) { flushPara(); flushList(); out.push('<blockquote>' + egInline(ln.replace(/^>\s?/, '')) + '</blockquote>'); continue; }
    if (!ln.trim()) { flushPara(); flushList(); continue; }
    flushList(); para.push(ln);
  }
  if (code) out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
  flushPara(); flushList();
  return out.join('');
}

/* ---------- render ---------- */
const TOOL_WORDS = { WebSearch: 'Searching', WebFetch: 'Reading', Read: 'Reading', Write: 'Writing', Edit: 'Editing', Bash: 'Running', Skill: 'Using skill', Grep: 'Searching files', Glob: 'Looking for files', TodoWrite: 'Planning', Task: 'Working' };
function egMsgHtml(m, i) {
  if (m.role === 'user') return `<div class="egm user"><div class="egb">${egInline(m.text).replace(/\n/g, '<br>')}${(m.files || []).map(f => `<div class="egatt">${ic('plus')} ${esc(f)}</div>`).join('')}</div></div>`;
  const tools = (m.tools || []);
  return `<div class="egm bot" data-i="${i}">
    ${tools.length ? `<details class="egtools" ${m.live ? 'open' : ''}><summary>${m.live ? '<span class="egspin"></span>' : ''}${tools.length} ${tools.length === 1 ? 'step' : 'steps'}${m.live && tools.length ? ' · ' + esc(TOOL_WORDS[tools[tools.length - 1].name] || tools[tools.length - 1].name) : ''}</summary><ol>${tools.map(t => `<li><b>${esc(TOOL_WORDS[t.name] || t.name)}</b> ${esc(t.detail || '')}</li>`).join('')}</ol></details>` : ''}
    <div class="egtext">${egMd(m.text || '')}${m.live && !m.text ? '<p class="egwait"><span class="egspin"></span>Thinking…</p>' : ''}</div>
    ${m.error ? `<div class="egerr">${esc(m.error)}</div>` : ''}
    ${(m.out || []).length ? `<div class="egfiles">${m.out.map(f => `<div class="egfile"><span>${esc(f.name)}</span><button class="link" data-eo="${esc(f.name)}">Open</button><button class="link" data-er="${esc(f.name)}">Show in folder</button></div>`).join('')}</div>` : ''}
  </div>`;
}
// Setup steps, each ticked off as Podium finds it. `full` shows every step (the Setup guide).
function egSetupSteps(s) {
  const mac = s.platform === 'darwin', win = s.platform === 'win32';
  const term = win ? 'PowerShell' : 'Terminal';
  return [
    { done: s.claude, title: 'Install Claude Code', body: `Open ${term} and run:<pre><code>${win ? 'irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash'}</code></pre>${win ? '' : `If it then says <code>~/.local/bin is not in your PATH</code>, also run the line it shows:<pre><code>echo 'export PATH="$HOME/.local/bin:$PATH"' &gt;&gt; ~/.zshrc &amp;&amp; source ~/.zshrc</code></pre>`}` },
    { done: null, title: 'Sign in', body: `In ${term}, run <code>claude</code> and sign in with your Claude account (Pro or Max). The Engine uses that plan’s usage, with no extra cost. Type <code>/exit</code> to leave.` },
    { done: s.python, title: mac ? 'Install Apple’s Command Line Tools (Python and git)' : 'Install Python', body: mac ? `The Engine builds Word files with Python. In Terminal run:<pre><code>xcode-select --install</code></pre>A window opens (it can hide behind Terminal: press ⌘Tab). Click <b>Install</b>, then <b>Agree</b>; it takes a few minutes. If it says they’re already installed, you’re set.` : `The Engine builds Word files with Python. Install it from python.org (tick “Add python.exe to PATH”).` },
    { done: !!s.engine, title: 'Get the debate-engine plugin', body: `The debate-engine skill is private: ask the person who shared Podium with you to give your GitHub account access to the <b>Debate-Engine</b> repository. Then run <code>claude</code> and ask it:<pre><code>Clone parkerhuynh/Debate-Engine into ~/Documents/Debate-Engine</code></pre>Claude Code walks you through signing in to GitHub (it sets up an SSH key; you add it at github.com → Settings → SSH and GPG keys). Podium finds the plugin there by itself. Without the plugin the Engine still answers questions as plain Claude.` },
  ];
}
function egSetupHtml(s, full) {
  const steps = egSetupSteps(s);
  return `<ol class="egsteps">${steps.map(st => `<li class="${st.done ? 'ok' : ''}"><div class="egst"><span class="egchk" aria-hidden="true">${st.done ? '✓' : ''}</span><b>${st.title}</b>${st.done ? ' <span class="note">· done</span>' : ''}</div>${st.done && !full ? '' : `<div class="egsb">${st.body}</div>`}</li>`).join('')}</ol>`;
}
function egStatusHtml() {
  const s = EG.status;
  if (!s) return '<p class="note">Checking for Claude Code…</p>';
  if (s.claude && s.engine && s.python) return '';
  if (ui.egHideSetup && s.claude) return `<p class="note egwarn">Setup isn’t finished: ${!s.engine ? 'the debate-engine plugin isn’t found' : 'Python isn’t installed'}. <button class="link" data-ea="guide">Setup guide</button></p>`;
  return `<div class="egsetup"><div class="egsh"><h3>Set up the Engine (once per computer)</h3>${s.claude ? '<button class="link" data-ea="hidesetup">Hide</button>' : ''}</div>
    <p class="note">The Engine is Claude with the debate-engine skill: it cuts cards, builds blocks and files, writes theory and preps for teams. It runs Claude Code on this computer, so it needs a few things installed. Steps turn green as Podium finds them.</p>
    ${egSetupHtml(s)}
    <div class="actions"><button class="btn solid" data-ea="recheck">Check again</button></div></div>`;
}
function openEngineGuide() {
  const s = EG.status || {};
  openDrawer(`<div class="lbl">Engine</div><h2>Setup guide</h2>
    <p class="note">Everyone who uses the Engine sets it up once on their own computer.</p>${egSetupHtml(s, true)}
    <div><div class="lbl h">Good to know</div><ul class="note">
      <li>Files it makes go in <b>Documents/Podium Engine</b> (change it in Engine settings).</li>
      <li>It can search the web, read and write files in that folder, and run Python. Nothing else on your computer.</li>
      <li>If replies say Claude Code isn’t signed in, run <code>claude</code> in ${s.platform === 'win32' ? 'PowerShell' : 'Terminal'} and sign in again.</li></ul></div>
    <div class="actions"><button class="btn" data-ea="recheck">Check again</button></div>`, 'engineguide');
  drawer.onclick = e => { if (e.target.closest('[data-ea=recheck]')) { EG.status = null; closeDrawer(); egCheck(); } };
}
function renderEngine() {
  const el = $('#v-engine'), e = eng(), c = egChat(), busy = !!EG.run;
  if (!EG.status) egCheck();
  el.innerHTML = `<div class="eg">
    <aside class="eglist">
      <button class="btn solid" data-ea="new">${ic('plus')} New chat</button>
      <div class="egchats">${e.chats.map(x => `<button class="egc ${c && x.id === c.id ? 'on' : ''}" data-ec="${x.id}"><span>${esc(x.title || 'New chat')}</span><span class="egdel" data-ed="${x.id}" title="Delete chat" aria-label="Delete chat">×</span></button>`).join('') || '<p class="note">No chats yet.</p>'}</div>
      <button class="link" data-ea="folder">Open the Engine folder</button>
      <button class="link" data-ea="settings">Engine settings</button>
      <button class="link" data-ea="guide">Setup guide</button>
    </aside>
    <section class="egmain">
      <header class="vh"><div><div class="lbl">Debate engine</div><h1>${esc((c && c.title) || 'Engine')}</h1></div></header>
      ${egStatusHtml()}
      <div class="egmsgs" id="egMsgs" aria-live="polite">${c && c.msgs.length ? c.msgs.map(egMsgHtml).join('') : `<div class="egempty"><p>Ask the debate engine to cut cards, build blocks and files, write theory, prep for a team, or just ask a question.</p><div class="egstart">${EG_STARTERS.map(([n, t]) => `<button class="btn" data-es="${esc(t)}">${esc(n)}</button>`).join('')}</div></div>`}</div>
      <div class="egatts" id="egAtts">${(ui.egAtt || []).map((f, i) => `<span class="egatt">${esc(f.name)} <button class="link" data-ex="${i}" aria-label="Remove">×</button></span>`).join('')}</div>
      <form class="egform" id="egForm">
        <label class="sr" for="egIn">Message the engine</label>
        <textarea id="egIn" rows="2" placeholder="Cut a card that says…  (Enter to send, Shift+Enter for a new line)"></textarea>
        <div class="egbtns">
          <label class="btn" title="Attach an article, PDF or .docx">${ic('plus')} Attach<input type="file" id="egFile" multiple hidden></label>
          ${busy ? '<button type="button" class="btn solid" data-ea="stop">Stop</button>' : '<button class="btn solid" type="submit">Send</button>'}
        </div>
      </form>
    </section></div>`;
  const box = $('#egMsgs'); box.scrollTop = box.scrollHeight;
  const inp = $('#egIn');
  inp.value = ui.egDraft || ''; inp.addEventListener('input', () => { ui.egDraft = inp.value; });
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); $('#egForm').requestSubmit(); } });
  $('#egForm').addEventListener('submit', ev => { ev.preventDefault(); egSend(inp.value); });
  $('#egFile').addEventListener('change', ev => egAttach([...ev.target.files]));
  el.ondragover = ev => { ev.preventDefault(); };
  el.ondrop = ev => { ev.preventDefault(); egAttach([...ev.dataTransfer.files]); };
  el.onclick = egClick;
  if (!busy && !ui.drawer) inp.focus({ preventScroll: true });
}
RENDERERS.engine = renderEngine;
function egPaintLive() {
  // repaint only the reply being written, so scrolling and typing aren't disturbed
  if (ui.view !== 'engine') return;
  const c = egChat(), box = $('#egMsgs'); if (!c || !box) return;
  const i = c.msgs.length - 1, node = box.querySelector(`.egm.bot[data-i="${i}"]`);
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  if (node) node.outerHTML = egMsgHtml(c.msgs[i], i); else return renderEngine();
  if (atEnd) box.scrollTop = box.scrollHeight;
}

/* ---------- actions ---------- */
async function egCheck() {
  try { EG.status = await api('GET', '/api/engine/status'); } catch { EG.status = { claude: false }; }
  if (ui.view === 'engine') renderEngine();
}
async function egAttach(files) {
  ui.egAtt = ui.egAtt || [];
  for (const f of files) {
    if (f.size > 18e6) { toast(`${f.name} is too big (18 MB at most)`); continue; }
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(f); });
    try { const res = await api('POST', '/api/engine/upload', { name: f.name, data }); ui.egAtt.push({ name: f.name, rel: res.rel }); } catch { toast('Couldn’t attach ' + f.name); }
  }
  const draft = $('#egIn') && $('#egIn').value; renderEngine(); if (draft) $('#egIn').value = draft;
}
function egClick(ev) {
  const t = ev.target.closest('[data-ea],[data-ec],[data-ed],[data-es],[data-eo],[data-er],[data-ex]'); if (!t) return;
  const e = eng(), d = t.dataset;
  if (d.ed) { ev.stopPropagation(); if (!confirm('Delete this chat?')) return; e.chats = e.chats.filter(c => c.id !== d.ed); if (e.cur === d.ed) e.cur = null; save(); return renderEngine(); }
  if (d.ec) { if (EG.run) return toast('Wait for the reply to finish, or press Stop'); e.cur = d.ec; save(); return renderEngine(); }
  if (d.es != null) { const i = $('#egIn'); i.value = d.es; ui.egDraft = d.es; i.focus(); i.setSelectionRange(i.value.length, i.value.length); return; }
  if (d.eo) return api('POST', '/api/engine/open', { file: d.eo }).catch(() => toast('Couldn’t open that file'));
  if (d.er) return api('POST', '/api/engine/open', { file: d.er, reveal: true }).catch(() => toast('Couldn’t show that file'));
  if (d.ex != null) { ui.egAtt.splice(+d.ex, 1); return renderEngine(); }
  const a = d.ea;
  if (a === 'new') { if (EG.run) return toast('Wait for the reply to finish, or press Stop'); e.cur = null; ui.egDraft = ''; return renderEngine(); }
  if (a === 'stop') return EG.run && api('POST', '/api/engine/stop', { runId: EG.run.id }).catch(() => { });
  if (a === 'recheck') { EG.status = null; return renderEngine(); }
  if (a === 'folder') return api('POST', '/api/engine/open', {}).catch(() => toast('Couldn’t open the folder'));
  if (a === 'settings') return openEngineSettings();
  if (a === 'guide') return openEngineGuide();
  if (a === 'hidesetup') { ui.egHideSetup = true; return renderEngine(); }
}
async function egSend(text) {
  text = String(text || '').trim();
  const atts = ui.egAtt || [];
  if ((!text && !atts.length) || EG.run) return;
  if (EG.status && !EG.status.claude) return toast('Set up Claude Code first (steps above)');
  const e = eng(); let c = egChat();
  if (!c) { c = { id: uid(), title: text.slice(0, 60) || atts[0].name, created: Date.now(), session: null, msgs: [] }; e.chats.unshift(c); e.cur = c.id; }
  const prompt = text + (atts.length ? '\n\nAttached files (in this folder): ' + atts.map(a => a.rel).join(', ') : '');
  c.msgs.push({ role: 'user', text, files: atts.map(a => a.name) });
  const bot = { role: 'bot', text: '', tools: [], live: true };
  c.msgs.push(bot); ui.egAtt = []; ui.egDraft = '';
  EG.run = { id: uid(), chat: c.id };
  save(); renderEngine();
  let paintT = null; const paint = () => { if (!paintT) paintT = setTimeout(() => { paintT = null; egPaintLive(); }, 60); };
  try {
    const r = await fetch('/api/engine/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: prompt, session: c.session, runId: EG.run.id, model: S.settings.engineModel || '' }) });
    if (!r.ok || !r.body) throw new Error('Podium couldn’t start the engine');
    const rd = r.body.getReader(), td = new TextDecoder(); let buf = '', newBlock = false;
    for (;;) {
      const { value, done } = await rd.read(); if (done) break;
      buf += td.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue;
        let ev; try { ev = JSON.parse(line); } catch { continue; }
        if (ev.error === 'no-claude') { bot.error = 'Claude Code isn’t installed on this computer. See the steps above.'; EG.status = null; }
        if (ev.type === 'session') c.session = ev.id;
        if (ev.type === 'block') newBlock = true;
        if (ev.type === 'text') { if (newBlock && bot.text && !bot.text.endsWith('\n')) bot.text += '\n\n'; newBlock = false; bot.text += ev.text; }
        if (ev.type === 'tool') bot.tools.push({ name: ev.name, detail: ev.detail });
        if (ev.type === 'done' || ev.type === 'error') {
          if (ev.session) c.session = ev.session;
          bot.out = ev.files || [];
          if (ev.type === 'error') bot.error = ev.stopped ? 'Stopped.' : ev.message;
        }
        paint();
      }
    }
  } catch (err) { bot.error = err.message || 'Lost the connection to the engine'; }
  bot.live = false; EG.run = null; clearTimeout(paintT);
  save();
  if (ui.view === 'engine') renderEngine();
  else toast(bot.error ? 'The engine stopped: ' + bot.error : 'The engine replied', 4000);
}
function openEngineSettings() {
  const st = S.settings, s = EG.status || {};
  openDrawer(`<div class="lbl">Engine</div><h2>Engine settings</h2>
    <p class="note">${s.claude ? 'Claude Code: ' + esc(s.claudePath || 'found') : 'Claude Code isn’t installed yet.'}<br>${s.engine ? 'debate-engine: ' + esc(s.engine.dir) + (s.engine.installed ? ' (installed in Claude Code)' : '') : 'debate-engine plugin not found.'}</p>
    <label><span class="lbl">Folder for the files it makes</span><input id="egDir" value="${esc(st.engineDir || '')}" placeholder="${esc(s.dir || '~/Documents/Podium Engine')}"></label>
    <p class="note">Tip: point this at a Dropbox folder to have files land there.</p>
    <label><span class="lbl">debate-engine plugin folder (only if it isn’t installed in Claude Code)</span><input id="egPlug" value="${esc(st.enginePath || '')}" placeholder="Found automatically"></label>
    <label><span class="lbl">Model</span>${seg('egmodel', [['', 'Default'], ['opus', 'Opus'], ['sonnet', 'Sonnet'], ['haiku', 'Haiku']], st.engineModel || '')}</label>
    <p class="note">The engine can search the web, read and write files in its folder, and run Python (to build Word files). It uses your Claude plan’s usage.</p>`, 'engine');
  const recheck = () => { save(); EG.status = null; egCheck(); };
  $('#egDir').addEventListener('change', ev => { st.engineDir = ev.target.value.trim(); recheck(); });
  $('#egPlug').addEventListener('change', ev => { st.enginePath = ev.target.value.trim(); recheck(); });
  $('[data-seg=egmodel]', drawer).addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { st.engineModel = b.dataset.v; save(); } });
}
