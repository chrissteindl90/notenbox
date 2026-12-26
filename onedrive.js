/* ---------- Automatische Sicherung in OneDrive (Schulkonto) ----------
   Anmeldung: Microsoft Entra, Autorisierungscode mit PKCE (SPA, ohne Geheimnis). Rechte: nur der eigene App-Ordner.
   In OneDrive liegt nur eine verschlüsselte Datei (Passwort → PBKDF2 → AES-GCM). Schlüssel und letzter gemeinsamer
   Stand liegen in IndexedDB, der Rest in localStorage. Beim Abgleich wird immer mit dem letzten gemeinsamen Stand
   verglichen (3 Wege): getrennte Änderungen werden zusammengeführt, bei echten Widersprüchen wird gefragt. */
// tid: solange die Registrierung auf „nur eigene Organisation“ steht, die ID der Schule. Für alle Schulen: in Entra auf
// „beliebige Organisation und persönliche Konten“ umstellen und hier 'common' eintragen, sonst ist nichts zu ändern.
const OD = {
  cid: '72ea754f-a45c-4fb5-a1f6-4df0de127552', tid: '1a8d4ef9-f229-45de-ae74-75d4ebbbb8a9',
  scope: 'openid profile offline_access Files.ReadWrite.AppFolder',
  graph: 'https://graph.microsoft.com/v1.0/me/drive/special/approot', file: 'Notenbox.nbx', keep: 14, it: 600000
};
OD.auth = `https://login.microsoftonline.com/${OD.tid}/oauth2/v2.0/`;
const ODK = 'notenbox.od', ODP = 'notenbox.odp';
const odUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
const odSt = () => { try { return JSON.parse(localStorage.getItem(ODK)) || {}; } catch (e) { return {}; } };
const odSet = o => { const s = Object.assign(odSt(), o); Object.keys(s).forEach(k => s[k] == null && delete s[k]); localStorage.setItem(ODK, JSON.stringify(s)); return s; };
const odDev = /Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Handy' : 'Computer';
const odErr = (code, msg) => Object.assign(new Error(msg || code), { od: code });

/* --- Ablage für Schlüssel und gemeinsamen Stand --- */
const odDb = (mode, fn) => new Promise((ok, no) => {
  const r = indexedDB.open('notenbox-od', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error);
  r.onsuccess = () => { const t = r.result.transaction('k', mode), q = fn(t.objectStore('k')); t.oncomplete = () => { r.result.close(); ok(q && q.result); }; t.onerror = t.onabort = () => { r.result.close(); no(t.error); }; };
});
const odGet = k => odDb('readonly', s => s.get(k)), odPut = (k, v) => odDb('readwrite', s => s.put(v, k)), odClr = () => odDb('readwrite', s => s.clear());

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
async function odAuthUrl(silent) {
  const v = b64u(rnd(48)), state = b64u(rnd(12)), ch = b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))), a = odSt().acct;
  const q = { client_id: OD.cid, response_type: 'code', redirect_uri: odUri(), response_mode: 'fragment', scope: OD.scope, state, code_challenge: ch, code_challenge_method: 'S256' };
  if (silent) q.prompt = 'none'; else if (!a) q.prompt = 'select_account';
  if (a) q.login_hint = a;
  return { url: OD.auth + 'authorize?' + new URLSearchParams(q), v, state };
}
async function odToken(body) {
  let r, j; try { r = await fetch(OD.auth + 'token', { method: 'POST', body: new URLSearchParams({ client_id: OD.cid, scope: OD.scope, ...body }) }); j = await r.json(); } catch (e) { throw odErr('net'); }
  if (!r.ok) throw odErr(r.status >= 500 || r.status === 429 ? 'net' : 'login', odMsg(j.error, j.error_description));
  let acct; try { const p = JSON.parse(new TextDecoder().decode(unb64(j.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))); acct = p.preferred_username || p.name; } catch (e) { }
  OD.at = j.access_token; OD.exp = Date.now() + (j.expires_in - 120) * 1000;
  return { rt: j.refresh_token, acct };
}
const odCode = (code, v) => odToken({ grant_type: 'authorization_code', code, redirect_uri: odUri(), code_verifier: v });
// Fehlertexte von Microsoft in verständliche Sätze übersetzen
function odMsg(err, desc) {
  const n = (/AADSTS(\d+)/.exec(desc || '') || [])[1];
  if (['65001', '90094', '90095', '90093', '900941'].includes(n)) return 'Eure Schul-IT muss die Notenbox zuerst freigeben. Bitte sie um die „Administratorzustimmung“ für die App „Notenbox“ (' + n + ').';
  if (n === '65004' || err === 'access_denied') return 'Der Zugriff wurde nicht erlaubt. Hast du selbst abgebrochen, versuch es noch einmal. Stand dort „Administratorgenehmigung erforderlich“, muss eure Schul-IT die App „Notenbox“ freigeben.';
  if (n === '50105') return 'Dein Konto ist für die Notenbox nicht zugelassen. Das kann eure Schul-IT ändern (50105).';
  if (n === '53003' || n === '53000' || n === '53001') return 'Eine Sicherheitsregel eurer Schule verhindert die Anmeldung auf diesem Gerät. Frag eure Schul-IT (' + n + ').';
  if (n === '9002326') return 'Die Adresse der App ist bei Microsoft nicht als „Single-Page-Anwendung“ eingetragen (9002326).';
  return 'Die Anmeldung bei Microsoft hat nicht geklappt' + (n ? ' (' + n + ')' : err ? ' (' + err + ')' : '') + '.';
}
async function odLogin() {
  try { const a = await odAuthUrl(false); localStorage.setItem(ODP, JSON.stringify({ v: a.v, state: a.state })); location.assign(a.url); }
  catch (e) { toast('Anmeldung konnte nicht gestartet werden'); }
}
// Erneuern im Hintergrund: Microsoft lässt Web-Apps nur 24 Stunden, danach unsichtbar neu anmelden, solange der Browser angemeldet ist
async function odSilent() {
  const a = await odAuthUrl(true), f = document.createElement('iframe'); f.style.display = 'none'; f.src = a.url; document.body.appendChild(f);
  try {
    const h = await new Promise(ok => { const t0 = Date.now(), t = setInterval(() => { let x = ''; try { x = f.contentWindow.location.hash; } catch (e) { } if (/(code|error)=/.test(x) || Date.now() - t0 > 12000) { clearInterval(t); ok(x); } }, 80); });
    const p = new URLSearchParams(h.slice(1)); if (p.get('state') !== a.state || !p.get('code')) throw odErr('login'); return await odCode(p.get('code'), a.v);
  } finally { f.remove(); }
}
async function odAt() {
  if (OD.at && Date.now() < OD.exp) return OD.at;
  if (!navigator.onLine) throw odErr('net');
  const st = odSt(); let r;
  try { if (!st.rt) throw odErr('login'); r = await odToken({ grant_type: 'refresh_token', refresh_token: st.rt }); }
  catch (e) { if (e.od !== 'login') throw e; r = await odSilent(); }
  if (st.acct && r.acct && r.acct !== st.acct) { OD.at = null; throw odErr('login'); }
  odSet({ rt: r.rt || st.rt }); return OD.at;
}
// Rückkehr von der Microsoft-Seite (die Antwort hat index.html vor dem Start der App aus der Adresse genommen)
async function odReturn(ret) {
  const p = new URLSearchParams(ret); let w = null; try { w = JSON.parse(localStorage.getItem(ODP)); } catch (e) { } localStorage.removeItem(ODP);
  nav('od/ein');
  if (!w || p.get('state') !== w.state) { ui.odE = 'Die Anmeldung ist abgelaufen. Bitte versuch es noch einmal.'; return render(); }
  if (p.get('error')) { ui.odE = odMsg(p.get('error'), p.get('error_description')); return render(); }
  try {
    ui.odB = 'Anmeldung wird abgeschlossen …'; render(); const r = await odCode(p.get('code'), w.v), st = odSt();
    if (st.acct && r.acct && st.acct !== r.acct) { await odClr(); localStorage.removeItem(ODK); }
    odSet({ rt: r.rt, acct: r.acct || 'Schulkonto', need: null, err: null }); ui.odB = null; ui.odE = null; render();
    if (odSt().on) odRun({ manual: 1 }); else await odSetup();
  } catch (e) { ui.odB = null; ui.odE = e.od === 'net' ? 'Keine Verbindung. Bitte versuch es noch einmal.' : e.message; render(); }
}

/* --- OneDrive (Microsoft Graph) --- */
async function odApi(url, o = {}) {
  const at = await odAt(), w = ({ POST: 'Hochladen', PATCH: 'Umbenennen', DELETE: 'Aufräumen' })[o.method] || 'Lesen'; let r;
  try { r = await fetch(url, { cache: 'no-store', ...o, headers: { Authorization: 'Bearer ' + at, ...(o.headers || {}) } }); } catch (e) { throw odErr('net', w + ' nicht möglich'); }
  if (r.status === 401) { OD.at = null; if (!o.again) return odApi(url, { ...o, again: 1 }); throw odErr('login'); }
  if (r.ok || [404, 409, 412].includes(r.status)) return r;
  let c = ''; try { c = (await r.clone().json()).error.code; } catch (e) { }
  if (r.status === 429 || (r.status >= 500 && r.status !== 507)) { // vorübergehend: einmal kurz warten und noch einmal
    if (!o.retry) { await new Promise(ok => setTimeout(ok, 2000)); return odApi(url, { ...o, retry: 1 }); }
    throw odErr('net', `${w}: ${r.status} ${c}`);
  }
  throw odErr('graph', r.status === 507 ? 'Dein OneDrive ist voll.' : r.status === 403 ? 'OneDrive verweigert den Zugriff (403 ' + c + '). Prüf in den API-Berechtigungen, ob Files.ReadWrite.AppFolder eingetragen ist.' : `OneDrive meldet einen Fehler (${w}: ${r.status} ${c}).`);
}
const odBad = (r, w) => odErr('net', w + ': ' + r.status);
// ohne $select: mit $select kann die Download-Adresse in der Antwort fehlen
const odMeta = async n => { const r = await odApi(`${OD.graph}:/${n}`); if (r.status === 404) return null; if (!r.ok) throw odBad(r, 'Lesen'); return r.json(); };
async function odDown(m) {
  const u = m['@microsoft.graph.downloadUrl'] || m['@content.downloadUrl']; let r = null;
  if (u) try { r = await fetch(u, { cache: 'no-store' }); } catch (e) { }
  if (!r || !r.ok) r = await odApi(`${OD.graph}:/${m.name}:/content`);
  if (!r.ok) throw odBad(r, 'Laden');
  let j; try { j = await r.json(); } catch (e) { } if (!j || j.f !== 'notenbox-od' || !j.d) throw odErr('graph', 'Die Datei in OneDrive ist beschädigt oder keine Notenbox-Sicherung. Es wurde nichts verändert.'); return j;
}
// Hochladen nur, wenn die Datei noch die bekannte ist (etag) bzw. noch nicht existiert (etag leer); sonst null
async function odUp(n, env, etag) {
  const r = await odApi(`${OD.graph}:/${n}:/createUploadSession`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(etag ? { 'If-Match': etag } : {}) }, body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': etag ? 'replace' : 'fail' } }) });
  if (r.status === 409 || r.status === 412) return null; if (!r.ok) throw odBad(r, 'Hochladen');
  const u = (await r.json()).uploadUrl, body = new TextEncoder().encode(JSON.stringify(env)), step = 320 * 1024 * 12; let q;
  for (let i = 0; i < body.length; i += step) {
    const e = Math.min(i + step, body.length);
    try { q = await fetch(u, { method: 'PUT', headers: { 'Content-Range': `bytes ${i}-${e - 1}/${body.length}` }, body: body.subarray(i, e) }); } catch (x) { throw odErr('net', 'Hochladen nicht möglich'); }
    if (q.status === 409 || q.status === 412) return null; if (!q.ok) throw odBad(q, 'Hochladen');
  }
  const m = await q.json(); return m.eTag ? m : odMeta(n);
}

/* --- Zusammenführen --- */
const isO = x => x && typeof x === 'object' && !Array.isArray(x);
const canon = x => JSON.stringify(x, (k, v) => (isO(v) ? Object.keys(v).sort().reduce((o, y) => { o[y] = v[y]; return o; }, {}) : v));
const same = (a, b) => a === b || (a !== undefined && b !== undefined && canon(a) === canon(b));
const idArr = a => Array.isArray(a) && a.every(x => isO(x) && x.id != null) && new Set(a.map(x => x.id)).size === a.length;
const objArr = a => Array.isArray(a) && a.every(isO);
// b = letzter gemeinsamer Stand, l = dieses Gerät, r = OneDrive; Widersprüche landen in C.list, dort gilt C.pick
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
  return /^(#\/?|#\/od(\/ein)?|#\/c\/[^/]+)?$/.test(location.hash) && !document.querySelector('.ov, .dly, .toast.undo') && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) && ![ui.cp, ui.sw, ui.t8, ui.sh].some(run);
};
function odApply(d) {
  const old = db, alt = (db.pool && db.pool.list) || [], both = db.cfg.odX && d.cfg && d.cfg.odX, nd = Object.assign(defaults(), JSON.parse(JSON.stringify(d)));
  nd.ui = old.ui; if (old.lastBackup) nd.lastBackup = old.lastBackup; if (nd.pool && nd.pool.list && !both) plMerge(nd.pool.list, alt);
  try { localStorage.setItem(KEY, JSON.stringify(nd)); } catch (e) { throw odErr('graph', 'Der Speicher dieses Geräts ist voll. Es wurde nichts verändert.'); }
  db = nd; mig67(); sortAllSt(); db.custom = db.custom || [];
  (old.custom || []).forEach(x => { const i = DISCS.findIndex(y => y.id === x.id); if (i >= 0) DISCS.splice(i, 1); }); db.custom.forEach(x => { if (!DISCS.some(y => y.id === x.id)) DISCS.push(x); });
  OD.n = odSet({ n: (odSt().n || 0) + 1 }).n;
}
// Wie oft: 0 = kurz nach jeder Änderung, sonst Abstand in Tagen, -1 = nur von Hand (gilt für alle Geräte)
const OD_F = [[0, 'nach jeder Änderung'], [1, 'einmal am Tag'], [7, 'einmal pro Woche'], [-1, 'nur von Hand']];
// „net“ heißt nur dann „kein Internet“, wenn der Browser wirklich offline ist; sonst steht dabei, was OneDrive gemeldet hat
const odNet = d => (!navigator.onLine ? 'Keine Internetverbindung.' : 'Die Verbindung zu OneDrive klappt gerade nicht' + (d && d !== 'net' ? ` (${d})` : '') + '.');
const odNach = () => (odF() < 0 ? 'Bitte später noch einmal sichern.' : 'Die Sicherung wird von selbst nachgeholt.');
const odF = () => +db.cfg.odF || 0;
const odDue = () => { const f = odF(), l = odSt().last; if (f < 0) return false; if (!f || !l) return true; const d = new Date(l); d.setHours(0, 0, 0, 0); return Date.now() - d >= f * 864e5; };
let odT = null, odBusy = false, odWait = false, odMore = null;
function odTouch() { if (!odSt().on || odT || !odDue()) return; odT = setTimeout(() => { odT = null; odRun(); }, 15000); }
async function odRun(o = {}) {
  const auto = !o.manual && !o.pick; if (!odSt().on || (auto && (odSt().need || !odDue()))) return;
  if (odBusy) { if (!auto) odMore = o; return; }
  odBusy = true; clearTimeout(odT); odT = null; if (o.manual || o.pick) { ui.odB = 'Wird in OneDrive gesichert …'; odDraw(); }
  const go = async () => { for (let i = 0; i < 4; i++) if (await odStep(o)) return; throw odErr('net', 'Abgleich noch nicht fertig'); };
  try {
    if (navigator.locks) await navigator.locks.request('notenbox.od', go); else await go();
    if (!odWait) odSet({ need: null, err: null, errD: null, last: Date.now() });
  } catch (e) {
    const c = e.od || 'graph';
    if (c === 'conf') { odSet({ need: 'conf', err: null }); if (o.manual) setTimeout(() => odAsk(e.info), 0); }
    else if (c === 'login' || c === 'pw') odSet({ need: c, err: null });
    else { odSet({ errD: c === 'net' && e.message !== 'net' ? e.message : null, err: c === 'net' ? 'net' : e.od ? e.message : 'Unerwarteter Fehler: ' + e.message }); if (!e.od) console.error(e); }
  }
  odBusy = false; ui.odB = null; odDraw(); if (odMore) { const m = odMore; odMore = null; return odRun(m); }
}
const odDraw = () => { if (odCalm()) render(); };
// ein Durchgang; true = fertig, false = Stand hat sich währenddessen geändert, noch einmal
async function odStep(o) {
  const st = odSt(); odWait = false;
  if ((st.n || 0) !== (OD.n || 0)) { odReload(localStorage.getItem(KEY)); OD.n = st.n || 0; } // anderes Fenster hat inzwischen übernommen
  const K = await odGet('key'); if (!K) throw odErr('pw');
  const m = await odMeta(OD.file), bs = await odGet('base'), base = bs ? JSON.parse(bs) : null, loc = odOut(), ls = canon(loc);
  const done = async (env, meta, str) => { await odPut('base', str); odSet({ etag: meta.eTag, rev: env.rev }); };
  const leer = !loc.classes.length && base && base.classes.length;
  if (m && m.eTag !== st.etag) {
    const env = await odDown(m);
    if (env.rev === st.rev && base) odSet({ etag: m.eTag });
    else {
      const rem = await odDec(env, K), rs = canon(rem);
      if (rs === ls) { await done(env, m, rs); return true; }
      let nd, up = false;
      if (base && ls === canon(base)) nd = rem;
      else {
        const C = { list: [], pick: o.pick }, whole = !base || leer;
        if (whole) { nd = o.pick === 'l' ? loc : rem; up = o.pick === 'l'; } else { nd = odM3(base, loc, rem, C, []); up = true; }
        if (!o.pick && (whole || C.list.length)) throw Object.assign(odErr('conf'), { info: { whole, env, n: C.list.length, where: whole ? [] : odWhere(C.list, loc, rem), lc: loc.classes.length, rc: (rem.classes || []).length } });
        if (whole || C.list.length) { const x = o.pick === 'l' ? rem : loc; if (x.classes && x.classes.length) await odCopy('Kopie_' + todayStr() + '_' + new Date().toTimeString().slice(0, 8).replace(/:/g, '') + '_' + (o.pick === 'l' ? env.dev || 'OneDrive' : odDev) + '.nbx', x, K); }
      }
      if (!odCalm()) { odWait = true; return true; }
      if (canon(odOut()) !== ls) return false;
      await odPut('prev', ls); if (canon(odOut()) !== ls || !odCalm()) return false;
      odApply(nd); await done(env, m, rs); render(); if (!leer) o.pick = null; // gilt nur für die gezeigten Stellen
      if (!o.manual && !up) toast('Stand aus OneDrive übernommen');
      return !up && canon(odOut()) === rs;
    }
  } else if (m && ls === bs) return true;
  if (leer && !o.pick) throw Object.assign(odErr('conf'), { info: { whole: true, leer: true, lc: 0, rc: base.classes.length } });
  if (leer && o.pick === 'r') { odApply(base); render(); return true; }
  if (bs && st.day !== todayStr()) { await odCopy('Tag_' + todayStr() + '.nbx', base, K); odSet({ day: todayStr() }); odTidy().catch(() => { }); }
  const env = await odEnc(ls, K), nm = await odUp(OD.file, env, m && odSt().etag); if (!nm) return false;
  await done(env, nm, ls); return canon(odOut()) === ls;
}
const odCopy = async (name, d, K) => odUp(name, await odEnc(canon(d), K), null);
const odList = async () => { const r = await odApi(`${OD.graph}/children?$select=id,name,size,lastModifiedDateTime&$top=200`); if (!r.ok) return []; return (await r.json()).value.filter(x => /^(Tag|Kopie)_\d{4}-\d\d-\d\d.*\.nbx$/.test(x.name)).sort((a, b) => (a.lastModifiedDateTime < b.lastModifiedDateTime ? 1 : -1)); };
// Ausdünnen: 14 Tage alles, danach je Monat der erste Stand, nach einem Jahr weg
async function odTidy() {
  const ago = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), g = ago(OD.keep), y = ago(366), mon = new Set();
  const l = (await odList()).map(x => ({ n: x.name, d: x.name.split('_')[1].slice(0, 10) })).sort((a, b) => (a.d + a.n < b.d + b.n ? -1 : 1));
  for (const x of l) {
    if (x.d >= g) continue; const k = x.d.slice(0, 7);
    if (x.d >= y && x.n.startsWith('Tag_') && !mon.has(k)) { mon.add(k); continue; }
    await odApi(`${OD.graph}:/${x.n}`, { method: 'DELETE' });
  }
}
function odReload(s) { let d = null; try { d = JSON.parse(s); } catch (e) { } const u = db.ui; db = d ? Object.assign(defaults(), d) : defaults(); db.ui = u; }

/* --- Fenster --- */
const odWhen = t => { if (!t) return 'noch nie'; const d = new Date(t), h = d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? 'heute ' + h : d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' }) + ' ' + h; };
function odAsk(i) {
  const kl = n => n + (n === 1 ? ' Klasse' : ' Klassen'), w = i.where || [], von = i.env ? ` (${i.env.dev || 'anderes Gerät'}, ${odWhen(i.env.t)})` : '';
  const txt = i.leer ? '<p>Auf diesem Gerät ist keine Klasse mehr, in OneDrive aber schon.</p>'
    : i.whole ? `<p>In OneDrive liegt schon ein anderer Stand. Welcher soll gelten?</p>`
      : `<p>Hier und in OneDrive${esc(von)} wurde ${i.n === 1 ? 'eine Stelle' : i.n + ' Stellen'} verschieden geändert:</p><ul>${w.slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('')}${w.length > 8 ? `<li>und ${w.length - 8} weitere</li>` : ''}</ul><p>Alle anderen Änderungen von beiden Geräten bleiben erhalten. Was soll an diesen Stellen gelten?</p>`;
  overlay(`<h2>${i.whole ? 'Welcher Stand gilt?' : 'Verschieden geändert'}</h2>${txt}<button class="btn" data-od="r">OneDrive${i.whole ? ` · ${kl(i.rc)}` : ''}${esc(von)}</button><button class="btn sec" data-od="l">Dieses Gerät${i.whole ? ` · ${kl(i.lc)}` : ''}</button><button class="btn sec" data-x="close">Später entscheiden</button>${i.leer ? '' : `<p class="muted small">Der andere Stand bleibt ${OD.keep} Tage unter „Frühere Stände“ erhalten.</p>`}`, (e, ov) => {
    const b = e.target.closest('[data-od]'); if (b) { ov.remove(); odRun({ pick: b.dataset.od }); } else if (e.target.closest('[data-x]')) ov.remove();
  });
}
// Passwort: beim ersten Gerät festlegen, bei jedem weiteren eingeben
async function odSetup() {
  let m, env; ui.odB = 'OneDrive wird geprüft …'; ui.odE = null; render();
  try { m = await odMeta(OD.file); env = m ? await odDown(m) : null; } catch (e) { ui.odB = null; if (e.od === 'login') odSet({ need: 'login' }); else ui.odE = e.od === 'net' ? odNet(e.message) + ' Bitte versuch es noch einmal.' : e.message; return render(); }
  ui.odB = null; render(); env ? odPwEnter(env) : odPwNew();
}
const odUse = async (key, salt, it) => { await odPut('key', { key, salt, it }); odSet({ on: 1, need: null }); };
function odPwNew(old) {
  const ov = overlay(`<h2>Passwort festlegen</h2><p>Mit diesem Passwort wird die Sicherung verschlüsselt, bevor sie dein Gerät verlässt. Auf jedem weiteren Gerät gibst du es einmal ein.</p><p class="note">Schreib es dir auf. Ohne das Passwort kann niemand die Sicherung öffnen.</p>
    <label>Passwort (mindestens 10 Zeichen) <input type="password" name="a" autocomplete="new-password"></label><label>Noch einmal <input type="password" name="b" autocomplete="new-password"></label><p class="ode" hidden></p>
    <div class="row"><button class="btn sec" data-x="close">Abbrechen</button><button class="btn" data-od="ok">Festlegen</button></div>`, async (e, ov) => {
    if (e.target.closest('[data-x]')) return ov.remove(); const b = e.target.closest('[data-od]'); if (!b || b.disabled) return;
    const v = n => ov.querySelector(`[name=${n}]`).value, er = t => { const x = ov.querySelector('.ode'); x.hidden = false; x.textContent = t; };
    if (v('a').length < 10) return er('Bitte mindestens 10 Zeichen.'); if (v('a') !== v('b')) return er('Die beiden Eingaben sind verschieden.');
    b.disabled = true; b.textContent = 'Moment …';
    try {
      const salt = b64(rnd(16)), key = await odKey(v('a'), salt, OD.it);
      if (old) { // Datei mit unbekanntem Passwort zur Seite legen, nicht löschen
        const m = await odMeta(OD.file); if (m) { const r = await odApi(`${OD.graph}:/${OD.file}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `Altes_Passwort_${Date.now()}.nbx` }) }); if (!r.ok) throw odErr('net'); }
      }
      await odClr(); odSet({ etag: null, rev: null, day: null }); await odUse(key, salt, OD.it); ov.remove(); odRun({ manual: 1 });
    } catch (x) { b.disabled = false; b.textContent = 'Festlegen'; er(x.od === 'net' ? 'Keine Verbindung. Bitte versuch es noch einmal.' : x.message); }
  }); ov.querySelector('input').focus();
}
function odPwEnter(env, then) {
  const ov = overlay(`<h2>Passwort eingeben</h2><p>${then ? 'Dieser Stand' : 'In OneDrive liegt schon eine Sicherung'} (${esc(env.dev || '')}, ${odWhen(env.t)}). ${then ? 'Er wurde mit einem anderen Passwort verschlüsselt.' : 'Gib das Passwort ein, das du dafür festgelegt hast.'}</p><label>Passwort <input type="password" name="a" autocomplete="current-password"></label><p class="ode" hidden></p>
    <div class="row"><button class="btn sec" data-x="close">Abbrechen</button><button class="btn" data-od="ok">OK</button></div>${then ? '' : '<button class="btn sec" data-od="neu">Passwort vergessen</button>'}`, async (e, ov) => {
    if (e.target.closest('[data-x]')) return ov.remove(); const b = e.target.closest('[data-od]'); if (!b || b.disabled) return;
    if (b.dataset.od === 'neu') { if (confirm('Neu beginnen mit dem Stand dieses Geräts und einem neuen Passwort? Die bisherige Datei bleibt in OneDrive liegen, ist ohne das alte Passwort aber nicht lesbar.')) { ov.remove(); odPwNew(true); } return; }
    b.disabled = true; b.textContent = 'Moment …';
    try { const key = await odKey(ov.querySelector('[name=a]').value, env.s, env.it), K = { key, salt: env.s, it: env.it }, d = await odDec(env, K); ov.remove(); if (then) return then(d); await odUse(key, env.s, env.it); await odFirst(d); odRun({ manual: 1 }); }
    catch (x) { b.disabled = false; b.textContent = 'OK'; const p = ov.querySelector('.ode'); p.hidden = false; p.textContent = x.od === 'pw' ? 'Das Passwort stimmt nicht.' : x.message; }
  }); ov.querySelector('input').focus();
}
// Leeres Gerät: den Stand aus OneDrive ohne Rückfrage holen (der leere Stand gilt als gemeinsamer)
const odFirst = async () => { if (!db.classes.length && !((db.pool && db.pool.list) || []).length && !(await odGet('base'))) await odPut('base', canon(odOut())); };

// Fertiger Text, falls die Schule fremde Apps erst freigeben muss
const odItText = () => `Hallo,\n\nich möchte die Web-App „Notenbox“ mit meinem Schulkonto verbinden, damit sie meine Aufzeichnungen verschlüsselt in meinem OneDrive sichert. Bitte erteilt dafür die Administratorzustimmung:\n\nhttps://login.microsoftonline.com/${OD.tid === 'common' ? 'organizations' : OD.tid}/adminconsent?client_id=${OD.cid}&redirect_uri=${encodeURIComponent(odUri())}\n\nAnwendungs-ID: ${OD.cid}\nBerechtigung: Files.ReadWrite.AppFolder (delegiert). Die App kann damit nur ihren eigenen Ordner „Apps/Notenbox“ im OneDrive der angemeldeten Person lesen und schreiben, keine anderen Dateien.\nDie Daten werden am Gerät verschlüsselt (AES-256), bevor sie hochgeladen werden. Es gibt keinen eigenen Server.\n\nVielen Dank`;
const odItBox = () => `<details class="odd" ${ui.odE && /IT/.test(ui.odE) ? 'open' : ''}><summary>Microsoft verlangt eine Genehmigung durch den Administrator?</summary><p>Dann muss eure Schul-IT die Notenbox einmal freigeben. Diesen Text kannst du ihr schicken:</p><p class="odt">${esc(odItText())}</p><button class="btn sec" ${A('odItCopy')}>Text kopieren</button></details>`;
const odWarn = (t, l, a) => `<div class="card due odw"><p>${esc(t)}</p>${l ? `<button class="btn" ${A(a)}>${l}</button>` : ''}</div>`;
// Was gerade fehlt oder schiefgeht, sonst leer
function odNeed(st) {
  if (st.need === 'login') return odWarn('Microsoft möchte, dass du dich neu anmeldest. Bis dahin wird nur auf diesem Gerät gespeichert. Gibt es dein Konto nicht mehr, trenn OneDrive unten und sichere von Hand.', 'Neu anmelden', 'odLogin');
  else if (!st.on || st.need === 'pw') return odWarn(st.on ? 'Das Passwort der Sicherung wird gebraucht.' : 'Du bist angemeldet. Jetzt fehlt noch das Passwort für die Sicherung.', 'Weiter', 'odSetup');
  else if (st.need === 'conf') return odWarn('Hier und in OneDrive stehen verschiedene Angaben. Es wird nichts überschrieben, bis du entscheidest.', 'Ansehen und entscheiden', 'odNow');
  else if (st.err) return odWarn(st.err === 'net' ? odNet(st.errD) + ' ' + odNach() : st.err);
  return '';
}
const odRow = (tone, ic, t, sub, act, end) => `<button class="zr" ${act}><i class="zi ${tone}">${icon(ic, 24)}</i><span><b>${t}</b><small>${esc(sub)}</small></span>${end || '<i class="zg">›</i>'}</button>`;
// Seite „Sicherung“ (#/od): oben die Cloud, unten die Dateien. Weitere Clouds bekommen hier eine eigene Zeile.
function OdView() {
  const st = odSt(), f = OD_F.find(x => x[0] === odF());
  return `${topBar('Sicherung', '', '')}<main class="zs">${ui.odB ? `<p class="note" role="status">${esc(ui.odB)}</p>` : ''}${st.acct ? odNeed(st) : ''}
    <h3>In der Cloud</h3><div class="zc">${st.on ? odRow('cl', 'cloud', 'OneDrive', `Zuletzt ${odWhen(st.last)} · ${f ? f[1] : ''}`, A('nav', 'od/ein'), `<i class="zp${st.need || (st.err && st.err !== 'net') ? ' w' : ''}">${st.need || (st.err && st.err !== 'net') ? 'bitte ansehen' : 'verbunden'}</i>`)
      + `<div class="zn"><button class="btn" ${A('odSave')} ${ui.odB ? 'disabled' : ''}>Jetzt sichern</button></div>` + odRow('pl', 'sliders', 'Einstellungen', 'Wie oft, Kontaktdaten, Konto', A('nav', 'od/ein')) + odRow('pl', 'hist', 'Frühere Stände', 'Einen älteren Stand zurückholen', A('odHist'))
      : odRow('cl', 'cloud', 'OneDrive', 'Automatisch und verschlüsselt sichern', A('nav', 'od/ein')) + `<div class="zn"><button class="btn" ${A('nav', 'od/ein')}>Mit OneDrive verbinden</button></div>`}</div>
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
// Einstellungen zu OneDrive (#/od/ein)
function OdSet() {
  const st = odSt();
  let h = ui.odB ? `<p class="note" role="status">${esc(ui.odB)}</p>` : ''; if (ui.odE) h += odWarn(ui.odE);
  if (!st.acct) h += `<div class="card odi"><p><b>Automatisch in dein OneDrive sichern</b></p><p>Du meldest dich einmal mit deinem Schulkonto an. Den Ordner in OneDrive legt die Notenbox selbst an. Danach sichert die Notenbox von selbst, und Handy und Computer haben denselben Stand.</p><p>Die Daten werden vor dem Hochladen mit deinem Passwort verschlüsselt. Die App sieht in OneDrive nur ihren eigenen Ordner.</p></div>
    <p class="note">Mit echten Schülerdaten erst verwenden, wenn die Direktion zugestimmt hat.</p><button class="btn" ${A('odLogin')}>Mit Microsoft anmelden</button>${odItBox()}
    <details class="odd"><summary>Microsoft meldet einen Fehler mit „redirect URI“ oder „Umleitungs-URI“?</summary><p>Dann muss in der App-Registrierung genau diese Adresse als „Single-Page-Anwendung“ stehen:</p><p><code>${esc(odUri())}</code></p></details>`;
  else {
    h += odNeed(st);
    h += `<div class="card odi"><p>Konto: <b>${esc(st.acct)}</b></p><p>Letzte Sicherung: <b>${odWhen(st.last)}</b></p></div>`;
    if (st.on) h += `<label class="card odx odq"><span><b>Wie oft sichern?</b><small>Nur solange die Notenbox offen ist</small></span><select id="odf">${OD_F.map(([v, t]) => `<option value="${v}" ${v === odF() ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="card odx"><span><b>Kontaktdaten mitsichern</b><small>Telefon, SV-Nummer usw. aus der Schulliste, ebenfalls verschlüsselt</small></span><input type="checkbox" id="odx" ${db.cfg.odX ? 'checked' : ''}></label>`;
    h += `<button class="btn danger" ${A('odOff')}>OneDrive auf diesem Gerät trennen</button>`;
  }
  return `${topBar('OneDrive', '', '')}<main>${h}</main>`;
}
// Startseite: Kachel und Hinweis
const odTile = () => {
  const st = odSt(); if (!st.on) return null; const alt = Date.now() - (st.last || 0) > 864e5 * Math.max(db.cfg.bkDays || 7, odF() + 1), l = 'letzte Sicherung ' + odWhen(st.last);
  const w = st.need === 'conf' ? ['Hier und in OneDrive verschieden geändert', 'bitte entscheiden'] : st.need ? ['OneDrive sichert gerade nicht', 'bitte neu anmelden, ' + l] : st.err && st.err !== 'net' ? ['OneDrive sichert gerade nicht', l] : alt ? ['Länger nicht in OneDrive gesichert', l] : null;
  if (w && st.need === 'pw') w[1] = 'Passwort eingeben, ' + l;
  return { warn: !!w, w, t: st.need ? 'bitte ansehen' : 'OneDrive ' + odWhen(st.last) };
};

Object.assign(actions, {
  odItCopy: () => navigator.clipboard.writeText(odItText()).then(() => toast('Text kopiert'), () => toast('Kopieren nicht möglich, bitte den Text markieren')),
  bkFile: m => bkFile(m),
  odSave: async () => {
    await new Promise(r => setTimeout(r, 50)); toast('Wird in OneDrive gesichert …'); const t0 = Date.now(); await odRun({ manual: 1 }); while (odBusy) await new Promise(r => setTimeout(r, 100));
    const s = odSt(); if (!s.need && !s.err && s.last >= t0) return toast('In OneDrive gesichert'); if (s.need === 'conf') return;
    if (s.err === 'net') return toast(odNet(s.errD) + ' ' + odNach()); toast('Nicht gesichert');
  },
  odLogin: () => odLogin(), odSetup: () => odSetup(), odNow: () => odRun({ manual: 1 }),
  odOff: async () => { if (!confirm('OneDrive auf diesem Gerät trennen? Deine Daten bleiben hier und in OneDrive erhalten, werden aber nicht mehr abgeglichen.')) return; await odForget(); render(); },
  odHist: async () => {
    let l; try { l = await odList(); } catch (e) { return toast(e.od === 'net' ? 'Keine Verbindung zu OneDrive' : 'Bitte zuerst neu anmelden'); }
    const nm = x => { const p = x.name.replace('.nbx', '').split('_'); return p[0] === 'Tag' ? 'Stand vor dem ' + fmtDate(p[1]) : `Kopie vom ${fmtDate(p[1])}, ${(p[2] || '').slice(0, 2)}:${(p[2] || '').slice(2, 4)} (${p[3] || ''})`; };
    overlay(`<h2>Frühere Stände</h2><p class="muted small">Die Notenbox hebt für jeden Tag mit Änderungen den Stand davor auf: ${OD.keep} Tage lang alle, danach ein Jahr lang einen pro Monat.</p>${l.map(x => `<button class="btn sec" data-od="${esc(x.name)}">${esc(nm(x))}</button>`).join('') || '<p>Noch keine vorhanden.</p>'}<button class="btn sec" data-x="close">Schließen</button>`, async (e, ov) => {
      if (e.target.closest('[data-x]')) return ov.remove(); const b = e.target.closest('[data-od]'); if (!b || b.disabled) return; b.disabled = true;
      try {
        const m = await odMeta(b.dataset.od), env = await odDown(m), K = await odGet('key');
        const use = d => { if (!confirm(`Diesen Stand mit ${d.classes.length} Klasse(n) einspielen? Er gilt danach auf allen Geräten. Der jetzige Stand wird vorher als Kopie aufgehoben.`)) return; odCopy('Kopie_' + todayStr() + '_' + new Date().toTimeString().slice(0, 8).replace(/:/g, '') + '_' + odDev + '.nbx', odOut(), K).then(c => { if (!c) throw 0; odApply(d); render(); toast('Früherer Stand eingespielt'); odRun({ manual: 1 }); }).catch(() => toast('Kopie nicht möglich, es wurde nichts verändert')); };
        ov.remove(); if (K && env.s === K.salt) use(await odDec(env, K)); else odPwEnter(env, use);
      } catch (x) { toast('Dieser Stand lässt sich gerade nicht öffnen'); b.disabled = false; }
    });
  }
});
async function odForget() { clearTimeout(odT); odT = null; OD.at = null; localStorage.removeItem(ODK); try { await odClr(); } catch (e) { } }

/* --- Wann abgeglichen wird --- */
document.addEventListener('change', e => { if (e.target.id === 'odf') { db.cfg.odF = +e.target.value; e.target.blur(); save(); return; } if (e.target.id !== 'odx') return; if (e.target.checked) db.cfg.odX = 1; else delete db.cfg.odX; e.target.blur(); save(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden || odT) odRun(); });
window.addEventListener('online', () => odRun());
window.addEventListener('storage', e => { if (e.key !== KEY) return; odReload(e.newValue); OD.n = odSt().n || 0; if (!document.querySelector('.ov, .dly')) render(); });
setInterval(() => { if (!document.hidden && odSt().on) odRun(); }, 180000);
setInterval(() => { if (odWait && odCalm()) odRun(); }, 2000);
OD.n = odSt().n || 0;
if (window.OD_RET) odReturn(window.OD_RET); else setTimeout(() => odRun(), 1200);
if (/^#\/od/.test(location.hash)) render();
