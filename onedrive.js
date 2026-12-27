/* ---------- Automatische Sicherung in der Cloud: OneDrive, Dropbox, Google Drive ----------
   Mehrere Clouds dürfen eingerichtet sein, aktiv ist immer nur eine. Jede hat ihren eigenen Zustand (localStorage) und ihren
   eigenen Schlüssel und gemeinsamen Stand (IndexedDB), damit ein Wechsel hin und zurück sauber zusammenführt.
   In der Cloud liegt nur eine verschlüsselte Datei (Passwort → PBKDF2 → AES-GCM). Beim Abgleich wird immer mit dem letzten
   gemeinsamen Stand verglichen (3 Wege): getrennte Änderungen werden zusammengeführt, bei echten Widersprüchen wird gefragt. */
const OD = { file: 'Notenbox.nbx', keep: 14, it: 600000 };
// Kennungen der App bei den Anbietern (öffentlich, keine Geheimnisse). Ist eine leer, erscheint die Cloud nicht in der App.
// OneDrive, tid: solange die Registrierung auf „nur eigene Organisation“ steht, die ID der Schule; für alle Schulen 'common'.
const OD_ID = { one: '72ea754f-a45c-4fb5-a1f6-4df0de127552', tid: '1a8d4ef9-f229-45de-ae74-75d4ebbbb8a9', dbx: 'cyzlmk3bfqi61ft', goo: '982417854402-s02fq6d2406f50nbbvkrgqqmkis2b84i.apps.googleusercontent.com' };
const ODK = 'notenbox.od', ODP = 'notenbox.odp', ODA = 'notenbox.oda', ODC = 'notenbox.odc', ODN = 'notenbox.odn';
const odUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
const odDev = /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Handy' : 'Computer';
const odErr = (code, msg) => Object.assign(new Error(msg || code), { od: code });
const odJ = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const odN = () => +localStorage.getItem(ODN) || 0;

/* --- Ablage für Schlüssel und gemeinsamen Stand --- */
const odDb = (mode, fn) => new Promise((ok, no) => {
  const r = indexedDB.open('notenbox-od', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error);
  r.onsuccess = () => { const t = r.result.transaction('k', mode), q = fn(t.objectStore('k')); t.oncomplete = () => { r.result.close(); ok(q && q.result); }; t.onerror = t.onabort = () => { r.result.close(); no(t.error); }; };
});

/* --- Eine Cloud: Zustand, Schlüssel und Zugriff. OneDrive behält die bisherigen Namen ohne Zusatz. --- */
const CL = {};
function odMk(P) {
  const x = P.id === 'one' ? '' : P.id + ':', y = P.id === 'one' ? '' : '.' + P.id;
  P.st = () => odJ(ODK + y) || {};
  P.set = o => { const s = Object.assign(P.st(), o); Object.keys(s).forEach(k => s[k] == null && delete s[k]); localStorage.setItem(ODK + y, JSON.stringify(s)); return s; };
  P.get = k => odDb('readonly', s => s.get(x + k)); P.put = (k, v) => odDb('readwrite', s => s.put(v, x + k));
  P.clr = () => odDb('readwrite', s => { ['key', 'base', 'prev', 'tag', 'hist'].forEach(k => s.delete(x + k)); });
  P.at = () => { const a = odJ(ODA + y); return a && Date.now() < a.exp ? a.at : null; };
  P.setAt = (at, sec) => localStorage.setItem(ODA + y, JSON.stringify({ at, exp: Date.now() + (sec - 120) * 1000 }));
  P.noAt = () => localStorage.removeItem(ODA + y);
  P.reset = async () => { P.noAt(); localStorage.removeItem(ODK + y); await P.clr(); };
  return CL[P.id] = P;
}
const odAll = () => Object.values(CL).filter(P => P.cid || P.st().acct);
// Die aktive Cloud; null, wenn keine gewählt oder eingerichtet ist
const odAct = () => { const c = localStorage.getItem(ODC), P = CL[c == null ? 'one' : c]; return P && P.st().on ? P : null; };
const odSt = () => { const P = odAct(); return P ? P.st() : {}; };
// Abgleich, Wechsel und Entfernen laufen nie gleichzeitig, auch nicht in zwei Fenstern
const odLock = fn => (navigator.locks ? navigator.locks.request('notenbox.od', fn) : fn());

/* --- Verschlüsselung --- */
const b64 = u => { let b = ''; for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(b); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64u = u => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const odPipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
async function odKey(pw, salt, it) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: it }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function odEnc(str, K) {
  const iv = rnd(12), z = await odPipe(new TextEncoder().encode(str), new CompressionStream('gzip'));
  const d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, K.key, z));
  return { f: 'notenbox-od', v: 1, rev: b64u(rnd(9)), t: Date.now(), dev: odDev, s: K.salt, it: K.it, iv: b64(iv), d: b64(d) };
}
async function odDec(env, K) {
  if (env.s !== K.salt) throw odErr('pw');
  let z; try { z = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, K.key, unb64(env.d))); } catch (e) { throw odErr('pw'); }
  return JSON.parse(new TextDecoder().decode(await odPipe(z, new DecompressionStream('gzip'))));
}

/* --- Anmeldung --- */
async function odAuthUrl(P, silent) {
  const v = b64u(rnd(48)), state = b64u(rnd(12)), ch = b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
  return { url: P.auth + '?' + new URLSearchParams({ client_id: P.cid, redirect_uri: odUri(), state, ...P.authQ(ch, silent, P.st().acct) }), v, state };
}
async function odToken(P, body) {
  let r, j; try { r = await fetch(P.token, { method: 'POST', body: new URLSearchParams({ client_id: P.cid, ...(P.tokQ || {}), ...body }) }); j = await r.json(); } catch (e) { throw odErr('net'); }
  if (!r.ok) throw odErr(r.status >= 500 || r.status === 429 ? 'net' : 'login', P.msg(j.error, j.error_description));
  P.setAt(j.access_token, j.expires_in); return j;
}
const odCode = (P, code, v) => odToken(P, { grant_type: 'authorization_code', code, redirect_uri: odUri(), code_verifier: v });
const odDenied = 'Der Zugriff wurde nicht erlaubt. Hast du selbst abgebrochen, versuch es noch einmal.';
const odMsg0 = (P, err) => (err === 'access_denied' ? odDenied : `Die Anmeldung bei ${P.org} hat nicht geklappt${err ? ' (' + err + ')' : ''}.`);
// Meldung nur auf der Seite zeigen, auf der sie entstanden ist
const odFail = t => { ui.odE = t; ui.odEh = location.hash; };
const odE = () => (ui.odEh === location.hash && ui.odE) || '';
async function odLogin(P) {
  try { const a = await odAuthUrl(P, false); localStorage.setItem(ODP, JSON.stringify({ v: a.v, state: a.state, c: P.id })); location.assign(a.url); }
  catch (e) { toast('Anmeldung konnte nicht gestartet werden'); }
}
// Unsichtbar neu anmelden, solange der Browser beim Anbieter angemeldet ist; liefert die Antwort aus der Adresse
async function odSilent(P) {
  const a = await odAuthUrl(P, true), f = document.createElement('iframe'); f.style.display = 'none'; f.src = a.url; document.body.appendChild(f);
  try {
    const h = await new Promise(ok => { const t0 = Date.now(), t = setInterval(() => { let x = ''; try { x = f.contentWindow.location.hash; } catch (e) { } if (/(code|error|access_token)=/.test(x) || Date.now() - t0 > 12000) { clearInterval(t); ok(x); } }, 80); });
    const p = new URLSearchParams(h.slice(1)); if (p.get('state') !== a.state || p.get('error')) throw odErr('login'); return await P.back(p, a.v);
  } finally { f.remove(); }
}
async function odAt(P) {
  const at = P.at(); if (at) return at; if (!navigator.onLine) throw odErr('net');
  P.neu = P.neu || P.renew().finally(() => { P.neu = null; }); await P.neu; return P.at();
}
// Rückkehr von der Anmeldeseite (die Antwort hat index.html vor dem Start der App aus der Adresse genommen)
async function odReturn(ret) {
  const p = new URLSearchParams(ret), w = odJ(ODP), P = w && CL[w.c || 'one']; localStorage.removeItem(ODP);
  if (!P || p.get('state') !== w.state) { nav('od'); odFail('Die Anmeldung ist abgelaufen. Bitte versuch es noch einmal.'); return render(); }
  nav('od/' + P.id);
  if (p.get('error')) { odFail(P.msg(p.get('error'), p.get('error_description'))); return render(); }
  try {
    ui.odB = 'Anmeldung wird abgeschlossen …'; render();
    await odLock(async () => {
      const r = await P.back(p, w.v), st = P.st();
      if (st.acct && (st.uid || st.acct) !== (r.uid || r.acct)) { const a = P.at(); await P.reset(); P.setAt(a, 600); } // anderes Konto: von vorn
      P.set({ rt: r.rt, rtT: Date.now(), acct: r.acct || P.name + '-Konto', uid: r.uid, need: null, err: null });
    });
    ui.odB = null; ui.odE = null; render();
    if (!P.st().on) await odSetup(P); else if (odAct() === P) odRun({ manual: 1 });
  } catch (e) { ui.odB = null; odFail(e.od === 'net' ? 'Keine Verbindung. Bitte versuch es noch einmal.' : e.message); render(); }
}

/* --- Gemeinsamer Zugriff: angemeldet anfragen, kurze Störungen einmal wiederholen --- */
// Antworten 404, 409 und 412 gehen an die aufrufende Stelle zurück, alles andere wird hier zur verständlichen Meldung
async function odApi(P, w, url, o = {}) {
  const at = await odAt(P); let r;
  try { r = await fetch(url, { cache: 'no-store', ...o, headers: { Authorization: 'Bearer ' + at, ...(o.headers || {}) } }); } catch (e) { throw odErr('net', w + ' nicht möglich'); }
  if (r.status === 401) { P.noAt(); if (!o.again) return odApi(P, w, url, { ...o, again: 1 }); throw odErr('login'); }
  if (r.ok || [404, 409, 412].includes(r.status)) return r;
  let c = ''; try { c = P.code(await r.clone().json()) || ''; } catch (e) { }
  if (r.status === 429 || (r.status >= 500 && r.status !== 507) || /rateLimit/i.test(c)) {
    if (!o.retry) { await new Promise(ok => setTimeout(ok, 2000)); return odApi(P, w, url, { ...o, retry: 1 }); }
    throw odErr('net', `${w}: ${r.status} ${c}`);
  }
  throw odErr('graph', r.status === 507 || /quota/i.test(c) ? `Dein Speicher bei ${P.name} ist voll.` : r.status === 403 ? `${P.name} verweigert den Zugriff (403 ${c}). ${P.hint403}` : `${P.name} meldet einen Fehler (${w}: ${r.status} ${c}).`);
}
const odBad = (r, w) => odErr('net', w + ': ' + r.status);
const odJson = o => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
async function odEnv(P, r) {
  let j; try { j = await r.json(); } catch (e) { }
  if (!j || j.f !== 'notenbox-od' || !j.d) throw odErr('graph', `Die Datei in ${P.name} ist beschädigt oder keine Notenbox-Sicherung. Es wurde nichts verändert.`); return j;
}

/* Jede Cloud kann: meta(name) → {name, id, eTag} oder null · down(meta) → Inhalt · up(name, Inhalt, eTag) → meta oder null, wenn die
   Datei inzwischen eine andere ist (ohne eTag: wenn es sie schon gibt) · list() → [{name, id, t}] · del(x) · ren(meta, name) */

/* --- OneDrive (Microsoft Graph, Schulkonto): Autorisierungscode mit PKCE, nur der eigene App-Ordner --- */
odMk({
  id: 'one', name: 'OneDrive', org: 'Microsoft', sub: 'Schulkonto', cid: OD_ID.one,
  auth: `https://login.microsoftonline.com/${OD_ID.tid}/oauth2/v2.0/authorize`, token: `https://login.microsoftonline.com/${OD_ID.tid}/oauth2/v2.0/token`,
  scope: 'openid profile offline_access Files.ReadWrite.AppFolder', root: 'https://graph.microsoft.com/v1.0/me/drive/special/approot',
  tokQ: { scope: 'openid profile offline_access Files.ReadWrite.AppFolder' },
  hint403: 'Prüf in den API-Berechtigungen, ob Files.ReadWrite.AppFolder eingetragen ist.', code: j => j.error.code,
  authQ(ch, silent, a) { return { response_type: 'code', response_mode: 'fragment', scope: this.scope, code_challenge: ch, code_challenge_method: 'S256', ...(silent ? { prompt: 'none' } : a ? {} : { prompt: 'select_account' }), ...(a ? { login_hint: a } : {}) }; },
  // Fehlertexte von Microsoft in verständliche Sätze übersetzen
  msg(err, desc) {
    const n = (/AADSTS(\d+)/.exec(desc || '') || [])[1];
    if (['65001', '90094', '90095', '90093', '900941'].includes(n)) return 'Eure Schul-IT muss die Notenbox zuerst freigeben. Bitte sie um die „Administratorzustimmung“ für die App „Notenbox“ (' + n + ').';
    if (n === '65004' || err === 'access_denied') return odDenied + ' Stand dort „Administratorgenehmigung erforderlich“, muss eure Schul-IT die App „Notenbox“ freigeben.';
    if (n === '50105') return 'Dein Konto ist für die Notenbox nicht zugelassen. Das kann eure Schul-IT ändern (50105).';
    if (n === '53003' || n === '53000' || n === '53001') return 'Eine Sicherheitsregel eurer Schule verhindert die Anmeldung auf diesem Gerät. Frag eure Schul-IT (' + n + ').';
    if (n === '9002326') return 'Die Adresse der App ist bei Microsoft nicht als „Single-Page-Anwendung“ eingetragen (9002326).';
    return odMsg0(this, n || err);
  },
  who(j) { let acct; try { const p = JSON.parse(new TextDecoder().decode(unb64(j.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))); acct = p.preferred_username || p.name; } catch (e) { } return { rt: j.refresh_token, acct }; },
  async back(p, v) { return this.who(await odCode(this, p.get('code'), v)); },
  // Microsoft lässt Web-Apps nur 24 Stunden, danach unsichtbar neu anmelden
  async renew() {
    const st = this.st(); let r, neu;
    try { if (!st.rt || Date.now() - (st.rtT || Date.now()) > 23.9 * 36e5) throw odErr('login'); r = this.who(await odToken(this, { grant_type: 'refresh_token', refresh_token: st.rt })); }
    catch (e) { if (e.od !== 'login') throw e; r = await odSilent(this); neu = 1; }
    if (st.acct && r.acct && r.acct !== st.acct) { this.noAt(); throw odErr('login'); }
    this.set({ rt: r.rt || st.rt, ...(neu ? { rtT: Date.now() } : {}) });
  },
  // ohne $select: mit $select kann die Download-Adresse in der Antwort fehlen
  async meta(n) { const r = await odApi(this, 'Lesen', `${this.root}:/${n}`); if (r.status === 404) return null; if (!r.ok) throw odBad(r, 'Lesen'); return r.json(); },
  async down(m) {
    const u = m['@microsoft.graph.downloadUrl'] || m['@content.downloadUrl']; let r = null;
    if (u) try { r = await fetch(u, { cache: 'no-store' }); } catch (e) { }
    if (!r || !r.ok) r = await odApi(this, 'Laden', `${this.root}:/${m.name}:/content`);
    if (!r.ok) throw odBad(r, 'Laden'); return odEnv(this, r);
  },
  async up(n, env, etag) {
    const j = odJson({ item: { '@microsoft.graph.conflictBehavior': etag ? 'replace' : 'fail' } }); if (etag) j.headers['If-Match'] = etag;
    const r = await odApi(this, 'Hochladen', `${this.root}:/${n}:/createUploadSession`, { method: 'POST', ...j });
    if (r.status === 409 || r.status === 412) return null; if (!r.ok) throw odBad(r, 'Hochladen');
    const u = (await r.json()).uploadUrl, body = new TextEncoder().encode(JSON.stringify(env)), step = 320 * 1024 * 12; let q;
    for (let i = 0; i < body.length; i += step) {
      const e = Math.min(i + step, body.length);
      try { q = await fetch(u, { method: 'PUT', headers: { 'Content-Range': `bytes ${i}-${e - 1}/${body.length}` }, body: body.subarray(i, e) }); } catch (x) { throw odErr('net', 'Hochladen nicht möglich'); }
      if (q.status === 409 || q.status === 412) return null; if (!q.ok) throw odBad(q, 'Hochladen');
    }
    const m = await q.json(); return m.eTag ? m : this.meta(n);
  },
  async list() { const r = await odApi(this, 'Lesen', `${this.root}/children?$select=id,name,size,lastModifiedDateTime&$top=200`); return r.ok ? (await r.json()).value.map(x => ({ id: x.id, name: x.name, t: x.lastModifiedDateTime })) : []; },
  del(x) { return odApi(this, 'Aufräumen', `${this.root}:/${x.name}`, { method: 'DELETE' }); },
  async ren(m, name) { const r = await odApi(this, 'Umbenennen', `${this.root}:/${m.name}`, { method: 'PATCH', ...odJson({ name }) }); if (!r.ok) throw odBad(r, 'Umbenennen'); }
});

/* --- Dropbox: Autorisierungscode mit PKCE und dauerhaftem Schlüssel, nur der eigene App-Ordner --- */
odMk({
  id: 'dbx', name: 'Dropbox', org: 'Dropbox', sub: 'Privates Konto', cid: OD_ID.dbx,
  auth: 'https://www.dropbox.com/oauth2/authorize', token: 'https://api.dropboxapi.com/oauth2/token',
  hint403: 'Prüf bei Dropbox die Berechtigungen der App.', code: j => j.error_summary, msg(err) { return odMsg0(this, err); },
  authQ: ch => ({ response_type: 'code', code_challenge: ch, code_challenge_method: 'S256', token_access_type: 'offline' }),
  async back(p, v) {
    const j = await odCode(this, p.get('code'), v); let acct;
    try { acct = (await (await odApi(this, 'Lesen', 'https://api.dropboxapi.com/2/users/get_current_account', { method: 'POST' })).json()).email; } catch (e) { }
    return { rt: j.refresh_token, acct, uid: j.account_id };
  },
  async renew() { const st = this.st(); if (!st.rt) throw odErr('login'); await odToken(this, { grant_type: 'refresh_token', refresh_token: st.rt }); },
  rpc(w, fn, arg) { return odApi(this, w, 'https://api.dropboxapi.com/2/files/' + fn, { method: 'POST', ...odJson(arg) }); },
  // 409 heißt bei Dropbox „geht so nicht“, der Grund steht im Text
  async why(r, w) { let c = ''; try { c = (await r.json()).error_summary; } catch (e) { } if (/insufficient_space/.test(c)) throw odErr('graph', 'Dein Speicher bei Dropbox ist voll.'); return { c, err: odErr('graph', `Dropbox meldet einen Fehler (${w}: ${r.status} ${c}).`) }; },
  one: x => ({ name: x.name, id: x.id, eTag: x.rev }),
  async meta(n) { const r = await this.rpc('Lesen', 'get_metadata', { path: '/' + n }); if (r.ok) return this.one(await r.json()); const e = await this.why(r, 'Lesen'); if (/not_found/.test(e.c)) return null; throw e.err; },
  async down(m) { const r = await odApi(this, 'Laden', 'https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: { 'Dropbox-API-Arg': JSON.stringify({ path: '/' + m.name }) } }); if (!r.ok) throw odBad(r, 'Laden'); return odEnv(this, r); },
  async up(n, env, etag) {
    const arg = { path: '/' + n, mode: etag ? { '.tag': 'update', update: etag } : 'add', autorename: false, mute: true, strict_conflict: true };
    const r = await odApi(this, 'Hochladen', 'https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': JSON.stringify(arg) }, body: JSON.stringify(env) });
    if (r.ok) return this.one(await r.json()); const e = await this.why(r, 'Hochladen'); if (/conflict/.test(e.c)) return null; throw e.err;
  },
  async list() {
    let r = await this.rpc('Lesen', 'list_folder', { path: '', limit: 1000 }), o = [];
    while (r.ok) { const j = await r.json(); o = o.concat(j.entries); if (!j.has_more) break; r = await this.rpc('Lesen', 'list_folder/continue', { cursor: j.cursor }); }
    return o.filter(x => x['.tag'] === 'file').map(x => ({ id: x.id, name: x.name, t: x.server_modified }));
  },
  del(x) { return this.rpc('Aufräumen', 'delete_v2', { path: '/' + x.name }); },
  async ren(m, name) { const r = await this.rpc('Umbenennen', 'move_v2', { from_path: '/' + m.name, to_path: '/' + name }); if (!r.ok) throw odBad(r, 'Umbenennen'); },
  // Beim Entfernen den Schlüssel dieses Geräts auch bei Dropbox ungültig machen
  async bye() { const a = await odAt(this); await fetch('https://api.dropboxapi.com/2/auth/token/revoke', { method: 'POST', headers: { Authorization: 'Bearer ' + a } }); }
});

/* --- Google Drive: ohne eigenen Server gibt es nur Zugriff für etwa eine Stunde, danach unsichtbar neu anmelden ---
   drive.file: die App sieht nur Dateien, die sie selbst angelegt hat. Google kann nicht „nur schreiben, wenn unverändert“,
   darum trägt die Datei einen Zählerstand je Gerät (vv), siehe odAnc. */
odMk({
  id: 'goo', name: 'Google Drive', org: 'Google', sub: 'Privates Konto', cid: OD_ID.goo, vv: true,
  auth: 'https://accounts.google.com/o/oauth2/v2/auth', scope: 'https://www.googleapis.com/auth/drive.file',
  api: 'https://www.googleapis.com/drive/v3/files', upl: 'https://www.googleapis.com/upload/drive/v3/files', F: 'fields=id,name,headRevisionId,trashed',
  hint403: 'Prüf in der Google Cloud Console, ob die Google Drive API eingeschaltet ist.', code: j => (((j.error || {}).errors || [])[0] || {}).reason || (j.error || {}).status, msg(err) { return odMsg0(this, err); },
  authQ(ch, silent, a) { return { response_type: 'token', scope: this.scope, ...(silent ? { prompt: 'none' } : a ? {} : { prompt: 'select_account' }), ...(a && a.includes('@') ? { login_hint: a } : {}) }; },
  async back(p) {
    if (!p.get('access_token')) throw odErr('login'); if (!(p.get('scope') || this.scope).includes('drive.file')) throw odErr('login', 'Google Drive wurde nicht freigegeben. Bitte melde dich noch einmal an und erlaube den Zugriff.');
    this.setAt(p.get('access_token'), +p.get('expires_in') || 3600);
    const r = await odApi(this, 'Lesen', 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,permissionId)'); if (!r.ok) throw odBad(r, 'Lesen');
    const u = (await r.json()).user; return { acct: u.emailAddress, uid: u.permissionId };
  },
  async renew() { const st = this.st(), r = await odSilent(this); if (st.uid && r.uid !== st.uid) { this.noAt(); throw odErr('login'); } },
  one: x => ({ name: x.name, id: x.id, eTag: x.id + ':' + x.headRevisionId }),
  async find(q, n) { const r = await odApi(this, 'Lesen', `${this.api}?${new URLSearchParams({ q: q + ' and trashed=false', orderBy: 'createdTime', pageSize: n || 10, fields: 'files(id,name,headRevisionId,modifiedTime)' })}`); if (!r.ok) throw odBad(r, 'Lesen'); return (await r.json()).files; },
  // Google erlaubt gleiche Namen. Es gilt immer die älteste Datei; einmal je Start wird danach gesucht, sonst reicht die bekannte Kennung
  async meta(n) {
    const main = n === OD.file, id = main && this.st().fid; let x = null;
    if (!id || !this.seen) x = (await this.find(`name='${n}'`))[0] || null;
    if (!x && id) { const r = await odApi(this, 'Lesen', `${this.api}/${id}?${this.F}`); if (r.ok) { x = await r.json(); if (x.trashed || x.name !== n) x = null; } else if (r.status !== 404) throw odBad(r, 'Lesen'); }
    if (main) { this.seen = !!x; if ((x && x.id) !== id) this.set({ fid: x ? x.id : null }); }
    return x && this.one(x);
  },
  async down(m) { const r = await odApi(this, 'Laden', `${this.api}/${m.id}?alt=media`); if (!r.ok) throw odBad(r, 'Laden'); return odEnv(this, r); },
  async dir() {
    const t = 'application/vnd.google-apps.folder', x = (await this.find(`name='Notenbox' and mimeType='${t}'`))[0]; if (x) return x.id;
    const r = await odApi(this, 'Hochladen', `${this.api}?fields=id`, { method: 'POST', ...odJson({ name: 'Notenbox', mimeType: t }) }); if (!r.ok) throw odBad(r, 'Hochladen'); return (await r.json()).id;
  },
  async up(n, env, etag) {
    const m = await this.meta(n), s = JSON.stringify(env); let r; if ((m && m.eTag) !== (etag || null)) return null;
    if (m) r = await odApi(this, 'Hochladen', `${this.upl}/${m.id}?uploadType=media&${this.F}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: s });
    else {
      const b = 'nb' + b64u(rnd(12)), J = 'Content-Type: application/json; charset=UTF-8\r\n\r\n';
      r = await odApi(this, 'Hochladen', `${this.upl}?uploadType=multipart&${this.F}`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: `--${b}\r\n${J}${JSON.stringify({ name: n, parents: [await this.dir()], mimeType: 'application/octet-stream' })}\r\n--${b}\r\n${J}${s}\r\n--${b}--` });
    }
    if (r.status === 404) return null; if (!r.ok) throw odBad(r, 'Hochladen');
    const x = await r.json(); if (n === OD.file) { this.set({ fid: x.id }); this.seen = this.seen && !!m; } return this.one(x);
  },
  async list() { return (await this.find("(name contains 'Tag_' or name contains 'Kopie_')", 500)).map(x => ({ id: x.id, name: x.name, t: x.modifiedTime })); },
  del(x) { return odApi(this, 'Aufräumen', `${this.api}/${x.id}`, { method: 'DELETE' }); },
  async ren(m, name) { const r = await odApi(this, 'Umbenennen', `${this.api}/${m.id}?fields=id`, { method: 'PATCH', ...odJson({ name }) }); if (!r.ok) throw odBad(r, 'Umbenennen'); this.set({ fid: null }); this.seen = false; }
});

/* --- Zählerstände je Gerät (nur Google Drive) ---
   Haben zwei Geräte gleichzeitig geschrieben, fehlt in der Datei der Zählerstand des überschriebenen Geräts. Dann ist der letzte
   Stand dieses Geräts kein gemeinsamer Vorläufer, und es wird mit einem älteren verglichen, den beide sicher hatten. */
const vvIn = (a, b) => Object.keys(a || {}).every(k => ((b || {})[k] || 0) >= a[k]);
const vvMax = (a, b) => { const o = { ...a }; Object.keys(b || {}).forEach(k => { o[k] = Math.max(o[k] || 0, b[k]); }); return o; };
async function odAnc(P, env, base) {
  if (!P.vv) return base; const h = (await P.get('hist')) || [], x = [...h].reverse().find(e => vvIn(e.vv, env.vv)); return x ? JSON.parse(x.s) : null;
}
async function odHistAdd(P, vv, s, own) {
  if (!P.vv) return; const h = ((await P.get('hist')) || []).concat({ vv: vv || {}, s, own });
  while (h.length > 8) { const i = h.findIndex(e => e.own); h.splice(i >= 0 && i < h.length - 1 ? i : 0, 1); } await P.put('hist', h);
}

/* --- Zusammenführen --- */
const isO = x => x && typeof x === 'object' && !Array.isArray(x);
const canon = x => JSON.stringify(x, (k, v) => (isO(v) ? Object.keys(v).sort().reduce((o, y) => { o[y] = v[y]; return o; }, {}) : v));
const same = (a, b) => a === b || (a !== undefined && b !== undefined && canon(a) === canon(b));
const idArr = a => Array.isArray(a) && a.every(x => isO(x) && x.id != null) && new Set(a.map(x => x.id)).size === a.length;
const objArr = a => Array.isArray(a) && a.every(isO);
// b = letzter gemeinsamer Stand, l = dieses Gerät, r = Cloud; Widersprüche landen in C.list, dort gilt C.pick
function odM3(b, l, r, C, p) {
  if (same(l, r)) return l; if (same(l, b)) return r; if (same(r, b)) return l;
  if (isO(l) && isO(r)) {
    const B = isO(b) ? b : {}, o = {};
    new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => { const v = odM3(B[k], l[k], r[k], C, p.concat(k)); if (v !== undefined) o[k] = v; }); return o;
  }
  if (idArr(l) && idArr(r) && (b === undefined || idArr(b))) {
    const M = a => new Map((a || []).map(x => [x.id, x])), mb = M(b), ml = M(l), mr = M(r), ids = a => (a || []).map(x => x.id).join();
    const [f, g] = ids(l) === ids(b) ? [r, l] : [l, r], o = [];
    new Set([...f, ...g].map(x => x.id)).forEach(id => { const v = odM3(mb.get(id), ml.get(id), mr.get(id), C, p.concat('#' + id)); if (v !== undefined) o.push(v); }); return o;
  }
  // Listen ohne Kennung: haben beide nur hinten ergänzt, zählen beide Ergänzungen
  if (objArr(l) && objArr(r)) {
    const B = b || [], pre = a => a.length >= B.length && B.every((x, i) => same(x, a[i]));
    if (objArr(B) && pre(l) && pre(r)) { const n = l.slice(B.length); return l.concat(r.slice(B.length).filter(x => !n.some(y => same(x, y)))); }
  }
  C.list.push(p); return C.pick === 'r' ? r : l;
}
// Wo liegen die Widersprüche? Klasse und Person nennen
function odWhere(list, a, b) {
  const out = new Set();
  list.forEach(p => {
    if (p[0] !== 'classes' || !p[1]) { out.add(p[0] === 'pool' ? 'Schulliste' : p[0] === 'thr' ? 'Notengrenzen' : p[0] === 'desc' ? 'Testbeschreibungen' : p[0] === 'wk' ? 'Wettkampf' : 'Einstellungen'); return; }
    const id = p[1].slice(1), cs = [a, b].map(d => (d.classes || []).find(c => c.id === id)).filter(Boolean), seg = p.slice(2).flatMap(x => x.replace(/^#/, '').split('|'));
    let s = null; cs.forEach(c => (c.st || []).concat(c.mt || []).forEach(x => { if (!s && seg.includes(x.id)) s = x; }));
    out.add((cs[0] ? cs[0].name : 'Klasse') + (s ? ': ' + s.n : ''));
  });
  return [...out];
}

/* --- Abgleich --- */
// Was in die Sicherung kommt: alles außer der Ansicht dieses Geräts; Kontaktdaten nur, wenn erlaubt
const odOut = () => { const d = JSON.parse(db.cfg.odX ? JSON.stringify(db) : dbOut()); delete d.ui; delete d.lastBackup; return d; };
// Nur auf ruhigen Bildschirmen übernehmen, damit keine halbe Eingabe verloren geht
const odCalm = () => {
  const a = document.activeElement, run = x => x && x.phase === 'run';
  return /^(#\/?|#\/od(\/\w+)?|#\/c\/[^/]+)?$/.test(location.hash) && !document.querySelector('.ov, .dly, .toast.undo') && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) && ![ui.cp, ui.sw, ui.t8, ui.sh].some(run);
};
function odApply(d) {
  const old = db, alt = (db.pool && db.pool.list) || [], both = db.cfg.odX && d.cfg && d.cfg.odX, nd = Object.assign(defaults(), JSON.parse(JSON.stringify(d)));
  nd.ui = old.ui; if (old.lastBackup) nd.lastBackup = old.lastBackup; if (nd.pool && nd.pool.list && !both) plMerge(nd.pool.list, alt);
  try { localStorage.setItem(KEY, JSON.stringify(nd)); } catch (e) { throw odErr('graph', 'Der Speicher dieses Geräts ist voll. Es wurde nichts verändert.'); }
  db = nd; mig67(); sortAllSt(); db.custom = db.custom || [];
  (old.custom || []).forEach(x => { const i = DISCS.findIndex(y => y.id === x.id); if (i >= 0) DISCS.splice(i, 1); }); db.custom.forEach(x => { if (!DISCS.some(y => y.id === x.id)) DISCS.push(x); });
  OD.dirty = true; OD.n = odN() + 1; localStorage.setItem(ODN, OD.n);
}
// Wie oft: 0 = kurz nach jeder Änderung, sonst Abstand in Tagen, -1 = nur von Hand (gilt für alle Geräte)
const OD_F = [[0, 'nach jeder Änderung'], [1, 'einmal am Tag'], [7, 'einmal pro Woche'], [-1, 'nur von Hand']];
// „net“ heißt nur dann „kein Internet“, wenn der Browser wirklich offline ist; sonst steht dabei, was die Cloud gemeldet hat
const odNet = (P, d) => (!navigator.onLine ? 'Keine Internetverbindung.' : `Die Verbindung zu ${P.name} klappt gerade nicht` + (d && d !== 'net' ? ` (${d})` : '') + '.');
const odNach = () => (odF() < 0 ? 'Bitte später noch einmal sichern.' : 'Die Sicherung wird von selbst nachgeholt.');
const odF = () => +db.cfg.odF || 0;
const odDue = () => { const f = odF(), l = odSt().last; if (f < 0) return false; if (!f || !l) return true; const d = new Date(l); d.setHours(0, 0, 0, 0); return Date.now() - d >= f * 864e5; };
let odT = null, odBusy = false, odWait = false, odMore = null;
// 3 s nach der letzten Änderung, bei laufender Eingabe spätestens nach 20 s
function odTouch() {
  OD.dirty = true; if (!odSt().on || !odDue()) return; const now = Date.now(); if (!odT) OD.t0 = now; clearTimeout(odT);
  odT = setTimeout(() => { odT = null; odRun(); }, Math.max(0, Math.min(3000, OD.t0 + 20000 - now)));
}
async function odRun(o = {}) {
  const auto = !o.manual && !o.pick, P = odAct(); if (!P || (auto && (P.st().need || !odDue()))) return;
  if (odBusy) { if (!auto) odMore = o; return; }
  odBusy = true; clearTimeout(odT); odT = null; const s0 = P.st(); if (!auto) { ui.odB = `Wird in ${P.name} gesichert …`; odDraw(); } odTxt('wird abgeglichen …');
  await odLock(async () => {
    if (odAct() !== P) return; // inzwischen in einem anderen Fenster gewechselt
    try {
      let i = 0; while (!await odStep(P, o)) if (++i > 3) throw odErr('net', 'Abgleich noch nicht fertig');
      if (!odWait) P.set({ need: null, err: null, errD: null, last: Date.now() });
    } catch (e) {
      const c = e.od || 'graph';
      if (c === 'conf') { P.set({ need: 'conf', err: null }); if (o.manual) setTimeout(() => odAsk(P, e.info), 0); }
      else if (c === 'login' || c === 'pw') P.set({ need: c, err: null });
      else { P.set({ errD: c === 'net' && e.message !== 'net' ? e.message : null, err: c === 'net' ? 'net' : e.od ? e.message : 'Unerwarteter Fehler: ' + e.message }); if (!e.od) console.error(e); }
    }
  });
  odBusy = false; ui.odB = null; const s1 = P.st(); if (s1.need || s1.err) OD.dirty = true;
  // ohne sichtbare Änderung nur die Kachel nachziehen, nicht den ganzen Bildschirm neu zeichnen
  if (auto && s0.need === s1.need && s0.err === s1.err && !/^#\/od/.test(location.hash)) odTxt(odTile() && odTile().t); else odDraw();
  odTag(P).catch(() => { }); if (odMore) { const m = odMore; odMore = null; return odRun(m); }
}
const odTxt = t => { const e = document.querySelector('.qbox .q-a span'); if (e && t) e.textContent = t; };
const odDraw = () => { if (odCalm()) render(); };
const odKopie = who => 'Kopie_' + todayStr() + '_' + new Date().toTimeString().slice(0, 8).replace(/:/g, '') + '_' + who + '.nbx';
// ein Durchgang; true = fertig, false = Stand hat sich währenddessen geändert, noch einmal
async function odStep(P, o) {
  const st = P.st(); odWait = false;
  if (odN() !== (OD.n || 0)) { odReload(localStorage.getItem(KEY)); OD.n = odN(); } // anderes Fenster hat inzwischen übernommen
  const [K, m] = await Promise.all([P.get('key'), P.meta(OD.file)]); if (!K) throw odErr('pw');
  if (m && m.eTag === st.etag && !OD.dirty && !o.pick) return true; // hier und dort nichts Neues
  const bs = await P.get('base'), base = bs ? JSON.parse(bs) : null; OD.dirty = false; const loc = odOut(), ls = canon(loc);
  // Stand und Datei gelten ab jetzt als gemeinsam; vv enthält alles, was in diesem Gerät steckt
  const done = async (env, meta, str, own) => { await odHistAdd(P, env.vv, str, own); await P.put('base', str); P.set({ etag: meta.eTag, rev: env.rev, ...(P.vv ? { vv: vvMax(P.st().vv, env.vv) } : {}) }); };
  const leer = !loc.classes.length && base && base.classes.length;
  if (m && m.eTag !== st.etag) {
    const env = await P.down(m);
    if (env.rev === st.rev && base) P.set({ etag: m.eTag });
    else {
      const rem = await odDec(env, K), rs = canon(rem);
      if (rs === ls) { await done(env, m, rs); return true; }
      const anc = await odAnc(P, env, base); let nd, up = false;
      if (anc && ls === canon(anc)) nd = rem;
      else {
        const C = { list: [], pick: o.pick }, whole = !anc || leer;
        if (whole) { nd = o.pick === 'l' ? loc : rem; up = o.pick === 'l'; } else { nd = odM3(anc, loc, rem, C, []); up = true; }
        if (!o.pick && (whole || C.list.length)) throw Object.assign(odErr('conf'), { info: { whole, env, n: C.list.length, where: whole ? [] : odWhere(C.list, loc, rem), lc: loc.classes.length, rc: (rem.classes || []).length } });
        if (whole || C.list.length) { const x = o.pick === 'l' ? rem : loc; if (x.classes && x.classes.length) await odCopy(P, odKopie(o.pick === 'l' ? env.dev || P.name : odDev), x, K); }
      }
      if (!odCalm()) { odWait = OD.dirty = true; return true; }
      if (canon(odOut()) !== ls) return false;
      await P.put('prev', ls); if (canon(odOut()) !== ls || !odCalm()) return false;
      odApply(nd); await done(env, m, rs); render(); if (!leer) o.pick = null; // gilt nur für die gezeigten Stellen
      if (!o.manual && !up) toast(`Stand aus ${P.name} übernommen`);
      return !up && canon(odOut()) === rs;
    }
  } else if (m && ls === bs) return true;
  if (leer && !o.pick) throw Object.assign(odErr('conf'), { info: { whole: true, leer: true, lc: 0, rc: base.classes.length } });
  if (leer && o.pick === 'r') { odApply(base); render(); return true; }
  if (bs && st.day !== todayStr()) { await P.put('tag', { d: todayStr(), s: bs }); P.set({ day: todayStr() }); }
  const env = await odEnc(ls, K);
  if (P.vv) { const s = P.st(), did = s.did || b64u(rnd(6)), ctr = (s.ctr || 0) + 1; P.set({ did, ctr }); env.vv = { ...s.vv, [did]: ctr }; }
  const nm = await P.up(OD.file, env, m && P.st().etag); if (!nm) { OD.dirty = true; return false; }
  await done(env, nm, ls, 1); return canon(odOut()) === ls;
}
// Stand vor den heutigen Änderungen als Tageskopie: gemerkt vor dem Sichern, hochgeladen danach (klappt es nicht, beim nächsten Mal)
async function odTag(P) {
  if (!P.st().on || !await P.get('tag')) return;
  await odLock(async () => {
    const t = await P.get('tag'), K = await P.get('key'); if (!t || !K) return;
    await odCopy(P, 'Tag_' + t.d + '.nbx', JSON.parse(t.s), K); await P.put('tag', null); await odTidy(P);
  });
}
const odCopy = async (P, name, d, K) => P.up(name, await odEnc(canon(d), K), null);
const odList = async P => (await P.list()).filter(x => /^(Tag|Kopie)_\d{4}-\d\d-\d\d.*\.nbx$/.test(x.name)).sort((a, b) => (a.t < b.t ? 1 : -1));
// Ausdünnen: 14 Tage alles, danach je Monat der erste Stand, nach einem Jahr weg
async function odTidy(P) {
  const ago = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), g = ago(OD.keep), y = ago(366), mon = new Set();
  const l = (await odList(P)).map(x => ({ ...x, d: x.name.split('_')[1].slice(0, 10) })).sort((a, b) => (a.d + a.name < b.d + b.name ? -1 : 1));
  for (const x of l) {
    if (x.d >= g) continue; const k = x.d.slice(0, 7);
    if (x.d >= y && x.name.startsWith('Tag_') && !mon.has(k)) { mon.add(k); continue; }
    await P.del(x);
  }
}
function odReload(s) { OD.dirty = true; let d = null; try { d = JSON.parse(s); } catch (e) { } const u = db.ui; db = d ? Object.assign(defaults(), d) : defaults(); db.ui = u; }

/* --- Fenster --- */
const odWhen = t => { if (!t) return 'noch nie'; const d = new Date(t), h = d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? 'heute ' + h : d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' }) + ' ' + h; };
function odAsk(P, i) {
  const kl = n => n + (n === 1 ? ' Klasse' : ' Klassen'), w = i.where || [], von = i.env ? ` (${i.env.dev || 'anderes Gerät'}, ${odWhen(i.env.t)})` : '';
  const txt = i.leer ? `<p>Auf diesem Gerät ist keine Klasse mehr, in ${P.name} aber schon.</p>`
    : i.whole ? `<p>In ${P.name} liegt schon ein anderer Stand. Welcher soll gelten?</p>`
      : `<p>Hier und in ${P.name}${esc(von)} wurde ${i.n === 1 ? 'eine Stelle' : i.n + ' Stellen'} verschieden geändert:</p><ul>${w.slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('')}${w.length > 8 ? `<li>und ${w.length - 8} weitere</li>` : ''}</ul><p>Alle anderen Änderungen von beiden Geräten bleiben erhalten. Was soll an diesen Stellen gelten?</p>`;
  overlay(`<h2>${i.whole ? 'Welcher Stand gilt?' : 'Verschieden geändert'}</h2>${txt}<button class="btn" data-od="r">${P.name}${i.whole ? ` · ${kl(i.rc)}` : ''}${esc(von)}</button><button class="btn sec" data-od="l">Dieses Gerät${i.whole ? ` · ${kl(i.lc)}` : ''}</button><button class="btn sec" data-x="close">Später entscheiden</button>${i.leer ? '' : `<p class="muted small">Der andere Stand bleibt ${OD.keep} Tage unter „Frühere Stände“ erhalten.</p>`}`, (e, ov) => {
    const b = e.target.closest('[data-od]'); if (b) { ov.remove(); if (odAct() === P) odRun({ pick: b.dataset.od }); } else if (e.target.closest('[data-x]')) ov.remove();
  });
}
// Passwort: beim ersten Gerät festlegen, bei jedem weiteren eingeben
async function odSetup(P) {
  let m, env; ui.odB = P.name + ' wird geprüft …'; ui.odE = null; render();
  try { m = await P.meta(OD.file); env = m ? await P.down(m) : null; } catch (e) { ui.odB = null; if (e.od === 'login') P.set({ need: 'login' }); else odFail(e.od === 'net' ? odNet(P, e.message) + ' Bitte versuch es noch einmal.' : e.message); return render(); }
  ui.odB = null; render(); env ? odPwEnter(P, env) : odPwNew(P);
}
const odUse = async (P, key, salt, it) => { await P.put('key', { key, salt, it }); P.set({ on: 1, need: null }); };
// Fertig eingerichtet: ist noch keine andere Cloud aktiv, gleich verwenden, sonst fragen
const odReady = P => { const a = odAct(); if (a && a !== P) { render(); odSwitch(P); } else odGo(P); };
async function odGo(P) { await odLock(async () => { localStorage.setItem(ODC, P.id); OD.dirty = true; }); render(); return odRun({ manual: 1 }); }
function odSwitch(P) {
  const a = odAct(); if (!a) return odGo(P); if (a === P) return;
  overlay(`<h2>Zu ${P.name} wechseln?</h2><p>Ab jetzt sichert die Notenbox in ${P.name}. ${a.name} bleibt eingerichtet, wird aber nicht mehr aktualisiert.</p><p class="note">Bitte wechsle auch auf deinen anderen Geräten, sonst gleichen sie sich nicht mehr ab.</p><div class="row"><button class="btn sec" data-x="close">Abbrechen</button><button class="btn" data-od="ok">Wechseln</button></div>`, (e, ov) => {
    if (e.target.closest('[data-x]')) return ov.remove(); if (e.target.closest('[data-od]')) { ov.remove(); if (/^#\/od\/./.test(location.hash)) nav('od'); odGo(P); }
  });
}
function odRemove(P) {
  const act = odAct() === P, more = act && odAll().some(x => x !== P && x.st().on);
  overlay(`<h2>${P.name} entfernen?</h2><p>Die Notenbox meldet sich auf diesem Gerät bei ${P.name} ab. Deine Daten in der App bleiben, und die Sicherung in ${P.name} wird nicht gelöscht.</p>${act ? `<p class="note">Danach ist keine Cloud aktiv.${more ? ' Wähl auf der Seite „Sicherung“ eine andere aus, damit weiter automatisch gesichert wird.' : ''}</p>` : ''}<div class="row"><button class="btn sec" data-x="close">Abbrechen</button><button class="btn danger" data-od="ok">Entfernen</button></div>`, async (e, ov) => {
    if (e.target.closest('[data-x]')) return ov.remove(); if (!e.target.closest('[data-od]')) return; ov.remove(); await odForget(P); nav('od'); render(); toast(P.name + ' entfernt');
  });
}
async function odForget(P) {
  await odLock(async () => { if (odAct() === P) { clearTimeout(odT); odT = null; localStorage.setItem(ODC, ''); } if (P.bye && P.st().acct) await Promise.race([P.bye().catch(() => { }), new Promise(r => setTimeout(r, 3000))]); try { await P.reset(); } catch (e) { } });
}
function odPwNew(P, old) {
  const ov = overlay(`<h2>Passwort festlegen</h2><p>Mit diesem Passwort wird die Sicherung in ${P.name} verschlüsselt, bevor sie dein Gerät verlässt. Auf jedem weiteren Gerät gibst du es einmal ein.</p><p class="note">Bewahre es gut auf. Ohne das Passwort kann niemand die Sicherung öffnen, und es lässt sich nicht wiederherstellen.</p>
    <label>Passwort (mindestens 10 Zeichen) <input type="password" name="a" autocomplete="new-password"></label><label>Noch einmal <input type="password" name="b" autocomplete="new-password"></label><p class="ode" hidden></p>
    <div class="row"><button class="btn sec" data-x="close">Abbrechen</button><button class="btn" data-od="ok">Festlegen</button></div>`, async (e, ov) => {
    if (e.target.closest('[data-x]')) return ov.remove(); const b = e.target.closest('[data-od]'); if (!b || b.disabled) return;
    const v = n => ov.querySelector(`[name=${n}]`).value, er = t => { const x = ov.querySelector('.ode'); x.hidden = false; x.textContent = t; };
    if (v('a').length < 10) return er('Bitte mindestens 10 Zeichen.'); if (v('a') !== v('b')) return er('Die beiden Eingaben sind verschieden.');
    b.disabled = true; b.textContent = 'Moment …';
    try {
      const salt = b64(rnd(16)), key = await odKey(v('a'), salt, OD.it);
      if (old) { const m = await P.meta(OD.file); if (m) await P.ren(m, `Altes_Passwort_${Date.now()}.nbx`); } // Datei mit unbekanntem Passwort zur Seite legen, nicht löschen
      await P.clr(); P.set({ etag: null, rev: null, day: null, vv: null }); await odUse(P, key, salt, OD.it); ov.remove(); odReady(P);
    } catch (x) { b.disabled = false; b.textContent = 'Festlegen'; er(x.od === 'net' ? 'Keine Verbindung. Bitte versuch es noch einmal.' : x.message); }
  }); ov.querySelector('input').focus();
}
function odPwEnter(P, env, then) {
  const ov = overlay(`<h2>Passwort eingeben</h2><p>${then ? 'Dieser Stand' : `In ${P.name} liegt schon eine Sicherung`} (${esc(env.dev || '')}, ${odWhen(env.t)}). ${then ? 'Er wurde mit einem anderen Passwort verschlüsselt.' : 'Gib das Passwort ein, das du dafür festgelegt hast.'}</p><label>Passwort <input type="password" name="a" autocomplete="current-password"></label><p class="ode" hidden></p>
    <div class="row"><button class="btn sec" data-x="close">Abbrechen</button><button class="btn" data-od="ok">OK</button></div>${then ? '' : '<button class="btn sec" data-od="neu">Passwort vergessen</button>'}`, async (e, ov) => {
    if (e.target.closest('[data-x]')) return ov.remove(); const b = e.target.closest('[data-od]'); if (!b || b.disabled) return;
    if (b.dataset.od === 'neu') { if (confirm(`Neu beginnen mit dem Stand dieses Geräts und einem neuen Passwort? Die bisherige Datei bleibt in ${P.name} liegen, ist ohne das alte Passwort aber nicht lesbar.`)) { ov.remove(); odPwNew(P, true); } return; }
    b.disabled = true; b.textContent = 'Moment …';
    try { const key = await odKey(ov.querySelector('[name=a]').value, env.s, env.it), K = { key, salt: env.s, it: env.it }, d = await odDec(env, K); ov.remove(); if (then) return then(d); await odUse(P, key, env.s, env.it); await odFirst(P); odReady(P); }
    catch (x) { b.disabled = false; b.textContent = 'OK'; const p = ov.querySelector('.ode'); p.hidden = false; p.textContent = x.od === 'pw' ? 'Das Passwort stimmt nicht.' : x.message; }
  }); ov.querySelector('input').focus();
}
// Leeres Gerät: den Stand aus der Cloud ohne Rückfrage holen (der leere Stand gilt als gemeinsamer)
const odFirst = async P => { if (!db.classes.length && !((db.pool && db.pool.list) || []).length && !(await P.get('base'))) { const s = canon(odOut()); await P.put('base', s); await odHistAdd(P, {}, s); } };

// Fertiger Text, falls die Schule fremde Apps erst freigeben muss (nur OneDrive)
const odItText = () => `Hallo,\n\nich möchte die Web-App „Notenbox“ mit meinem Schulkonto verbinden, damit sie meine Aufzeichnungen verschlüsselt in meinem OneDrive sichert. Bitte erteilt dafür die Administratorzustimmung:\n\nhttps://login.microsoftonline.com/${OD_ID.tid === 'common' ? 'organizations' : OD_ID.tid}/adminconsent?client_id=${OD_ID.one}&redirect_uri=${encodeURIComponent(odUri())}\n\nAnwendungs-ID: ${OD_ID.one}\nBerechtigung: Files.ReadWrite.AppFolder (delegiert). Die App kann damit nur ihren eigenen Ordner „Apps/Notenbox“ im OneDrive der angemeldeten Person lesen und schreiben, keine anderen Dateien.\nDie Daten werden am Gerät verschlüsselt (AES-256), bevor sie hochgeladen werden. Es gibt keinen eigenen Server.\n\nVielen Dank`;
const odItBox = () => `<details class="odd" ${/IT/.test(odE()) ? 'open' : ''}><summary>Microsoft verlangt eine Genehmigung durch den Administrator?</summary><p>Dann muss eure Schul-IT die Notenbox einmal freigeben. Diesen Text kannst du ihr schicken:</p><p class="odt">${esc(odItText())}</p><button class="btn sec" ${A('odItCopy')}>Text kopieren</button></details>
    <details class="odd"><summary>Microsoft meldet einen Fehler mit „redirect URI“ oder „Umleitungs-URI“?</summary><p>Dann muss in der App-Registrierung genau diese Adresse als „Single-Page-Anwendung“ stehen:</p><p><code>${esc(odUri())}</code></p></details>`;
const odWarn = (t, l, a) => `<div class="card due odw"><p>${esc(t)}</p>${l ? `<button class="btn" ${a}>${l}</button>` : ''}</div>`;
// Was gerade fehlt oder schiefgeht, sonst leer
function odNeed(P) {
  const st = P.st();
  if (st.need === 'login') return odWarn(`${P.org} möchte, dass du dich neu anmeldest. ${odAct() === P ? `Bis dahin wird nur auf diesem Gerät gespeichert. Gibt es dein Konto nicht mehr, entferne ${P.name} und sichere von Hand oder in einer anderen Cloud.` : ''}`, 'Neu anmelden', A('odLogin', P.id));
  if (!st.on || st.need === 'pw') return odWarn(st.on ? 'Das Passwort der Sicherung wird gebraucht.' : 'Du bist angemeldet. Jetzt fehlt noch das Passwort für die Sicherung.', 'Weiter', A('odSetup', P.id));
  if (odAct() !== P) return '';
  if (st.need === 'conf') return odWarn(`Hier und in ${P.name} stehen verschiedene Angaben. Es wird nichts überschrieben, bis du entscheidest.`, 'Ansehen und entscheiden', A('odNow'));
  return st.err ? odWarn(st.err === 'net' ? odNet(P, st.errD) + ' ' + odNach() : st.err) : '';
}
const odRow = (tone, ic, t, sub, act, end) => `<button class="zr" ${act}><i class="zi ${tone}">${icon(ic, 24)}</i><span><b>${t}</b><small>${esc(sub)}</small></span>${end || '<i class="zg">›</i>'}</button>`;
// Zeile einer Cloud: eingerichtet mit Kreis zum Wählen (ein Tipp auf den Rest öffnet sie), sonst „Verbinden“
function odCl(P) {
  const st = P.st(), on = odAct() === P, bad = st.need || (st.err && st.err !== 'net'), go = A('nav', 'od/' + P.id);
  if (!st.on) return odRow('cl', 'cloud', P.name, st.acct ? 'Passwort fehlt noch' : odAll().some(x => x.st().on) ? 'Noch nicht eingerichtet' : P.sub, go, `<i class="zv">${st.acct ? 'Weiter' : 'Verbinden'}</i>`);
  return `<div class="zr zw${on ? ' on' : ''}"><button class="ra" role="radio" aria-checked="${on}" aria-label="${P.name} verwenden" ${A('odSwitch', P.id)}><i></i></button><button class="zt" ${go}><span><b>${P.name}</b><small>${on ? 'Zuletzt ' + odWhen(st.last) : st.last ? 'Pausiert, zuletzt ' + odWhen(st.last) : 'Pausiert, noch nichts gesichert'}</small></span>${on ? `<i class="zp${bad ? ' w' : ''}">${bad ? 'bitte ansehen' : 'aktiv'}</i>` : '<i class="zg">›</i>'}</button></div>`;
}
// Seite „Sicherung“ (#/od): oben die Clouds, unten die Dateien
function OdView() {
  const P = odAct(), l = odAll(), any = l.some(x => x.st().on), f = OD_F.find(x => x[0] === odF());
  return `${topBar('Sicherung', '', '')}<main class="zs">${ui.odB ? `<p class="note" role="status">${esc(ui.odB)}</p>` : ''}${odE() ? odWarn(odE()) : ''}${P ? odNeed(P) : any ? odWarn('Im Moment ist keine Cloud aktiv. Tippe auf den Kreis neben der Cloud, die du verwenden möchtest.') : ''}
    <h3>In der Cloud</h3><div class="zc"><div role="radiogroup" aria-label="Aktive Cloud">${l.map(odCl).join('')}</div>${P ? `<div class="zn zo"><button class="btn" ${A('odSave')} ${ui.odB ? 'disabled' : ''}>Jetzt in ${P.name} sichern</button></div>` + odRow('pl', 'sliders', 'Einstellungen', `Sichert ${f ? f[1] : ''}`, A('nav', 'od/ein')) + odRow('pl', 'hist', 'Frühere Stände', 'Einen älteren Stand zurückholen', A('odHist')) : ''}</div>
    ${any ? '' : `<p class="muted small">Automatisch und verschlüsselt.${l.length > 1 ? ' Eine Cloud genügt.' : ''}</p>`}
    <h3>Als Datei</h3><div class="zc">${odRow('sh', 'share', 'Teilen', 'E-Mail, Teams, WhatsApp …', A('bkFile', 'share'))}${odRow('dn', 'down', 'Herunterladen', 'Auf diesem Gerät speichern', A('bkFile', 'down'))}</div>
    <p class="muted small">Letzte Datei: ${db.lastBackup ? fmtDate(db.lastBackup) : 'noch keine'}. Dateien sind nicht verschlüsselt.</p></main>`;
}
// Teilen oder Herunterladen: Format wählen. Die Dateien entstehen schon beim Öffnen, weil das Teilen-Fenster nur kurz nach dem Tippen aufgehen darf.
function bkFile(mode) {
  const share = mode === 'share', F = { xlsx: null, txt: null }, mk = k => (F[k] = F[k] || backupFile(k).catch(e => { F[k] = null; throw e; }));
  const ov = overlay(`<h2>${share ? 'Teilen als …' : 'Herunterladen als …'}</h2><div class="zc zb">${odRow('dn', 'table', 'Excel-Datei', 'Zum Ansehen und Bearbeiten, auch wieder einspielbar', 'data-f="xlsx"')}${odRow('pl', 'blatt', 'Textdatei', 'Klein, nur zum Wiedereinspielen in die Notenbox', 'data-f="txt"')}</div><p class="note" role="status" hidden></p><button class="btn sec" data-x="close">Schließen</button>`, async (e, ov) => {
    if (e.target.closest('[data-x]')) return ov.remove(); const b = e.target.closest('[data-f]'); if (!b || b.disabled) return;
    const say = t => { const p = ov.querySelector('.note'); p.hidden = !t; p.textContent = t; }, done = () => { db.lastBackup = todayStr(); save(); render(); };
    b.disabled = true; let f; const w = setTimeout(() => say('Die Datei wird erstellt …'), 300);
    try { f = await mk(b.dataset.f); } catch (x) { console.error(x); clearTimeout(w); b.disabled = false; return say('Die Datei konnte nicht erstellt werden. Versuch es noch einmal oder nimm das andere Format.'); }
    clearTimeout(w); say(''); b.disabled = false;
    if (!share) { saveFile(f); done(); toast('Gespeichert im Ordner „Downloads“'); return ov.remove(); }
    let can = false; try { can = !!navigator.share && !!navigator.canShare && navigator.canShare({ files: [f] }); } catch (x) { }
    if (can) try { await navigator.share({ files: [f] }); done(); toast('Fertig'); return ov.remove(); }
      catch (x) { if (x && x.name === 'AbortError') return; if (x && x.name === 'NotAllowedError' && !b.dataset.n) { b.dataset.n = 1; return say('Die Datei ist fertig. Bitte tippe noch einmal darauf.'); } console.error(x); }
    saveFile(f); done(); say(`Dieses Gerät kann ${b.dataset.f === 'xlsx' ? 'Excel-Dateien' : 'die Datei'} nicht direkt teilen. Deine Datei liegt jetzt im Ordner „Downloads“, von dort kannst du sie teilen.`);
  });
  setTimeout(() => { mk('txt').catch(() => { }); mk('xlsx').catch(() => { }); }, 50); return ov;
}
const odSvg = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const OD_HIN = [['<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 'Deine Daten liegen verschlüsselt in deinem eigenen Cloud-Konto. Ohne dein Passwort kann sie niemand lesen.'],
  ['<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>', 'Bewahre das Passwort gut auf. Es lässt sich nicht wiederherstellen.'],
  ['<path d="M3 10l9-5 9 5-9 5z"/><path d="M7 12.5V17c3 2 7 2 10 0v-4.5"/>', 'Bitte kläre mit deiner Schule, ob du Schülerdaten in dieser Cloud speichern darfst.']];
// #/od/ein: Einstellungen für alle Clouds, #/od/<Cloud>: verbinden, wählen, entfernen
function OdSet(id) {
  const P = CL[id];
  if (!P) return `${topBar('Einstellungen', '', '')}<main><label class="card odx odq"><span><b>Wie oft sichern?</b><small>Nur solange die Notenbox offen ist</small></span><select id="odf">${OD_F.map(([v, t]) => `<option value="${v}" ${v === odF() ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="card odx"><span><b>Kontaktdaten mitsichern</b><small>Telefon, SV-Nummer usw. aus der Schulliste, ebenfalls verschlüsselt</small></span><input type="checkbox" id="odx" ${db.cfg.odX ? 'checked' : ''}></label></main>`;
  const st = P.st(), h = (ui.odB ? `<p class="note" role="status">${esc(ui.odB)}</p>` : '') + (odE() ? odWarn(odE()) : '');
  if (!st.acct) return `${topBar(P.name + ' verbinden', '', '')}<main class="zs">${h}<div class="hin">${OD_HIN.map(([d, t]) => `<div>${odSvg(d)}<span>${t}</span></div>`).join('')}</div><button class="btn" ${A('odLogin', P.id)}>Mit ${P.org} anmelden</button><p class="muted small">Den Ordner legt die Notenbox selbst an. Auf andere Dateien greift sie nicht zu. <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutz</a></p>${P.id === 'one' ? odItBox() : ''}</main>`;
  return `${topBar(P.name, '', '')}<main class="zs">${h}${odNeed(P)}<div class="card odi"><p>Konto: <b>${esc(st.acct)}</b></p><p>Letzte Sicherung: <b>${odWhen(st.last)}</b></p></div>${st.on && odAct() !== P ? `<button class="btn" ${A('odSwitch', P.id)}>Als aktive Cloud verwenden</button>` : ''}<button class="btn danger" ${A('odOff', P.id)}>${P.name} entfernen</button></main>`;
}
// Startseite: Kachel und Hinweis
const odTile = () => {
  const P = odAct(); if (!P) return odAll().some(x => x.st().on) ? { warn: true, w: ['Keine Cloud aktiv', 'bitte eine auswählen'], t: 'keine Cloud aktiv', off: 1 } : null;
  const st = P.st(), alt = Date.now() - (st.last || 0) > 864e5 * Math.max(db.cfg.bkDays || 7, odF() + 1), l = 'letzte Sicherung ' + odWhen(st.last);
  const w = st.need === 'conf' ? [`Hier und in ${P.name} verschieden geändert`, 'bitte entscheiden'] : st.need ? [`${P.name} sichert gerade nicht`, 'bitte neu anmelden, ' + l] : st.err && st.err !== 'net' ? [`${P.name} sichert gerade nicht`, l] : alt ? [`Länger nicht in ${P.name} gesichert`, l] : null;
  if (w && st.need === 'pw') w[1] = 'Passwort eingeben, ' + l;
  return { warn: !!w, w, t: st.need ? 'bitte ansehen' : P.name + ' ' + odWhen(st.last), name: P.name };
};

Object.assign(actions, {
  odItCopy: () => navigator.clipboard.writeText(odItText()).then(() => toast('Text kopiert'), () => toast('Kopieren nicht möglich, bitte den Text markieren')),
  bkFile: m => bkFile(m),
  odSave: async () => {
    const P = odAct(); if (!P) return; await new Promise(r => setTimeout(r, 50)); toast(`Wird in ${P.name} gesichert …`); const t0 = Date.now(); await odRun({ manual: 1 }); while (odBusy) await new Promise(r => setTimeout(r, 100));
    const s = P.st(); if (!s.need && !s.err && s.last >= t0) return toast(`In ${P.name} gesichert`); if (s.need === 'conf') return;
    if (s.err === 'net') return toast(odNet(P, s.errD) + ' ' + odNach()); toast('Nicht gesichert');
  },
  odLogin: id => odLogin(CL[id]), odSetup: id => odSetup(CL[id]), odNow: () => odRun({ manual: 1 }), odSwitch: id => odSwitch(CL[id]), odOff: id => odRemove(CL[id]),
  odHist: async () => {
    const P = odAct(); let l; if (!P) return; try { l = await odList(P); } catch (e) { return toast(e.od === 'net' ? 'Keine Verbindung zu ' + P.name : 'Bitte zuerst neu anmelden'); }
    const nm = x => { const p = x.name.replace('.nbx', '').split('_'); return p[0] === 'Tag' ? 'Stand vor dem ' + fmtDate(p[1]) : `Kopie vom ${fmtDate(p[1])}, ${(p[2] || '').slice(0, 2)}:${(p[2] || '').slice(2, 4)} (${p[3] || ''})`; };
    overlay(`<h2>Frühere Stände</h2><p class="muted small">Die Notenbox hebt für jeden Tag mit Änderungen den Stand davor auf: ${OD.keep} Tage lang alle, danach ein Jahr lang einen pro Monat.</p>${l.map(x => `<button class="btn sec" data-od="${esc(x.name)}">${esc(nm(x))}</button>`).join('') || '<p>Noch keine vorhanden.</p>'}<button class="btn sec" data-x="close">Schließen</button>`, async (e, ov) => {
      if (e.target.closest('[data-x]')) return ov.remove(); const b = e.target.closest('[data-od]'); if (!b || b.disabled) return; b.disabled = true;
      try {
        const m = await P.meta(b.dataset.od), env = await P.down(m), K = await P.get('key');
        const use = d => { if (!confirm(`Diesen Stand mit ${d.classes.length} Klasse(n) einspielen? Er gilt danach auf allen Geräten. Der jetzige Stand wird vorher als Kopie aufgehoben.`)) return; odCopy(P, odKopie(odDev), odOut(), K).then(c => { if (!c) throw 0; odApply(d); render(); toast('Früherer Stand eingespielt'); odRun({ manual: 1 }); }).catch(() => toast('Kopie nicht möglich, es wurde nichts verändert')); };
        ov.remove(); if (K && env.s === K.salt) use(await odDec(env, K)); else odPwEnter(P, env, use);
      } catch (x) { toast('Dieser Stand lässt sich gerade nicht öffnen'); b.disabled = false; }
    });
  }
});
const odForgetAll = async () => { for (const P of Object.values(CL)) await odForget(P); };

/* --- Wann abgeglichen wird --- */
document.addEventListener('change', e => { if (e.target.id === 'odf') { db.cfg.odF = +e.target.value; e.target.blur(); save(); return; } if (e.target.id !== 'odx') return; if (e.target.checked) db.cfg.odX = 1; else delete db.cfg.odX; e.target.blur(); save(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden || odT) odRun(); });
window.addEventListener('online', () => odRun());
window.addEventListener('storage', e => {
  if (e.key === ODC) { OD.dirty = true; return odDraw(); }
  if (e.key !== KEY) return; odReload(e.newValue); OD.n = odN(); if (!document.querySelector('.ov, .dly')) render();
});
setInterval(() => { if (!document.hidden && odSt().on) odRun(); }, 30000);
window.addEventListener('focus', () => { if (Date.now() - (odSt().last || 0) > 5000) odRun(); });
setInterval(() => { if (odWait && odCalm()) odRun(); }, 2000);
OD.n = odN(); OD.dirty = true;
if (window.OD_RET) odReturn(window.OD_RET); else setTimeout(() => odRun(), 0);
if (/^#\/od/.test(location.hash)) render();
