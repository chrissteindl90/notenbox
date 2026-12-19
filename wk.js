/* ===================== Wettkämpfe (Turniere + Leichtathletik) ===================== */
const wkL = () => (db.wk = db.wk || []);
const wkT = id => wkL().find(t => t.id === id);
const wkSave = () => save();
const WKU = (ui.wkx = { tab: {}, sex: 'A', disc: {}, open: {} });
const wkKind = { tour: 'Turnier', bjs: 'Bundesjugendspiele Wettkampf', wb: 'Bundesjugendspiele Wettbewerb', k5: 'Schulischer 5-Kampf', j10: 'Jedermanns-10-Kampf' };
const wkSortP = a => a.slice().sort((x, y) => String(x.cls || '').localeCompare(String(y.cls || ''), 'de', { numeric: true }) || x.n.localeCompare(y.n, 'de'));
const wkNum = s => { if (s == null) return null; s = String(s).trim().replace(',', '.'); if (s === '' || /^x$/i.test(s)) return null; const v = parseFloat(s); return isNaN(v) ? null : v; };
const wkIsX = s => /^x$/i.test(String(s == null ? '' : s).trim());
const wkTime = s => { if (s == null) return null; s = String(s).trim().replace(',', '.'); if (!s || /^x$/i.test(s)) return null; if (s.includes(':')) { const p = s.split(':'); const m = parseFloat(p[0]), sec = parseFloat(p[1] || '0'); if (isNaN(m) || isNaN(sec)) return null; return m * 60 + sec; } const v = parseFloat(s); return isNaN(v) ? null : v; };
const wkFmtT = sec => { if (sec == null) return ''; const m = Math.floor(sec / 60), s = sec - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1).replace('.', ','); };
const wkAgeOf = (c, s, year) => { if (s.b && /^\d{4}/.test(s.b)) return year - +s.b.slice(0, 4); return c.jg + 9; };

/* ---------- Übersicht ---------- */
const WK_TPL = [
  ['Turnier planen', [
    ['K.o.-Turnier', { kind: 'tour', cfg: { sys: 'ko', place: 'none' } }],
    ['Jeder gegen jeden', { kind: 'tour', cfg: { sys: 'rr' } }],
    ['Gruppenphase + Endrunde', { kind: 'tour', cfg: { sys: 'grp', groups: 2, adv: 2, fin: 'ko', place: 'p3' } }]
  ]],
  ['Leichtathletik', [
    ['Leichtathletik-Bewerb', { la: 1 }]
  ]]
];
function wkNewObj(kind, cfg) {
  const t = { id: uid(), kind, title: '', date: todayStr(), people: [], d: {}, created: Date.now() };
  if (kind === 'tour') { t.mode = 'single'; t.teamNames = ''; t.cfg = Object.assign({ sys: 'ko', place: 'none', groups: 2, adv: 2, fin: 'ko', rr2: false, gfReset: true, pts: [3, 1, 0] }, cfg || {}); t.ent = []; t.matches = []; t.started = false; }
  else if (kind === 'wb') t.cfg = { spM: 'Zeit', auM: 'Zeit', jM: 'best', wM: 'best' };
  else if (kind === 'k5') t.cfg = { lap: 230 };
  else if (kind === 'j10') t.cfg = { af: 1 };
  else t.cfg = {};
  t.title = ({ tour: 'Turnier', bjs: 'Bundesjugendspiele', wb: 'BJS Wettbewerb', k5: 'Schulischer 5-Kampf', j10: 'Jedermanns-10-Kampf' })[kind];
  return t;
}
const WK_COL = { tour: ['#e3f0ff', '#1f5fae'], bjs: ['#e4f6e6', '#2e7d3a'], wb: ['#e8f6f3', '#1c7f72'], k5: ['#fff1d9', '#b86a00'], j10: ['#f3e5f8', '#8a3fa3'] };
const WK_MON = ['Jän', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], WK_MONF = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function wkList(l) {
  const item = t => {
    const d = /^\d{4}-\d{2}-\d{2}/.test(t.date || '') ? t.date : '', [bg, fg] = WK_COL[t.kind] || ['#eee', '#444'], n = t.kind === 'tour' ? (t.ent.length || t.people.length) : t.people.length;
    return `<button class="wkr" ${A('nav', 'wk/' + t.id)}><span class="wkd" style="background:${bg};color:${fg}">${d ? `<b>${+d.slice(8, 10)}</b><i>${WK_MON[+d.slice(5, 7) - 1]}</i>` : '<b>–</b>'}</span><span class="wkt"><b>${esc(t.title)}</b><small><span class="wkk" style="background:${bg};color:${fg}">${esc(wkKind[t.kind])}</span> ${n} ${t.kind === 'tour' ? 'Teilnehmer' : 'Teilnehmende'}</small></span><b class="wkc">›</b></button>`;
  };
  const key = t => (t.date || '').slice(0, 7) || '0000', srt = l.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created), grp = [];
  srt.forEach(t => { const k = key(t); let g = grp.find(x => x.k === k); if (!g) grp.push(g = { k, a: [] }); g.a.push(t); });
  return grp.map(g => `<h3 class="wkh">${g.k === '0000' ? 'Ohne Datum' : WK_MONF[+g.k.slice(5, 7) - 1] + ' ' + g.k.slice(0, 4)}<span>${g.a.length}</span></h3><div class="card wkl">${g.a.map(item).join('')}</div>`).join('');
}
function WkHome() {
  const l = wkL().slice().sort((a, b) => b.created - a.created);
  return `${topBar('Wettkämpfe', 'Tools', ui.wkBack || '', 1)}<main>
    <button class="btn" ${A('wkNewMenu')}>+ Neuer Wettkampf</button>
    ${l.length ? wkList(l) : '<p class="muted">Noch kein Wettkampf angelegt. Starte mit „Neuer Wettkampf“ – es gibt fertige Vorlagen.</p>'}
  </main>`;
}

/* ---------- Teilnehmer-Auswahl ---------- */
function wkPeople(t) {
  const per = wkSortP(t.people);
  return `<h3>Teilnehmende (${t.people.length})</h3>
    <div class="row"><button class="btn sec" ${A('wkPickClass', t.id)}>Aus Klasse wählen</button><button class="btn sec" ${A('wkAddPerson', t.id)}>+ Person</button></div>
    <div class="row"><button class="btn sec" ${A('wkImpFile')}>Excel / CSV</button><button class="btn sec" ${A('wkImpPhoto')}>Foto</button></div>
    <input type="file" id="wkfile" accept=".xlsx,.xls,.csv,.txt" hidden><input type="file" id="wkphoto" accept="image/*" hidden>
    ${per.length ? `<div class="chips wrap">${per.map(p => `<button class="chip on" ${A('wkRmPerson', { t: t.id, p: p.id })}>${esc(p.n)}${p.cls ? ' · ' + esc(p.cls) : ''} ✕</button>`).join('')}</div><button class="btn sec" ${A('wkClearPeople', t.id)}>Alle entfernen</button>` : '<p class="muted small">Noch niemand ausgewählt.</p>'}`;
}
function wkAddPeople(t, arr) {
  let n = 0; arr.forEach(p => { if (p.src && t.people.some(x => x.src === p.src)) return; if (t.people.some(x => x.n === p.n && x.cls === p.cls && !p.src)) return; t.people.push(Object.assign({ id: uid() }, p)); n++; });
  wkSave(); return n;
}
function wkParsed(rows) {
  const sv = ui.form, tmp = { st: [] }; ui.form = tmp; const t = wkT(location.hash.split('/')[2]);
  try { addParsed(rows); } finally { ui.form = sv; }
  if (!t) return; const n = wkAddPeople(t, tmp.st.map(s => ({ n: s.n, s: s.s, age: null, cls: '', b: s.b })));
  render(); toast(n + ' Personen hinzugefügt');
}
const addParsedAny = rows => { if (ui.wkImp) { ui.wkImp = false; wkParsed(rows); } else addParsed(rows); };

/* ---------- Einrichten ---------- */
const stepper = (id, v, mn, mx) => `<div class="stp"><button class="chip" ${A('wkStep', { id, d: -1, mn, mx })}>−</button><b>${v}</b><button class="chip" ${A('wkStep', { id, d: 1, mn, mx })}>+</button></div>`;
function WkSetup(t) {
  const c = t.cfg || {}; const tour = t.kind === 'tour';
  let opt = '';
  if (tour) {
    const sysC = [['ko', 'K.o.-Turnier'], ['de', 'Double Elimination'], ['rr', 'Jeder gegen jeden'], ['grp', 'Gruppenphase + Endrunde']];
    opt = `<h3>System</h3>${chips(sysC, c.sys, 'wkCfg', { k: 'sys', t: t.id })}
    ${c.sys === 'ko' ? `<h3>Platzierungsspiele</h3>${chips([['none', 'Keine'], ['p3', 'Spiel um Platz 3'], ['all', 'Alle Plätze ausspielen']], c.place, 'wkCfg', { k: 'place', t: t.id })}` : ''}
    ${c.sys === 'de' ? `<h3>Grand Final</h3>${chips([[1, 'mit Rückspiel (Reset)'], [0, 'nur ein Spiel']], c.gfReset ? 1 : 0, 'wkCfg', { k: 'gfReset', t: t.id })}` : ''}
    ${c.sys === 'grp' ? `<h3>Anzahl Gruppen</h3>${stepper('groups|' + t.id, c.groups, 1, 8)}
      <h3>Hin- und Rückspiel</h3>${chips([[0, 'nur Hinspiel'], [1, 'Hin- und Rückspiel']], c.rr2 ? 1 : 0, 'wkCfg', { k: 'rr2', t: t.id })}
      <h3>Endrunde</h3>${chips([['none', 'Keine (nur Tabelle)'], ['ko', 'K.o.-Runde'], ['cross', 'Kreuzspiele (2 Gruppen)']], c.fin, 'wkCfg', { k: 'fin', t: t.id })}
      ${c.fin === 'ko' ? `<h3>Aufsteiger je Gruppe</h3>${stepper('adv|' + t.id, c.adv, 1, 8)}<h3>Platzierungsspiele der Endrunde</h3>${chips([['none', 'Keine'], ['p3', 'Spiel um Platz 3'], ['all', 'Alle Plätze']], c.place, 'wkCfg', { k: 'place', t: t.id })}` : ''}
      ${c.fin === 'cross' ? `<h3>Platzierungsspiele</h3>${chips([['none', 'Nur Finale + Halbfinale'], ['p3', 'Spiel um Platz 3'], ['all', 'Alle Plätze (3A–3B …)']], c.place, 'wkCfg', { k: 'place', t: t.id })}` : ''}` : ''}
    ${c.sys === 'rr' || c.sys === 'grp' ? `<h3>Punkte für Sieg / Unentschieden / Niederlage</h3><div class="row"><input data-wk="pts" data-i="0" type="number" value="${c.pts[0]}"><input data-wk="pts" data-i="1" type="number" value="${c.pts[1]}"><input data-wk="pts" data-i="2" type="number" value="${c.pts[2]}"></div>` : ''}
    <h3>Wer spielt?</h3>${chips([['single', 'Einzelne Personen'], ['pairs', '2er-Teams (ausgelost)'], ['teams', 'Teamnamen eingeben']], t.mode, 'wkMode', { t: t.id })}
    ${t.mode === 'teams' ? `<p class="muted small">Ein Teamname pro Zeile.</p><textarea data-wk="teamNames" rows="6" style="width:100%">${esc(t.teamNames)}</textarea>` : ''}`;
  }
  if (t.kind === 'wb') opt = `<h3>Sprint</h3>${chips([['Zeit', 'Zeit (kleiner = besser)'], ['Punkte', 'Punkte']], c.spM, 'wkCfg', { k: 'spM', t: t.id })}<h3>Ausdauer</h3>${chips([['Zeit', 'Zeit'], ['Punkte', 'Punkte']], c.auM, 'wkCfg', { k: 'auM', t: t.id })}<h3>Sprung</h3>${chips([['best', 'Bester Versuch'], ['best3', '3 Beste (Summe)']], c.jM, 'wkCfg', { k: 'jM', t: t.id })}<h3>Wurf / Stoß</h3>${chips([['best', 'Bester Versuch'], ['best3', '3 Beste (Summe)']], c.wM, 'wkCfg', { k: 'wM', t: t.id })}`;
  if (t.kind === 'j10') opt = `<h3>Altersfaktoren</h3>${chips([[1, 'Mit Altersfaktoren'], [0, 'Ohne (reine Leistung)']], (c.af === 0 || c.af === false) ? 0 : 1, 'wkCfg', { k: 'af', t: t.id })}`;
  if (t.kind === 'k5') opt = `<h3>Rundenlänge Cooper-Test (m)</h3><input data-wk="lap" type="number" value="${c.lap}" style="width:100%">`;
  const noPeople = (tour && t.mode === 'teams');
  return `${topBar('Einrichten', t.title, 'wk/' + t.id, 1)}<main>
    <label>Überschrift <input data-wk="title" value="${esc(t.title)}"></label>
    <label>Datum <input data-wk="date" type="date" value="${t.date}"></label>
    ${opt}
    ${noPeople ? '' : wkPeople(t)}
    <button class="btn" ${A('wkStart', t.id)}>${t.kind === 'tour' ? (t.started ? 'Neu auslosen und starten' : 'Auslosen und starten') : 'Weiter zur Eingabe'}</button>
    <button class="btn sec" ${A('wkSaveTpl', t.id)}>Einstellungen als Vorlage speichern</button>
    <button class="btn danger" ${A('wkDel', t.id)}>Wettkampf löschen</button></main>`;
}

/* ===================== Turnier-Engine ===================== */
const wkNm = (t, id) => { const e = t.ent.find(x => x.id === id); return e ? e.n : '?'; };
const wkIdx = t => { const m = {}; t.matches.forEach(x => { m[x.id] = x; }); return m; };
function wkSeedOrder(size) { let o = [1]; while (o.length < size) { const s = o.length * 2; o = o.flatMap(x => [x, s + 1 - x]); } return o; }
function wkKO(mk, slots, o) {
  const size = Math.max(2, 2 ** Math.ceil(Math.log2(Math.max(2, slots.length)))), ord = wkSeedOrder(size), sl = s => slots[s - 1] || null;
  let prev = [], rounds = [];
  for (let i = 0; i < size / 2; i++) prev.push(mk({ ph: o.ph, rd: 1, no: i + 1, a: sl(ord[2 * i]), b: sl(ord[2 * i + 1]), tag: o.tag }));
  rounds.push(prev);
  while (prev.length > 1) { const nx = []; for (let i = 0; i < prev.length; i += 2) nx.push(mk({ ph: o.ph, rd: rounds.length + 1, no: nx.length + 1, a: { m: prev[i].id, r: 'w' }, b: { m: prev[i + 1].id, r: 'w' }, tag: o.tag })); rounds.push(nx); prev = nx; }
  return { rounds, size };
}
function wkPlayout(mk, slots, start, deep, tag) {
  if (slots.length < 2) return;
  const { rounds, size } = wkKO(mk, slots, { ph: 'P', tag: tag + start });
  const fin = rounds[rounds.length - 1][0]; fin.pl = start; fin.lbl = 'Spiel um Platz ' + start;
  rounds.slice(0, -1).forEach((rd, i) => { rd.forEach(m => { m.lbl = 'Platzierung ' + (start) + '–' + (start + size - 1); }); });
  if (!deep) return;
  for (let r = 1; r < rounds.length; r++) wkPlayout(mk, rounds[r - 1].map(m => ({ m: m.id, r: 'l' })), start + size / 2 ** r, true, tag);
}
function wkRR(ids) {
  const a = ids.slice(); if (a.length % 2) a.push(null); const n = a.length, R = [];
  for (let r = 0; r < n - 1; r++) { const p = []; for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x !== null && y !== null) p.push(r % 2 ? [y, x] : [x, y]); } R.push(p); a.splice(1, 0, a.pop()); }
  return R;
}
function wkBuildEnt(t) {
  const P = wkSortP(t.people); t.ent = [];
  if (t.mode === 'single') P.forEach(p => t.ent.push({ id: p.id, n: p.n, m: [p.id] }));
  else if (t.mode === 'pairs') {
    const s = shuf(P); for (let i = 0; i < s.length; i += 2) { const g = s.slice(i, i + 2); if (g.length === 1 && t.ent.length) { const last = t.ent[t.ent.length - 1]; last.m.push(g[0].id); last.n += ' & ' + g[0].n; } else t.ent.push({ id: uid(), n: g.map(x => x.n).join(' & '), m: g.map(x => x.id) }); }
  } else t.teamNames.split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach(n => t.ent.push({ id: uid(), n, m: [] }));
}
function wkBuild(t) {
  wkBuildEnt(t); const c = t.cfg; t.matches = []; t.groups = null; let n = 0;
  const mk = o => { const m = Object.assign({ id: 'm' + (++n), w: null, sa: '', sb: '' }, o); t.matches.push(m); return m; };
  const ids = shuf(t.ent.map(e => e.id)), slots = ids.map(id => ({ e: id }));
  if (c.sys === 'ko') {
    const { rounds, size } = wkKO(mk, slots, { ph: 'W' }); rounds[rounds.length - 1][0].pl = 1;
    if (c.place !== 'none' && rounds.length >= 2) {
      if (c.place === 'p3') wkPlayout(mk, rounds[rounds.length - 2].map(m => ({ m: m.id, r: 'l' })), 3, false, 'k');
      else for (let r = 1; r < rounds.length; r++) wkPlayout(mk, rounds[r - 1].map(m => ({ m: m.id, r: 'l' })), 1 + size / 2 ** r, true, 'k');
    }
  } else if (c.sys === 'de') {
    const k = Math.max(1, Math.ceil(Math.log2(Math.max(2, slots.length))));
    if (k < 2) { wkKO(mk, slots, { ph: 'W' }); } else {
      const W = wkKO(mk, slots, { ph: 'W' }).rounds; let rd = 1;
      let cur = []; for (let i = 0; i < W[0].length; i += 2) cur.push(mk({ ph: 'L', rd: 1, no: cur.length + 1, a: { m: W[0][i].id, r: 'l' }, b: { m: W[0][i + 1].id, r: 'l' } }));
      for (let j = 1; j <= k - 1; j++) {
        const drop = W[j]; const nx = []; rd++; // Drop-In-Runde
        const wl = (j % 2 === 0) ? drop.slice() : drop.slice().reverse(); const src = wl.length === cur.length ? wl : drop;
        cur.forEach((m, i) => nx.push(mk({ ph: 'L', rd, no: i + 1, a: { m: m.id, r: 'w' }, b: { m: src[i].id, r: 'l' } })));
        cur = nx;
        if (j < k - 1) { const nx2 = []; rd++; for (let i = 0; i < cur.length; i += 2) nx2.push(mk({ ph: 'L', rd, no: nx2.length + 1, a: { m: cur[i].id, r: 'w' }, b: { m: cur[i + 1].id, r: 'w' } })); cur = nx2; }
      }
      const wf = W[k - 1][0], lf = cur[0];
      const g1 = mk({ ph: 'F', rd: 1, no: 1, a: { m: wf.id, r: 'w' }, b: { m: lf.id, r: 'w' }, lbl: 'Grand Final' });
      if (c.gfReset) mk({ ph: 'F', rd: 2, no: 1, a: { m: wf.id, r: 'w' }, b: { m: lf.id, r: 'w' }, lbl: 'Grand Final – Rückspiel (nur falls nötig)', cond: g1.id });
    }
  } else if (c.sys === 'rr') {
    t.groups = [ids]; wkRR(ids).forEach((rd, ri) => rd.forEach(([a, b]) => mk({ ph: 'G', g: 0, rd: ri + 1, a: { e: a }, b: { e: b } })));
    if (c.rr2) wkRR(ids).forEach((rd, ri) => rd.forEach(([a, b]) => mk({ ph: 'G', g: 0, rd: ri + 1 + wkRR(ids).length, a: { e: b }, b: { e: a } })));
  } else if (c.sys === 'grp') {
    const g = Math.min(c.groups, Math.max(1, Math.floor(ids.length / 2))); c.groups = g; t.groups = Array.from({ length: g }, () => []);
    ids.forEach((id, i) => { const r = Math.floor(i / g), k = i % g; t.groups[r % 2 ? g - 1 - k : k].push(id); });
    t.groups.forEach((gr, gi) => { const R = wkRR(gr); R.forEach((rd, ri) => rd.forEach(([a, b]) => mk({ ph: 'G', g: gi, rd: ri + 1, a: { e: a }, b: { e: b } }))); if (c.rr2) R.forEach((rd, ri) => rd.forEach(([a, b]) => mk({ ph: 'G', g: gi, rd: ri + 1 + R.length, a: { e: b }, b: { e: a } }))); });
    if (c.fin === 'ko') {
      const adv = Math.min(c.adv, Math.min(...t.groups.map(x => x.length)));
      const build = (rot, rev) => { const s = []; for (let k = 1; k <= adv; k++) { let order = Array.from({ length: g }, (_, i) => i); if (k > 1) { order = order.map((_, i) => order[(((i + rot * (k - 1)) % g) + g) % g]); if (rev && k % 2 === 0) order.reverse(); } s.push(...order.map(gi => ({ g: gi, k }))); } return s; };
      const conflicts = s => { const size = Math.max(2, 2 ** Math.ceil(Math.log2(s.length))), ord = wkSeedOrder(size); let n = 0; for (let i = 0; i < size / 2; i++) { const a = s[ord[2 * i] - 1], b = s[ord[2 * i + 1] - 1]; if (a && b && a.g === b.g) n++; } return n; };
      let best = null; for (let rot = 0; rot < g; rot++) for (const rev of [false, true]) { const s = build(rot, rev); if (!best || conflicts(s) < conflicts(best)) best = s; }
      const { rounds, size } = wkKO(mk, best, { ph: 'K' }); rounds[rounds.length - 1][0].pl = 1;
      if (c.place !== 'none' && rounds.length >= 2) {
        if (c.place === 'p3') wkPlayout(mk, rounds[rounds.length - 2].map(m => ({ m: m.id, r: 'l' })), 3, false, 'k');
        else for (let r = 1; r < rounds.length; r++) wkPlayout(mk, rounds[r - 1].map(m => ({ m: m.id, r: 'l' })), 1 + size / 2 ** r, true, 'k');
      }
    } else if (c.fin === 'cross' && g === 2) {
      const s1 = mk({ ph: 'K', rd: 1, no: 1, a: { g: 0, k: 1 }, b: { g: 1, k: 2 } }), s2 = mk({ ph: 'K', rd: 1, no: 2, a: { g: 1, k: 1 }, b: { g: 0, k: 2 } });
      const f = mk({ ph: 'K', rd: 2, no: 1, a: { m: s1.id, r: 'w' }, b: { m: s2.id, r: 'w' }, pl: 1, lbl: 'Finale' });
      if (c.place !== 'none') mk({ ph: 'P', rd: 2, no: 2, a: { m: s1.id, r: 'l' }, b: { m: s2.id, r: 'l' }, pl: 3, lbl: 'Spiel um Platz 3' });
      if (c.place === 'all') { const mn = Math.min(...t.groups.map(x => x.length)); for (let k = 3; k <= mn; k++) mk({ ph: 'P', rd: 1, no: k, a: { g: 0, k }, b: { g: 1, k }, pl: 2 * k - 1, lbl: 'Spiel um Platz ' + (2 * k - 1) }); }
    }
  }
  t.matches.forEach((m, i) => { m.seq = i + 1; });
  t.started = true; t.d = {}; wkSave();
}

/* ---- Auswertung (Auflösung der Plätze) ---- */
function wkTable(t, gi) {
  const ids = t.groups[gi], P = t.cfg.pts || [3, 1, 0], row = {}; ids.forEach(id => { row[id] = { id, sp: 0, s: 0, u: 0, n: 0, gf: 0, ga: 0, pt: 0 }; });
  t.matches.filter(m => m.ph === 'G' && m.g === gi && m.w).forEach(m => {
    const a = row[m.a.e], b = row[m.b.e]; a.sp++; b.sp++; const x = wkNum(m.sa), y = wkNum(m.sb);
    if (x != null && y != null) { a.gf += x; a.ga += y; b.gf += y; b.ga += x; }
    if (m.w === 'a') { a.s++; b.n++; a.pt += +P[0]; b.pt += +P[2]; } else if (m.w === 'b') { b.s++; a.n++; b.pt += +P[0]; a.pt += +P[2]; } else { a.u++; b.u++; a.pt += +P[1]; b.pt += +P[1]; }
  });
  return Object.values(row).sort((p, q) => q.pt - p.pt || (q.gf - q.ga) - (p.gf - p.ga) || q.gf - p.gf || wkNm(t, p.id).localeCompare(wkNm(t, q.id), 'de'));
}
const wkGroupDone = (t, gi) => t.matches.filter(m => m.ph === 'G' && m.g === gi).every(m => m.w);
function wkResolver(t) {
  const idx = wkIdx(t), memo = {};
  function normal(m) {
    const a = res(m.a), b = res(m.b);
    if (a === null && b === null) return { w: null, l: null, bye: true };
    if (a === null) return b === undefined ? undefined : { w: b, l: null, bye: true };
    if (b === null) return a === undefined ? undefined : { w: a, l: null, bye: true };
    if (a === undefined || b === undefined) return undefined;
    if (m.w === 'a') return { w: a, l: b }; if (m.w === 'b') return { w: b, l: a };
    return { pending: true, a, b };
  }
  function outcome(m) {
    if (m.id in memo) return memo[m.id];
    memo[m.id] = undefined; let o;
    if (m.cond) { const g1 = idx[m.cond], o1 = outcome(g1); if (!o1 || o1.pending) o = undefined; else if (g1.w === 'a') o = { w: o1.w, l: o1.l, skip: true }; else o = normal(m); }
    else o = normal(m);
    memo[m.id] = o; return o;
  }
  function res(s) {
    if (!s) return null; if (s.e) return s.e;
    if (s.m) { const o = outcome(idx[s.m]); if (!o || o.pending) return undefined; return s.r === 'w' ? o.w : o.l; }
    if (s.g !== undefined) { if (!wkGroupDone(t, s.g)) return undefined; const r = wkTable(t, s.g)[s.k - 1]; return r ? r.id : null; }
    return null;
  }
  return { outcome, res, idx };
}
function wkSlotName(t, R, s) {
  const r = R.res(s);
  if (r === null) return 'Freilos'; if (r) return wkNm(t, r);
  if (s.m) { const mm = R.idx[s.m]; if (!mm.n && mm.ph !== 'F') { const inner = R.res(mm.a) === null ? mm.b : mm.a; return wkSlotName(t, R, inner); } return (s.r === 'w' ? 'Sieger ' : 'Verlierer ') + 'Sp. ' + mm.n; }
  if (s.g !== undefined) return s.k + '. Gruppe ' + String.fromCharCode(65 + s.g);
  return '?';
}
function wkNumber(t, R) { let n = 0; t.matches.forEach(m => { const a = R.res(m.a), b = R.res(m.b); m.n = (a === null || b === null) && m.ph !== 'F' ? 0 : ++n; }); }
function wkRank(t) {
  const R = wkResolver(t), pl = {}, put = (id, p) => { if (id != null) pl[id] = Math.min(p, pl[id] || 999); };
  const c = t.cfg;
  const koGroups = ph => { const rds = {}; t.matches.filter(m => m.ph === ph).forEach(m => { (rds[m.rd] = rds[m.rd] || []).push(m); }); return rds; };
  const baseKO = ph => { const rds = koGroups(ph); Object.values(rds).forEach(ms => ms.forEach(m => { const o = R.outcome(m); if (o && !o.pending && o.l != null) put(o.l, 1 + ms.length); if (o && !o.pending && o.w != null && ms.length === 1 && m.pl === 1) put(o.w, 1); })); };
  if (c.sys === 'ko') baseKO('W');
  else if (c.sys === 'de') {
    const F = t.matches.filter(m => m.ph === 'F'), g1 = F[0], g2 = F[1]; let fin = g1;
    if (g2) { const o1 = R.outcome(g1); if (o1 && !o1.pending && g1.w === 'b') fin = g2; }
    const of = fin && R.outcome(fin); if (of && !of.pending) { put(of.w, 1); put(of.l, 2); }
    let placed = 2; const lr = {}; t.matches.filter(m => m.ph === 'L').forEach(m => { (lr[m.rd] = lr[m.rd] || []).push(m); });
    Object.keys(lr).map(Number).sort((a, b) => b - a).forEach(rd => { const los = lr[rd].map(m => { const o = R.outcome(m); return o && !o.pending ? o.l : null; }).filter(x => x != null); los.forEach(id => put(id, placed + 1)); placed += los.length; });
  } else if (c.sys === 'rr') { if (t.matches.every(m => m.w)) wkTable(t, 0).forEach((r, i) => put(r.id, i + 1)); }
  else if (c.sys === 'grp') {
    if (c.fin === 'ko') baseKO('K');
    else if (c.fin === 'cross') { t.matches.filter(m => m.ph === 'K' && m.rd === 1).forEach(m => { const o = R.outcome(m); if (o && !o.pending && o.l != null) put(o.l, 3); }); }
    const done = t.groups.every((_, gi) => wkGroupDone(t, gi));
    if (done) {
      const advN = c.fin === 'ko' ? Math.min(c.adv, Math.min(...t.groups.map(x => x.length))) : c.fin === 'cross' ? 2 : 0;
      const rest = []; t.groups.forEach((_, gi) => wkTable(t, gi).forEach((r, i) => { if (i >= advN) rest.push({ r, i }); }));
      rest.sort((x, y) => x.i - y.i || y.r.pt - x.r.pt || (y.r.gf - y.r.ga) - (x.r.gf - x.r.ga));
      const base = advN * t.groups.length; rest.forEach((x, i) => { pl[x.r.id] = base + 1 + i; });
    }
  }
  t.matches.filter(m => m.pl).forEach(m => { const o = R.outcome(m); if (o && !o.pending && !o.bye) { pl[o.w] = m.pl; if (o.l != null) pl[o.l] = m.pl + 1; } else if (o && o.bye && o.w != null && m.pl === 1) pl[o.w] = 1; });
  return Object.keys(pl).map(id => ({ id, p: pl[id] })).sort((a, b) => a.p - b.p || wkNm(t, a.id).localeCompare(wkNm(t, b.id), 'de'));
}

/* ---------- Anzeige ---------- */
const rdName = (n, rest) => n === 1 ? 'Finale' : n === 2 ? 'Halbfinale' : n === 4 ? 'Viertelfinale' : n === 8 ? 'Achtelfinale' : rest;
function wkCard(t, R, m, mode) {
  const print = mode === 'print', view = mode === 'view';
  const a = wkSlotName(t, R, m.a), b = wkSlotName(t, R, m.b), o = R.outcome(m), ra = R.res(m.a), rb = R.res(m.b);
  const ready = ra && rb, done = !!m.w && ready;
  const cls = done ? 'done' : ready ? 'ready' : 'wait';
  const x = (side, nm) => `<div class="ml ${m.w === side ? 'win' : ''}"><span>${esc(nm)}</span><b>${print ? '' : esc(side === 'a' ? m.sa : m.sb)}</b></div>`;
  const head = `<div class="mt">${m.n ? 'Sp. ' + m.n : ''}${m.lbl ? ' · ' + esc(m.lbl) : ''}${m.w === 'd' ? ' · unentschieden' : ''}</div>`;
  if (o && o.skip) return `<div class="mc wait"><div class="mt">${esc(m.lbl)}</div><div class="ml"><span>entfällt – Sieger aus dem Winners Bracket steht fest</span></div></div>`;
  if (print) return `<div class="mc print">${head}${x('a', a)}${x('b', b)}</div>`;
  if (view) return `<div class="mc ${cls}">${head}${x('a', a)}${x('b', b)}</div>`;
  return `<button class="mc ${cls}" ${ready ? A('wkMatch', { t: t.id, m: m.id }) : ''}>${head}${x('a', a)}${x('b', b)}</button>`;
}
function wkBracket(t, R, print) { // print: undefined | 'print' | 'view'
  const sec = (title, ms) => { if (!ms.length) return ''; const rds = {}; ms.forEach(m => { (rds[m.rd] = rds[m.rd] || []).push(m); });
    const cols = Object.keys(rds).map(Number).sort((a, b) => a - b).map(rd => { const list = rds[rd].filter(m => m.n || m.ph === 'F'); if (!list.length) return ''; const all = rds[rd].length; const nm = title.startsWith('Verlierer') ? 'Runde ' + rd : rdName(all, 'Runde ' + rd);
      return `<div class="bc"><div class="bh">${esc(list[0].ph === 'F' ? list[0].lbl.split(' –')[0] : nm)}</div>${list.map(m => wkCard(t, R, m, print)).join('')}</div>`; }).join('');
    return `<h3>${esc(title)}</h3><div class="br">${cols}</div>`; };
  const by = ph => t.matches.filter(m => m.ph === ph);
  let h = '';
  const c = t.cfg;
  if (c.sys === 'ko') h += sec('Turnierbaum', by('W'));
  if (c.sys === 'de') h += sec('Winners Bracket', by('W')) + sec('Verlierer-Bracket (Losers)', by('L')) + sec('Finale', by('F'));
  if (c.sys === 'grp') h += sec('Endrunde', by('K'));
  const P = by('P'); if (P.length) { const tags = {}; P.forEach(m => { const k = m.tag || 'x'; (tags[k] = tags[k] || []).push(m); });
    h += `<h3>Platzierungsspiele</h3><div class="plg">${P.filter(m => m.n).slice().sort((x, y) => (parseInt((x.tag || 'k0').slice(1)) || 0) - (parseInt((y.tag || 'k0').slice(1)) || 0) || x.seq - y.seq).map(m => wkCard(t, R, m, print)).join('')}</div>`; }
  return h;
}
function WkTour(t) {
  const R = wkResolver(t); wkNumber(t, R);
  const tab = WKU.tab[t.id] || 'plan', c = t.cfg;
  const tabs = [['plan', 'Spielplan'], ...(t.groups ? [['tab', 'Tabellen']] : []), ['res', 'Ergebnis'], ['tn', 'Teilnehmer']];
  let body = '';
  if (tab === 'plan') {
    if (t.groups) body += t.groups.map((_, gi) => `<h3>${t.groups.length > 1 ? 'Gruppe ' + String.fromCharCode(65 + gi) : 'Spiele'}</h3><div class="plg">${t.matches.filter(m => m.ph === 'G' && m.g === gi).map(m => wkCard(t, R, m)).join('')}</div>`).join('');
    body += wkBracket(t, R);
  } else if (tab === 'tab') body = t.groups.map((_, gi) => wkTableHTML(t, gi)).join('');
  else if (tab === 'res') body = wkResultHTML(t);
  else body = `<p class="muted small">${t.ent.length} Teilnehmer${t.mode === 'pairs' ? ' (2er-Teams)' : ''}</p>` + t.ent.map(e => `<div class="arow"><span>${esc(e.n)}</span></div>`).join('');
  return `${topBar(t.title, 'Turnier · ' + fmtDate(t.date), 'wk', 1)}<main class="wk">
    <button class="btn sec" style="width:100%;margin-bottom:10px" ${A('wkOrg', t.id)}>Organisatorisches</button>
    ${chips(tabs, tab, 'wkTab', { t: t.id })}
    ${body}
    <button class="btn sec" ${A('wkBeamer', t.id)}>Beamer-Ansicht</button></main>`;
}
function wkTableHTML(t, gi) {
  const rows = wkTable(t, gi);
  return `<h3>${t.groups.length > 1 ? 'Gruppe ' + String.fromCharCode(65 + gi) : 'Tabelle'}</h3><div class="card"><table class="tb"><tr><th>#</th><th>Name</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>Pkt</th></tr>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(wkNm(t, r.id))}</td><td>${r.sp}</td><td>${r.s}</td><td>${r.u}</td><td>${r.n}</td><td>${r.gf}:${r.ga}</td><td><b>${r.pt}</b></td></tr>`).join('')}</table></div>`;
}
function wkResultHTML(t) {
  const r = wkRank(t); if (!r.length) return '<p class="muted">Noch keine Platzierungen – sobald Spiele entschieden sind, erscheinen sie hier.</p>';
  const med = p => p === 1 ? '🥇' : p === 2 ? '🥈' : p === 3 ? '🥉' : '';
  return `<div class="card">${r.map(x => `<div class="dl"><span>${med(x.p)} <b>${x.p}.</b> ${esc(wkNm(t, x.id))}</span></div>`).join('')}</div>`;
}
function wkMatchSheet(tid, mid) {
  const t = wkT(tid), R = wkResolver(t), m = R.idx[mid]; wkNumber(t, R);
  const a = wkSlotName(t, R, m.a), b = wkSlotName(t, R, m.b), grp = m.ph === 'G';
  const ov = overlay(`<h2>${esc(a)} – ${esc(b)}</h2>
    <div class="row"><input id="wsa" inputmode="decimal" placeholder="${esc(a)}" value="${esc(m.sa)}" style="text-align:center;font-size:22px"><input id="wsb" inputmode="decimal" placeholder="${esc(b)}" value="${esc(m.sb)}" style="text-align:center;font-size:22px"></div>
    <p class="muted small">Ergebnis eintragen (Tore/Punkte) – der Sieger wird automatisch erkannt. Bei Gleichstand bitte den Sieger wählen.</p>
    <button class="btn" data-k="save">Speichern</button>
    <div class="row"><button class="btn sec" data-k="wa">Sieger: ${esc(a)}</button><button class="btn sec" data-k="wb">Sieger: ${esc(b)}</button></div>
    ${grp ? '<button class="btn sec" data-k="wd">Unentschieden</button>' : ''}
    ${m.w ? '<button class="btn danger" data-k="clr">Ergebnis löschen</button>' : ''}`, (e, ov) => {
    const k = e.target.closest('[data-k]'); if (!k) return; const sa = ov.querySelector('#wsa').value.trim(), sb = ov.querySelector('#wsb').value.trim(); let w = null;
    const x = wkNum(sa), y = wkNum(sb);
    if (k.dataset.k === 'save') { if (x != null && y != null && x !== y) w = x > y ? 'a' : 'b'; else if (x != null && y != null && x === y && grp) w = 'd'; else { toast(x != null && y != null ? 'Gleichstand – bitte Sieger wählen' : 'Bitte beide Ergebnisse eintragen oder den Sieger wählen'); return; } }
    else if (k.dataset.k === 'wa') w = 'a'; else if (k.dataset.k === 'wb') w = 'b'; else if (k.dataset.k === 'wd') w = 'd'; else if (k.dataset.k === 'clr') { w = null; }
    wkSetResult(t, m, k.dataset.k === 'clr' ? '' : sa, k.dataset.k === 'clr' ? '' : sb, w); ov.remove(); render();
  });
}
function wkSetResult(t, m, sa, sb, w) {
  const old = m.w; m.sa = sa; m.sb = sb; m.w = w;
  if (old !== w) { const idx = wkIdx(t); const clear = id => t.matches.forEach(x => { if (x.w && ((x.a && x.a.m === id) || (x.b && x.b.m === id))) { x.w = null; x.sa = ''; x.sb = ''; clear(x.id); } else if ((x.a && x.a.m === id) || (x.b && x.b.m === id)) clear(x.id); });
    clear(m.id);
    if (m.ph === 'G') t.matches.forEach(x => { if (!x.w) return; if ((x.a && x.a.g === m.g) || (x.b && x.b.g === m.g)) { x.w = null; x.sa = ''; x.sb = ''; clear(x.id); } }); }
  wkSave();
}

/* ---------- Drucken / Beamer / Excel (Turnier) ---------- */
function wkPrint(html, landscape) {
  let st = document.getElementById('wkps'); if (!st) { st = document.createElement('style'); st.id = 'wkps'; document.head.appendChild(st); }
  st.textContent = `@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:10mm}`;
  let pa = document.getElementById('printarea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printarea'; document.body.appendChild(pa); }
  pa.innerHTML = html; document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); pa.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => window.print(), 100);
}
function wkPrintTour(t) {
  const R = wkResolver(t); wkNumber(t, R); let h = `<h1>${esc(t.title)}</h1><p>${fmtDate(t.date)}</p>`;
  if (t.groups) h += t.groups.map((_, gi) => wkTableHTML(t, gi) + `<div class="plg">${t.matches.filter(m => m.ph === 'G' && m.g === gi).map(m => wkCard(t, R, m, 'print')).join('')}</div>`).join('');
  h += wkBracket(t, R, 'print');
  wkPrint(h, true);
}
async function wkExportTour(t) {
  try { await loadScript('exceljs.min.js'); } catch (e) { return toast('Excel-Baustein konnte nicht geladen werden'); }
  const R = wkResolver(t); wkNumber(t, R); _pre = ''; const wb = new ExcelJS.Workbook(); wb.creator = 'Notenbox';
  mkSheet(wb, { name: 'Ergebnis', title: `${t.title} · ${fmtDate(t.date)}`, headers: ['Platz', 'Name'], rows: wkRank(t).map(x => [x.p, wkNm(t, x.id)]), widths: [10, 34] });
  const nm = s => wkSlotName(t, R, s), ph = { W: 'Turnierbaum', L: 'Verlierer-Bracket', F: 'Finale', K: 'Endrunde', P: 'Platzierung', G: 'Gruppe' };
  mkSheet(wb, { name: 'Spiele', title: `${t.title} · Spiele`, headers: ['Nr.', 'Phase', 'Runde', 'Team A', 'Team B', 'Ergebnis A', 'Ergebnis B', 'Sieger'], rows: t.matches.filter(m => m.n).map(m => [m.n, (ph[m.ph] || '') + (m.ph === 'G' && t.groups.length > 1 ? ' ' + String.fromCharCode(65 + m.g) : '') + (m.lbl ? ' · ' + m.lbl : ''), m.rd, nm(m.a), nm(m.b), wkNum(m.sa) ?? m.sa, wkNum(m.sb) ?? m.sb, m.w === 'a' ? nm(m.a) : m.w === 'b' ? nm(m.b) : m.w === 'd' ? 'unentschieden' : '']), widths: [7, 28, 8, 24, 24, 12, 12, 24] });
  if (t.groups) t.groups.forEach((_, gi) => mkSheet(wb, { name: 'Tabelle' + (t.groups.length > 1 ? ' ' + String.fromCharCode(65 + gi) : ''), title: `${t.title} · Tabelle`, headers: ['Platz', 'Name', 'Sp', 'S', 'U', 'N', 'Tore +', 'Tore −', 'Punkte'], rows: wkTable(t, gi).map((r, i) => [i + 1, wkNm(t, r.id), r.sp, r.s, r.u, r.n, r.gf, r.ga, r.pt]), widths: [8, 30, 6, 6, 6, 6, 9, 9, 9] }));
  mkSheet(wb, { name: 'Teilnehmer', title: `${t.title} · Teilnehmer`, headers: ['Name', 'Mitglieder'], rows: t.ent.map(e => [e.n, e.m.map(id => (t.people.find(p => p.id === id) || {}).n).filter(Boolean).join(', ')]), widths: [30, 40] });
  const buf = await wb.xlsx.writeBuffer();
  await shareFile(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${t.title.replace(/[^\wäöüÄÖÜß .-]/g, '')}_${t.date}.xlsx`);
}
function WkBeamer(t) {
  const R = wkResolver(t); wkNumber(t, R); const tab = WKU.tab['b' + t.id] || 'plan';
  const body = tab === 'plan' ? ((t.groups ? t.groups.map((_, gi) => `<h3>${t.groups.length > 1 ? 'Gruppe ' + String.fromCharCode(65 + gi) : 'Spiele'}</h3><div class="plg">${t.matches.filter(m => m.ph === 'G' && m.g === gi).map(m => wkCard(t, R, m, 'view')).join('')}</div>`).join('') : '') + wkBracket(t, R, 'view')) : tab === 'tab' ? t.groups.map((_, gi) => wkTableHTML(t, gi)).join('') : wkResultHTML(t);
  return `<div class="beamer"><div class="bt"><h1>${esc(t.title)}</h1><div class="bb">${chips([['plan', 'Spielplan'], ...(t.groups ? [['tab', 'Tabellen']] : []), ['res', 'Ergebnis']], tab, 'wkBTab', { t: t.id })}<button class="chip" ${A('wkBeamerOff', t.id)}>Schließen</button></div></div><div class="bbody">${body}</div></div>`;
}

/* ===================== Leichtathletik ===================== */
const BJS_SP = { W: [[12, 50, 3.648, .0066], [14, 75, 3.998, .0066], [99, 100, 4.0062, .00656]], M: [[12, 50, 3.79, .0069], [14, 75, 4.1, .00664], [99, 100, 4.341, .00676]] };
const BJS_WE = { W: [1.0935, .00208], M: [1.15028, .00219] }, BJS_HO = { W: [.8807, .00068], M: [.841, .0008] };
const BJS_LA = { W: [2.0232, .00647], M: [2.325, .00644] };
function bjsWurfKind(p) { const a = Math.max(8, Math.min(19, p.age || 8)); if (a <= 10) return 'schlag80'; if (a <= 12) return 'ball200'; if (a === 13) return p.w13 === 'kugel' ? 'kugel' : 'ball200'; return 'kugel'; }
const BJS_WU = { W: { schlag80: [2.0232, .00874], ball200: [1.4149, .01039], kugel: [1.279, .00398] }, M: { schlag80: [2.8, .011], ball200: [1.936, .0124], kugel: [1.425, .0037] } };
const bjsAge = p => Math.max(8, Math.min(19, p.age || 8));
const bjsSpDist = p => BJS_SP.W.find(x => bjsAge(p) <= x[0])[1];
const wkPts = v => Math.max(0, Math.floor(v + 1e-9));
const wkBest = arr => { const v = (arr || []).map(wkNum).filter(x => x != null); return v.length ? Math.max(...v) : null; };
function bjsCalc(p, d) {
  d = d || {}; const sx = p.s === 'W' ? 'W' : 'M', r = { sp: 0, weit: 0, hoch: 0, wurf: 0, lauf: 0 };
  const t = wkNum(d.sp); if (t != null && t > 0) { const row = BJS_SP[sx].find(x => bjsAge(p) <= x[0]); r.sp = wkPts((row[1] / (t + .24) - row[2]) / row[3]); }
  const w = wkBest(d.weit); if (w != null && w > 0) r.weit = wkPts((Math.sqrt(w) - BJS_WE[sx][0]) / BJS_WE[sx][1]);
  const wu = wkBest(d.wurf); if (wu != null && wu > 0) { const k = BJS_WU[sx][bjsWurfKind(p)]; r.wurf = wkPts((Math.sqrt(wu) - k[0]) / k[1]); }
  const l = wkTime(d.lauf); if (l != null && l > 0) r.lauf = wkPts((800 / l - BJS_LA[sx][0]) / BJS_LA[sx][1]);
  r.sprung = Math.max(r.weit, r.hoch);
  const four = [r.sp, r.sprung, r.wurf, r.lauf]; r.tot = four.reduce((a, b) => a + b, 0) - Math.min(...four); r.sum4 = four.reduce((a, b) => a + b, 0);
  r.any = [d.sp, d.lauf].some(x => String(x || '').trim()) || (d.weit || []).some(x => String(x || '').trim()) || (d.wurf || []).some(x => String(x || '').trim());
  return r;
}
const K5 = {
  coop: m => m == null ? 0 : m < 1150 ? 0 : Math.min(300, wkPts((m - 1141) / 9)),
  weit: x => x == null || x < 1.63 ? 0 : x > 6.6 ? 300 : wkPts(x <= 3.1 ? 100 / 3 * x - 160 / 3 : x <= 5.1 ? 50 * x - 105 : 100 * x - 360),
  schlag: x => x == null || x < 5.4 ? 0 : x > 90 ? 300 : wkPts(x <= 25 ? 2.5 * x - 12.5 : x <= 70 ? 10 / 3 * x - 100 / 3 : 5 * x - 150),
  kugel: x => x == null || x < 2.55 ? 0 : x > 16 ? 300 : wkPts(x <= 12.5 ? 20 * x - 50 : x <= 14.5 ? 25 * x - 112.5 : 100 / 3 * x - 700 / 3),
  s60: t => t == null || t > 14.06 ? 0 : t < 6.6 ? 300 : wkPts(t >= 10.1 ? -25 * t + 352.5 : t >= 8.6 ? -100 / 3 * t + 1310 / 3 : t >= 7.6 ? -50 * t + 580 : -100 * t + 960)
};
function k5Calc(t, d) {
  d = d || {}; const lap = +t.cfg.lap || 230; let m = wkNum(d.coop); if (m == null && wkNum(d.laps) != null) m = wkNum(d.laps) * lap;
  const r = { coop: K5.coop(m), weit: K5.weit(wkBest(d.weit)), schlag: K5.schlag(wkBest(d.schlag)), kugel: K5.kugel(wkBest(d.kugel)), s60: K5.s60(wkNum(d.s60)), m };
  r.tot = r.coop + r.weit + r.schlag + r.kugel + r.s60; r.any = r.tot > 0 || Object.keys(d).some(k => (Array.isArray(d[k]) ? d[k].some(Boolean) : d[k])); return r;
}

/* ---- Jedermanns-10-Kampf (Formeln: jedermannzehnkampf.at, Altersfaktoren: jedermann-zehnkampf.de) ---- */
const J10_D = [['s100', '100 m'], ['weit', 'Weitsprung'], ['kugel', 'Kugelstoßen'], ['hoch', 'Hochsprung'], ['s400', '400 m'], ['hue', 'Hürden'], ['disk', 'Diskus'], ['stab', 'Stabhochsprung'], ['speer', 'Speer'], ['m1500', '1500 m']];
const J10_K = { // [a,b,c,typ] typ: r=Lauf (s), j=Sprung (cm), w=Wurf (m)
  M: { s100: [25.4347, 18, 1.81, 'r'], s400: [1.53775, 82, 1.81, 'r'], m1500: [.03768, 480, 1.85, 'r'], hue: [5.74352, 28.5, 1.92, 'r'], weit: [.14354, 220, 1.4, 'j'], hoch: [.8465, 75, 1.42, 'j'], stab: [.2797, 100, 1.35, 'j'], kugel: [51.39, 1.5, 1.05, 'w'], disk: [12.91, 4, 1.1, 'w'], speer: [10.14, 7, 1.08, 'w'] },
  W: { s100: [17.857, 21, 1.81, 'r'], s400: [1.34285, 91.7, 1.81, 'r'], m1500: [.02883, 535, 1.88, 'r'], hue: [5.5, 31.5, 1.85, 'r'], weit: [.188807, 210, 1.41, 'j'], hoch: [1.84523, 75, 1.348, 'j'], stab: [.44125, 100, 1.35, 'j'], kugel: [56.0211, 1.5, 1.05, 'w'], disk: [12.3311, 3, 1.1, 'w'], speer: [15.9803, 3.8, 1.04, 'w'] }
};
// Altersfaktoren je Spalte 35/U18, 40, 45/U16, 50, 55/U14, 60, 65, 70, 75, 80
const J10_AF = {
  M: { s100: [.9999, .9668, .9345, .9031, .8726, .8429, .8139, .7858, .7584, .7317], s400: [.9824, .9513, .9208, .8909, .8616, .8329, .8047, .777, .744, .697], m1500: [.9849, .9532, .9206, .8871, .8527, .8174, .7814, .7446, .707, .6651], hue: [.9957, .9609, .9244, .9662, .923, .9457, .8958, 1.0788, 1.0111, .9392], weit: [1.0385, 1.0972, 1.1608, 1.2299, 1.3051, 1.3876, 1.4783, 1.5787, 1.6917, 1.8448], hoch: [1.0136, 1.0631, 1.1159, 1.1724, 1.233, 1.2981, 1.3683, 1.4442, 1.5267, 1.6166], stab: [1.0129, 1.0708, 1.1351, 1.207, 1.2881, 1.38, 1.4854, 1.6073, 1.7502, 1.9199], kugel: [1.0462, 1.1125, 1.1867, 1.1551, 1.242, 1.2252, 1.3317, 1.3036, 1.4385, 1.3885], disk: [1, 1.0187, 1.0856, 1.0078, 1.0873, .9653, 1.059, 1.1746, 1.3205, 1.5103], speer: [1.0438, 1.1218, 1.211, 1.2293, 1.3425, 1.3675, 1.5184, 1.5566, 1.7731, 1.8402] },
  W: { s100: [1, .981, .9441, .908, .8726, .8379, .8038, .7705, .7377, .704], s400: [.9783, .9441, .9084, .8711, .8324, .7924, .751, .7084, .6647, .6148], m1500: [.9812, .9441, .9069, .8697, .8324, .7951, .7576, .7202, .6812, .6316], hue: [.9932, .9508, .9111, .8737, .8328, .7914, .7495, .7002, .6389, .5655], weit: [1.0323, 1.0905, 1.1537, 1.2226, 1.2982, 1.3814, 1.4736, 1.5764, 1.6928, 1.8499], hoch: [1.0205, 1.0715, 1.1255, 1.1826, 1.243, 1.3071, 1.3751, 1.4473, 1.5242, 1.6061], stab: [1.0024, 1.0637, 1.1306, 1.2037, 1.284, 1.3728, 1.4715, 1.5819, 1.7128, 1.8944], kugel: [1.0368, 1.1164, 1.2062, 1.133, 1.2347, 1.3534, 1.4938, 1.6631, 1.5282, 1.7433], disk: [1, 1.0733, 1.1772, 1.2949, 1.43, 1.5873, 1.7735, 1.9985, 1.9717, 2.2786], speer: [1.0236, 1.1298, 1.2495, 1.265, 1.4077, 1.5732, 1.768, 2.0006, 2.0428, 2.3589] }
};
// Spalte je Alter: <=13 U14 (Sp. 55), 14/15 U16 (Sp. 45), 16/17 U18 (Sp. 35), 18-34 Faktor 1, ab 35 in 5er-Klassen
const afOn = t => !(t.cfg.af === 0 || t.cfg.af === false);
function j10Col(age, on) { if (!age || on === 0) return -1; if (age <= 13) return 4; if (age <= 15) return 2; if (age <= 17) return 0; if (age < 35) return -1; return Math.min(9, Math.floor((age - 35) / 5)); }
function j10AK(p, on) { const a = on === 0 ? 0 : (+p.age || 0), sx = p.s === 'W' ? 'W' : 'M'; if (!a) return on === 0 ? '–' : 'offen'; if (a <= 13) return 'U14'; if (a <= 15) return 'U16'; if (a <= 17) return 'U18'; if (a < 35) return sx === 'W' ? 'Frauen' : 'Männer'; return sx + Math.min(80, Math.floor(a / 5) * 5); }
function j10Calc(t, p, d) {
  d = d || {}; const sx = p.s === 'W' ? 'W' : 'M', col = j10Col(+p.age, afOn(t) ? 1 : 0), r = { tot: 0, any: false };
  J10_D.forEach(([k]) => {
    const [a, b, c, typ] = J10_K[sx][k], fa = col < 0 ? 1 : J10_AF[sx][k][col]; let v;
    if (typ === 'r') { v = k === 'm1500' ? wkTime(d[k]) : wkNum(d[k]); if (v == null || v <= 0) { r[k] = 0; return; } const M = v * fa; r[k] = M >= b ? 0 : wkPts(a * Math.pow(b - M, c)); }
    else { v = (k === 'hoch' || k === 'stab') ? wkNum(d[k]) : wkBest(d[k]); if (v == null || v <= 0) { r[k] = 0; return; } const M = (typ === 'j' ? v * 100 : v) * fa; r[k] = M <= b ? 0 : wkPts(a * Math.pow(M - b, c)); }
    r.tot += r[k];
  });
  r.any = J10_D.some(([k]) => Array.isArray(d[k]) ? d[k].some(x => String(x || '').trim()) : String(d[k] || '').trim());
  return r;
}
const wkRankNum = (vals, id, asc) => { const v = vals[id]; if (v == null) return null; return 1 + Object.keys(vals).filter(k => vals[k] != null && (asc ? vals[k] < v : vals[k] > v)).length; };
function wbCalc(t) {
  const out = {}, c = t.cfg;
  ['M', 'W'].forEach(sx => {
    const P = t.people.filter(p => (p.s === 'W' ? 'W' : 'M') === sx), sp = {}, jm = {}, wu = {}, au = {};
    P.forEach(p => { const d = t.d[p.id] || {};
      sp[p.id] = c.spM === 'Zeit' ? wkTime(d.sp) : wkNum(d.sp);
      const agg = arr => { const v = (arr || []).map(wkNum).filter(x => x != null).sort((a, b) => b - a); if (!v.length) return null; return (c.jM === 'best3' ? v.slice(0, 3).reduce((a, b) => a + b, 0) : v[0]); };
      jm[p.id] = agg(d.sprung);
      const agg2 = arr => { const v = (arr || []).map(wkNum).filter(x => x != null).sort((a, b) => b - a); if (!v.length) return null; return (c.wM === 'best3' ? v.slice(0, 3).reduce((a, b) => a + b, 0) : v[0]); };
      wu[p.id] = agg2(d.wurf);
      au[p.id] = c.auM === 'Zeit' ? wkTime(d.aus) : wkNum(d.aus); });
    P.forEach(p => { const r = { sp: wkRankNum(sp, p.id, c.spM === 'Zeit'), sprung: wkRankNum(jm, p.id, false), wurf: wkRankNum(wu, p.id, false), aus: wkRankNum(au, p.id, c.auM === 'Zeit'), v: { sp: sp[p.id], sprung: jm[p.id], wurf: wu[p.id], aus: au[p.id] } };
      r.full = r.sp != null && r.sprung != null && r.wurf != null && r.aus != null; r.sum = r.full ? r.sp + r.sprung + r.wurf + r.aus : null; out[p.id] = r; });
    const sums = {}; P.forEach(p => { sums[p.id] = out[p.id].sum; }); P.forEach(p => { out[p.id].place = wkRankNum(sums, p.id, true); });
  });
  // Allgemeiner Rang (Mädchen und Jungen zusammen)
  const vs = { sp: {}, sprung: {}, wurf: {}, aus: {} }; t.people.forEach(p => { const o = out[p.id]; if (!o) return; ['sp', 'sprung', 'wurf', 'aus'].forEach(k => { vs[k][p.id] = o.v[k]; }); });
  const asum = {}; t.people.forEach(p => { const o = out[p.id]; if (!o) return; o.ar = { sp: wkRankNum(vs.sp, p.id, c.spM === 'Zeit'), sprung: wkRankNum(vs.sprung, p.id, false), wurf: wkRankNum(vs.wurf, p.id, false), aus: wkRankNum(vs.aus, p.id, c.auM === 'Zeit') }; o.asum = o.full ? o.ar.sp + o.ar.sprung + o.ar.wurf + o.ar.aus : null; asum[p.id] = o.asum; });
  t.people.forEach(p => { if (out[p.id]) out[p.id].aplace = wkRankNum(asum, p.id, true); });
  return out;
}
function laCalc(t, p) { return t.kind === 'bjs' ? bjsCalc(p, t.d[p.id]) : t.kind === 'k5' ? k5Calc(t, t.d[p.id]) : t.kind === 'j10' ? j10Calc(t, p, t.d[p.id]) : null; }
const LA_DISC = {
  bjs: [['sp', 'Sprint'], ['sprung', 'Weitsprung'], ['wurf', 'Wurf / Stoß'], ['lauf', '800 m']],
  wb: [['sp', 'Sprint'], ['sprung', 'Weitsprung'], ['wurf', 'Wurf / Stoß'], ['aus', 'Ausdauer']],
  j10: J10_D,
  k5: [['coop', 'Cooper'], ['weit', 'Weitsprung'], ['schlag', 'Schlagball'], ['kugel', 'Kugelstoßen'], ['s60', '60 m']]
};
function laInp(t, p, f, i, ph, w) { const d = t.d[p.id] || {}; const v = i == null ? (d[f] ?? '') : ((d[f] || [])[i] ?? ''); return `<input class="li" data-wk="la" data-p="${p.id}" data-f="${f}" ${i == null ? '' : `data-i="${i}"`} inputmode="decimal" placeholder="${ph || ''}" value="${esc(v)}" style="${w ? 'width:' + w : ''}">`; }
function laRow(t, p, disc) {
  const r = t.kind === 'wb' ? null : laCalc(t, p); let cells = '', pt = '';
  const k = t.kind;
  if (k === 'bjs') {
    if (disc === 'sp') { cells = laInp(t, p, 'sp', null, 's'); pt = r.sp; }
    if (disc === 'sprung') { cells = [0, 1, 2].map(i => laInp(t, p, 'weit', i, 'm')).join(''); pt = r.sprung; }
    if (disc === 'wurf') { cells = [0, 1, 2].map(i => laInp(t, p, 'wurf', i, 'm')).join(''); pt = r.wurf; }
    if (disc === 'lauf') { cells = laInp(t, p, 'lauf', null, 'm:ss'); pt = r.lauf; }
  } else if (k === 'j10') {
    if (disc === 'weit' || disc === 'kugel' || disc === 'disk' || disc === 'speer') cells = [0, 1, 2].map(i => laInp(t, p, disc, i, 'm')).join('');
    else if (disc === 'hoch' || disc === 'stab') cells = laInp(t, p, disc, null, 'm (Höhe)');
    else cells = laInp(t, p, disc, null, disc === 'm1500' ? 'm:ss' : 's');
    pt = r[disc];
  } else if (k === 'k5') {
    if (disc === 'coop') { const dd = t.d[p.id] || {}, lv = wkNum(dd.laps), wh = lv == null ? '' : Math.floor(lv + 1e-9), qq = lv == null ? '' : Math.round((lv - Math.floor(lv + 1e-9)) * 4) % 4;
      cells = `<span class="muted small">Runden</span> <select class="li" data-wk="lapsel" data-p="${p.id}" data-w="w"><option value="">–</option>${Array.from({ length: 41 }, (_, i) => `<option value="${i}" ${wh === i ? 'selected' : ''}>${i}</option>`).join('')}</select> <select class="li" data-wk="lapsel" data-p="${p.id}" data-w="q">${[['', '–'], [0, '+ 0'], [1, '+ ¼'], [2, '+ ½'], [3, '+ ¾']].map(([v, l]) => `<option value="${v}" ${String(qq) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select> <span class="muted small">oder m</span> ${laInp(t, p, 'coop', null, 'm')}`; }
    else if (disc === 's60') cells = laInp(t, p, 's60', null, 's');
    else cells = [0, 1, 2].map(i => laInp(t, p, disc, i, 'm')).join('');
    pt = r[disc];
  } else {
    if (disc === 'sp' || disc === 'aus') cells = laInp(t, p, disc, null, (disc === 'sp' ? t.cfg.spM : t.cfg.auM) === 'Zeit' ? 'Zeit' : 'Punkte');
    else cells = [0, 1, 2].map(i => laInp(t, p, disc, i, '')).join('');
    const w = wbCalc(t)[p.id]; pt = w[disc] != null ? w[disc] + '.' : '–';
  }
  return `<div class="lr" id="lr_${p.id}"><div class="ln"><button class="lnb" ${A('wkEditP', { t: t.id, p: p.id })}>${esc(p.n)}</button>${t.kind === 'bjs' && disc === 'wurf' && bjsAge(p) === 13 ? `<button class="chip on" ${A('wkW13', { t: t.id, p: p.id })}>${p.w13 === 'kugel' ? 'Kugel' : 'Ball'}</button>` : ''}<small>${esc(p.cls || '')}${t.kind === 'bjs' ? ' · ' + (p.s === 'W' ? 'w' : 'm') + ' ' + bjsAge(p) + ' J.' : ''}${t.kind === 'j10' ? ' · ' + (p.s === 'W' ? 'w' : 'm') + (p.age ? ' ' + p.age + ' J.' : ' (Alter fehlt)') + ' · ' + j10AK(p, afOn(t) ? 1 : 0) : ''}</small></div><div class="lc">${cells}</div><div class="lp" data-pt>${pt === '' ? '' : (t.kind === 'wb' ? pt : pt + ' P.')}</div></div>`;
}
function WkLA(t) {
  const disc = WKU.disc[t.id] || LA_DISC[t.kind][0][0], sx = WKU.sex, tab = WKU.tab[t.id] || 'in';
  let P = wkSortP(t.people); if (sx !== 'A') P = P.filter(p => (p.s === 'W' ? 'W' : 'M') === sx);
  const tabs = [['in', 'Eingabe'], ['res', 'Ergebnisse'], ['tn', 'Teilnehmende']];
  let body = '';
  if (tab === 'in') {
    body = `${chips(LA_DISC[t.kind].map(([k, l]) => [k, l]), disc, 'wkDisc', { t: t.id })}${chips([['A', 'Alle'], ['W', 'Mädchen'], ['M', 'Jungen']], sx, 'wkSex')}
      ${t.kind === 'k5' && disc === 'coop' ? `<p class="muted small">Rundenlänge ${t.cfg.lap} m (in „Einrichten“ änderbar). Runden ganz und Viertel getrennt auswählen.</p>` : ''}
      ${t.kind === 'j10' ? '<p class="muted small">Läufe in Sekunden (1500 m als m:ss). Weit/Kugel/Diskus/Speer: bis 3 Versuche in Metern. Hoch/Stab: beste übersprungene Höhe in Metern.</p>' : ''}
      ${t.kind === 'wb' ? '<p class="muted small">Der Rang wird nach Eingabe aller Teilnehmenden berechnet (links die Rangziffer).</p>' : ''}
      ${t.kind === 'bjs' && disc === 'wurf' ? '<p class="muted small">Wurfgerät je Alter automatisch (80-g-Ball, 200-g-Ball, Kugel). 13-Jährige: Gerät beim Namen tippen.</p>' : ''}
      <div class="lrs">${P.map(p => laRow(t, p, disc)).join('') || '<p class="muted">Noch keine Teilnehmenden.</p>'}</div>`;
  } else if (tab === 'res') body = wkLAResults(t);
  else body = wkPeople(t);
  return `${topBar(t.title, wkKind[t.kind] + ' · ' + fmtDate(t.date), 'wk', 1)}<main class="wk"><button class="btn sec" style="width:100%;margin-bottom:10px" ${A('wkOrg', t.id)}>Organisatorisches</button>${chips(tabs, tab, 'wkTab', { t: t.id })}${body}</main>`;
}
function wkLAList(t) {
  const rows = []; const sexes = t.kind === 'k5' ? [['A', 'Gesamt']] : [['W', 'Mädchen'], ['M', 'Jungen']];
  sexes.forEach(([sx, lab]) => {
    let P = t.people.filter(p => sx === 'A' || (p.s === 'W' ? 'W' : 'M') === sx); if (!P.length) return;
    if (t.kind === 'wb') { const w = wbCalc(t); P = P.slice().sort((a, b) => (w[a.id].place || 999) - (w[b.id].place || 999) || a.n.localeCompare(b.n)); rows.push({ lab, P, w }); }
    else { P = P.map(p => ({ p, r: laCalc(t, p) })).sort((a, b) => b.r.tot - a.r.tot || a.p.n.localeCompare(b.p.n)); rows.push({ lab, P }); }
  });
  if (t.kind === 'bjs' || t.kind === 'j10') {
    const all = t.people.map(p => ({ p, r: laCalc(t, p) })).filter(x => x.r.any).sort((a, b) => b.r.tot - a.r.tot), ov = {};
    all.forEach(x => { ov[x.p.id] = 1 + all.filter(y => y.r.tot > x.r.tot).length; }); rows.forEach(b => { b.ov = ov; });
  }
  return rows;
}
function wkLAResults(t) {
  const blocks = wkLAList(t); if (!blocks.length) return '<p class="muted">Noch keine Teilnehmenden.</p>';
  let extra = '';
  if (t.kind === 'wb') { const w = blocks[0].w, A0 = t.people.slice().sort((a, b) => ((w[a.id] || {}).aplace || 999) - ((w[b.id] || {}).aplace || 999) || a.n.localeCompare(b.n));
    extra = `<h3>Allgemein (Mädchen und Jungen zusammen)</h3><div class="card"><table class="tb"><tr><th>#</th><th>Name</th><th></th><th>Spr</th><th>Sprg</th><th>Wurf</th><th>Aus</th><th>Σ</th></tr>${A0.map(p => { const r = w[p.id]; return `<tr><td>${r.aplace || '–'}</td><td>${esc(p.n)}</td><td>${p.s === 'W' ? 'w' : 'm'}</td><td>${r.ar.sp ?? '–'}</td><td>${r.ar.sprung ?? '–'}</td><td>${r.ar.wurf ?? '–'}</td><td>${r.ar.aus ?? '–'}</td><td><b>${r.asum ?? '–'}</b></td></tr>`; }).join('')}</table></div>`; }
  return blocks.map(b => {
    if (t.kind === 'wb') return `<h3>${b.lab}</h3><div class="card"><table class="tb"><tr><th>#</th><th>Name</th><th>Spr</th><th>Sprg</th><th>Wurf</th><th>Aus</th><th>Σ</th><th>Allg.</th></tr>${b.P.map(p => { const r = b.w[p.id]; return `<tr><td>${r.place || '–'}</td><td>${esc(p.n)}</td><td>${r.sp ?? '–'}</td><td>${r.sprung ?? '–'}</td><td>${r.wurf ?? '–'}</td><td>${r.aus ?? '–'}</td><td><b>${r.sum ?? '–'}</b></td><td>${r.aplace ?? '–'}</td></tr>`; }).join('')}</table></div>`;
    if (t.kind === 'bjs') return `<h3>${b.lab}</h3><div class="card"><table class="tb"><tr><th>#</th><th>Name</th><th>Alter</th><th>Spr</th><th>Sprg</th><th>Wurf</th><th>800</th><th>Ges.</th><th>Allg.</th></tr>${b.P.map(({ p, r }, i) => `<tr><td>${r.any ? i + 1 : '–'}</td><td>${esc(p.n)}</td><td>${bjsAge(p)}</td><td>${r.sp}</td><td>${r.sprung}</td><td>${r.wurf}</td><td>${r.lauf}</td><td><b>${r.tot}</b></td><td>${r.any ? b.ov[p.id] : '–'}</td></tr>`).join('')}</table></div><p class="muted small">Gesamt = beste 3 der 4 Disziplinen. Allg. = allgemeiner Rang (Mädchen und Jungen zusammen).</p>`;
    if (t.kind === 'j10') return `<h3>${b.lab}</h3><div class="card" style="overflow-x:auto"><table class="tb"><tr><th>#</th><th>Name</th><th>AK</th>${J10_D.map(([k, l]) => `<th>${l.replace('Sprung', 'spr.').replace('stoßen', 'st.').replace('Stabhoch', 'Stab').replace('Hürden', 'Hü').replace('Weitspr.', 'Weit')}</th>`).join('')}<th>Ges.</th><th>Allg.</th></tr>${b.P.map(({ p, r }, i) => `<tr><td>${r.any ? i + 1 : '–'}</td><td>${esc(p.n)}</td><td>${j10AK(p, afOn(t) ? 1 : 0)}</td>${J10_D.map(([k]) => `<td>${r[k]}</td>`).join('')}<td><b>${r.tot}</b></td><td>${r.any ? b.ov[p.id] : '–'}</td></tr>`).join('')}</table></div>`;
    return `<h3>${b.lab}</h3><div class="card"><table class="tb"><tr><th>#</th><th>Name</th><th>Coop</th><th>Weit</th><th>Schl</th><th>Kug</th><th>60m</th><th>Ges.</th></tr>${b.P.map(({ p, r }, i) => `<tr><td>${r.any ? i + 1 : '–'}</td><td>${esc(p.n)}</td><td>${r.coop}</td><td>${r.weit}</td><td>${r.schlag}</td><td>${r.kugel}</td><td>${r.s60}</td><td><b>${r.tot}</b></td></tr>`).join('')}</table></div>`;
  }).join('') + extra;
}
function wkPrintLAForm(t) {
  const P = wkSortP(t.people), sx = t.kind === 'k5' ? [['A', '']] : [['W', 'Mädchen'], ['M', 'Jungen']];
  const hdr = { bjs: { sp: ['Zeit (s)'], sprung: ['Weit 1', 'Weit 2', 'Weit 3'], wurf: ['1. Versuch', '2. Versuch', '3. Versuch'], lauf: ['Zeit (m:ss)'] }, wb: { sp: [(t.cfg.spM === 'Zeit' ? 'Zeit (s)' : 'Punkte')], sprung: ['1.', '2.', '3.'], wurf: ['1.', '2.', '3.'], aus: [(t.cfg.auM === 'Zeit' ? 'Zeit (m:ss)' : 'Punkte')] }, j10: { s100: ['Zeit (s)'], weit: ['1.', '2.', '3.'], kugel: ['1.', '2.', '3.'], hoch: ['Höhe (m)'], s400: ['Zeit (s)'], hue: ['Zeit (s)'], disk: ['1.', '2.', '3.'], stab: ['Höhe (m)'], speer: ['1.', '2.', '3.'], m1500: ['Zeit (m:ss)'] }, k5: { coop: ['Runden (¼)', 'Meter'], weit: ['1.', '2.', '3.'], schlag: ['1.', '2.', '3.'], kugel: ['1.', '2.', '3.'], s60: ['Zeit (s)'] } }[t.kind];
  let h = '';
  LA_DISC[t.kind].forEach(([k, lab]) => sx.forEach(([s, sl]) => { const L = P.filter(p => s === 'A' || (p.s === 'W' ? 'W' : 'M') === s); if (!L.length) return;
    h += `<div class="pg"><h2>${esc(t.title)} – ${lab}${sl ? ' · ' + sl : ''}</h2><p>${fmtDate(t.date)}</p><table class="ptb"><tr><th>Nr.</th><th>Name</th><th>Kl.</th>${t.kind === 'bjs' || t.kind === 'j10' ? '<th>Alter</th>' : ''}${hdr[k].map(x => `<th>${x}</th>`).join('')}</tr>${L.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.n)}</td><td>${esc(p.cls || '')}</td>${t.kind === 'bjs' ? `<td>${bjsAge(p)}</td>` : t.kind === 'j10' ? `<td>${p.age || ''}</td>` : ''}${hdr[k].map(() => '<td></td>').join('')}</tr>`).join('')}</table></div>`; }));
  wkPrint(h, false);
}
function wkPrintLARes(t) {
  wkPrint(`<h1>${esc(t.title)} – Ergebnisse</h1><p>${fmtDate(t.date)}</p>` + wkLAResults(t), t.kind === 'wb' ? false : true);
}
async function wkExportLA(t) {
  try { await loadScript('exceljs.min.js'); } catch (e) { return toast('Excel-Baustein konnte nicht geladen werden'); }
  _pre = ''; const wb = new ExcelJS.Workbook(); wb.creator = 'Notenbox'; const ttl = `${t.title} · ${fmtDate(t.date)}`;
  const blocks = wkLAList(t);
  blocks.forEach(b => {
    if (t.kind === 'bjs') mkSheet(wb, { name: 'Ergebnis ' + b.lab, title: `${ttl} · ${b.lab}`, headers: ['Platz', 'Name', 'Klasse', 'Alter', 'Sprint (s)', 'Sprint P.', 'Weit (m)', 'Sprung P.', 'Wurf (m)', 'Wurf P.', '800 m', '800 m P.', 'Gesamt (beste 3)', 'Allg. Rang'], widths: [8, 28, 9, 7, 11, 10, 10, 10, 10, 10, 10, 10, 16, 10],
      rows: b.P.map(({ p, r }, i) => { const d = t.d[p.id] || {}; return [r.any ? i + 1 : '', p.n, p.cls || '', bjsAge(p), wkNum(d.sp) ?? '', r.sp, wkBest(d.weit) ?? '', r.sprung, wkBest(d.wurf) ?? '', r.wurf, d.lauf || '', r.lauf, r.tot, r.any ? b.ov[p.id] : '']; }) });
    else if (t.kind === 'j10') mkSheet(wb, { name: 'Ergebnis ' + b.lab, title: `${ttl} · ${b.lab}`, headers: ['Platz', 'Name', 'Klasse', 'Alter', 'AK', ...J10_D.map(([k, l]) => l + ' P.'), 'Gesamt', 'Allg. Rang'], widths: [8, 28, 9, 7, 8, ...J10_D.map(() => 11), 10, 10],
      rows: b.P.map(({ p, r }, i) => [r.any ? i + 1 : '', p.n, p.cls || '', p.age || '', j10AK(p, afOn(t) ? 1 : 0), ...J10_D.map(([k]) => r[k]), r.tot, r.any ? b.ov[p.id] : '']) });
    else if (t.kind === 'k5') mkSheet(wb, { name: 'Ergebnis', title: ttl, headers: ['Platz', 'Name', 'Klasse', 'Cooper (m)', 'Cooper P.', 'Weit (m)', 'Weit P.', 'Schlagball (m)', 'Schlag P.', 'Kugel (m)', 'Kugel P.', '60 m (s)', '60 m P.', 'Gesamt'], widths: [8, 28, 9, 11, 10, 10, 9, 13, 10, 10, 10, 10, 10, 10],
      rows: b.P.map(({ p, r }, i) => { const d = t.d[p.id] || {}; return [r.any ? i + 1 : '', p.n, p.cls || '', r.m ?? '', r.coop, wkBest(d.weit) ?? '', r.weit, wkBest(d.schlag) ?? '', r.schlag, wkBest(d.kugel) ?? '', r.kugel, wkNum(d.s60) ?? '', r.s60, r.tot]; }) });
    else mkSheet(wb, { name: 'Ergebnis ' + b.lab, title: `${ttl} · ${b.lab}`, headers: ['Platz', 'Name', 'Klasse', 'Rang Sprint', 'Rang Sprung', 'Rang Wurf', 'Rang Ausdauer', 'Summe', 'Allg. Rang'], widths: [8, 28, 9, 12, 12, 12, 14, 9, 10],
      rows: b.P.map(p => { const r = b.w[p.id]; return [r.place ?? '', p.n, p.cls || '', r.sp ?? '', r.sprung ?? '', r.wurf ?? '', r.aus ?? '', r.sum ?? '', r.aplace ?? '']; }) });
  });
  if (t.kind === 'wb' && blocks.length) { const w = blocks[0].w, A0 = t.people.slice().sort((a, b) => ((w[a.id] || {}).aplace || 999) - ((w[b.id] || {}).aplace || 999) || a.n.localeCompare(b.n));
    mkSheet(wb, { name: 'Ergebnis Allgemein', title: `${ttl} · Allgemein`, headers: ['Platz', 'Name', 'M/W', 'Klasse', 'Rang Sprint', 'Rang Sprung', 'Rang Wurf', 'Rang Ausdauer', 'Summe'], widths: [8, 28, 6, 9, 12, 12, 12, 14, 9], rows: A0.map(p => { const r = w[p.id]; return [r.aplace ?? '', p.n, p.s, p.cls || '', r.ar.sp ?? '', r.ar.sprung ?? '', r.ar.wurf ?? '', r.ar.aus ?? '', r.asum ?? '']; }) }); }
  const P = wkSortP(t.people); const hd = { bjs: ['Sprint (s)', 'Weit 1', 'Weit 2', 'Weit 3', 'Wurf 1', 'Wurf 2', 'Wurf 3', '800 m'], wb: ['Sprint', 'Weit 1', 'Weit 2', 'Weit 3', 'Wurf 1', 'Wurf 2', 'Wurf 3', 'Ausdauer'], j10: ['100 m (s)', 'Weit 1', 'Weit 2', 'Weit 3', 'Kugel 1', 'Kugel 2', 'Kugel 3', 'Hoch (m)', '400 m (s)', 'Hürden (s)', 'Diskus 1', 'Diskus 2', 'Diskus 3', 'Stab (m)', 'Speer 1', 'Speer 2', 'Speer 3', '1500 m'], k5: ['Cooper Runden', 'Cooper m', 'Weit 1', 'Weit 2', 'Weit 3', 'Schlag 1', 'Schlag 2', 'Schlag 3', 'Kugel 1', 'Kugel 2', 'Kugel 3', '60 m (s)'] }[t.kind];
  mkSheet(wb, { name: 'Eintragungsliste', title: `${ttl} · Eintragungsliste`, headers: ['Name', 'M/W', 'Klasse', ...(t.kind === 'bjs' || t.kind === 'j10' ? ['Alter'] : []), ...hd], rows: P.map(p => [p.n, p.s, p.cls || '', ...(t.kind === 'bjs' ? [bjsAge(p)] : t.kind === 'j10' ? [p.age || ''] : []), ...hd.map(() => '')]), widths: [28, 6, 9] });
  const buf = await wb.xlsx.writeBuffer();
  await shareFile(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${t.title.replace(/[^\wäöüÄÖÜß .-]/g, '')}_${t.date}.xlsx`);
}

/* ---------- Anleitungen ---------- */
const WK_HELP = {
  tour: '<p><b>Turnier</b>: Teilnehmende oder Teams wählen, System festlegen, „Auslosen und starten“. Alle werden zufällig in den Plan gelost.</p><p>Auf ein Spiel tippen, Ergebnis eintragen (Sieger wird erkannt) oder direkt den Sieger wählen. Der Plan füllt sich selbst weiter. Bei Gruppenspielen sind Unentschieden möglich.</p><p>Wird ein Ergebnis später geändert, werden davon abhängige Folgespiele zurückgesetzt.</p><p>„Drucken“ erzeugt den Turnierbaum zum Ausdrucken (auch als PDF speichern). „Beamer-Ansicht“ zeigt den Plan formatfüllend für Spiegelung auf einen Beamer.</p>',
  bjs: '<p><b>Bundesjugendspiele – Wettkampf (Punkte)</b>: Jede Person wird nach Geschlecht und Alter (Jahrgang) mit den Punktformeln der Bundesjugendspiele bewertet. Das Alter kommt aus der Klasse (1. Klasse = 10 Jahre) oder dem Geburtsdatum und lässt sich pro Person ändern.</p><p>Disziplinen: Sprint (50/75/100 m je nach Alter), Weitsprung, Wurf/Stoß (80-g-Ball, 200-g-Ball oder Kugel je nach Alter) und 800 m.</p><p>Eingabe: Sprint in Sekunden (z. B. 8,4), Weitsprung und Wurf in Metern (je 3 Versuche, der beste zählt), 800 m als m:ss (z. B. 3:02,4). „x“ oder leer = keine Wertung.</p><p>Gesamtpunkte = die 3 besten der 4 Disziplinen. Es gibt je eine Rangliste für Mädchen und Jungen und einen allgemeinen Rang. Urkunden werden nicht berechnet. Am Ausdruck („Eintragungsliste drucken“) können die Versuche vor Ort notiert werden.</p>',
  wb: '<p><b>Bundesjugendspiele – Wettbewerb (Platzierung)</b>: Gewertet wird nicht nach Punkten, sondern nach Platz innerhalb der Gruppe – Mädchen und Jungen getrennt.</p><p>Disziplinen: Sprint (Zeit oder Punkte), Weitsprung und Wurf/Stoß (je 3 Versuche; „Bester“ oder „3 Beste“ als Summe) und Ausdauer (Zeit oder Punkte). Zeiten: Sprint 12,7 · Ausdauer 3:02,4.</p><p>Pro Disziplin wird eine Rangziffer vergeben (Gleichstand = gleicher Rang). Die vier Rangziffern ergeben eine Summe – je kleiner, desto besser der Gesamtplatz. Gewertet wird erst, wenn alle vier Disziplinen eingetragen sind.</p><p>Es gibt eine Rangliste für Mädchen, eine für Jungen und zusätzlich einen allgemeinen Rang (alle zusammen, Ränge je Disziplin über alle Teilnehmenden).</p>',
  j10: '<p><b>Jedermanns-10-Kampf</b>: 100 m, Weitsprung, Kugelstoßen, Hochsprung, 400 m (1. Tag) und Hürden, Diskus, Stabhochsprung, Speer, 1500 m (2. Tag). Punkte nach der internationalen Mehrkampftabelle, getrennt für Männer und Frauen.</p><p>Unter „Einrichten“ kannst du die Altersfaktoren ein- oder ausschalten (ohne: reine Leistung ohne Altersumrechnung). Das Alter (beim Namen antippen) bestimmt den Altersfaktor: Unter 14 → Faktor U14, 14/15 → U16, 16/17 → U18, 18–34 → Faktor 1, ab 35 in 5-Jahres-Klassen. Läufe werden mit dem Faktor multipliziert, Sprünge und Würfe ebenfalls – so sind Altersklassen vergleichbar. Fehlt das Alter, wird ohne Faktor gerechnet.</p><p>Hoch/Stab: beste übersprungene Höhe in Metern eintragen. Die Zeiten werden so gewertet, wie sie eingetragen werden (keine Korrektur für Handstoppung).</p><p><b>Regeln (3-Stunden-Zehnkampf)</b>: Weit, Kugel: max. 3 Versuche; Hoch Anfangshöhe ab 0,90 m, Steigerung 5 cm, Stab ab 1,20 m, Steigerung 20 cm, max. 6 Versuche, nach dem 3. Fehlversuch insgesamt Ausscheiden.</p><p><b>Gerätegewichte</b> (Mädchen 14/15 und Frauen 60+ wie Spalte 1; Frauen, Mädchen ab 18 und Jungen 14/15 wie „Frauen“) – Kugel: w 14/15 3 kg, w 16/17 3 kg, Frauen 4 kg, m 16/17 5 kg, m 18/19 6 kg, Männer 7,26 kg, M50 6 kg, M60 5 kg. Diskus: 0,75 / 1 / 1 / 1,5 / 1,75 / 2 / 1,5 / 1 kg (gleiche Reihenfolge). Speer: 400 / 500 / 600 / 600 / 700 / 800 / 700 / 600 g. Hürden (110 m): w 14/15 und Frauen 60+ 68 cm; w 16/17, Frauen, m 14/15 74 cm; m 16/17 84 cm; m 18/19 und Männer ab 20 91 cm; M50 84 cm; M60 76 cm.</p>',
  k5: '<p><b>Schulischer 5-Kampf</b>: Cooper-Test, Weitsprung, Schlagball, Kugelstoßen und 60-m-Sprint. Jede Disziplin bringt 1–300 Punkte, die Summe ergibt die Gesamtwertung.</p><p>Der Cooper-Test kann in Runden (ganze Runden und Viertelrunden zum Auswählen) oder direkt in Metern eingegeben werden. Die Rundenlänge (Standard 230 m) stellst du unter „Einrichten“ ein.</p><p>Die Punktetabelle gilt unabhängig von Alter und Geschlecht.</p>'
};

/* ===================== Router + Aktionen ===================== */
function Wk(p) {
  if (!p[1]) return WkHome();
  const t = wkT(p[1]); if (!t) { nav('wk'); return ''; }
  if (p[2] === 'setup') return WkSetup(t);
  if (t.kind === 'tour') { if (!t.started) return WkSetup(t); if (p[2] === 'beamer') return WkBeamer(t); return WkTour(t); }
  return WkLA(t);
}
function wkDebounceSave() { clearTimeout(window.__wks); window.__wks = setTimeout(wkSave, 400); }
Object.assign(actions, {
  wkOpen: id => { ui.wkBack = 'c/' + id; nav('wk'); },
  wkNewMenu: () => {
    const tpl = db.wkTpl || [];
    const ov = overlay(`<h2>Neuer Wettkampf</h2>${WK_TPL.map(([h, l]) => `<h3>${h}</h3>${l.map(([n], i) => `<button class="arow" data-k="${h}|${i}"><span>${esc(n)}</span><b>›</b></button>`).join('')}`).join('')}
      ${tpl.length ? `<h3>Eigene Vorlagen</h3>${tpl.map(x => `<button class="arow" data-k="tpl|${x.id}"><span>${esc(x.name)}</span><b>›</b></button>`).join('')}` : ''}`, (e, ov) => {
      const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
      let o; if (k.startsWith('tpl|')) { const x = tpl.find(y => y.id === k.slice(4)); o = { kind: x.kind, cfg: x.cfg, title: x.name }; } else { const [h, i] = k.split('|'); o = WK_TPL.find(x => x[0] === h)[1][+i][1]; }
      if (o.la) { ov.remove(); return actions.wkLaMenu(); }
      const t = wkNewObj(o.kind, o.cfg ? JSON.parse(JSON.stringify(o.cfg)) : null); if (o.title) t.title = o.title; wkL().push(t); wkSave(); ov.remove(); nav('wk/' + t.id + '/setup');
    });
  },
  wkLaMenu: () => {
    const L = [['wb', 'Bundesjugendspiele Wettbewerb', 'Platzierungen statt Punkte: Sprint, Weitsprung, Wurf/Stoß und Ausdauer. Pro Disziplin gibt es einen Rang, die Ränge werden addiert. Mädchen und Jungen getrennt, dazu ein allgemeiner Rang.'],
      ['k5', 'Schulischer 5-Kampf', 'Cooper-Test, Weitsprung, Schlagball, Kugelstoßen und 60-m-Lauf. Punkte nach Tabelle, unabhängig von Alter und Geschlecht; die Rundenlänge ist einstellbar.'],
      ['j10', 'Jedermanns-10-Kampf', 'Zehnkampf an zwei Tagen: 100 m, Weit, Kugel, Hoch, 400 m, Hürden, Diskus, Stab, Speer, 1500 m. Punkte nach der Mehrkampftabelle, wahlweise mit Altersfaktoren.']];
    overlay(`<h2>Leichtathletik-Bewerb</h2>${L.map(([k, n, d]) => `<button class="arow" data-k="${k}" style="align-items:flex-start"><span><b>${n}</b><br><small class="muted">${d}</small></span><b>›</b></button>`).join('')}`, (e, ov) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      const t = wkNewObj(b.dataset.k, null); wkL().push(t); wkSave(); ov.remove(); nav('wk/' + t.id + '/setup');
    });
  },
  wkCfg: ({ v, k, t }) => { const x = wkT(t); if (k === 'gfReset' || k === 'rr2' || k === 'hand' || k === 'af') x.cfg[k] = !!+v; else x.cfg[k] = v; if (k === 'fin' && v === 'cross') x.cfg.groups = 2; if (k === 'sys' && v === 'grp') x.cfg.fin = x.cfg.fin || 'ko'; wkSave(); render(); },
  wkMode: ({ v, t }) => { wkT(t).mode = v; wkSave(); render(); },
  wkStep: ({ id, d, mn, mx }) => { const [k, t] = id.split('|'), x = wkT(t); x.cfg[k] = Math.max(mn, Math.min(mx, x.cfg[k] + d)); if (k === 'groups' && x.cfg.fin === 'cross' && x.cfg.groups !== 2) x.cfg.fin = 'ko'; wkSave(); render(); },
  wkStart: id => {
    const t = wkT(id);
    if (t.kind === 'tour') {
      const n = t.mode === 'teams' ? t.teamNames.split(/\r?\n/).filter(x => x.trim()).length : t.people.length;
      if (n < 2) return toast('Bitte mindestens 2 Teilnehmer bzw. Teams angeben');
      if (t.cfg.sys === 'grp' && t.cfg.fin === 'cross' && Math.floor(n / 2) < 2) return toast('Für Kreuzspiele werden mindestens 4 Teilnehmer benötigt');
      if (t.started && t.matches.some(m => m.w) && !confirm('Es gibt schon Ergebnisse. Neu auslosen und alle Ergebnisse löschen?')) return;
      wkBuild(t);
    }
    if (/\/setup$/.test(location.hash)) { const prev = _rs[_rs.length - 2]; if (prev === '#/wk/' + id) history.back(); else location.replace('#/wk/' + id); } else nav('wk/' + id);
  },
  wkDel: id => { if (!confirm('Diesen Wettkampf mit allen Ergebnissen löschen?')) return; undoable('Wettkampf gelöscht', () => { db.wk = wkL().filter(t => t.id !== id); save(); nav('wk'); }); },
  wkSaveTpl: id => { const t = wkT(id); const name = prompt('Name der Vorlage:', t.title); if (!name) return; (db.wkTpl = db.wkTpl || []).push({ id: uid(), name, kind: t.kind, cfg: JSON.parse(JSON.stringify(t.cfg)) }); wkSave(); toast('Vorlage gespeichert'); },
  wkTab: ({ v, t }) => { WKU.tab[t] = v; render(); },
  wkDisc: ({ v, t }) => { WKU.disc[t] = v; render(); },
  wkSex: ({ v }) => { WKU.sex = v; render(); },
  wkMatch: ({ t, m }) => wkMatchSheet(t, m),
  wkBeamer: id => { try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); } catch (e) { } try { navigator.wakeLock && navigator.wakeLock.request('screen'); } catch (e) { } nav('wk/' + id + '/beamer'); },
  wkBeamerOff: id => { try { document.fullscreenElement && document.exitFullscreen(); } catch (e) { } goBack('wk/' + id, 'wk/' + id); },
  wkBTab: ({ v, t }) => { WKU.tab['b' + t] = v; render(); },
  wkOrg: id => { const t = wkT(id), tour = t.kind === 'tour';
    const items = tour ? [['setup', 'Einstellungen / neu auslosen'], ['pt', 'Turnierbaum drucken'], ['xl', 'Excel'], ['help', 'Anleitung']] : [['setup', 'Einrichten'], ['pl', 'Eintragungsliste drucken'], ['pr', 'Ergebnisse drucken'], ['xl', 'Excel'], ['help', 'Anleitung']];
    overlay(`<h2>Organisatorisches</h2>${items.map(([k, l]) => `<button class="arow" data-k="${k}"><span>${l}</span><b>›</b></button>`).join('')}`, (e, ov) => {
      const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; ov.remove();
      if (k === 'setup') nav('wk/' + id + '/setup'); else if (k === 'pt') actions.wkPrintTour(id); else if (k === 'pl') actions.wkPrintLA(id); else if (k === 'pr') actions.wkPrintRes(id); else if (k === 'xl') actions.wkExport(id); else actions.wkHelp(tour ? 'tour' : t.kind);
    }); },
  wkPrintTour: id => wkPrintTour(wkT(id)),
  wkPrintLA: id => wkPrintLAForm(wkT(id)),
  wkPrintRes: id => wkPrintLARes(wkT(id)),
  wkExport: id => { const t = wkT(id); return t.kind === 'tour' ? wkExportTour(t) : wkExportLA(t); },
  wkHelp: k => overlay(`<h2>Anleitung</h2>${WK_HELP[k]}<button class="btn" data-k="x">Schließen</button>`, (e, ov) => { if (e.target.closest('[data-k]')) ov.remove(); }),
  wkW13: ({ t, p }) => { const q = wkT(t).people.find(x => x.id === p); q.w13 = q.w13 === 'kugel' ? 'ball' : 'kugel'; wkSave(); render(); },
  wkEditP: ({ t, p }) => { const x = wkT(t), q = x.people.find(y => y.id === p), la = x.kind !== 'tour';
    openFormSheet(`<h2>Person bearbeiten</h2><label>Name<input name="n" value="${esc(q.n)}"></label><label>Geschlecht<select name="s"><option value="M" ${q.s !== 'W' ? 'selected' : ''}>M</option><option value="W" ${q.s === 'W' ? 'selected' : ''}>W</option></select></label>${la ? `<label>Alter in Jahren<input name="age" type="number" value="${q.age || ''}"></label>` : ''}<label>Klasse / Gruppe<input name="cls" value="${esc(q.cls || '')}"></label>`, v => { if (!v('n').trim()) return false; q.n = v('n').trim(); q.s = v('s'); if (la) q.age = +v('age') || null; q.cls = v('cls').trim(); wkSave(); render(); }); },
  wkRmPerson: ({ t, p }) => { const x = wkT(t); x.people = x.people.filter(q => q.id !== p); wkSave(); render(); },
  wkClearPeople: id => { if (!confirm('Alle Teilnehmenden entfernen?')) return; wkT(id).people = []; wkSave(); render(); },
  wkImpFile: () => { ui.wkImpT = (location.hash.split('/')[2]); document.getElementById('wkfile').click(); },
  wkImpPhoto: () => { ui.wkImpT = (location.hash.split('/')[2]); document.getElementById('wkphoto').click(); },
  wkAddPerson: id => {
    const t = wkT(id), la = t.kind !== 'tour';
    openFormSheet(`<h2>Person hinzufügen</h2><label>Name (Nachname Vorname)<input name="n"></label><label>Geschlecht<select name="s"><option value="M">M</option><option value="W">W</option></select></label>${la ? `<label>Alter in Jahren<input name="age" type="number" inputmode="numeric"></label>` : ''}<label>Klasse / Gruppe (optional)<input name="cls"></label>`,
      v => { if (!v('n').trim()) return false; wkAddPeople(t, [{ n: v('n').trim(), s: v('s'), age: +v('age') || null, cls: v('cls').trim() }]); render(); });
  },
  wkPickClass: id => {
    const t = wkT(id), cl = sortCls(db.classes), yr = syList(); const sel = {};
    const ov = overlay(`<h2>Klasse wählen</h2>${cl.length ? yr.map(y => { const l = cl.filter(c => (c.year || curSY()) === y); return l.length ? `<h3>${y}</h3>${l.map(c => `<button class="arow" data-k="c|${c.id}"><span>${esc(c.name)} <small>${c.st.length} Schüler</small></span><b>›</b></button>`).join('')}` : ''; }).join('') : '<p class="muted">Keine Klassen angelegt.</p>'}`, (e, ov) => {
      const b = e.target.closest('[data-k]'); if (!b) return; const [k, cid] = b.dataset.k.split('|');
      if (k === 'c') { const c = cls(cid), yr0 = +String(t.date).slice(0, 4);
        const box = ov.querySelector('.sheet'); box.innerHTML = `<h2>${esc(c.name)}</h2><div class="row"><button class="btn sec" data-k="all">Alle</button><button class="btn sec" data-k="none">Keine</button></div><div class="chips wrap">${c.st.map(s => `<button class="chip on" data-k="t|${s.id}" data-c="${c.id}">${esc(s.n)}</button>`).join('')}</div><button class="btn" data-k="ok" data-c="${c.id}">Übernehmen</button>`; }
      else if (k === 't') b.classList.toggle('on');
      else if (k === 'all' || k === 'none') ov.querySelectorAll('[data-k^="t|"]').forEach(x => x.classList.toggle('on', k === 'all'));
      else if (k === 'ok') { const c = cls(b.dataset.c), yr0 = +String(t.date).slice(0, 4), ids = [...ov.querySelectorAll('[data-k^="t|"].on')].map(x => x.dataset.k.slice(2));
        const n = wkAddPeople(t, c.st.filter(s => ids.includes(s.id)).map(s => ({ n: s.n, s: s.s, age: wkAgeOf(c, s, yr0), cls: c.name, src: c.id + ':' + s.id, b: s.b }))); ov.remove(); render(); toast(n + ' hinzugefügt'); }
    });
  }
});

/* Eingaben (ohne Neuzeichnen) */
document.addEventListener('input', e => {
  const t0 = e.target; if (!t0.dataset || !t0.dataset.wk) return; const k = t0.dataset.wk, id = (location.hash.split('/')[2] || ''), t = wkT(id); if (!t) return;
  if (k === 'title') t.title = t0.value; else if (k === 'date') t.date = t0.value || todayStr(); else if (k === 'teamNames') t.teamNames = t0.value;
  else if (k === 'lap') t.cfg.lap = +t0.value || 230; else if (k === 'pts') t.cfg.pts[+t0.dataset.i] = +t0.value || 0;
  else if (k === 'lapsel') {
    const pid = t0.dataset.p, d = t.d[pid] = t.d[pid] || {}, row = t0.closest('.lr'), W = row.querySelector('[data-w="w"]').value, Q = row.querySelector('[data-w="q"]').value;
    if (W === '' && Q === '') d.laps = ''; else d.laps = String((+W || 0) + (+Q || 0) / 4);
    const lap = +t.cfg.lap || 230; d.coop = d.laps === '' ? '' : String(Math.round(+d.laps * lap));
    const ci = row.querySelector('[data-f="coop"]'); if (ci) ci.value = d.coop;
    const p = t.people.find(x => x.id === pid), tmp = document.createElement('div'); tmp.innerHTML = laRow(t, p, 'coop'); row.querySelector('[data-pt]').textContent = tmp.querySelector('[data-pt]').textContent;
  }
  else if (k === 'la') {
    const pid = t0.dataset.p, f = t0.dataset.f, d = t.d[pid] = t.d[pid] || {};
    if (t0.dataset.i != null) { d[f] = d[f] || []; d[f][+t0.dataset.i] = t0.value; } else d[f] = t0.value;
    if (t.kind === 'k5' && f === 'laps') { const lap = +t.cfg.lap || 230, v = wkNum(t0.value); d.coop = v == null ? '' : String(Math.round(v * lap)); const ci = document.querySelector(`[data-p="${pid}"][data-f="coop"]`); if (ci) ci.value = d.coop; }
    if (t.kind === 'k5' && f === 'coop') { d.laps = ''; document.querySelectorAll(`[data-p="${pid}"][data-wk="lapsel"]`).forEach(x => { x.value = ''; }); }
    const p = t.people.find(x => x.id === pid), disc = WKU.disc[t.id] || LA_DISC[t.kind][0][0];
    if (t.kind !== 'wb') { const row = document.getElementById('lr_' + pid); if (row) { const tmp = document.createElement('div'); tmp.innerHTML = laRow(t, p, disc); const pt = tmp.querySelector('[data-pt]'); row.querySelector('[data-pt]').textContent = pt.textContent; } }
  }
  wkDebounceSave();
});
document.addEventListener('change', async e => {
  const t0 = e.target; if (t0.id !== 'wkfile' && t0.id !== 'wkphoto') return; const f = t0.files[0]; if (!f) return; t0.value = '';
  if (t0.id === 'wkphoto') { ui.wkImp = true; ocrImage(f); return; }
  try { let rows;
    if (/\.(csv|txt)$/i.test(f.name)) { const tx = await f.text(); const sep = tx.includes(';') ? ';' : tx.includes('\t') ? '\t' : ','; rows = tx.split(/\r?\n/).map(l => l.split(sep)); }
    else { await loadScript('xlsx.min.js'); const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, dateNF: 'dd.mm.yyyy' }); }
    wkParsed(rows);
  } catch (x) { toast('Datei konnte nicht gelesen werden'); }
});

/* Falls die App direkt auf einer Wettkampf-Seite startet: nach dem Laden dieser Datei neu zeichnen */
if (/^#\/wk/.test(location.hash)) render();
