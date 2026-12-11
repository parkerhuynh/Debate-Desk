#!/usr/bin/env node
'use strict';
// Debate Desk — local server. No dependencies: needs Node.js 18+.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');

const PORT = Number(process.env.PORT) || 4317;
const HOST = '127.0.0.1';
const ORIGIN = `http://${HOST}:${PORT}`;
const ALLOWED_ORIGINS = [ORIGIN, `http://localhost:${PORT}`];
const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const BACKUPS = path.join(DATA, 'backups');
const STATE_FILE = path.join(DATA, 'state.json');
const TOKEN_FILE = path.join(DATA, 'google-token.json');
const CRED_FILE = path.join(ROOT, 'google-credentials.json');
const REDIRECT = `${ORIGIN}/oauth/callback`;
const SCOPE = 'https://www.googleapis.com/auth/calendar';
const CAL = process.env.GOOGLE_API_BASE || 'https://www.googleapis.com/calendar/v3';
const TOKEN_URL = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';

if (typeof fetch !== 'function') {
  console.error('Debate Desk needs Node.js 18 or newer. Download the LTS version from https://nodejs.org');
  process.exit(1);
}

fs.mkdirSync(BACKUPS, { recursive: true });
const LOGOS = process.env.LOGOS_API || 'https://logos-debate.duckdns.org';
const cardCache = new Map();
const PKG = readJSONSync(path.join(ROOT, 'package.json'));
const REPO = ((PKG.repository && PKG.repository.url) || '').replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '');
function readJSONSync(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } }
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon',
};

const readJSON = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } };
function writeJSON(f, v) {
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2));
  fs.renameSync(tmp, f);
}

function send(res, code, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((ok, bad) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > 25e6) { bad(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { ok(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { bad(Object.assign(e, { status: 400 })); } });
    req.on('error', bad);
  });
}

/* ---------------- state ---------------- */
function saveState(state) {
  writeJSON(STATE_FILE, state);
  const day = new Date().toISOString().slice(0, 10);
  const b = path.join(BACKUPS, `state-${day}.json`);
  if (!fs.existsSync(b)) {
    fs.copyFileSync(STATE_FILE, b);
    const old = fs.readdirSync(BACKUPS).filter(f => f.startsWith('state-')).sort();
    old.slice(0, Math.max(0, old.length - 30)).forEach(f => fs.unlinkSync(path.join(BACKUPS, f)));
  }
}

/* ---------------- google ---------------- */
function creds() {
  if (process.env.GOOGLE_CLIENT_ID) return { client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET || '' };
  const j = readJSON(CRED_FILE, null);
  if (!j) return null;
  const c = j.installed || j.web || j;
  return c && c.client_id ? c : null;
}

const oauthStates = new Set();

async function tokenRequest(params) {
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error_description || j.error || 'Token request failed'), { status: r.status, code: j.error });
  return j;
}

async function accessToken() {
  const t = readJSON(TOKEN_FILE, null);
  if (!t) throw Object.assign(new Error('Google Calendar is not connected'), { status: 401 });
  if (t.access_token && t.expiry > Date.now() + 60_000) return t.access_token;
  const c = creds();
  if (!c) throw Object.assign(new Error('Missing google-credentials.json'), { status: 401 });
  try {
    const j = await tokenRequest({ client_id: c.client_id, client_secret: c.client_secret, refresh_token: t.refresh_token, grant_type: 'refresh_token' });
    t.access_token = j.access_token;
    t.expiry = Date.now() + j.expires_in * 1000;
    writeJSON(TOKEN_FILE, t);
    return t.access_token;
  } catch (e) {
    if (e.code === 'invalid_grant') { fs.rmSync(TOKEN_FILE, { force: true }); e.status = 401; e.message = 'Google access expired — reconnect'; }
    throw e;
  }
}

async function gapi(method, url, body) {
  const tok = await accessToken();
  const r = await fetch(url.startsWith('http') ? url : CAL + url, {
    method,
    headers: { Authorization: 'Bearer ' + tok, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'Google error ' + r.status), { status: r.status });
  return j;
}

async function listEvents(timeMin, timeMax) {
  const cals = (await gapi('GET', '/users/me/calendarList?maxResults=250')).items || [];
  const events = [];
  await Promise.all(cals.map(async c => {
    let pageToken = '';
    do {
      const q = new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '2500' });
      if (pageToken) q.set('pageToken', pageToken);
      let j;
      try { j = await gapi('GET', `/calendars/${encodeURIComponent(c.id)}/events?${q}`); } catch { return; }
      for (const ev of j.items || []) {
        if (ev.status === 'cancelled' || !ev.start) continue;
        events.push({
          id: ev.id, calendarId: c.id, calendar: c.summaryOverride || c.summary,
          title: ev.summary || '(no title)',
          start: ev.start.dateTime || ev.start.date, end: (ev.end && (ev.end.dateTime || ev.end.date)) || ev.start.dateTime || ev.start.date,
          allDay: !!ev.start.date, link: ev.htmlLink, location: ev.location || '', updated: ev.updated,
          taskId: (ev.extendedProperties && ev.extendedProperties.private && ev.extendedProperties.private.ddTaskId) || null,
        });
      }
      pageToken = j.nextPageToken;
    } while (pageToken);
  }));
  return {
    calendars: cals.map(c => ({ id: c.id, name: c.summaryOverride || c.summary, primary: !!c.primary, writable: ['owner', 'writer'].includes(c.accessRole) })),
    events,
  };
}

async function upsert({ calendarId = 'primary', eventId, resource }) {
  const cal = encodeURIComponent(calendarId);
  const out = j => ({ id: j.id, updated: j.updated, calendarId });
  if (eventId) {
    try { return out(await gapi('PATCH', `/calendars/${cal}/events/${encodeURIComponent(eventId)}`, { ...resource, status: 'confirmed' })); }
    catch (e) { if (![404, 410].includes(e.status)) throw e; }
  }
  const clean = o => o && Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null));
  return out(await gapi('POST', `/calendars/${cal}/events`, { ...resource, start: clean(resource.start), end: clean(resource.end) }));
}

/* ---------------- routes ---------------- */
async function handleApi(req, res, u) {
  const p = u.pathname;
  const m = req.method;

  if (m !== 'GET') {
    const o = req.headers.origin;
    if (o && !ALLOWED_ORIGINS.includes(o)) return send(res, 403, { error: 'Bad origin' });
  }

  if (p === '/api/state' && m === 'GET') return send(res, 200, readJSON(STATE_FILE, {}));
  if (p === '/api/state' && (m === 'PUT' || m === 'POST')) { saveState(await readBody(req)); return send(res, 200, { ok: true }); }

  if (p === '/api/cards/search' || p === '/api/cards/card') {
    const search = p.endsWith('search');
    const q = (u.searchParams.get(search ? 'q' : 'id') || '').trim();
    if (!q || q.length > 300 || (!search && !/^[a-f0-9]{16,128}$/i.test(q))) return send(res, 400, { error: 'Bad request' });
    const cursor = Math.max(0, parseInt(u.searchParams.get('cursor') || '0', 10) || 0);
    const url = search ? `${LOGOS}/query?search=${encodeURIComponent(q)}&cursor=${cursor}` : `${LOGOS}/card?id=${q}`;
    const hit = cardCache.get(url);
    if (hit && Date.now() - hit.t < 30 * 60_000) return send(res, 200, hit.v);
    let r;
    try { r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'DebateDesk/' + PKG.version } }); }
    catch { return send(res, 502, { error: 'could not reach Logos' }); }
    if (!r.ok) return send(res, 502, { error: 'Logos answered ' + r.status });
    const v = await r.json().catch(() => null);
    if (!v) return send(res, 502, { error: 'unexpected reply from Logos' });
    if (cardCache.size > 300) cardCache.clear();
    cardCache.set(url, { t: Date.now(), v });
    return send(res, 200, v);
  }

  if (p === '/api/update-check') {
    const out = { current: PKG.version, latest: PKG.version, update: false };
    if (REPO) try {
      const r = await fetch(`https://raw.githubusercontent.com/${REPO}/main/package.json`, { signal: AbortSignal.timeout(5000) });
      if (r.ok) { const j = await r.json(); out.latest = j.version; out.update = newer(j.version, PKG.version); }
    } catch { }
    return send(res, 200, out);
  }

  if (p === '/api/google/status') return send(res, 200, { configured: !!creds(), connected: !!readJSON(TOKEN_FILE, null), redirect: REDIRECT });

  if (p === '/auth/google') {
    const c = creds();
    if (!c) return send(res, 400, 'Missing google-credentials.json — see README.md', 'text/plain');
    const oauthState = crypto.randomBytes(16).toString('hex');
    oauthStates.add(oauthState); setTimeout(() => oauthStates.delete(oauthState), 15 * 60_000);
    const q = new URLSearchParams({ client_id: c.client_id, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', state: oauthState });
    return send(res, 302, '', 'text/plain', { Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q });
  }

  if (p === '/oauth/callback') {
    const c = creds();
    const st = u.searchParams.get('state');
    if (!c || !oauthStates.has(st)) return send(res, 400, 'This sign-in link expired. Go back to Debate Desk and click Connect again.', 'text/plain');
    oauthStates.delete(st);
    if (u.searchParams.get('error')) return send(res, 302, '', 'text/plain', { Location: '/?gerror=' + encodeURIComponent(u.searchParams.get('error')) + '#calendar' });
    const j = await tokenRequest({ code: u.searchParams.get('code'), client_id: c.client_id, client_secret: c.client_secret, redirect_uri: REDIRECT, grant_type: 'authorization_code' });
    const prev = readJSON(TOKEN_FILE, {});
    writeJSON(TOKEN_FILE, { access_token: j.access_token, refresh_token: j.refresh_token || prev.refresh_token, expiry: Date.now() + j.expires_in * 1000 });
    return send(res, 302, '', 'text/plain', { Location: '/?connected=1#calendar' });
  }

  if (p === '/api/google/disconnect' && m === 'POST') {
    const t = readJSON(TOKEN_FILE, null);
    if (t && t.refresh_token) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t.refresh_token), { method: 'POST' }).catch(() => {});
    fs.rmSync(TOKEN_FILE, { force: true });
    return send(res, 200, { ok: true });
  }

  if (p === '/api/google/events' && m === 'GET') {
    const min = u.searchParams.get('timeMin'), max = u.searchParams.get('timeMax');
    if (!min || !max) return send(res, 400, { error: 'timeMin and timeMax required' });
    return send(res, 200, await listEvents(min, max));
  }

  if (p === '/api/google/upsert' && m === 'POST') return send(res, 200, await upsert(await readBody(req)));

  if (p === '/api/google/delete' && m === 'POST') {
    const { calendarId = 'primary', eventId } = await readBody(req);
    if (!eventId) return send(res, 400, { error: 'eventId required' });
    try { await gapi('DELETE', `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`); }
    catch (e) { if (![404, 410].includes(e.status)) throw e; }
    return send(res, 200, { ok: true });
  }

  return send(res, 404, { error: 'Not found' });
}

function serveStatic(req, res, u) {
  let rel = decodeURIComponent(u.pathname);
  if (rel === '/') rel = '/index.html';
  const f = path.normalize(path.join(PUB, rel));
  if (!f.startsWith(PUB + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
  fs.readFile(f, (err, buf) => {
    if (err) return send(res, 404, 'Not found', 'text/plain');
    send(res, 200, buf, TYPES[path.extname(f)] || 'application/octet-stream');
  });
}

const server = http.createServer(async (req, res) => {
  try {
    // Only answer requests addressed to this machine (blocks DNS-rebinding tricks).
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host || '')) return send(res, 403, 'Forbidden', 'text/plain');
    const u = new URL(req.url, ORIGIN);
    if (u.pathname.startsWith('/api/') || u.pathname === '/auth/google' || u.pathname === '/oauth/callback') return await handleApi(req, res, u);
    serveStatic(req, res, u);
  } catch (e) {
    if (!res.headersSent) send(res, e.status || 500, { error: e.message });
  }
});

/* ---------------- open as an app window ---------------- */
function openApp() {
  const url = ORIGIN;
  const fallback = () => exec(process.platform === 'darwin' ? `open "${url}"` : process.platform === 'win32' ? `start "" "${url}"` : `xdg-open "${url}"`);
  if (process.platform === 'darwin') {
    exec(`open -na "Google Chrome" --args --app="${url}"`, err => err && fallback());
  } else if (process.platform === 'win32') {
    const pf = [process.env['PROGRAMFILES'], process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    const exe = pf.map(d => path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe')).find(fs.existsSync)
      || pf.map(d => path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(fs.existsSync);
    exe ? exec(`"${exe}" --app="${url}"`) : fallback();
  } else {
    exec(`google-chrome --app="${url}" || chromium --app="${url}"`, err => err && fallback());
  }
}

server.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    console.log(`Debate Desk is already running at ${ORIGIN}`);
    if (process.argv.includes('--open')) openApp();
    setTimeout(() => process.exit(0), 500);
  } else { console.error(e); process.exit(1); }
});

server.listen(PORT, HOST, () => {
  console.log(`\n  Debate Desk is running → ${ORIGIN}`);
  console.log(`  Google Calendar: ${creds() ? (readJSON(TOKEN_FILE, null) ? 'connected' : 'ready to connect') : 'not set up (see README.md)'}`);
  console.log('  Leave this window open while you use the app. Ctrl+C to quit.\n');
  if (process.argv.includes('--open')) openApp();
});
