'use strict';
/* ---------- Aktionen ---------- */
function openFormSheet(html, onOk, onInit) {
  const ov = overlay(`${html}<div class="row"><button class="btn sec" data-k="cancel">Abbrechen</button><button class="btn" data-k="ok">OK</button></div>`, (e, ov) => {
    const k = e.target.closest('[data-k]'); if (!k) return;
    if (k.dataset.k === 'cancel') ov.remove();
    if (k.dataset.k === 'ok') { const v = n => { const el = ov.querySelector('[name=' + n + ']'); return el ? el.value : ''; }; if (onOk(v) !== false) ov.remove(); }
  });
  onInit && onInit(ov); return ov;
}
// Vorschau im Eingabefenster: bisher bester Versuch und Note mit der neuen Eingabe
function attPrev(c, st, d, ob, vals, cur, edit) {
  const show = r => `${esc(r)} ${esc(d.u || '')}${esc(extraInfo(d, r))}`, nt = r => { const g = attGrade(d, c, st, r); return g == null ? '' : fmt(g); };
  const nw = cur && vals.length && num(vals[0]) != null ? vals[0] : null, all = rawBest(d, [ob, nw].filter(x => x != null));
  if (all == null) return '';
  const piz = d.pizza && num(all) >= PIZZA[c.jg] * LAP().coop ? ' ' + PIZ : '', n = nt(all), no = n ? '' : ' · (keine Werte für Note hinterlegt)';
  if (nw == null) return edit ? `Ohne diesen Versuch: <b>${show(all)}</b>${n ? ` · Note <b>${n}</b>` : no}` : `Bisher bester <b>${show(ob)}</b>${n ? ` · Note <b>${n}</b>` : no}`;
  if (ob == null) return `<b>${show(nw)}</b>${n ? ` · Note <b>${n}</b>` : no}${piz}`;
  const better = num(all) !== num(ob);
  return `${edit ? 'Sonst bester' : 'Bisher bester'} <b>${show(ob)}</b>${n ? ` · ${edit ? 'Note' : better ? 'neue Note' : 'Note bleibt'} <b>${n}</b>` : no}${piz}`;
}
const val = id => (document.getElementById(id) || {}).value;

function examForm(c, e) {
  const dg = db.cfg.geo, pct = dg.cuts.map(x => x / dg.max);
  const types = typesFor(gkey()).concat(e && !typesFor(gkey()).some(t => t.id === e.type) ? [typeOf(e.type)] : []).map(t => `<option value="${t.id}" ${e && e.type === t.id ? 'selected' : ''}>${t.n}</option>`).join('');
  const modes = [['pts', 'Punkte + Skala'], ['grade', 'Note 1–5'], ['r4', '++ / + / − / −− (4-stufig)'], ['r5', '++ / + / ○ / − / −− (5-stufig)'], ['check', 'erledigt / nicht erledigt']];
  const cur = e || { type: 'test', title: '', date: todayStr(), sem: sem() || 1, mode: 'pts', max: dg.max, cuts: dg.cuts.slice() };
  openFormSheet(`<h2>${e ? 'Leistung bearbeiten' : 'Neue Leistung'}</h2>
    <label>Art <select name="type">${types}</select></label>
    <label>Titel <input name="title" value="${esc(cur.title)}" placeholder="z. B. Test Klima"></label>
    <label>Datum <input type="date" name="date" value="${cur.date || todayStr()}"></label>
    <label>Semester <select name="sem"><option value="1" ${cur.sem == 1 ? 'selected' : ''}>1</option><option value="2" ${cur.sem == 2 ? 'selected' : ''}>2</option></select></label>
    <label>Bewertung <select name="mode">${modes.map(([v, l]) => `<option value="${v}" ${cur.mode === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="card"><b>Punkteskala</b> (nur bei Punkten)
    <label class="inl">Punkte gesamt <input type="number" name="max" value="${cur.max}"></label>
    <label class="inl">Note 1 ab <input type="number" name="c0" value="${cur.cuts[0]}"></label><label class="inl">Note 2 ab <input type="number" name="c1" value="${cur.cuts[1]}"></label>
    <label class="inl">Note 3 ab <input type="number" name="c2" value="${cur.cuts[2]}"></label><label class="inl">Note 4 ab <input type="number" name="c3" value="${cur.cuts[3]}"></label>
    <p class="muted small">Unter dem Wert für Note 4 ist es eine 5. Innerhalb einer Note wird fein abgestuft (guter 3er ≠ schlechter 3er).</p></div>`,
  v => {
    const o = { type: v('type'), title: v('title').trim(), date: v('date'), sem: +v('sem'), mode: v('mode'), max: +v('max'), cuts: [+v('c0'), +v('c1'), +v('c2'), +v('c3')] };
    if (!o.title) o.title = typeOf(o.type).n;
    if (o.mode === 'pts' && (!(o.cuts[0] > o.cuts[1] && o.cuts[1] > o.cuts[2] && o.cuts[2] > o.cuts[3]) || !(o.max >= o.cuts[0]))) { toast('Skala prüfen: Grenzen müssen absteigen, Punkte gesamt ≥ Note-1-Grenze'); return false; }
    if (e) Object.assign(e, o); else { o.id = uid(); o.r = {}; G(c).ex.push(o); ui.examNew = o.id; }
    save(); if (e) render(); else nav(`c/${c.id}/${gkey()}/${o.id}`);
  },
  ov => {
    const f = n => ov.querySelector('[name=' + n + ']');
    f('type').onchange = () => { f('mode').value = typeOf(f('type').value).mode; };
    f('max').oninput = () => { const m = +f('max').value; if (m > 0) pct.forEach((p, i) => { f('c' + i).value = Math.round(m * p); }); };
  });
}

const actions = {
  nav: p => nav(p),
  up: () => goUp(),
  setSem: ({ v }) => { db.ui.sem = +v; save(); ueKeep(render); },
  attSubj: ({ v }) => { ui.att.subj = v; ui.as.sid = null; render(); },
  attTab: ({ v }) => { ui.att.tab = v; ui.as.sid = null; render(); },
  asSid: sid => { ui.as.sid = sid || null; render(); window.scrollTo(0, 0); },
  cmSubj: ({ v }) => { ui.cm = v; render(); },
  goSub: p => { const c = curClass(); if (c) { const sb = ui.cm || subjs(c)[0]; ui.att.subj = sb; ui.ue.subj = sb; ui.show.subj = sb; ui.as.sid = null; if (/\/att$/.test(p)) ui.att.tab = 'in'; } nav(p); },
  attTap: sid => {
    const c = curClass(), subj = ui.att.subj, key = ui.att.date + '|' + subj; c.att = c.att || {}; const day = c.att[key] = c.att[key] || {};
    const list = STATUS[subj].map(x => x[0]); const eff = effStatus(c, subj, ui.att.date, sid); const nx = list[(list.indexOf(eff) + 1) % list.length];
    if (nx === 'ok' && rangeStatus(c, subj, ui.att.date, sid) == null) delete day[sid]; else day[sid] = nx; save(); render();
  },
  openRange: sid => {
    const c = curClass(), subj = ui.att.subj; let opts = STATUS[subj].filter(x => x[0] === 'bef' || x[0] === 'vk'); if (!opts.length) opts = STATUS[subj].filter(x => x[0] !== 'ok');
    openFormSheet(`<h2>Zeitraum eintragen</h2>${sid ? `<p><b>${esc(stud(c, sid).n)}</b></p>` : `<label>Person <select name="sid">${c.st.map(s => `<option value="${s.id}">${esc(s.n)}</option>`).join('')}</select></label>`}
      <label>Status <select name="st">${opts.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      <label>von <input type="date" name="f" value="${todayStr()}"></label><label>bis <input type="date" name="t" value="${todayStr()}"></label>
      <p class="muted small">In dieser Zeit steht die Person bei der Anwesenheit automatisch auf diesem Status (einzeln änderbar). In der Auswertung zählt es nur für gespeicherte Stunden.</p>`,
    v => { const f = v('f'), t = v('t'); if (!f || !t || t < f) { toast('Zeitraum prüfen'); return false; } (c.rng = c.rng || []).push({ id: uid(), sid: sid || v('sid'), subj, from: f, to: t, st: v('st') }); save(); render(); });
  },
  delRange: id => { const c = curClass(); undoable('Eintrag gelöscht', () => { c.rng = (c.rng || []).filter(r => r.id !== id); save(); render(); }); },
  menu: () => {
    const c = curClass(), it = [];
    if (c) { it.push(['Klasse bearbeiten', 'nav', `c/${c.id}/edit`], ['Excel dieser Klasse (alle Noten)', 'exportXlsx', c.id]); if (isPast(c)) it.push([c.unlocked ? 'Wieder sperren (nur Ansicht)' : 'Zur Bearbeitung freigeben', 'unlock', c.id]); }
    else it.push(['Schulliste', 'plOpen'], ['Sicherung', 'odOpen'], ['Sicherung einspielen', 'restore'], ['Einstellungen', 'nav', 'set']);
    overlay(`<h2>Menü</h2>${it.map(([l, a, p]) => `<button class="btn sec" ${A(a, p)}>${l}</button>`).join('')}`, (e, ov) => { if (e.target.closest('[data-a]')) setTimeout(() => ov.remove(), 0); });
  },
  editDesc: id => { const d = discOf(id); openFormSheet(`<h2>Testbeschreibung</h2><p class="muted small">${esc(d.n)}: kurz beschreiben, wie der Test durchgeführt wird. Leer lassen und OK löscht die Beschreibung.</p><textarea name="t" rows="8">${esc(descOf(d))}</textarea>`, v => { db.desc = db.desc || {}; const t = v('t').trim(); if (t) db.desc[id] = t; else delete db.desc[id]; save(); render(); }); },
  ceSemi: v => { ui.form.semi = !!+v; render(); },
  ceTab: ({ v }) => { ui.ce = v; render(); },
  unlock: id => { const c = cls(id); c.unlocked = !c.unlocked; save(); toast(c.unlocked ? 'Zur Bearbeitung freigegeben' : 'Wieder gesperrt (nur Ansicht)'); render(); },
  bdays: () => {
    const l = birthdays(db.classes.filter(c => (c.year || curSY()) === selSY())), own = l.filter(x => x.own), oth = l.filter(x => !x.own);
    const row = x => `<div class="bdr2 ${x.s === 'W' ? 'w' : x.s === 'M' ? 'm' : ''}"><div class="bdn">${esc(x.n)}<small>${esc(x.c)}</small></div><span class="bdy">${x.yr}</span><span class="bda">${x.age} J.</span></div>`;
    const sec = (t, a) => a.length ? `<div class="bdh">${t} · ${a.length}</div>${a.map(row).join('')}` : '';
    const dt = new Date().toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
    overlay(`<h2>Geburtstage heute</h2><div class="muted small" style="margin-bottom:8px">${esc(dt)} · ${l.length} ${l.length === 1 ? 'Person' : 'Personen'}</div>${sec('Meine Klassen', own)}${own.length ? '' : '<p class="muted">In deinen Klassen hat heute niemand Geburtstag.</p>'}${sec('Weitere aus der Schulliste', oth)}${l.length ? '' : '<p class="muted">Heute hat niemand Geburtstag.</p>'}<p class="muted small">Tippen außerhalb schließt.</p>`);
  },
  attPick: () => { const l = sortCls(db.classes.filter(c => (c.year || curSY()) === selSY() && !c.arch)); overlay(`<h2>Anwesenheit für …</h2>${l.map(c => `<button class="btn sec" ${A('attOpen', c.id)}>${esc(c.name)}</button>`).join('') || '<p class="muted">Keine Klasse in diesem Schuljahr.</p>'}`, (e, ov) => { if (e.target.closest('[data-a]')) setTimeout(() => ov.remove(), 0); }); },
  attOpen: id => { const c = cls(id); ui.att.subj = subjs(c)[0]; ui.att.tab = 'in'; ui.att.date = todayStr(); ui.as.sid = null; nav('c/' + id + '/att'); },
  exportWerte: () => exportWerte(),  sportCat: ({ v }) => { ui.sport.cat = v; ui.sport.disc = null; render(); },
  sportDisc: ({ v }) => { ui.sport.disc = v; render(); },
  sportSw: ({ v }) => { ui.sport.sw = v; render(); },
  // „+“ in der Liste: ein neuer Versuch; ohne Eingabe wird nichts gespeichert
  sportEnter: p => { const c = curClass(); befAsk(c, p.s, p.d, p.day, () => actions.sportKey(p), p.nx ? () => actions.sportNext(p) : null); },
  // nächste Person; miss: nur Personen, denen der Wert noch fehlt
  sportNext: ({ s, d, day, mode, miss }) => {
    const c = curClass(), dd = discOf(d), L = miss ? c.st : allSt(c), n = L.slice(L.findIndex(x => x.id === s) + 1).find(x => (dd.special === 'jong' || !rmode(dd, c.jg, x.s)) && !(miss && fnHas(c, sem() || 1, x, dd)));
    if (!n) return toast('Das war die letzte Person');
    actions.sportEnter({ s: n.id, d, day, mode, miss, nx: 1 });
  },
  sportKey: ({ s, d, day, mode, miss }) => {
    const c = curClass(), sm = sem() || 1, st = stud(c, s), dd = discOf(d), old = attOf(c, sm, s, d), ob = rawBest(dd, old.map(x => x.r));
    openKeypad({
      title: st.n, sub: `${dd.n} · ${sm}. Semester`, unit: dd.u, fmt: dd.fmt, edit: true, vals: [], modes: dd.modes ? MODES[dd.modes] : null, mode, date: day || todayStr(),
      att: x => `${old.filter(y => (y.d || '') <= x).length + 1}. Versuch`,
      preview: (vals, cur) => attPrev(c, st, dd, ob, vals, cur),
      next: (day2, m2) => actions.sportNext({ s, d, day: day2, mode: m2, miss }),
      onSave: (vals, x) => { if (!vals.length || num(vals[0]) == null) return; attAdd(c, sm, s, d, vals[0], x); save(); }
    });
  },
  spHist: ({ s, d }) => { ui.spY = window.scrollY; nav(`c/${curClass().id}/spv/${d}/${s}`); },
  attEdit: ({ s, d, i }) => {
    const c = curClass(), sm = sem() || 1, st = stud(c, s), dd = discOf(d), L = attOf(c, sm, s, d), t = L[i]; if (!t) return;
    const rest = L.filter((_, x) => x !== i);
    openKeypad({
      title: st.n, sub: `${dd.n} · ${sm}. Semester`, unit: dd.u, fmt: dd.fmt, edit: true, del: true, vals: [t.r], date: t.d || '', att: () => `${i + 1}. Versuch ändern`,
      preview: (vals, cur) => attPrev(c, st, dd, rawBest(dd, rest.map(x => x.r)), vals, cur, true),
      onSave: (vals, x) => {
        if (!vals.length || num(vals[0]) == null) return undoable('Versuch gelöscht', () => { attSet(c, sm, s, d, rest); save(); });
        L[i] = { r: vals[0], d: x || null }; attSet(c, sm, s, d, L); save();
      }
    });
  },
  rate: ({ s, d, i }) => { const c = curClass(), sp = S(c, sem() || 1), go = () => { sp.rate[s] = sp.rate[s] || {}; if (sp.rate[s][d] === i) { delete sp.rate[s][d]; unstamp(c, sem() || 1, s, d); } else { sp.rate[s][d] = i; stamp(c, sem() || 1, s, d); } save(); render(); }; if ((sp.rate[s] || {})[d] === i) go(); else befAsk(c, s, d, null, go); },
  turTab: ({ v }) => { ui.tur = v; render(); },
  turGer: ({ v }) => { ui.turG = v; render(); },
  turOpen: ({ s, g }) => { ui.tur = g; ui.spY = window.scrollY; nav(`c/${curClass().id}/tur/${s}`); },
  turMark: p => { const c = curClass(); if ((S(c, sem() || 1).turR[p.s] || {})[p.g] === p.i) actions.turMark2(p); else befAsk(c, p.s, 'ge_pkt', null, () => actions.turMark2(p)); },
  turMark2: ({ s, g, i }) => {
    const c = curClass(), sm = sem() || 1, sp = S(c, sm), m = sp.turR[s] = sp.turR[s] || {};
    if (m[g] === i) delete m[g]; else m[g] = i;
    if (Object.keys(m).length) stamp(c, sm, s, 'ge_pkt'); else { delete sp.turR[s]; if (!(sp.rate[s] || {}).ge_pkt) unstamp(c, sm, s, 'ge_pkt'); }
    save(); render();
  },
  turNext: sid => { const c = curClass(), n = turNext(c, sid); if (n) nav(`c/${c.id}/tur/${n.id}`); },
  turTick: ({ s, k }) => befAsk(curClass(), s, 'ge_pkt', null, () => { const c = curClass(), sp = S(c, sem() || 1); const o = sp.tur[s] = sp.tur[s] || {}; if (o[k]) { delete o[k]; if (!Object.keys(o).length) unstamp(c, sem() || 1, s, 'ge_pkt'); } else { o[k] = 1; stamp(c, sem() || 1, s, 'ge_pkt'); } save(); render(); }),
  swTick: ({ s, k }) => befAsk(curClass(), s, 'sw_check', null, () => { const c = curClass(), sp = S(c, sem() || 1); const o = sp.sw[s] = sp.sw[s] || {}; if (o[k]) { delete o[k]; if (!Object.keys(o).length) unstamp(c, sem() || 1, s, 'sw_check'); } else { o[k] = 1; stamp(c, sem() || 1, s, 'sw_check'); } save(); render(); }),
  newExam: id => examForm(cls(id), null),
  exShow: id => { ui.exShow = id; render(); },
  gewSave: () => {
    const k = gkey(), old = JSON.parse(JSON.stringify(db.cfg.geo)), g = JSON.parse(JSON.stringify(old));
    document.querySelectorAll('[data-gw]').forEach(i => { g.w[i.dataset.gw] = Math.max(0, +i.value || 0); });
    g.plus = Math.max(0, +val('gwplus') || 0);
    let n = 0, tot = 0; db.classes.forEach(c => GK.filter(q => has(c, q)).forEach(q => c.st.forEach(s => { const a = geoCalc(c, 0, s, old, q).L, b = geoCalc(c, 0, s, g, q).L; if (a != null) { tot++; if (Math.abs(a - b) > 0.049) n++; } })));
    if (n && !confirm(`Mit der neuen Gewichtung ändern sich ${n} von ${tot} Leistungsnoten (alle Klassen). Übernehmen?`)) return;
    db.cfg.geo = g; save(); toast('Gespeichert'); goUp();
  },
  editExam: ({ c, e }) => examForm(cls(c), G(cls(c)).ex.find(x => x.id === e)),
  delExam: ({ c, e }) => { const cc = cls(c), k = gkey(); undoable('Leistung gelöscht', () => { G(cc, k).ex = G(cc, k).ex.filter(x => x.id !== e); save(); nav(`c/${c}/${k}`); }); },
  examPts: ({ e, s }) => {
    const c = curClass(), ex = G(c).ex.find(x => x.id === e), st = stud(c, s);
    openKeypad({
      title: st.n, sub: `${ex.title} · ${ex.max} Punkte`, unit: 'Punkte', multi: false, vals: ex.r[s] != null && ex.r[s] !== '' ? [String(ex.r[s])] : [],
      preview: vals => { if (!vals.length) return ''; const tmp = Object.assign({}, ex, { r: { x: vals[0] } }); const p = num(vals[0]); if (p == null) return ''; if (p > ex.max) return '<span class="warn">mehr als die Maximalpunkte</span>'; const f = fineGrade(p, ex.cuts.map(Number), 0, +ex.max); return `Note ${f.g} · <b>${fmt(f.v)}</b>`; },
      next: () => { const i = c.st.findIndex(x => x.id === s), n = c.st[i + 1]; if (!n) return toast('Das war der letzte Schüler'); actions.examPts({ e, s: n.id }); },
      onSave: vals => { if (vals.length) { ex.r[s] = vals[0]; stamp(c, ex.sem, s, 'ex_' + e); } else { delete ex.r[s]; unstamp(c, ex.sem, s, 'ex_' + e); } save(); }
    });
  },
  examSet: ({ e, s, v }) => { const c = curClass(), ex = G(c).ex.find(x => x.id === e); ex.r = ex.r || {}; if (String(ex.r[s]) === String(v)) { delete ex.r[s]; unstamp(c, ex.sem, s, 'ex_' + e); } else { ex.r[s] = v; stamp(c, ex.sem, s, 'ex_' + e); } save(); render(); },
  // Zeugnisnote eintragen: antippen speichert mit dem heutigen Datum, die blaue Note nochmals antippen löscht sie
  znOpen: ({ k, p, s }) => {
    const c = curClass(), st = stud(c, s), r = k === 'sport' ? sportAll(c, p, st) : geoAll(c, p, st, undefined, k), [a, b] = getSplit(c, k), z = znOf(c, k, p, s);
    const v = r.T != null ? r.T : r.L, pre = v == null || half(v) ? 0 : Math.round(num(fmt(v))), nm = znName(c, p) + (c.semi ? ': Note ' : ' ') + SN[k], other = znAll(c).find(x => x !== p), oz = znOf(c, k, other, s);
    const bx = (x, l, g) => `<div class="${g ? 'g' : ''}"><b>${fmt(x)}</b><span>${l}</span></div>`;
    overlay(`<div><div class="sub">${esc(nm)}</div><h2>${esc(st.n)}</h2></div><div class="znb">${bx(v, r.T == null && r.L != null ? 'Vorschlag (nur Leistung)' : 'Vorschlag', 1)}${bx(r.L, `Leistung ${a} %`)}${bx(r.M, `Mitarbeit ${b} %`)}</div>
      <div class="znk">${[1, 2, 3, 4, 5].map(i => `<button data-zn="${i}" aria-pressed="${!!z && z.n === i}" class="${z ? (z.n === i ? 'on' : '') : pre === i ? 'vs' : ''}">${i}</button>`).join('')}</div>
      <p>${z ? `Eingetragen am <b>${znDate(z.d)}</b>. Nochmals antippen löscht die Note.` : v != null && half(v) ? 'Der Vorschlag liegt genau auf ,5: bitte selbst entscheiden.' : pre ? 'Noch keine Note eingetragen. Gestrichelt ist der Vorschlag.' : 'Noch keine Note eingetragen.'}${oz ? `<br>${znName(c, other)}: <b>${oz.n}</b> (${znDate(oz.d)})` : ''}</p><button class="btn sec" data-zn="0">Schließen</button>`,
    (e, ov) => {
      const t = e.target.closest('[data-zn]'); if (!t) return; const n = +t.dataset.zn; ov.remove(); if (!n) return;
      const put = () => { c.zn = c.zn || {}; const q = c.zn[k] = c.zn[k] || {}, m = q[p] = q[p] || {}; if (z && z.n === n) delete m[s]; else m[s] = { n, d: todayStr() }; save(); ueKeep(render); };
      if (z && z.n === n) undoable('Note gelöscht', put); else put();
    });
  },
  maEnter: ({ s, subj }) => {
    const c = curClass(), sm = sem() || 1, st = stud(c, s); const m = isG(subj) ? G(c, subj).ma : (c.spma = c.spma || { 1: {}, 2: {} }); m[sm] = m[sm] || {};
    const [p, mi] = pmCount(pmOf(c, subj, sm, s));
    openKeypad({ title: st.n, sub: `Mitarbeit ${SN[subj]} · ${sm}. Semester`, multi: false, edit: true, vals: m[sm][s] != null && m[sm][s] !== '' ? [String(m[sm][s]).replace('.', ',')] : [],
      preview: vals => { const n = vals.length ? num(vals[0]) : null; return (n == null ? '' : n < 1 || n > 5 ? '<span class="warn">Note zwischen 1 und 5</span> ' : `Mitarbeit <b>${fmt(n)}</b> · `) + `<span class="muted">bisher ${p} Plus, ${mi} Minus</span>`; },
      next: () => {
        const n = c.st[c.st.findIndex(x => x.id === s) + 1]; if (!n) return toast('Das war die letzte Person');
        if (location.hash === `#/c/${c.id}/ma/${subj}/${s}`) nav(`c/${c.id}/ma/${subj}/${n.id}`);
        actions.maEnter({ s: n.id, subj });
      },
      onSave: vals => { const n = vals.length ? num(vals[0]) : null; if (n == null || isNaN(n)) { delete m[sm][s]; unstamp(c, sm, s, 'ma_' + subj); } else { m[sm][s] = Math.min(5, Math.max(1, n)); stamp(c, sm, s, 'ma_' + subj); } save(); } });
  },
  // + oder − für heute: antippen setzt, nochmal antippen nimmt zurück, das andere Zeichen ersetzt
  maPm: ({ s, subj, v }) => {
    const c = curClass(), sm = sem() || 1, day = todayStr(), o = pmOf(c, subj, sm, s, true), t = o[day];
    if (t && t.v === v) { const del = () => { delete o[day]; ui.maNote = null; save(); }; if (t.n) undoable('Eintrag samt Notiz zurückgenommen', del); else del(); }
    else { o[day] = { v, n: (t && t.n) || '' }; ui.maNote = { cid: c.id, subj, sm, s, day }; save(); }
    render();
  },
  maNoteOk: () => { ui.maNote = null; save(); render(); },
  maHist: ({ s, subj }) => { ui.maNote = null; save(); ui.maY = window.scrollY; nav(`c/${curClass().id}/ma/${subj}/${s}`); },
  maEdit: ({ s, subj, d }) => {
    const c = curClass(), sm = sem() || 1, o = pmOf(c, subj, sm, s, true), t = o[d]; if (!t) return; let v = t.v;
    openFormSheet(`<div class="sub">${esc(stud(c, s).n)}</div><h2>${fmtDate(d)}</h2><div class="mzl mzed"><button class="mzb p" data-v="+" aria-label="Plus">+</button><button class="mzb m" data-v="-" aria-label="Minus">−</button></div><label>Notiz <input name="n" value="${esc(t.n || '')}" maxlength="200" autocomplete="off"></label><div class="muted small" id="maHint"></div>`,
      f => { const go = () => { if (v) o[d] = { v, n: f('n').trim() }; else delete o[d]; save(); }; if (v) go(); else undoable('Eintrag zurückgenommen', go); render(); },
      ov => {
        const show = () => { ov.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); ov.querySelector('#maHint').textContent = v ? '' : 'Nichts gewählt: Mit OK wird der Eintrag zurückgenommen.'; };
        ov.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { v = v === b.dataset.v ? null : b.dataset.v; show(); }); show();
      });
  },
  // Eintrag für einen früheren Tag nachtragen; gibt es an dem Tag schon einen, wird dieser geändert
  maAdd: ({ s, subj }) => {
    const c = curClass(), sm = sem() || 1, day = todayStr(), [lo, hi] = periodOf(c, 'sem' + sm), max = hi < day ? hi : day;
    if (lo > day) return toast('Dieses Semester hat noch nicht begonnen.');
    let v = null;
    openFormSheet(`<div class="sub">${esc(stud(c, s).n)} · Mitarbeit ${SN[subj]} · ${sm}. Semester</div><h2>Eintrag nachtragen</h2><label>Datum <input type="date" name="d" value="${max}" min="${lo}" max="${max}"></label><div class="mzl mzed"><button class="mzb p" data-v="+" aria-label="Plus">+</button><button class="mzb m" data-v="-" aria-label="Minus">−</button></div><label>Notiz <input name="n" maxlength="200" placeholder="Kurze Notiz" autocomplete="off"></label><div class="muted small" id="maHint"></div>`,
      f => {
        const d = f('d'); if (!d || d < lo || d > max) { toast(`Bitte ein Datum von ${fmtDate(lo)} bis ${fmtDate(max)} wählen`); return false; }
        if (!v) { toast('Bitte + oder − wählen'); return false; }
        pmOf(c, subj, sm, s, true)[d] = { v, n: f('n').trim() }; save(); render();
      },
      ov => {
        const $ = q => ov.querySelector(q), show = () => ov.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
        $('[data-k=ok]').textContent = 'Speichern'; let had = false;
        const load = () => { const t = pmOf(c, subj, sm, s)[$('[name=d]').value]; if (t) { v = t.v; $('[name=n]').value = t.n || ''; } else if (had) { v = null; $('[name=n]').value = ''; } had = !!t; $('#maHint').textContent = t ? 'An diesem Tag gibt es schon einen Eintrag. Er wird geändert.' : ''; show(); };
        $('[name=d]').onchange = load; ov.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { v = v === b.dataset.v ? null : b.dataset.v; show(); }); load();
      });
  },
  ueSubj: ({ v }) => { ui.ue.subj = v; render(); },
  ueSex: ({ v }) => { ui.ue.sex = v; ueKeep(render); },
  ueExp: (k, el) => { ui.ue.exp = ui.ue.exp === k ? null : k; ueKeep(render, el); },
  showNote: () => { const y = window.scrollY; ui.show.note = !ui.show.note; render(); window.scrollTo(0, y); if (ui.show.note) { const t = document.getElementById('snote'); if (t && !t.value) t.focus({ preventScroll: true }); } },
  showTab: ({ k, t }) => { const y = window.scrollY; (ui.show.tab = ui.show.tab || {})[k] = t; render(); window.scrollTo(0, y); },
  wzSex: v => { ui.wz.sex = v; render(); },
  wzCat: ({ v }) => { ui.wz.cat = v; ui.wz.disc = null; render(); },
  wzDisc: ({ v }) => { ui.wz.disc = v; render(); },
  fullscreen: () => { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => { }); },
  editThr: id => {
    const d = discOf(id), w = ui.wz, t = thrOf(d, w.sex, w.jg) || ['', '', '', ''];
    openFormSheet(`<h2>${esc(d.n)}</h2><p class="muted">${w.jg}. Klasse, ${w.sex} · ${d.lo ? 'Note 1 bis …, kleiner ist besser' : 'Note 1 ab …, größer ist besser'}</p>` + [0, 1, 2, 3].map(i => `<label class="inl">Note ${i + 1} ${d.lo ? 'bis' : 'ab'} <input name="t${i}" value="${esc(t[i])}" ${d.fmt === 'time' ? 'placeholder="m:ss"' : d.fmt === 'shuttle' ? 'placeholder="Stufe/Bahn"' : 'inputmode="decimal"'}></label>`).join('') + `<p class="muted small">Unter/über der Grenze für Note 4 ist es eine 5. Leer lassen = noch kein Wert.</p><button class="btn sec" data-k="x">Auf Standard zurücksetzen</button>`,
      v => { db.thr[d.id + '|' + w.sex + '|' + w.jg] = [0, 1, 2, 3].map(i => v('t' + i).trim()); save(); render(); });
    document.querySelector('.ov [data-k=x]').onclick = () => { delete db.thr[d.id + '|' + w.sex + '|' + w.jg]; save(); document.querySelector('.ov').remove(); render(); };
  },

  attDone: () => { const c = curClass(); const key = ui.att.date + '|' + ui.att.subj; c.att = c.att || {}; c.att[key] = c.att[key] || {}; save(); toast('Stunde gespeichert'); render(); },
  asMode: ({ v }) => { ui.as.mode = v; render(); },
  pickPhoto: () => document.getElementById('photo').click(),
  addCustom: cat => {
    const c = curClass();
    openFormSheet(`<h2>Eigener Test</h2>
      <label>Name <input name="n" placeholder="z. B. Sit-ups"></label>
      <label>Kategorie <select name="k">${CATS.map(k => `<option value="${k.id}" ${k.id === cat ? 'selected' : ''}>${k.n}</option>`).join('')}</select></label>
      <label>Art <select name="art"><option value="hi">Messwert: mehr ist besser (Weite, Anzahl)</option><option value="lo">Messwert: weniger ist besser (Zeit)</option><option value="rate">Bewertung ++ / + / − / −−</option></select></label>
      <label>Einheit <input name="u" placeholder="z. B. m, s, Stk"></label>
      <div class="card"><b>Notengrenzen (${c.jg}. Klasse)</b><p class="muted small">Note 1 ab (bzw. bis) … bis Note 4. Leer lassen = später unter „Sport-Werte → Werte ändern“.</p>
      <div class="row">${[0, 1, 2, 3].map(i => `<input name="m${i}" inputmode="decimal" placeholder="N${i + 1} M">`).join('')}</div>
      <div class="row">${[0, 1, 2, 3].map(i => `<input name="w${i}" inputmode="decimal" placeholder="N${i + 1} W">`).join('')}</div>
      <label class="row chk"><input type="checkbox" name="all" checked> für alle Klassen gleich übernehmen</label></div>`,
    v => {
      const n = v('n').trim(); if (!n) { toast('Bitte einen Namen eingeben'); return false; }
      const art = v('art'), d = { id: 'c_' + uid(), k: v('k'), n, u: v('u').trim(), custom: 1, t: {} };
      if (art === 'rate') d.rate = 1; else if (art === 'lo') d.lo = 1;
      const all = document.querySelector('.ov [name=all]').checked, jgs = all ? [1, 2, 3, 4, 5, 6, 7, 8] : [c.jg];
      if (!d.rate) ['m', 'w'].forEach(p => { const t = [0, 1, 2, 3].map(i => v(p + i).trim()); if (t.every(x => num(x) != null)) jgs.forEach(j => { db.thr[d.id + '|' + p.toUpperCase() + '|' + j] = t; }); });
      db.custom.push(d); DISCS.push(d); ui.sport.cat = d.k; ui.sport.disc = d.id; save(); toast('Test angelegt – gilt für alle Klassen'); render();
    });
  },
  delCustom: id => { if (!confirm('Diesen eigenen Test löschen? Eingetragene Werte sind dann nicht mehr sichtbar.')) return; db.custom = db.custom.filter(x => x.id !== id); const i = DISCS.findIndex(x => x.id === id); if (i >= 0) DISCS.splice(i, 1); Object.keys(db.thr).filter(k => k.startsWith(id + '|')).forEach(k => delete db.thr[k]); ui.wz.disc = null; ui.sport.disc = null; save(); render(); },

  /* Klasse */
  sex: ({ i, s }) => { ui.form.st[i].s = s; render(); },
  rmSt: i => { ui.form.st.splice(i, 1); render(); },
  addSt: () => { ui.form.st.push({ id: uid(), n: '', s: 'M', b: '' }); render(); setTimeout(() => { const l = document.querySelectorAll('.nm'); l[l.length - 1] && l[l.length - 1].focus(); }, 30); },
  pickFile: () => document.getElementById('file').click(),
  swapNames: () => { if (!confirm('Bei allen Namen dieser Liste den letzten Namensteil nach vorne stellen (aus „Max Mustermann“ wird „Mustermann Max“)? Das gilt nur, wenn aktuell Vorname zuerst steht. Namen mit zwei Nachnamen bitte danach prüfen.')) return; ui.form.st.forEach(s => { const t = String(s.n || '').trim().split(/\s+/); if (t.length > 1) s.n = t[t.length - 1] + ' ' + t.slice(0, -1).join(' '); }); toast('Namen umgedreht – bitte kurz prüfen'); render(); },
  pasteList: () => openFormSheet(`<h2>Namen einfügen</h2><p class="muted small">Eine Person pro Zeile. Optional mit Semikolon oder Tab: Name; M/W; Geburtsdatum.</p><textarea name="t" rows="10"></textarea>`, v => { addParsed(v('t').split(/\r?\n/).map(l => l.includes('\t') ? l.split('\t') : l.includes(';') ? l.split(';') : [l])); }),
  saveClass: () => {
    const f = ui.form; f.st = f.st.filter(s => s.n.trim()); if (!f.name.trim()) return toast('Bitte Klassennamen eingeben'); if (!f.subj.length) return toast('Bitte mindestens ein Fach wählen');
    if (f.id) { const c = cls(f.id); Object.assign(c, { name: f.name.trim(), jg: +f.jg, year: f.year, kv: !!f.kv, semi: !!f.semi, st: f.st, subj: f.subj }); }
    else db.classes.push({ id: uid(), name: f.name.trim(), jg: +f.jg, year: f.year, kv: !!f.kv, semi: !!f.semi, subj: f.subj, st: f.st, arch: false, att: {}, sp: {}, spma: { 1: {}, 2: {} }, geo: { ex: [], ma: { 1: {}, 2: {} } } });
    const id = f.id || db.classes[db.classes.length - 1].id; db.ui.sy = f.year; ui.form = null; save(); nav('c/' + id);
  },
  saveClassSet: id => {
    const c = cls(id); if (document.getElementById('ov').checked) { c.split = {}; if (document.getElementById('sl')) c.split.sport = [+val('sl'), +val('sm')]; GK.forEach(k => { if (document.getElementById('gl_' + k)) c.split[k] = [+val('gl_' + k), +val('gm_' + k)]; }); } else delete c.split;
    save(); toast('Gespeichert'); nav('c/' + id);
  },
  archive: id => { const c = cls(id); c.arch = !c.arch; save(); nav(''); },
  newYear: id => {
    const c = cls(id); if (!confirm(`Neue Klasse mit der Schülerliste von ${c.name} anlegen? Die bisherige Klasse wird archiviert und bleibt mit allen Noten erhalten.`)) return;
    const m = (c.year || '').match(/(\d{4})\/(\d{2})/); const y = m ? `${+m[1] + 1}/${String(+m[2] + 1).padStart(2, '0')}` : '';
    db.classes.push({ id: uid(), name: c.name, jg: Math.min(8, c.jg + 1), year: y, semi: !!c.semi, subj: subjs(c).slice(), st: c.st.map(s => ({ id: uid(), n: s.n, s: s.s, b: s.b })), arch: false, att: {}, sp: {}, spma: { 1: {}, 2: {} }, geo: { ex: [], ma: { 1: {}, 2: {} } } });
    c.arch = true; db.ui.sy = y || db.ui.sy; save(); nav('');
  },
  carryOver: () => {
    const sy = selSY(), l = carryList(sy); if (!l.length) return;
    if (!confirm(`Aus dem Vorjahr übernehmen: ${l.map(c => c.name).join(', ')}?\nNur Schülerdaten (Name, M/W, Geburtstag) und Fächer werden übernommen – keine Noten, Werte oder Anwesenheiten. Die Jahrgangsstufe wird um 1 erhöht.`)) return;
    undoable(l.length + ' Klasse(n) übernommen', () => {
      l.forEach(c => db.classes.push({ id: uid(), name: c.name, jg: Math.min(8, c.jg + 1), year: sy, kv: !!c.kv, semi: !!c.semi, subj: subjs(c).slice(), st: c.st.map(s => ({ id: uid(), n: s.n, s: s.s, b: s.b })), arch: false, att: {}, sp: {}, spma: { 1: {}, 2: {} }, geo: { ex: [], ma: { 1: {}, 2: {} } }, from: c.id }));
      save(); render();
    });
  },
  delClass: id => { const c = cls(id); if (confirm(`Klasse ${c.name} wirklich löschen? Alle Noten dieser Klasse gehen verloren.`)) undoable('Klasse gelöscht', () => { db.classes = db.classes.filter(x => x.id !== id); save(); nav(''); }); },

  /* Einstellungen */
  saveSettings: () => {
    const old = JSON.parse(JSON.stringify(db.cfg.geo)); const g = JSON.parse(JSON.stringify(old));
    document.querySelectorAll('[data-w]').forEach(i => { g.w[i.dataset.w] = Math.max(0, +i.value || 0); });
    g.plus = Math.max(0, +val('plus') || 0); g.max = +val('dmax') || 21; g.cuts = [0, 1, 2, 3].map(i => +val('dc' + i)); g.split = [+val('gl'), +val('gm')];
    if (!(g.cuts[0] > g.cuts[1] && g.cuts[1] > g.cuts[2] && g.cuts[2] > g.cuts[3])) return toast('Standardskala: Grenzen müssen absteigen');
    let n = 0, tot = 0; db.classes.forEach(c => GK.filter(k => has(c, k)).forEach(k => c.st.forEach(s => { const a = geoCalc(c, 0, s, old, k).L, b = geoCalc(c, 0, s, g, k).L; if (a != null) { tot++; if (Math.abs(a - b) > 0.049) n++; } })));
    if (!confirm(`Mit den neuen Einstellungen ändern sich ${n} von ${tot} Leistungsnoten (GEO/GPB/IT) (alle Klassen). Übernehmen?`)) return;
    db.cfg.geo = g; db.cfg.sport.split = [+val('sl'), +val('sm')]; db.cfg.sem2 = { d: +val('s2d') || 1, m: +val('s2m') || 2 }; db.cfg.bkDays = +val('bkd') || 7; save(); toast('Gespeichert'); nav('');
  },
  odOpen: () => nav('od'),
  delayCam: () => openDelay(),
  restore: () => openRestore(),
  restoreFile: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.xlsx,.txt,.json,text/plain,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; i.onchange = () => i.files[0] && doRestore(i.files[0]); i.click(); },
  restoreText: () => openFormSheet('<h2>Sicherung aus Text</h2><p class="muted small">Den Sicherungstext (beginnt mit NOTENBOX1:) hier einfügen.</p><textarea name="t" rows="8" placeholder="NOTENBOX1:…"></textarea>', v => { unpackText(v('t')).then(adoptDb).catch(() => toast('Das ist kein gültiger Sicherungstext')); }),
  wipe: async () => { if (confirm('ALLE Daten auf diesem Gerät löschen?' + (Object.values(CL).some(P => P.st().on) ? ' Die Sicherung in der Cloud bleibt erhalten, die Verbindung wird getrennt.' : '')) && confirm('Wirklich? Mache vorher eine Sicherung.')) { await odForgetAll(); localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.prev'); db = defaults(); nav(''); render(); } },
  exportXlsx: id => exportXlsx(cls(id))
};
const curClass = () => cls(location.hash.split('/')[2]);

function openRestore() { const ov = overlay('<h2>Sicherung einspielen</h2><button class="btn" data-a="restoreFile">Aus Datei (Excel)</button><button class="btn sec" data-a="restoreText">Aus Text einfügen</button>', (e, o) => { if (e.target.closest('[data-a]')) setTimeout(() => o.remove(), 0); }); }
const LOCKED = new Set(['znOpen', 'cpStart', 'cpFin', 'attTap', 'attDone', 'openRange', 'delRange', 'sportEnter', 'attEdit', 'rate', 'turTick', 'turMark', 'swTick', 'newExam', 'editExam', 'delExam', 'examPts', 'examSet', 'maEnter', 'maPm', 'maEdit', 'maAdd', 'sex', 'rmSt', 'addSt', 'saveClass', 'saveClassSet', 'pasteList']);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.closest('.ov [data-k]')) return;
  const f = actions[el.dataset.a]; if (!f) return;
  if (LOCKED.has(el.dataset.a) && isLocked(curClass())) { toast('Abgeschlossenes Schuljahr: nur Ansicht. Im Menü der Klasse zur Bearbeitung freigeben.'); return; }
  let p; try { p = el.dataset.p !== undefined ? JSON.parse(el.dataset.p) : undefined; } catch (x) { p = el.dataset.p; }
  f(p, el);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'snote') { const c = curClass(), s = c && stud(c, t.dataset.sid); if (s) { s.note = t.value; if (!t.value.trim()) delete s.note; clearTimeout(window.__nt); window.__nt = setTimeout(save, 400); } return; }
  if (ui.form) { if (t.id === 'fname') ui.form.name = t.value; else if (t.classList.contains('nm')) ui.form.st[+t.dataset.i].n = t.value; else if (t.classList.contains('bd')) ui.form.st[+t.dataset.i].b = t.value; }
  if (t.dataset && t.dataset.bs && isLocked(curClass())) { toast('Nur Ansicht'); return; }
  if (t.dataset && t.dataset.bs) { const c = curClass(), sp = S(c, sem() || 1); const o = sp.bmi[t.dataset.bs] = sp.bmi[t.dataset.bs] || {}; o[t.dataset.f] = t.value; if (Object.values(o).every(v => !String(v).trim())) unstamp(c, sem() || 1, t.dataset.bs, 'kf_bmi'); else stamp(c, sem() || 1, t.dataset.bs, 'kf_bmi'); save(); const el = document.getElementById('bv-' + t.dataset.bs); if (el) el.innerHTML = bmiHtml(c, stud(c, t.dataset.bs), o); }
});
document.addEventListener('change', async e => {
  const lp = e.target.closest && e.target.closest('[data-lap]');
  if (lp) { const v = parseFloat(String(lp.value).replace(',', '.')); db.cfg.lap = Object.assign({}, db.cfg.lap); if (v > 0) db.cfg.lap[lp.dataset.lap] = v; else delete db.cfg.lap[lp.dataset.lap]; save(); render(); return; }
  const t = e.target;
  if (t.id === 'sysel') { db.ui.sy = t.value; save(); render(); }
  else if (t.id === 'fyear' && ui.form) ui.form.year = t.value;
  else if (t.id === 'fkv' && ui.form) ui.form.kv = t.checked;
  else if (t.id === 'fjg' && ui.form) ui.form.jg = +t.value;
  else if (t.dataset && t.dataset.sub && ui.form) { const k = t.dataset.sub, a = ui.form.subj; if (t.checked && !a.includes(k)) a.push(k); if (!t.checked) ui.form.subj = a.filter(x => x !== k); }
  else if (t.id === 'asfrom') { ui.as.from = t.value; render(); }
  else if (t.id === 'asto') { ui.as.to = t.value; render(); }
  else if (t.id === 'photo' && t.files[0]) { const f = t.files[0]; t.value = ''; ocrImage(f); }
  else if (t.id === 'attdate') { ui.att.date = t.value || todayStr(); render(); }
  else if (t.id === 'wzjg') { ui.wz.jg = +t.value; render(); }
  else if (t.id === 'file' && t.files[0]) {
    const file = t.files[0];
    try { toast('Datei wird gelesen …'); addParsed(await readTable(file)); }
    catch (x) { toast(x && x.message === 'doc' ? 'Alte .doc-Dateien gehen nicht: bitte als .docx oder PDF speichern' : 'Datei konnte nicht gelesen werden'); }
    t.value = '';
  } else if (t.id === 'rfile' && t.files[0]) {
    await doRestore(t.files[0]); t.value = '';
  }
});
// Sicherungsdatei aller Klassen: 'xlsx' zum Ansehen und Einspielen, 'txt' nur zum Einspielen
async function backupFile(kind) {
  const n = 'Notenbox_Sicherung_' + todayStr();
  if (kind === 'txt') return new File([await packText()], n + '.txt', { type: 'text/plain' });
  await loadScript('exceljs.min.js'); const wb = new ExcelJS.Workbook(); wb.creator = 'Notenbox'; const names = new Set();
  sortCls(db.classes).forEach(c => { let n = (c.name + (c.year ? ' ' + c.year.slice(2, 4) : '')).replace(/[\\\/?*\[\]:]/g, '').slice(0, 10); while (names.has(n)) n += '+'; names.add(n); buildClassSheets(wb, c, n + ' '); });
  const ws = wb.addWorksheet('_Daten', { state: 'hidden' }); const js = dbOut(); ws.addRow(['Notenbox-Sicherung. Diese Tabelle nicht ändern (wird beim Einspielen gelesen).']); for (let k = 0; k < js.length; k += 30000) ws.addRow([js.slice(k, k + 30000)]);
  return new File([await wb.xlsx.writeBuffer()], n + '.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function saveFile(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
function deliverFiles(files, title, extra) {
  // Datei ist fertig: große Knöpfe, jeder Tipp ist eine frische Nutzeraktion (nötig fürs Teilen-Fenster)
  return new Promise(resolve => {
    let done = false, variant = 0;
    const can = o => { try { return !!(navigator.canShare && navigator.canShare(o)); } catch (e) { return false; } };
    const canShare = !!navigator.share; const canPick = typeof window.showSaveFilePicker === 'function';
    const ov = overlay(`<h2>${esc(title || 'Datei')}</h2><p class="muted small">${esc(files.map(f => f.name).join(', '))}</p>
      ${canShare ? `<button class="btn" data-k="share">1. Teilen (.txt)</button>` : ''}
      ${extra && extra.text ? '<button class="btn sec" data-k="txt">2. Als Text teilen</button>' : ''}
      <button class="btn sec" data-k="dl">3. Excel-Datei herunterladen</button>
      <p class="warn" id="dlerr" style="display:none"></p>
      <button class="btn sec" data-k="x">Schließen</button>`, async (e, o) => {
      const k = e.target.closest('[data-k]'); if (!k) return;
      const err = t => { const b = o.querySelector('#dlerr'); if (b) { b.style.display = 'block'; b.textContent = t; } };
      if (k.dataset.k === 'x') return o.remove();
      if (k.dataset.k === 'share') {
        // Jeder Tipp = ein Versuch (ein Versuch verbraucht die Berechtigung des Tipps). Bei Fehler wird beim nächsten Tipp eine andere Variante probiert.
        const sf = (extra && extra.shareFiles) || files, vs = [{ files: sf }, { files: sf, title }, { files: sf.map(f => new File([f], f.name, { type: 'application/octet-stream' })) }], t = vs[variant % 3], vn = variant % 3 + 1; variant++;
        try { await navigator.share(t); done = true; toast('Fertig'); o.remove(); return; }
        catch (x) { if (x && x.name === 'AbortError') { variant--; return; } console.error(x); err('Variante ' + vn + ' von 3 hat nicht geklappt (' + ((x && x.name) || '') + ': ' + ((x && x.message) || x) + '). Bitte nochmal auf „Teilen“ tippen: dann wird eine andere Variante versucht. Oder „Als Text teilen“ bzw. „Auf dem Handy speichern“ wählen.'); }
      }
      if (k.dataset.k === 'txt') {
        try { const text = await extra.text; try { await navigator.share({ title, text }); done = true; toast('Fertig'); o.remove(); } catch (x) { if (x && x.name === 'AbortError') return; await navigator.clipboard.writeText(text); done = true; toast('Text kopiert: jetzt in E-Mail oder Notiz einfügen'); o.remove(); } }
        catch (x) { err('Text teilen nicht möglich (' + ((x && x.message) || x) + ').'); }
      }
      if (k.dataset.k === 'pick') {
        try {
          for (const f of files) { const h = await window.showSaveFilePicker({ suggestedName: f.name, types: [{ description: 'Datei', accept: { [f.type || 'application/octet-stream']: ['.' + f.name.split('.').pop()] } }] }); const w = await h.createWritable(); await w.write(f); await w.close(); }
          done = true; toast('Gespeichert'); o.remove();
        } catch (x) { if (!x || x.name !== 'AbortError') err('Speichern nicht möglich (' + ((x && x.message) || x) + ').'); }
      }
      if (k.dataset.k === 'dl') {
        try { files.forEach(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }); done = true; toast('Gespeichert im Ordner „Downloads“'); o.remove(); }
        catch (x) { err('Speichern nicht möglich (' + ((x && x.message) || x) + ').'); }
      }
    });
    const mo = new MutationObserver(() => { if (!document.body.contains(ov)) { mo.disconnect(); resolve(done); } }); mo.observe(document.body, { childList: true });
  });
}
async function doRestore(file) {
  try {
    let d;
    if (/\.xlsx$/i.test(file.name)) { await loadScript('xlsx.min.js'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets['_Daten']; if (!ws) throw 0; d = JSON.parse(XLSX.utils.sheet_to_json(ws, { header: 1 }).slice(1).map(r => r[0] || '').join('')); }
    else if (/\.txt$/i.test(file.name)) d = await unpackText(await file.text());
    else d = JSON.parse(await file.text());
    adoptDb(d);
  } catch (x) { toast('Das ist keine gültige Notenbox-Sicherung'); }
}
function adoptDb(d) {
  if (!d || !Array.isArray(d.classes)) throw 0;
  if (!confirm(`Sicherung mit ${d.classes.length} Klasse(n) einspielen? Der aktuelle Stand wird vorher gesichert.`)) return;
  localStorage.setItem(KEY + '.prev', JSON.stringify(db)); { const alt = (db.pool && db.pool.list) || []; db = Object.assign(defaults(), d); if (db.pool && db.pool.list) plMerge(db.pool.list, alt); } mig67(); db.custom = db.custom || []; db.custom.forEach(x => { if (!DISCS.find(y => y.id === x.id)) DISCS.push(x); }); save(); toast('Sicherung eingespielt'); nav(''); render();
}
// Sicherung als Text (gzip + base64): zum Teilen per E-Mail/Notizen, falls das Teilen von Dateien nicht klappt
async function packText() {
  const js = dbOut();
  try { const cs = new Blob([js]).stream().pipeThrough(new CompressionStream('gzip')); const buf = new Uint8Array(await new Response(cs).arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 8192) b += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return 'NOTENBOX1:' + btoa(b); }
  catch (e) { return 'NOTENBOX0:' + btoa(unescape(encodeURIComponent(js))); }
}
async function unpackText(t) {
  const m = String(t).match(/NOTENBOX([01]):([A-Za-z0-9+\/=\s]+)/); if (!m) throw 0; const raw = atob(m[2].replace(/\s+/g, ''));
  if (m[1] === '0') return JSON.parse(decodeURIComponent(escape(raw)));
  const u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
  return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}

function addParsed(rows) {
  let l = plParse(rows), hasK = l.some(x => x.k);
  if (hasK && ui.form && ui.form.name) { const cn = String(ui.form.name).toLowerCase().replace(/[^a-z0-9äöü]/g, ''), f = l.filter(x => clsSet(x.k).has(cn)); if (f.length) l = f; }
  const have = new Set(ui.form.st.map(s => nameKey(s.n) + '|' + (s.b || ''))); let n = 0;
  l.forEach(x => { const k = nameKey(x.n) + '|' + (x.b || ''); if (have.has(k)) return; have.add(k); ui.form.st.push({ id: uid(), n: x.n, s: x.s, b: x.b }); n++; });
  toast(n + ' Personen übernommen (' + l.filter(x => x.b).length + ' mit Geburtsdatum) – bitte kurz prüfen (M/W)'); render();
}

/* ---------- Excel ---------- */
const r1 = v => v == null ? '' : Math.round(v * 10) / 10;
const MON_DE = { jan: 1, jän: 1, jaen: 1, feb: 2, mär: 3, mar: 3, maer: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
function toISO(x) {
  const pad = n => String(n).padStart(2, '0'), ymd = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += y > 30 ? 1900 : 2000; return m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : ''; };
  if (x instanceof Date) return isNaN(x) ? '' : ymd(x.getFullYear(), x.getMonth() + 1, x.getDate());
  if (typeof x === 'number') { if (x > 5000 && x < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(x) * 86400000); return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); } return ''; }
  x = String(x == null ? '' : x).trim(); if (!x) return '';
  let m;
  if ((m = x.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return ymd(m[1], m[2], m[3]);
  if ((m = x.match(/^(\d{1,2})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{2,4})/))) return ymd(m[3], m[2], m[1]);
  if ((m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) { let a1 = +m[1], b1 = +m[2]; return b1 > 12 ? ymd(m[3], a1, b1) : ymd(m[3], b1, a1); }
  if ((m = x.match(/^(\d{1,2})\.?\s*([A-Za-zäöüÄÖÜ]{3,9})\.?\s*(\d{2,4})/))) { const mo = MON_DE[m[2].toLowerCase().slice(0, 3)]; if (mo) return ymd(m[3], mo, m[1]); }
  if (/^\d{5}$/.test(x)) return toISO(+x);
  return '';
}
const _ls = {};
function loadScript(src) { return _ls[src] || (_ls[src] = new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => { delete _ls[src]; no(new Error('load ' + src)); }; document.head.appendChild(e); })); }

/* ---------- Foto / Screenshot einlesen (Texterkennung am Gerät) ---------- */
function prepOcr(bmp) {
  let sc = Math.max(bmp.width, bmp.height) < 1800 ? Math.min(3, 2200 / Math.max(bmp.width, bmp.height)) : Math.min(1, 3000 / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * sc), H = Math.round(bmp.height * sc), pad = 30;
  const cv = document.createElement('canvas'); cv.width = W + 2 * pad; cv.height = H + 2 * pad;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.imageSmoothingQuality = 'high'; cx.drawImage(bmp, pad, pad, W, H);
  const im = cx.getImageData(0, 0, cv.width, cv.height), d = im.data, n = cv.width * cv.height, g = new Uint8Array(n); let sum = 0;
  for (let k = 0; k < n; k++) { const v = (d[4 * k] * 0.3 + d[4 * k + 1] * 0.59 + d[4 * k + 2] * 0.11) | 0; g[k] = v; sum += v; }
  // dunkles Design -> invertieren (Rand der Bildfläche beurteilen, Padding zählt nicht)
  let ss = 0, sn = 0; for (let y = pad; y < pad + H; y += 3) for (let x = pad; x < pad + W; x += 3) { ss += g[y * cv.width + x]; sn++; }
  if (ss / sn < 120) for (let k = 0; k < n; k++) g[k] = 255 - g[k];
  // Otsu
  const hist = new Array(256).fill(0); for (let k = 0; k < n; k++) hist[g[k]]++;
  let tot = n, sumA = 0; for (let t = 0; t < 256; t++) sumA += t * hist[t];
  let wB = 0, sB = 0, mx = 0, th = 128; for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sumA - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > mx) { mx = v; th = t; } }
  th = Math.min(210, th + 12);
  const w = cv.width, h = cv.height, bw = new Uint8Array(n); for (let k = 0; k < n; k++) bw[k] = g[k] < th ? 1 : 0;
  // lange Linien (Tabellenraster) entfernen
  const minH = Math.round(w * 0.12), minV = Math.round(h * 0.06);
  for (let y = 0; y < h; y++) { let x = 0; while (x < w) { if (!bw[y * w + x]) { x++; continue; } let e = x; while (e < w && bw[y * w + e]) e++; if (e - x >= minH) for (let q = x; q < e; q++) bw[y * w + q] = 2; x = e; } }
  for (let x = 0; x < w; x++) { let y = 0; while (y < h) { if (!bw[y * w + x]) { y++; continue; } let e = y; while (e < h && bw[e * w + x]) e++; if (e - y >= minV) for (let q = y; q < e; q++) bw[q * w + x] = 2; y = e; } }
  for (let k = 0; k < n; k++) { const v = bw[k] === 1 ? 0 : 255; d[4 * k] = d[4 * k + 1] = d[4 * k + 2] = v; d[4 * k + 3] = 255; }
  cx.putImageData(im, 0, 0); return cv;
}
function parseOcrText(text) {
  return text.split(/\r?\n/).map(l => {
    let d = ''; const dm = l.match(/(\d{1,2})\s*[.,]\s*(\d{1,2})\s*[.,]\s*(\d{4}|\d{2})\b/); if (dm) { d = `${dm[1]}.${dm[2]}.${dm[3]}`; l = l.replace(dm[0], ' '); }
    let sx = ''; const sm = l.match(/(?:^|[\s|])([MWmw])(?=[\s|]|$)/); if (sm) { sx = sm[1]; l = l.slice(0, sm.index) + ' ' + l.slice(sm.index + sm[0].length); }
    l = l.replace(/^[\s\d.)\-–|_•*:]+/, '').replace(/[^A-Za-zÀ-ÿ'’\- ]/g, ' ').replace(/\s+/g, ' ').trim();
    l = l.split(' ').filter(t => t.length > 1 || /^[A-ZÄÖÜ]$/.test(t) && false).filter(t => !/^\d?[A-Za-z]{1,2}\d?$/.test(t) || t.length > 2).join(' ');
    if (/^(name|namen|nr|schüler|nachname|lfd)\b/i.test(l) && !d) return null;
    return l.length >= 3 && /\s/.test(l) ? [l, sx, d] : null;
  }).filter(Boolean);
}
async function ocrImage(file) {
  const ov = overlay('<h2>Text wird erkannt …</h2><p class="muted">Das kann ein bis zwei Minuten dauern. Das Bild bleibt auf deinem Handy.</p><div class="prog"><div id="pb"></div></div><p id="pt" class="muted small">Start</p>');
  try {
    await loadScript('tess/tesseract.min.js');
    const cv = prepOcr(await createImageBitmap(file));
    const base = new URL('tess/', location.href).href;
    const w = await Tesseract.createWorker('deu', 1, { workerPath: base + 'worker.min.js', corePath: base + 'core/', langPath: base + 'lang', gzip: true, workerBlobURL: false,
      logger: m => { const p = document.getElementById('pb'), t = document.getElementById('pt'); if (p && m.progress != null) p.style.width = Math.round(m.progress * 100) + '%'; if (t) t.textContent = m.status; } });
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    const r = await w.recognize(cv); await w.terminate(); ov.remove();
    const rows = parseOcrText(r.data.text);
    if (!rows.length) return toast('Es wurde kein Text erkannt. Bitte ein schärferes, gerades Bild versuchen.');
    const txt = rows.map(x => [x[0], x[1], x[2]].join('; ')).join('\n');
    openFormSheet(`<h2>Erkannte Liste prüfen</h2><p class="muted small">Eine Person pro Zeile: Name; M/W; Geburtsdatum. Hier kannst du Fehler direkt korrigieren oder Zeilen löschen.</p><textarea name="t" rows="12">${esc(txt)}</textarea>`,
      v => { const rr = v('t').split(/\r?\n/).map(l => l.split(/[;\t]/).map(x => x.trim())).filter(a => a[0] && a[0].length > 1).map(a => [a[0], a[1] || '', a[2] || '']); if (!rr.length) return false; addParsedAny(rr); });
  } catch (e) { console.error(e); ov.remove(); toast('Texterkennung nicht möglich: ' + (e.message || e)); }
}

/* ---------- Excel (formatiert) ---------- */
async function shareFile(blob, name) { await deliverFiles([new File([blob], name, { type: blob.type })], name); }
const GC = { 1: 'FFC6EFCE', 2: 'FFE2F0D9', 3: 'FFFFF2CC', 4: 'FFF8CBAD', 5: 'FFF4B6B6' };
function mkSheet(wb, o) {
  const nc = o.headers.length, hr = o.groups ? 3 : 2;
  const ws = wb.addWorksheet((_pre + o.name).slice(0, 31), { views: [{ state: 'frozen', xSplit: 1, ySplit: hr }] });
  ws.addRow([o.title]); ws.mergeCells(1, 1, 1, Math.max(nc, 4)); ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FF14539A' } }; ws.getRow(1).height = 24;
  const thin = { style: 'thin', color: { argb: 'FFD3DAE2' } }, bd = { top: thin, bottom: thin, left: thin, right: thin };
  if (o.groups) {
    const r = ws.addRow([]); let c0 = 1; o.groups.forEach(([l, n]) => { ws.getCell(2, c0).value = l; if (n > 1) ws.mergeCells(2, c0, 2, c0 + n - 1); c0 += n; });
    r.eachCell({ includeEmpty: true }, c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3C7BC4' } }; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.alignment = { horizontal: 'center' }; c.border = bd; });
  }
  const h = ws.addRow(o.headers); h.height = 34;
  h.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14539A' } }; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.border = bd; });
  const gs = new Set(o.grade || []);
  o.rows.forEach(r => {
    const row = ws.addRow(r.map(x => (x && typeof x === 'object' && 'v' in x) ? x.v : x));
    r.forEach((x, i) => { const c = row.getCell(i + 1); c.border = bd; c.alignment = { horizontal: i === 0 ? 'left' : 'center', vertical: 'middle' };
      if (x && typeof x === 'object' && x.fill) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: x.fill } };
      else if (gs.has(i) && typeof c.value === 'number') c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GC[Math.round(c.value)] || GC[5] } };
      if (gs.has(i) && typeof c.value === 'number') c.numFmt = '0.0'; });
    row.height = 20;
  });
  ws.autoFilter = { from: { row: hr, column: 1 }, to: { row: hr, column: nc } };
  ws.columns.forEach((col, i) => { col.width = (o.widths && o.widths[i]) || (i === 0 ? 26 : 13); });
  return ws;
}
const numOrRaw = v => (v != null && /^[\d.,]+$/.test(String(v).trim()) ? num(v) : (v ?? ''));
let _pre = '';
function buildClassSheets(wb, c, pre) {
  _pre = pre || '';
  const sm = sem(), lab = sm ? sm + '. Semester' : 'Jahr';
  const head = (t, x) => `${t} · ${c.name} · ${c.year || ''} · ${x ? x + '. Semester' : lab}`;
  // Eingetragene Noten mit Datum als letzte Spalten
  const znHd = znAll(c).flatMap(p => [c.semi ? `Note ${p}. Semester` : znName(c, p), 'eingetragen am']), znRw = (k, s) => znAll(c).flatMap(p => { const z = znOf(c, k, p, s.id); return z ? [z.n, znDate(z.d)] : ['', '']; });
  // Semestrierte Klasse ohne gewähltes Semester (Sicherung): je Semester ein Blatt statt „Jahr“
  const parts = c.semi && !sm ? [1, 2] : [sm], tg = x => (x === sm ? '' : ` ${x}. Sem`);
  if (has(c, 'sport')) {
    parts.forEach(sm => mkSheet(wb, { name: 'Sport Gesamt' + tg(sm), title: head('Sport – Gesamtübersicht', sm), headers: ['Name', 'M/W', ...CATS.map(k => k.n), 'Leistung', 'Mitarbeit', 'Gesamtvorschlag', ...znHd],
      grade: [2, 3, 4, 6, 7, 8, 9, 10, 11], widths: [26, 7, 13, 14, 13, 16, 12, 13, 12, 12, 16, 14, 14, 14, 14],
      rows: c.st.map(s => { const r = sportAll(c, sm, s), cats = sportCats(c, sm, s); return [s.n, s.s, ...CATS.map(k => k.id === 'sw' ? cats.sw.txt : (cats[k.id].mean == null ? '' : r1(cats[k.id].mean))), r.L == null ? '' : r1(r.L), r.M == null ? '' : r1(r.M), r.T == null ? '' : r1(r.T), ...znRw('sport', s)]; }) }));
    // Einzelne Übungen: bei „Jahr“ ein Blatt je Semester, damit jeder Wert des Schuljahres enthalten ist
    (sm ? [sm] : [1, 2]).forEach(sp1 => {
    const sp = S(c, sp1), tag = sm ? '' : ` ${sp1}. Sem`;
    const cols = []; DISCS.filter(d => !isNA(d, c.jg)).forEach(d => {
      const rc = s => { const r = (sp.rate[s.id] || {})[d.id]; const tx = rTx(d, c.jg, s.s, r); return [tx, tx ? r1(rGr(d, r)) : '']; };
      let labels, cells;
      if (d.special === 'bmi') { labels = ['Größe (cm)', 'Gewicht (kg)', 'BMI', 'BMI-Einstufung']; cells = s => { const o = sp.bmi[s.id] || {}, b = bmiOf(o); return [numOrRaw(o.h), numOrRaw(o.w), b == null ? '' : r1(b), b == null ? '' : bmiCat(b, ageOf(c, s), s.s)[1]]; }; }
      else if (d.special === 'sw') { labels = ['Schwimmabzeichen']; cells = s => [swStatus(sp.sw[s.id]) || '']; }
      else if (d.special === 'tur') { labels = [d.n, 'Note']; cells = s => { if (rmode(d, c.jg, s.s)) { const R = turRes(c, sp1, s); return R ? [R.txt, r1(R.v)] : ['', '']; } const p = turPts(sp.tur[s.id]); const f = p ? gradeOf(d, c.jg, s.s, p) : null; return [p || '', f ? r1(f.v) : '']; }; }
      else if (d.special === 'jong') { labels = [d.n + ' (Wdh.)', 'Note']; cells = s => { const b = bestOf(d, (sp.res[s.id] || {})[d.id]); return [b ?? '', b == null ? '' : r1(jongGr(d, c.jg, b))]; }; }
      else if (d.rate || d.pf) { labels = [d.n, 'Note']; cells = rc; }
      else { labels = [d.n + (d.u ? ' (' + d.u + ')' : ''), 'Note']; cells = s => { if (rmode(d, c.jg, s.s)) return rc(s); const rb = rawBest(d, (sp.res[s.id] || {})[d.id]); if (rb == null && oldRate(d, sp, s)) return rc(s); const f = rb != null ? gradeOf(d, c.jg, s.s, rb) : null; const piz = d.pizza && rb != null && num(rb) >= PIZZA[c.jg] * LAP().coop; return [piz ? { v: numOrRaw(rb), fill: 'FFFFEB84' } : numOrRaw(rb), f ? r1(f.v) : '']; }; }
      cols.push({ k: d.k, labels, cells, d });
    });
    const groups = [], headers = ['Name', 'M/W'], gradeIdx = []; let pos = 2;
    CATS.forEach(k => { const cs = cols.filter(x => x.k === k.id); const n = cs.reduce((a, x) => a + x.labels.length, 0); if (!n) return; groups.push([k.n, n]); cs.forEach(x => x.labels.forEach(l => { if (l === 'Note') gradeIdx.push(pos); headers.push(l === 'Note' ? 'Note' : l); pos++; })); });
    groups.unshift(['', 2]);
    mkSheet(wb, { name: sm ? 'Sport Einzelwerte' : 'Einzelwerte' + tag, title: head('Sport – alle Disziplinen (gelb = Pizza-Wertung)', sp1), groups, headers, grade: gradeIdx,
      rows: c.st.map(s => [s.n, s.s, ...CATS.flatMap(k => cols.filter(x => x.k === k.id).flatMap(x => x.cells(s)))]) });
    if (c.mt && c.mt.length) mkSheet(wb, { name: 'Mittester' + tag, title: head('Sport – Mittester:innen (nicht in der Klasse)', sp1), groups: [['', 4], ...groups.slice(1)], headers: ['Name', 'M/W', 'Klasse', 'Geb.datum', ...headers.slice(2)], grade: gradeIdx.map(i => i + 2),
      rows: c.mt.map(s => [s.n, s.s, s.k || '', s.b ? fmtDate(s.b) : '', ...CATS.flatMap(k => cols.filter(x => x.k === k.id).flatMap(x => x.cells(s)))]) });
    });
  }
  GK.filter(k => has(c, k)).forEach(k => parts.forEach(sm => {
    const ex = G(c, k).ex.filter(e => e.type !== 'plus' && (!sm || e.sem === sm)); const gi = []; ex.forEach((e, i) => gi.push(2 + 2 * i + 1)); const base = 2 + ex.length * 2; gi.push(base + 1, base + 2, base + 3);
    mkSheet(wb, { name: SN[k] + tg(sm), title: head(SN[k], sm), headers: ['Name', 'M/W', ...ex.flatMap(e => [e.title + (e.mode === 'pts' ? ' (Punkte)' : ''), 'Note']), 'Plusaufgaben', 'Leistung', 'Mitarbeit', 'Gesamtvorschlag', ...znHd], grade: gi,
      rows: c.st.map(s => { const r = geoAll(c, sm, s, undefined, k); return [s.n, s.s, ...ex.flatMap(e => { const v = (e.r || {})[s.id]; const g = examGrade(e, s.id); return [e.mode === 'pts' ? numOrRaw(v) : (v != null ? ({ r4: RATE[v - 1], r5: ['++', '+', '○', '−', '−−'][v - 1], grade: v }[e.mode] ?? '') : ''), g == null ? '' : r1(g)]; }), r.r.plus, r.L == null ? '' : r1(r.L), r.M == null ? '' : r1(r.M), r.T == null ? '' : r1(r.T), ...znRw(k, s)]; }) });
  }));
  const [y0, y1] = schoolYearRange(c), subs = subjs(c), acs = {}; subs.forEach(sb => { acs[sb] = attCounts(c, sb, y0, y1); });
  const aCols = []; subs.forEach(sb => STATUS[sb].forEach(([k, l]) => aCols.push([sb, k, SN[sb] + ': ' + l])));
  const hrs = sb => acs[sb].days.length;
  mkSheet(wb, { name: 'Anwesenheit', title: `Anwesenheit · ${c.name} · Schuljahr ${c.year || ''} (${subs.map(sb => SN[sb] + ': ' + hrs(sb) + ' Stunden').join(', ')})`, headers: ['Name', 'M/W', ...aCols.map(x => x[2]), ...subs.map(sb => SN[sb] + ': anwesend %')], widths: [26, 7],
    rows: c.st.map(s => [s.n, s.s, ...aCols.map(([sb, k]) => acs[sb].res[s.id][k]), ...subs.map(sb => hrs(sb) ? Math.round(100 * acs[sb].res[s.id].ok / hrs(sb)) : '')]) });
}
async function exportXlsx(c) {
  try { await loadScript('exceljs.min.js'); } catch (e) { return toast('Excel-Baustein konnte nicht geladen werden'); }
  const wb = new ExcelJS.Workbook(); wb.creator = 'Notenbox'; buildClassSheets(wb, c, '');
  const buf = await wb.xlsx.writeBuffer();
  await shareFile(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Notenbox_${c.name}_${todayStr()}.xlsx`);
}

/* ---------- Sport-Werte als Excel ---------- */
async function exportWerte() {
  try { await loadScript('exceljs.min.js'); } catch (e) { return toast('Excel-Baustein konnte nicht geladen werden'); }
  const wb = new ExcelJS.Workbook(); wb.creator = 'Notenbox'; const ws = wb.addWorksheet('Sport-Werte', { views: [{ state: 'frozen', ySplit: 3 }] });
  const fill = a => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: a } }), thin = { style: 'thin', color: { argb: 'FFD3DAE2' } }, bd = { top: thin, bottom: thin, left: thin, right: thin };
  ws.addRow(['Sport-Werte (Notengrenzen) · Stand ' + fmtDate(todayStr())]); ws.mergeCells(1, 1, 1, 14); ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FF14539A' } };
  const g = ws.addRow(['', '', '', '', 'M (Burschen)', '', '', '', '', 'W (Mädchen)', '', '', '', '']); ws.mergeCells(2, 5, 2, 9); ws.mergeCells(2, 10, 2, 14);
  const h = ws.addRow(['Disziplin', 'Einheit', 'Richtung', 'Klasse', 'Note 1', 'Note 2', 'Note 3', 'Note 4', 'Note 5', 'Note 1', 'Note 2', 'Note 3', 'Note 4', 'Note 5']);
  [g, h].forEach(r => r.eachCell({ includeEmpty: true }, c => { c.fill = fill('FF14539A'); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.alignment = { horizontal: 'center', vertical: 'middle' }; c.border = bd; }));
  const band = ['FFDFF3E3', 'FFD5E0F3', 'FFFDE6CF'];
  CATS.forEach((k, ki) => {
    const ds = DISCS.filter(d => d.k === k.id && (!d.rate || d.lv) && !d.pf && d.special !== 'sw' && d.special !== 'bmi' && d.special !== 'jong'); const extra = DISCS.filter(d => d.k === k.id && ((d.rate && !d.lv) || d.pf || d.special === 'sw' || d.special === 'jong'));
    const br = ws.addRow([k.n]); ws.mergeCells(br.number, 1, br.number, 14); br.getCell(1).font = { bold: true, size: 13 }; br.getCell(1).fill = fill(band[ki % 3]); br.height = 22;
    ds.forEach(d => { let first = true; for (let jg = 1; jg <= 8; jg++) {
      if (isNA(d, jg)) continue;
      const cell = sx => { if (d.lv) return lvOf(d, jg, sx); const t = thrOf(d, sx, jg); if (!t || t.some(x => x === '' || x == null)) return ['', '', '', '', '']; return [...t.map(numOrRaw), (d.lo ? 'über ' : 'unter ') + t[3]]; };
      const m = cell('M'), w = cell('W'); if (m[0] === '' && w[0] === '') continue;
      const r = ws.addRow([first ? d.n : '', first ? (d.u || '') : '', first ? (d.lv ? 'erreichte Markierung' : d.lo ? 'weniger ist besser' : 'mehr ist besser') : '', jg + '. Klasse', ...m, ...w]);
      r.eachCell({ includeEmpty: true }, (c, i) => { c.border = bd; c.alignment = { horizontal: i <= 3 ? 'left' : 'center', vertical: 'middle', wrapText: !!d.lv && i > 4 }; if (i === 1) c.font = { bold: true }; });
      if (d.lv && [...m, ...w].some(x => x.length > 16)) r.height = 92;
      first = false;
    } });
    extra.forEach(d => { const r = ws.addRow([d.n, '', d.special === 'sw' ? 'Abzeichen (Liste in der App)' : d.special === 'jong' ? 'Bestanden (Note 1) / teilweise (Note 3) in Wdh.: ' + Object.keys(d.jt).map(j => j + '.Kl ' + d.jt[j].join('/')).join(', ') : d.pf ? 'Bestanden = 1, Nicht bestanden = 5' : 'Bewertung ++ / + / − / −−']); ws.mergeCells(r.number, 3, r.number, 14); r.getCell(1).font = { bold: true }; });
  });
  ws.columns.forEach((c, i) => { c.width = i === 0 ? 30 : i === 2 ? 20 : 10; });
  await shareFile(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Notenbox_Sport-Werte_${todayStr()}.xlsx`);
}

/* ---------- Start ---------- */
db.custom.forEach(d => { if (!DISCS.find(x => x.id === d.id)) DISCS.push(d); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
setTimeout(render, 0);

/* ---------- Cooper-Test: Runden zählen ---------- */
const CPK = 'notenbox.cp';
const cpLoad = () => { try { return JSON.parse(localStorage.getItem(CPK)) || null; } catch (e) { return null; } };
const cpSave = () => { try { if (ui.cp) localStorage.setItem(CPK, JSON.stringify(ui.cp)); else localStorage.removeItem(CPK); } catch (e) { } };
ui.cp = cpLoad();
let cpAudio = null, cpInt = null, cpWake = null;
const cpCtx = () => { try { if (!cpAudio) cpAudio = new (window.AudioContext || window.webkitAudioContext)(); if (cpAudio.state === 'suspended') cpAudio.resume(); } catch (e) { } return cpAudio; };
function cpTone(freq, t0, dur, type, vol) {
  const a = cpCtx(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.value = freq;
  const t = a.currentTime + t0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.5, t + 0.02); g.gain.setValueAtTime(vol || 0.5, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
const cpBeep = n => { for (let i = 0; i < n; i++) cpTone(1000, i * 0.35, 0.22, 'sine', 0.6); try { navigator.vibrate && navigator.vibrate(n === 1 ? 200 : [200, 100, 200]); } catch (e) { } };
const cpHorn = () => { cpTone(392, 0, 2.4, 'sawtooth', 0.5); cpTone(311, 0, 2.4, 'sawtooth', 0.4); try { navigator.vibrate && navigator.vibrate([600, 150, 600]); } catch (e) { } };
const cpFmt = s => { s = Math.max(0, s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const cpLeft = () => Math.max(0, Math.ceil((ui.cp.end - Date.now()) / 1000));
const cpMeters = (cp, sid) => ((cp.laps[sid] || 0) + (cp.q[sid] || 0)) * LAP().coop;
function cpTick() {
  const cp = ui.cp; if (!cp || cp.phase !== 'run') { clearInterval(cpInt); cpInt = null; return; }
  const left = cpLeft(), el = document.getElementById('cpT'); if (el) el.textContent = cpFmt(left);
  let ch = false;
  if (left <= 360 && !cp.f6 && left > 300) { cp.f6 = 1; cpBeep(1); ch = true; } else if (left <= 300) cp.f6 = 1;
  if (left <= 60 && !cp.f1 && left > 50) { cp.f1 = 1; cpBeep(2); ch = true; } else if (left <= 50) cp.f1 = 1;
  if (left <= 0) { cp.phase = 'done'; cp.f0 = 1; cpHorn(); cpSave(); clearInterval(cpInt); cpInt = null; try { cpWake && cpWake.release(); } catch (e) { } if (/\/cooper$/.test(location.hash)) render(); return; }
  if (ch) cpSave();
}
function cpEnsure() { if (ui.cp && ui.cp.phase === 'run' && !cpInt) { cpInt = setInterval(cpTick, 250); cpTick(); } }
function Cooper(c) {
  let cp = ui.cp; if (cp && cp.cid !== c.id) cp = null;
  const back = `c/${c.id}/sport`;
  if (!cp) cp = ui.cpDraft = ui.cpDraft && ui.cpDraft.cid === c.id ? ui.cpDraft : { cid: c.id, phase: 'pick', sel: [] };
  if (cp.phase === 'pick') {
    const mt = (c.mt || []).length;
    return `${topBar('Cooper-Test zählen', c.name, back)}<main>
      <p class="muted small">12-Minuten-Timer mit eigenem Start-Knopf. Töne bei 6 Minuten und 1 Minute Rest, zum Schluss eine Tröte. Ton am Handy einschalten, Bildschirm bleibt an.</p>
      <button class="btn" ${A('cpStart')} ${cp.sel.length ? '' : 'disabled'}>Cooper-Test starten (${cp.sel.length} ${cp.sel.length === 1 ? 'Läufer:in' : 'Läufer:innen'})</button>
      <p class="muted">Wer läuft mit?</p>
      <div class="row"><button class="btn sec" ${A('cpAll', 1)}>Alle</button><button class="btn sec" ${A('cpAll', 0)}>Keiner</button><button class="btn sec" ${A('cpAll', 2)} ${mt ? '' : 'disabled'}>Mittester</button></div>
      <div class="card">${allSt(c).map(s => `<button class="arow ${cp.sel.includes(s.id) ? 'on' : ''}" ${A('cpSel', s.id)}><span>${esc(s.n)}${befTag(c, s.id, discOf('la_cooper'))}</span><b>${cp.sel.includes(s.id) ? '✓' : ''}</b></button>`).join('')}</div>
      <button class="btn sec" ${A('mtAdd')}>+ Mittester:in</button></main>`;
  }
  setTimeout(cpEnsure, 0);
  const run = cp.phase === 'run', ready = cp.phase === 'ready', names = id => esc(stud(c, id).n);
  const rows = cp.order.map(id => ready ? `<div class="cprow"><div class="cpb" style="opacity:.65"><span>${names(id)}</span><b>0</b></div></div>` : run
    ? `<div class="cprow"><button class="cpb" ${A('cpLap', id)}><span>${names(id)}</span><b>${cp.laps[id] || 0}</b></button><button class="cpm" ${A('cpUndo', id)} aria-label="Runde zurück">−</button></div>`
    : `<div class="cpd"><div class="cpn"><span>${names(id)}</span><b>${cp.laps[id] || 0}${cp.q[id] ? ' ' + ({ 0.25: '¼', 0.5: '½', 0.75: '¾' })[cp.q[id]] : ''} Runden · ${Math.round(cpMeters(cp, id))} m</b></div>
      <div class="cpq">${[0.25, 0.5, 0.75].map(q => `<button class="rt ${cp.q[id] === q ? 'on' : ''}" ${A('cpQ', { s: id, q })}>${({ 0.25: '¼', 0.5: '½', 0.75: '¾' })[q]}</button>`).join('')}<button class="cpm" ${A('cpUndo', id)}>−1</button><button class="cpm" ${A('cpPlus', id)}>+1</button></div></div>`).join('');
  return `${topBar('Cooper-Test zählen', c.name, back)}<main>
    <div class="cpT ${run || ready ? '' : 'end'}" id="cpT">${cpFmt(ready ? 720 : run ? cpLeft() : 0)}</div>
    <p class="muted small" style="text-align:center">${ready ? 'Alle bereit? Mit „Start“ beginnt der 12-Minuten-Timer.' : run ? 'Tipp auf den Namen = eine Runde mehr. Der/die Läufer:in rutscht nach unten.' : 'Zeit ist aus. Noch Viertel-Runden ergänzen, dann übernehmen.'}</p>
    ${ready ? `<button class="btn" ${A('cpGo')}>▶ Start (12:00)</button>` : ''}
    <div class="card">${rows}</div>
    ${ready ? `<button class="btn sec" ${A('cpBack')}>Zurück zur Auswahl</button>` : run ? `<button class="btn sec" ${A('cpEnd')}>Vorzeitig beenden</button>` : `<button class="btn" ${A('cpFin')}>Fertig: Werte den Schüler:innen zuordnen</button>`}
    ${ready ? '' : `<button class="btn danger" ${A('cpCancel')}>Abbrechen (nichts speichern)</button>`}</main>`;
}
Object.assign(actions, {
  cpOpen: () => { nav(`c/${curClass().id}/cooper`); },
  cpSel: id => { const c = curClass(); const d = ui.cpDraft = ui.cpDraft && ui.cpDraft.cid === c.id ? ui.cpDraft : { cid: c.id, phase: 'pick', sel: [] }; d.sel = d.sel.includes(id) ? d.sel.filter(x => x !== id) : [...d.sel, id]; render(); },
  cpAll: v => { const c = curClass(); const d = ui.cpDraft = ui.cpDraft && ui.cpDraft.cid === c.id ? ui.cpDraft : { cid: c.id, phase: 'pick', sel: [] }; d.sel = v === 2 ? [...new Set(d.sel.concat((c.mt || []).map(s => s.id)))] : v ? c.st.map(s => s.id).concat(d.sel.filter(id => (c.mt || []).some(m => m.id === id))) : []; render(); },
  cpStart: () => {
    const c = curClass(); if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.');
    const d = ui.cpDraft; if (!d || !d.sel.length) return;
    ui.cp = { cid: c.id, sm: sem() || 1, phase: 'ready', end: 0, order: allSt(c).filter(s => d.sel.includes(s.id)).map(s => s.id), laps: {}, q: {}, f6: 0, f1: 0, f0: 0 }; ui.cpDraft = null; cpSave(); render();
  },
  cpBack: () => { const cp = ui.cp; ui.cpDraft = { cid: cp.cid, phase: 'pick', sel: cp.order.slice() }; ui.cp = null; cpSave(); render(); },
  cpGo: () => {
    const cp = ui.cp; if (!cp || cp.phase !== 'ready') return; cpCtx(); cpTone(880, 0, 0.15, 'sine', 0.4); cp.phase = 'run'; cp.end = Date.now() + 720000; cpSave();
    try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { cpWake = w; }).catch(() => { }); } catch (e) { }
    render();
  },
  cpLap: id => { const cp = ui.cp; if (!cp || cp.phase !== 'run') return; cp.laps[id] = (cp.laps[id] || 0) + 1; cp.order = cp.order.filter(x => x !== id).concat(id); cpSave(); render(); },
  cpUndo: id => { const cp = ui.cp; if (!cp) return; if ((cp.laps[id] || 0) > 0) cp.laps[id]--; cpSave(); render(); },
  cpPlus: id => { const cp = ui.cp; if (!cp) return; cp.laps[id] = (cp.laps[id] || 0) + 1; cpSave(); render(); },
  cpQ: ({ s, q }) => { const cp = ui.cp; if (!cp) return; if (cp.q[s] === q) delete cp.q[s]; else cp.q[s] = q; cpSave(); render(); },
  cpEnd: () => { const cp = ui.cp; if (!cp || !confirm('Test jetzt beenden?')) return; cp.phase = 'done'; cp.f0 = 1; cpSave(); render(); },
  cpCancel: () => { if (!confirm('Zählung abbrechen? Es wird nichts gespeichert.')) return; ui.cp = null; ui.cpDraft = null; cpSave(); clearInterval(cpInt); cpInt = null; nav(`c/${curClass().id}/sport`); },
  cpFin: () => {
    const cp = ui.cp, c = curClass(); if (!cp) return; if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.');
    const sp = S(c, cp.sm); let n = 0;
    cp.order.forEach(id => { const m = cpMeters(cp, id); if (m <= 0) return; attAdd(c, cp.sm, id, 'la_cooper', String(Math.round(m * 10) / 10)); n++; });
    ui.cp = null; cpSave(); ui.sport.cat = 'la'; ui.sport.disc = 'la_cooper'; save(); toast(n + ' Ergebnis' + (n === 1 ? '' : 'se') + ' übernommen'); nav(`c/${c.id}/sport`);
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.cp && ui.cp.phase === 'run') { try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { cpWake = w; }).catch(() => { }); } catch (e) { } cpTick(); } });
setTimeout(cpEnsure, 500);


/* ---------- Video-Verzögerung: Kamera läuft, das Bild erscheint mit einigen Sekunden Verzögerung. Nichts wird gespeichert. ---------- */
function openDelay() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return toast('Kamera ist auf diesem Gerät nicht verfügbar');
  let delay = +(localStorage.getItem('notenbox.dly') || 10), facing = 'environment', stream = null, buf = [], stop = false, shown = null, decoding = false, wake = null, t0 = 0;
  const QS = { 1: [480, 10, 0.5], 2: [640, 15, 0.6], 3: [960, 20, 0.75], 4: [1280, 24, 0.85] }; let qi = +(localStorage.getItem('notenbox.dlq') || 2); if (!QS[qi]) qi = 2;
  const ov = document.createElement('div'); ov.className = 'dly';
  ov.innerHTML = `<canvas id="dlc"></canvas><div class="dst" id="dst"></div>
    <div class="dbar"><div class="dchips">${[5, 10, 15, 20, 30].map(n => `<button data-d="${n}">${n} s</button>`).join('')}</div><div class="dchips">${['Niedrig', 'Mittel', 'Hoch', 'Max'].map((l, i) => `<button data-q="${i + 1}">${l}</button>`).join('')}</div><button data-x="flip">⟲ Kamera</button><button data-x="close">✕ Schließen</button></div>`;
  document.body.appendChild(ov);
  const cv = ov.querySelector('#dlc'), cx = cv.getContext('2d'), st = ov.querySelector('#dst');
  const mark = () => { ov.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on', +b.dataset.d === delay)); ov.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', +b.dataset.q === qi)); };
  const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; vid.setAttribute('playsinline', '');
  const off = document.createElement('canvas'), ox = off.getContext('2d');
  async function start() {
    try { if (stream) stream.getTracks().forEach(t => t.stop()); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
    catch (e) { st.textContent = 'Kamera nicht erlaubt oder nicht verfügbar (' + ((e && e.name) || e) + ').'; return; }
    vid.srcObject = stream; await vid.play().catch(() => { }); buf = []; shown = null; t0 = performance.now();
    try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => { }); } catch (e) { }
  }
  let last = 0, enc = false;
  function loop(now) {
    if (stop) return; requestAnimationFrame(loop);
    // aufnehmen (nur im Speicher, als kleine JPEG-Bilder)
    const [W, FPS, JQ] = QS[qi];
    if (vid.videoWidth && now - last >= 1000 / FPS && !enc) {
      last = now; off.width = W; off.height = Math.round(W * vid.videoHeight / vid.videoWidth); ox.drawImage(vid, 0, 0, off.width, off.height); enc = true; const t = now;
      off.toBlob(b => { enc = false; if (b && !stop) buf.push({ t, b }); }, 'image/jpeg', JQ);
    }
    // anzeigen: jüngstes Bild, das mindestens `delay` Sekunden alt ist
    const target = now - delay * 1000; let f = null;
    while (buf.length > 1 && buf[1].t <= target) buf.shift();
    if (buf.length && buf[0].t <= target) f = buf[0];
    if (f && f !== shown && !decoding) { decoding = true; shown = f; createImageBitmap(f.b).then(im => { if (cv.width !== im.width) { cv.width = im.width; cv.height = im.height; } cx.drawImage(im, 0, 0); im.close && im.close(); decoding = false; }).catch(() => { decoding = false; }); }
    const wait = Math.max(0, Math.ceil((t0 + delay * 1000 - now) / 1000));
    st.textContent = !stream ? '' : f ? `Verzögerung: ${delay} s` : `Bild erscheint in ${wait} s …`;
  }
  const close = () => { stop = true; buf = []; try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) { } try { wake && wake.release(); } catch (e) { } ov.remove(); };
  ov.addEventListener('click', e => {
    const d = e.target.closest('[data-d]'), x = e.target.closest('[data-x]'), q = e.target.closest('[data-q]');
    if (q) { qi = +q.dataset.q; try { localStorage.setItem('notenbox.dlq', qi); } catch (e) { } mark(); }
    if (d) { delay = +d.dataset.d; try { localStorage.setItem('notenbox.dly', delay); } catch (e) { } t0 = performance.now(); mark(); }
    if (x && x.dataset.x === 'close') close();
    if (x && x.dataset.x === 'flip') { facing = facing === 'environment' ? 'user' : 'environment'; start(); }
  });
  mark(); start(); requestAnimationFrame(loop);
}


/* ---------- Tools: Zufallsschüler, Teamplaner ---------- */
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const offOf = c => (ui.off = ui.off || {})[c.id] || ((ui.off[c.id]) = []);
const presChips = c => `<p class="muted small">Wer ist dabei? (Antippen = nicht dabei)</p><div class="chips wrap">${c.st.map(s => `<button class="chip ${offOf(c).includes(s.id) ? '' : 'on'}" ${A('toolPres', s.id)}>${esc(s.n)}</button>`).join('')}</div>`;
const TCOL = [['#d8ecff', '#2f7bd8'], ['#ffe3cf', '#d9701b'], ['#dff3dc', '#3f9a47'], ['#f3dcf7', '#a24cb5'], ['#fff3c4', '#c9a000'], ['#ffd9dd', '#d04555'], ['#d6f3f0', '#1f9a8c'], ['#e5e5ee', '#6b6b86']];
function Rand(c) { return `${topBar('Zufallsgenerator', c.name, `c/${c.id}`)}<main style="align-items:center">${chips([['stud', 'Schüler:in'], ['coin', 'Münze'], ['dice', 'Würfel']], 'stud', 'dcMode')}${RandBody(c)}</main>`; }
function RandBody(c) {
  const r = ui.rnd = ui.rnd || { done: {}, norep: false, sex: 'A' };
  const done = r.done[c.id] || [];
  return `
    <div class="rwin" id="rwin"><div class="rname" id="rname">?</div></div>
    <button class="rbtn" id="rgo" ${A('rndGo')}>START</button>
    <label class="row chk"><input type="checkbox" id="rnorep" ${r.norep ? 'checked' : ''} data-a="rndNorep"> Niemanden doppelt aufrufen${done.length ? ` (${done.length} schon dran)` : ''}</label>
    ${done.length ? `<button class="btn sec" ${A('rndReset')}>Liste der bereits Aufgerufenen zurücksetzen</button>` : ''}
    ${c.st.some(s => s.s === 'M') && c.st.some(s => s.s === 'W') ? chips([['A', 'Alle'], ['M', 'Burschen'], ['W', 'Mädchen']], r.sex, 'rndSex') : ''}
    ${presChips(c)}`;
}
function teamStrength(c, s, base) {
  const sm = sem() || 0, v = [];
  if ((base === 'sport' || base === 'both') && has(c, 'sport')) { const a = sportAll(c, sm, s); v.push(a.T != null ? a.T : a.L); }
  if (isG(base) && has(c, base)) { const a = geoAll(c, sm, s, undefined, base); v.push(a.T != null ? a.T : a.L); }
  return mean(v);
}
function makeTeams(c, n, mode, base) {
  const pool = c.st.filter(s => !offOf(c).includes(s.id)); n = Math.max(1, Math.min(n, pool.length || 1));
  const raw = pool.map(s => ({ s, g: teamStrength(c, s, base) })), known = raw.filter(x => x.g != null).map(x => x.g), avg = known.length ? mean(known) : 3;
  const P = shuf(raw).map(x => Object.assign(x, { v: x.g != null ? x.g : avg, none: x.g == null }));
  const teams = Array.from({ length: n }, () => []);
  if (mode === 'rand') P.forEach((x, i) => teams[i % n].push(x));
  else if (mode === 'fair') {
    const cap = Math.ceil(P.length / n), sum = Array(n).fill(0); P.sort((a, b) => a.v - b.v);
    P.forEach(x => { let best = -1; teams.forEach((t, i) => { if (t.length >= cap) return; if (best < 0 || sum[i] + 0 < sum[best] - 1e-9 || (Math.abs(sum[i] - sum[best]) < 1e-9 && teams[i].length < teams[best].length) || (Math.abs(sum[i] - sum[best]) < 1e-9 && teams[i].length === teams[best].length && Math.random() < 0.5)) best = i; }); teams[best].push(x); sum[best] += 6 - x.v; });
  } else { P.sort((a, b) => a.v - b.v); const base0 = Math.floor(P.length / n), extra = P.length % n; let k = 0; teams.forEach((t, i) => { const m = base0 + (i < extra ? 1 : 0); for (let j = 0; j < m; j++) t.push(P[k++]); }); }
  return teams;
}
function Team(c) {
  const t = ui.tp = ui.tp || { n: 2, mode: 'rand', base: 'sport', res: null };
  const sb = subjs(c); t.base = sb.includes(ui.cm) ? ui.cm : sb[0];
  const modeNames = { rand: 'Zufällig', fair: 'Fair (gleich stark)', lg: 'Leistungsgruppen' };
  const res = t.res && t.res.cid === c.id ? t.res : null;
  const out = res ? res.teams.map((tm, i) => { const [bg, bd] = TCOL[i % TCOL.length], avg = mean(tm.filter(x => !x.none).map(x => x.g)); const label = res.mode === 'lg' ? `Gruppe ${i + 1}${i === 0 ? ' (stärkste)' : i === res.teams.length - 1 && res.teams.length > 1 ? ' (schwächste)' : ''}` : `Team ${i + 1}`;
    return `<div class="tcard" style="background:${bg};border-color:${bd}"><div class="thead" style="background:${bd}"><b>${label}</b><span>${tm.length} ${tm.length === 1 ? 'Person' : 'Personen'}</span></div>${tm.slice().sort((a, b) => a.s.n.localeCompare(b.s.n, 'de')).map(x => `<div class="tm">${esc(x.s.n)}${x.s.s === 'W' ? ' <small>W</small>' : ''}</div>`).join('') || '<div class="tm muted">–</div>'}</div>`; }).join('') : '';
  return `${topBar('Teamplaner', c.name, `c/${c.id}`)}<main>
    <div class="card"><div class="row" style="align-items:center;justify-content:space-between"><b>Anzahl Teams</b><span class="stp"><button class="cpm" ${A('tpN', -1)}>−</button><b style="min-width:30px;text-align:center;font-size:22px">${t.n}</b><button class="cpm" ${A('tpN', 1)}>+</button></span></div></div>
    ${chips(Object.entries(modeNames), t.mode, 'tpMode')}
    ${t.mode !== 'rand' ? `<p class="muted small">${t.mode === 'fair' ? 'Verteilt so, dass die Teams insgesamt etwa gleich stark sind.' : 'Beste zusammen, dann die mittleren, dann die schwächeren.'} Grundlage: Gesamtnote in ${SN[t.base]}${sem() ? ' im ' + sem() + '. Semester' : ' im Jahr'}; wer noch keine Note hat, zählt als Durchschnitt.</p>` : ''}
    <button class="btn" ${A('tpMake')}>${res ? '🔀 Neu bilden' : 'Teams bilden'}</button>
    ${out ? `<div class="tgrid">${out}</div><button class="btn" ${A('tpMake')}>🔀 Neu bilden</button><button class="btn sec" ${A('tpCopy')}>Teams als Text kopieren</button>` : ''}
    ${presChips(c)}</main>`;
}
Object.assign(actions, {
  toolPres: id => { const c = curClass(), o = offOf(c); const i = o.indexOf(id); if (i < 0) o.push(id); else o.splice(i, 1); render(); },
  rndNorep: () => { ui.rnd.norep = !ui.rnd.norep; },
  rndSex: ({ v }) => { ui.rnd.sex = v; render(); },
  rndReset: () => { const c = curClass(); ui.rnd.done[c.id] = []; render(); },
  rndGo: () => {
    const c = curClass(), r = ui.rnd; if (r.spin) return;
    let pool = c.st.filter(s => !offOf(c).includes(s.id) && (r.sex === 'A' || s.s === r.sex)); if (!pool.length) return toast('Niemand zur Auswahl');
    const done = r.done[c.id] = r.done[c.id] || [];
    if (r.norep) { let p2 = pool.filter(s => !done.includes(s.id)); if (!p2.length) { r.done[c.id] = []; toast('Alle waren schon dran: Liste neu gestartet'); p2 = pool; } pool = p2; }
    const pick = pool[Math.floor(Math.random() * pool.length)], names = c.st.filter(s => !offOf(c).includes(s.id)), nm = document.getElementById('rname'), win = document.getElementById('rwin'), btn = document.getElementById('rgo');
    r.spin = true; cpCtx(); win.classList.remove('won'); btn.disabled = true; btn.textContent = '…';
    const steps = 32 + Math.floor(Math.random() * 6); let i = 0, prev = '';
    (function step() {
      i++; const last = i >= steps; let s = last ? pick : names[Math.floor(Math.random() * names.length)]; if (!last && s.n === prev && names.length > 1) s = names[(names.indexOf(s) + 1) % names.length];
      prev = s.n; if (!document.getElementById('rname')) { r.spin = false; return; } nm.textContent = s.n;
      cpTone(500 + (i % 6) * 60, 0, 0.05, 'square', 0.18); try { navigator.vibrate && navigator.vibrate(8); } catch (e) { }
      if (last) { [523, 659, 784, 1047].forEach((f, k) => cpTone(f, 0.05 + k * 0.13, 0.3, 'triangle', 0.4)); win.classList.add('won'); btn.disabled = false; btn.textContent = 'NOCHMAL'; r.spin = false; (r.done[c.id] = r.done[c.id] || []).push(pick.id); try { navigator.vibrate && navigator.vibrate([80, 60, 160]); } catch (e) { } return; }
      setTimeout(step, 45 + Math.pow(i / steps, 3) * 520);
    })();
  },
  tpN: d => { const t = ui.tp; t.n = Math.max(2, Math.min(10, t.n + d)); render(); },
  tpMode: ({ v }) => { ui.tp.mode = v; render(); },
  tpBase: ({ v }) => { ui.tp.base = v; render(); },
  tpMake: () => { const c = curClass(), t = ui.tp; t.res = { cid: c.id, mode: t.mode, teams: makeTeams(c, t.n, t.mode, t.base) }; render(); },
  tpCopy: async () => { const r = ui.tp.res; const txt = r.teams.map((tm, i) => (r.mode === 'lg' ? 'Gruppe ' : 'Team ') + (i + 1) + ': ' + tm.map(x => x.s.n).join(', ')).join('\n'); try { await navigator.clipboard.writeText(txt); toast('Kopiert'); } catch (e) { toast('Kopieren nicht möglich'); } }
});

/* Easter Egg: Logo zwinkert (auf der Startseite, sonst führt es dorthin) */
document.addEventListener('click', e => {
  const im = e.target.closest && e.target.closest('img.mini'); if (!im || im.__w || im.closest('.lgo')) return;
  const r = im.getBoundingClientRect(), W = r.width, cx = .804 * W, cy = .455 * W, R = .108 * W;
  const o = document.createElement('div'); o.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${W}px;height:${W}px;pointer-events:none;z-index:60`;
  o.innerHTML = `<svg width="${W}" height="${W}" viewBox="0 0 ${W} ${W}"><circle cx="${cx}" cy="${cy}" r="${R}" fill="#14539a"/><path d="M${cx - .085 * W} ${cy + .02 * W} Q${cx} ${cy - .1 * W} ${cx + .085 * W} ${cy + .02 * W}" fill="none" stroke="#ffb066" stroke-width="${Math.max(2, .035 * W)}" stroke-linecap="round"/></svg>`;
  document.body.appendChild(o); im.__w = 1; setTimeout(() => { o.remove(); im.__w = 0; }, 1100);
});

/* ---------- Tool: Klickzähler ---------- */
const CNK = 'notenbox.cnt';
ui.cnt = (() => { try { return JSON.parse(localStorage.getItem(CNK)) || { n: 0, mute: false }; } catch (e) { return { n: 0, mute: false }; } })();
const cntSave = () => { try { localStorage.setItem(CNK, JSON.stringify(ui.cnt)); } catch (e) { } };
const cntDigits = n => String(Math.max(0, n)).padStart(3, '0').split('');
function Counter(c) {
  const d = cntDigits(ui.cnt.n);
  return `${topBar('Klickzähler', c.name, `c/${c.id}`)}<main class="cnt">
    <div class="flip" id="flip">${d.map(x => `<div class="fd"><span>${x}</span></div>`).join('')}</div>
    <button class="cnt-go" ${A('cntTap', 1)}>+1</button>
    <div class="row"><button class="btn sec" ${A('cntTap', -1)}>−1</button><button class="btn sec" ${A('cntReset')}>Auf 0 setzen</button></div>
    <label class="row chk"><input type="checkbox" id="cmute" ${ui.cnt.mute ? 'checked' : ''} data-a="cntMute"> Ton aus</label></main>`;
}
function cntClick() {
  if (ui.cnt.mute) return; const a = cpCtx(); if (!a) return;
  const len = Math.floor(a.sampleRate * 0.03), buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'bandpass'; f.frequency.value = 2200; g.gain.value = 1.2; s.buffer = buf; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  cpTone(220, 0.01, 0.06, 'square', 0.15);
  try { navigator.vibrate && navigator.vibrate(12); } catch (e) { }
}
Object.assign(actions, {
  cntTap: d => {
    const old = cntDigits(ui.cnt.n); ui.cnt.n = Math.max(0, ui.cnt.n + d); cntSave(); cntClick();
    const nw = cntDigits(ui.cnt.n), box = document.getElementById('flip'); if (!box) return;
    while (box.children.length < nw.length) { const e = document.createElement('div'); e.className = 'fd'; e.innerHTML = '<span>0</span>'; box.prepend(e); old.unshift('0'); }
    while (box.children.length > nw.length) box.firstChild.remove();
    nw.forEach((x, i) => { const cell = box.children[i], cur = cell.querySelector('span:not(.out)'); if (cur && cur.textContent === x) return;
      if (cur) { cur.className = 'out'; setTimeout(() => cur.remove(), 300); }
      const n = document.createElement('span'); n.textContent = x; n.className = 'in'; cell.appendChild(n); });
  },
  cntReset: () => { if (ui.cnt.n && !confirm('Zähler auf 0 setzen?')) return; ui.cnt.n = 0; cntSave(); render(); },
  cntMute: () => { ui.cnt.mute = document.getElementById('cmute').checked; cntSave(); }
});

/* Easter Egg: 5x Logo antippen = Konfetti */
let _lgT = [];
function confetti() {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:80'; cv.width = innerWidth; cv.height = innerHeight; document.body.appendChild(cv);
  const g = cv.getContext('2d'), cols = ['#ffb066', '#14539a', '#2f8a4d', '#d04555', '#f3c614', '#a24cb5', '#1f9a8c'];
  const P = Array.from({ length: 160 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .6, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, s: 6 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now();
  (function f(t) { g.clearRect(0, 0, cv.width, cv.height); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vx += Math.sin(p.r) * .05; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); g.restore(); });
    if (t - t0 < 4200) requestAnimationFrame(f); else cv.remove(); })(t0);
}
document.addEventListener('click', e => {
  if (!(e.target.closest && e.target.closest('img.mini'))) return;
  const n = Date.now(); _lgT = _lgT.filter(x => n - x < 3000); _lgT.push(n);
  if (_lgT.length >= 5) { _lgT = []; confetti(); }
});

/* ---- Sounds ---- */
const SND_SVG = { whip: '<svg viewBox="0 0 64 64" width="44" height="44"><rect x="6" y="40" width="9" height="20" rx="4" transform="rotate(35 10 50)" fill="#6b3f1d" stroke="#3e2410" stroke-width="1.5"/><path d="M8 44l9 9" stroke="#c8922a" stroke-width="2.5"/><path d="M17 42C28 28 40 40 46 24c3-8-3-14-10-12" fill="none" stroke="#3a2a1a" stroke-width="3.2" stroke-linecap="round"/><path d="M36 12l5-6M36 12l-6-3M36 12l7 1" stroke="#3a2a1a" stroke-width="2" stroke-linecap="round"/><path d="M50 8l4-4M54 16l6-1M52 24l6 3" stroke="#e8b630" stroke-width="2.5" stroke-linecap="round"/></svg>', cymbal: '<svg viewBox="0 0 64 64" width="44" height="44"><path d="M32 30v28M24 58h16" stroke="#555" stroke-width="3" stroke-linecap="round"/><ellipse cx="32" cy="22" rx="27" ry="7" transform="rotate(-12 32 22)" fill="#e8b630" stroke="#a97c10" stroke-width="2"/><ellipse cx="32" cy="22" rx="17" ry="3.5" transform="rotate(-12 32 22)" fill="none" stroke="#f6d86a" stroke-width="1.5"/><ellipse cx="32" cy="21.5" rx="5" ry="3" transform="rotate(-12 32 21.5)" fill="#c9951c" stroke="#a97c10" stroke-width="1.5"/><path d="M8 10l6 4M56 8l-6 4M32 2v6" stroke="#e8b630" stroke-width="2.5" stroke-linecap="round"/></svg>', buzzer: '<svg viewBox="0 0 64 64" width="44" height="44"><ellipse cx="32" cy="50" rx="27" ry="9" fill="#3a3a3a"/><rect x="5" y="40" width="54" height="10" fill="#4a4a4a"/><ellipse cx="32" cy="40" rx="27" ry="9" fill="#666"/><ellipse cx="32" cy="37" rx="19" ry="6" fill="#8a1616"/><path d="M13 37c0-16 38-16 38 0z" fill="#e53935"/><ellipse cx="32" cy="37" rx="19" ry="6" fill="#e53935"/><path d="M20 30c4-6 14-8 22-3" stroke="#ff9d97" stroke-width="3" fill="none" stroke-linecap="round"/></svg>', gong: '<svg viewBox="0 0 64 64" width="44" height="44"><path d="M5 60V6h54v54" stroke="#6b3f1d" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="2" y="3" width="60" height="6" rx="2" fill="#8a5428"/><path d="M26 9l-4 12M38 9l4 12" stroke="#444" stroke-width="1.8"/><circle cx="32" cy="36" r="19" fill="#c8922a" stroke="#8a5f12" stroke-width="2.5"/><circle cx="32" cy="36" r="14" fill="none" stroke="#e8bd5a" stroke-width="1.8"/><circle cx="32" cy="36" r="8" fill="#e0aa3c" stroke="#b07d1c" stroke-width="1.5"/><circle cx="32" cy="36" r="3" fill="#8a5f12"/></svg>' };
const SND = [['applaus', '👏', 'Applaus'], ['airhorn', '📣', 'Air Horn'], ['peitsche', 'whip', 'Peitsche'], ['tuerklingel', '🔔', 'Türklingel'], ['ziege', '🐐', 'Ziege'], ['hahn', '🐓', 'Hahn'], ['badumtss', 'cymbal', 'Ba-dum-tss'], ['trommelwirbel', '🥁', 'Trommelwirbel'], ['kassa', '💰', 'Kassa'], ['sadtrombone', '😢', 'Sad Trombone'], ['gong', 'gong', 'Gong'], ['buzzer', 'buzzer', 'Buzzer']];
const _sb = {}; let _sndNow = null;
async function sndBuf(a, k) {
  if (_sb[k]) return _sb[k];
  const ab = await (await fetch('sounds/' + k + '.mp3')).arrayBuffer();
  return _sb[k] = await new Promise((res, rej) => { const p = a.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
}
function Sounds(c) {
  return `${topBar('Sounds', c.name, `c/${c.id}`)}<main><div class="snd-grid">${SND.map(([k, e, l]) => `<button class="snd-b" id="sb-${k}" ${A('sndPlay', k)}><span class="snd-e">${SND_SVG[e] || e}</span><span class="snd-l">${l}</span></button>`).join('')}</div></main>`;
}
function sndMark(k) { document.querySelectorAll('.snd-b').forEach(b => b.classList.toggle('on', k && b.id === 'sb-' + k)); }
Object.assign(actions, {
  sndPlay: async k => {
    // Web Audio statt <audio>: nimmt keinen Audiofokus, laufende Musik anderer Apps läuft weiter und die Sounds mischen sich darüber
    const a = cpCtx(); if (!a) return toast('Ton nicht verfügbar');
    if (_sndNow) { try { _sndNow.stop(); } catch (e) { } _sndNow = null; }
    sndMark(k);
    try {
      const buf = await sndBuf(a, k), src = a.createBufferSource(); src.buffer = buf; src.connect(a.destination);
      if (_sndNow) { try { _sndNow.stop(); } catch (e) { } }
      _sndNow = src; src.onended = () => { if (_sndNow === src) { _sndNow = null; sndMark(null); } };
      src.start();
    } catch (e) { toast('Ton konnte nicht abgespielt werden'); sndMark(null); }
  },
  sndStop: () => { if (_sndNow) { try { _sndNow.stop(); } catch (e) { } _sndNow = null; } sndMark(null); }
});



/* ---- Klug und Fit: Eingabehilfe zum Abtippen (alphabetisch, je Messwert eine Liste) ---- */
const KFH = [['bmi_h', 'Größe (cm)'], ['bmi_w', 'Gewicht (kg)'], ['kf_20', '20-m-Sprint'], ['kf_sw', 'Standweitsprung'], ['kf_kz', 'Klimmzüge'], ['kf_bum', 'Bumerang-Lauf'], ['kf_lauf', '8-Min-Lauf']];
function kfhVal(c, s, k) {
  const sms = sem() ? [sem()] : [2, 1];
  for (const sm of sms) {
    const sp = S(c, sm);
    if (k === 'bmi_h' || k === 'bmi_w') { const o = sp.bmi[s.id] || {}, v = k === 'bmi_h' ? o.h : o.w; if (v != null && String(v).trim() !== '') return String(v); continue; }
    const d = discOf(k), b = rawBest(d, (sp.res[s.id] || {})[k]); if (b != null) return String(b);
  }
  return '';
}
function KfHelp(c) {
  const sts = c.st.slice().sort((a, b) => a.n.localeCompare(b.n, 'de')), mts = (c.mt || []).slice().sort((a, b) => a.n.localeCompare(b.n, 'de'));
  return `${topBar('Abtipphilfe Klug und Fit', c.name + (sem() ? ' · ' + sem() + '. Semester' : ' · Jahr (bester Wert)'), `c/${c.id}/sport`)}<main>
  <p class="muted small">Alphabetisch nach Nachname. Pro Messwert eine Liste.</p>
  <button class="btn" style="width:100%;margin-bottom:10px" ${A('kfhXlsx', c.id)}>Als Excel-Liste erstellen</button>
  ${KFH.map(([k, l]) => `<div class="card kfh"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${l}</h3></div>${sts.map(s => { const v = kfhVal(c, s, k); return `<div class="kfr"><span>${esc(s.n)}</span><b>${v ? esc(v) : '–'}</b></div>`; }).join('')}</div>${mts.length ? `<div class="card kfh"><h3 style="margin:0">${l} · Mittester:innen</h3>${mts.map(s => { const v = kfhVal(c, s, k); return `<div class="kfr"><span>${esc(s.n)} <small class="muted">${esc(s.k || '')}</small></span><b>${v ? esc(v) : '–'}</b></div>`; }).join('')}</div>` : ''}`).join('')}</main>`;
}
Object.assign(actions, {
  kfhXlsx: async cid => {
    const c = cls(cid); if (!c) return; const sts = c.st.slice().sort((a, b) => a.n.localeCompare(b.n, 'de'));
    try { await loadScript('exceljs.min.js'); } catch (e) { return toast('Excel-Baustein konnte nicht geladen werden'); }
    _pre = ''; const wb = new ExcelJS.Workbook(); wb.creator = 'Notenbox';
    mkSheet(wb, { name: 'Klug und Fit', title: `Klug und Fit · ${c.name}${sem() ? ' · ' + sem() + '. Semester' : ''}`, headers: ['Name', 'Geburtsdatum', ...KFH.map(x => x[1])], widths: [28, 14, ...KFH.map(() => 14)],
      rows: sts.map(s => [s.n, s.b ? fmtDate(s.b) : '', ...KFH.map(([k]) => { const v = kfhVal(c, s, k); const n = num(v); return n != null ? n : v; })]) });
    const mts = (c.mt || []).slice().sort((a, b) => a.n.localeCompare(b.n, 'de'));
    if (mts.length) mkSheet(wb, { name: 'Mittester', title: `Klug und Fit · Mittester:innen von ${c.name}`, headers: ['Name', 'Klasse', 'Geburtsdatum', ...KFH.map(x => x[1])], widths: [28, 10, 14, ...KFH.map(() => 14)],
      rows: mts.map(s => [s.n, s.k || '', s.b ? fmtDate(s.b) : '', ...KFH.map(([k]) => { const v = kfhVal(c, s, k); const n = num(v); return n != null ? n : v; })]) });
    await shareFile(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Klug und Fit ${c.name}.xlsx`);
  },
  kfhCopy: async ({ k, c: cid }) => {
    const c = cls(cid); if (!c) return; const sts = c.st.slice().sort((a, b) => a.n.localeCompare(b.n, 'de'));
    const txt = sts.map(s => kfhVal(c, s, k)).join('\n');
    try { await navigator.clipboard.writeText(txt); toast('Werte kopiert'); } catch (e) { toast('Kopieren nicht möglich'); }
  }
});

try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) { }

/* ---- Würfel & Münze ---- */
const COIN_K = '<svg viewBox="0 0 100 100"><defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4cf6a"/><stop offset="1" stop-color="#b57f1a"/></linearGradient></defs><circle cx="50" cy="50" r="45" fill="none" stroke="#9a6a14" stroke-width="2"/><circle cx="50" cy="50" r="42" fill="none" stroke="#c78d20" stroke-width=".8" stroke-dasharray="1.5 2.5"/><path d="M28 84 C32 78 35 72 35 66 C29 62 26 54 27 46 C26 34 33 22 46 19 C57 16.5 66 21 69 29 C70.5 33 70.5 37 71.5 40 C72.5 42 73 43.5 72.5 45 C74.5 48 77.5 51 78 53 C78.2 54.5 76.5 55 74.5 55.5 C74.2 57 74.8 58 74.2 59.2 C74.8 60 74.5 61 73.5 61.6 C74 62.6 73.8 63.6 72.6 64.3 C72.8 66 73.5 67.5 73 69 C72 72 68.5 74.5 64 75.5 C62.5 76.5 62 78 62.5 80 L72 84.5 L72 86 L28 86 Z" fill="url(#hg)" stroke="#7a500c" stroke-width="1.5" stroke-linejoin="round"/><path d="M47 20.5 C41 26 43 33 37 38 M54 19 C50 25 52 31 46 36 M61 20 C58 25 59 29 54 33 M35 28 C36 34 33 39 30 44" fill="none" stroke="#7a500c" stroke-width="1.1" stroke-linecap="round"/><path d="M62 41 Q66 39 69.500 41" fill="none" stroke="#7a500c" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="65.500" cy="44" rx="1.700" ry="1.200" fill="#5a3a08"/><path d="M38 52 C37 48 41 46 45 48 C47 50 46 54 43 54" fill="none" stroke="#7a500c" stroke-width="1.100" stroke-linecap="round"/><path d="M69 61.500 C71 62 72.500 61.800 73.500 61.600" fill="none" stroke="#7a500c" stroke-width="1" stroke-linecap="round"/></svg>', COIN_Z = '<svg viewBox="0 0 100 100"><defs><linearGradient id="zg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#9aa0aa"/></linearGradient></defs><circle cx="50" cy="50" r="45" fill="none" stroke="#6d717a" stroke-width="2"/><circle cx="50" cy="50" r="42" fill="none" stroke="#8a8f99" stroke-width=".8" stroke-dasharray="1.5 2.5"/><polygon points="22.0,47.0 23.3,50.2 26.8,50.5 24.1,52.7 24.9,56.0 22.0,54.2 19.1,56.0 19.9,52.7 17.2,50.5 20.7,50.2" fill="#8a8f99"/><polygon points="78.0,47.0 79.3,50.2 82.8,50.5 80.1,52.7 80.9,56.0 78.0,54.2 75.1,56.0 75.9,52.7 73.2,50.5 76.7,50.2" fill="#8a8f99"/><text x="52" y="69" text-anchor="middle" font-size="58" font-weight="900" font-family="Georgia,serif" fill="#4d5158" opacity=".55">1</text><text x="50" y="67" text-anchor="middle" font-size="58" font-weight="900" font-family="Georgia,serif" fill="url(#zg)" stroke="#5d616a" stroke-width="1.2" paint-order="stroke">1</text></svg>';
let dcNoise = null;
function dcSnd(kind) {
  const a = cpCtx(); if (!a) return; const T = a.currentTime;
  if (!dcNoise) { dcNoise = a.createBuffer(1, a.sampleRate * 0.1, a.sampleRate); const d = dcNoise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); }
  const click = (t, f, v) => { const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = dcNoise; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 1.2; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); s.connect(fl); fl.connect(g); g.connect(a.destination); s.start(t); s.stop(t + 0.09); };
  const ping = (t, f, v, d) => { [1, 2.76, 5.4].forEach((m, k) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(v / (k + 1), t); g.gain.exponentialRampToValueAtTime(0.0005, t + d / (k + 1)); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.05); }); };
  if (kind === 'dice') { for (let i = 0; i < 14; i++) click(T + i * 0.055 + Math.random() * 0.02, 900 + Math.random() * 2200, 0.7 * (1 - i / 22)); click(T + 0.85, 600, 0.9); click(T + 0.93, 1400, 0.6); }
  else { ping(T, 3100, 0.35, 0.5); [0.95, 1.12, 1.22, 1.28].forEach((d, k) => ping(T + d, 2600 + k * 140, 0.28 / (k + 1) + 0.05, 0.28)); }
}
function DiceCoin(c) {
  const r = ui.dc = ui.dc || { mode: 'stud', n: 1, sides: 6, cnt: { K: 0, Z: 0 }, last: null };
  const pips = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const face = v => r.sides === 6 && v ? `<div class="die">${Array.from({ length: 9 }, (_, i) => `<i class="${pips[v].includes(i) ? 'p' : ''}"></i>`).join('')}</div>` : `<div class="die dn">${v || '?'}</div>`;
  let main;
  if (r.mode === 'stud') main = RandBody(c);
  else if (r.mode === 'coin') main = `<div class="cwrap" id="cwrap" ${A('coinGo')}><div class="ci" id="coin" style="transform:rotateX(${r.ang || 0}deg)"><div class="cf cfk">${COIN_K}</div><div class="cf cfz">${COIN_Z}</div></div></div></div><p class="cres">${r.last === 'Z' ? 'Zahl' : r.last === 'K' ? 'Kopf' : 'Tippen oder werfen'}</p><button class="rbtn" ${A('coinGo')}>WERFEN</button>`;
  else main = `<div class="dice" id="dice">${(r.vals || Array(r.n).fill(0)).map(face).join('')}</div><button class="rbtn" ${A('diceGo')}>WÜRFELN</button>${r.vals && r.n > 1 ? `<p class="muted">Summe: <b>${r.vals.reduce((a, b) => a + b, 0)}</b></p>` : ''}${chips([[1, '1 Würfel'], [2, '2 Würfel'], [3, '3 Würfel'], [4, '4 Würfel']], r.n, 'dcN')}${chips([[6, 'W6'], [12, 'W12'], [20, 'W20']], r.sides, 'dcS')}`;
  return `${topBar('Zufallsgenerator', c.name, `c/${c.id}`)}<main style="align-items:center">${chips([['stud', 'Schüler:in'], ['coin', 'Münze'], ['dice', 'Würfel']], r.mode, 'dcMode')}${main}</main>`;
}
const dcBuzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) { } };
Object.assign(actions, {
  dcMode: ({ v }) => { ui.dc.mode = v; ui.dc.last = null; ui.dc.vals = null; render(); },
  dcN: ({ v }) => { ui.dc.n = +v; ui.dc.vals = null; render(); },
  dcS: ({ v }) => { ui.dc.sides = +v; ui.dc.vals = null; render(); },
  coinGo: () => {
    const r = ui.dc, el = document.getElementById('coin'), w = document.getElementById('cwrap'); if (!el || r.busy) return; r.busy = true; dcBuzz(30); dcSnd('coin');
    const res = Math.random() < .5 ? 'K' : 'Z', cur = r.ang || 0, tgt = Math.ceil(cur / 360) * 360 + 1800 + (res === 'Z' ? 180 : 0);
    const rs = document.querySelector('.cres'); if (rs) rs.textContent = '…';
    w.classList.remove('toss'); void w.offsetWidth; w.classList.add('toss'); el.style.transition = 'transform 1.2s cubic-bezier(.2,.6,.25,1)'; el.style.transform = `rotateX(${tgt}deg)`;
    setTimeout(() => { r.busy = false; r.ang = tgt; r.last = res; dcBuzz(60); render(); }, 1250);
  },
  diceGo: () => {
    const r = ui.dc, el = document.getElementById('dice'); if (!el || r.busy) return; r.busy = true; dcBuzz(40); dcSnd('dice');
    const roll = () => Array.from({ length: r.n }, () => 1 + Math.floor(Math.random() * r.sides)), fin = roll(); let k = 0;
    el.classList.add('shake');
    const iv = setInterval(() => { r.vals = roll(); el.innerHTML = r.vals.map(v => r.sides === 6 ? `<div class="die">${Array.from({ length: 9 }, (_, i) => `<i class="${({ 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] })[v].includes(i) ? 'p' : ''}"></i>`).join('')}</div>` : `<div class="die dn">${v}</div>`).join(''); if (++k > 9) { clearInterval(iv); r.vals = fin; r.busy = false; dcBuzz(60); render(); } }, 80);
  }
});

/* ---- Sitzplan (für die Fächer außer Sport) ---- */
function seatInit(c) {
  const s = c.seat = c.seat || { rows: 5, cols: 6, gap: 2, pl: [] };
  const n = s.rows * s.cols; s.pl = s.pl.slice(0, n); while (s.pl.length < n) s.pl.push(null);
  s.rm = (s.rm || []).slice(0, n); while (s.rm.length < n) s.rm.push(false); s.pl = s.pl.map((x, i) => s.rm[i] ? null : x);
  const ids = new Set(c.st.map(x => x.id)); s.pl = s.pl.map(x => ids.has(x) ? x : null);
  const seen = new Set(); s.pl = s.pl.map(x => { if (x && seen.has(x)) return null; if (x) seen.add(x); return x; });
  return s;
}
const seatNm = n => { const p = String(n).trim().split(/\s+/); return `${esc(p[0])}${p.length > 1 ? '<br>' + esc(p.slice(1).join(' ')) : ''}`; };
function seatGrid(c, s, sel) {
  const st = id => c.st.find(x => x.id === id);
  const cells = [];
  for (let r = s.rows - 1; r >= 0; r--) for (let k = 0; k < s.cols; k++) {
    const i = r * s.cols + k, id = s.pl[i], x = id && st(id), gap = s.gap && k > 0 && k % s.gap === 0;
    if (gap) cells.push('<div></div>');
    if (s.rm[i]) { cells.push(ui.seatEdit ? `<div class="seat rmv" ${A('seatTap', i)}>✕</div>` : '<div></div>'); continue; }
    cells.push(`<div class="seat ${x ? 'f' : ''} ${sel && sel.t === 's' && sel.i === i ? 'sel' : ''} ${x && x.s === 'W' ? 'w' : ''}" ${A('seatTap', i)}>${x ? seatNm(x.n) : ''}</div>`);
  }
  return `<div class="seatgrid" style="grid-template-columns:${Array.from({ length: s.cols }, (_, k) => (s.gap && k > 0 && k % s.gap === 0 ? '12px ' : '') + 'minmax(0,1fr)').join(' ')}">${cells.join('')}</div>`;
}
function Seat(c) {
  const s = seatInit(c), sel = ui.seatSel, placed = new Set(s.pl.filter(Boolean)), rest = c.st.filter(x => !placed.has(x.id)).sort((a, b) => a.n.localeCompare(b.n, 'de'));
  return `${topBar('Sitzplan', c.name, `c/${c.id}`)}<main>
    <div class="card seatset"><label>Reihen <input type="number" inputmode="numeric" min="1" max="12" data-seat="rows" value="${s.rows}"></label><label>Plätze je Reihe <input type="number" inputmode="numeric" min="1" max="12" data-seat="cols" value="${s.cols}"></label>
    <label>Gang nach jeder <select data-seat="gap">${[[0, 'kein Gang'], [2, '2. Spalte'], [3, '3. Spalte'], [4, '4. Spalte']].map(([v, l]) => `<option value="${v}" ${s.gap === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="row"><button class="btn" ${A('seatRand')}>Zufällig verteilen</button><button class="btn sec" ${A('seatAbc')}>Alphabetisch</button><button class="btn sec" ${A('seatClear')}>Leeren</button></div>
    <div class="row"><button class="btn sec" ${A('seatPrint')}>🖨 Drucken</button><button class="btn sec" ${A('seatShare')}>⬆ Teilen (PDF)</button></div>
    <button class="btn ${ui.seatEdit ? '' : 'sec'}" ${A('seatEditT')}>${ui.seatEdit ? '✓ Fertig mit Plätze bearbeiten' : 'Plätze entfernen / hinzufügen'}</button>
    ${ui.seatEdit ? '<p class="muted small">Platz antippen = entfernen (z. B. weil die Reihe kürzer ist). ✕ antippen = Platz wieder hinzufügen.</p>' : ''}
    ${seatGrid(c, s, sel)}
    <div class="board">Tafel / Lehrertisch</div>
    <p class="muted small">Die erste Reihe ist direkt beim Lehrertisch (unten), von dort wird auch beim alphabetischen Verteilen gesetzt. Platz antippen, dann einen zweiten Platz antippen: die beiden tauschen. Oder zuerst eine Person aus der Liste unten antippen und dann den Platz.</p>
    ${rest.length ? `<h3>Noch ohne Platz</h3><div class="seatrest">${rest.map(x => `<button class="chip ${sel && sel.t === 'p' && sel.id === x.id ? 'on' : ''}" ${A('seatPick', x.id)}>${esc(x.n)}</button>`).join('')}</div>` : ''}
</main>`;
}
function seatPdf(c) {
  const s = seatInit(c), st = id => c.st.find(x => x.id === id), W = 842, H = 595, M = 30, GP = 16, SP = 6;
  const ng = s.gap ? Math.floor((s.cols - 1) / s.gap) : 0, cw = (W - 2 * M - ng * GP - (s.cols - 1) * SP) / s.cols, base = 80, top = 62, ch = Math.min(86, (H - top - base - (s.rows - 1) * SP) / s.rows);
  const L1 = t => String(t).replace(/[^\x00-\xFF]/g, '?').replace(/[\\()]/g, m => '\\' + m);
  const tw = (t, sz) => t.length * sz * 0.52;
  let o = '';
  const txt = (t, x, y, sz, f) => { o += `BT /${f} ${sz.toFixed(1)} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${L1(t)}) Tj ET\n`; };
  const ctr = (t, cx, y, sz, f) => txt(t, cx - tw(t, sz) / 2, y, sz, f);
  ctr('Sitzplan ' + c.name, W / 2, H - 38, 20, 'F2');
  const bw = Math.min(360, W - 2 * M);
  o += `0.18 0.31 0.23 rg ${(W / 2 - bw / 2).toFixed(1)} 30 ${bw} 26 re f\n`; o += '1 1 1 rg\n'; ctr('Tafel / Lehrertisch', W / 2, 38, 12, 'F1'); o += '0 g\n';
  for (let r = 0; r < s.rows; r++) for (let k = 0; k < s.cols; k++) {
    const i = r * s.cols + k; if (s.rm[i]) continue;
    const gaps = s.gap ? Math.floor(k / s.gap) : 0, x = M + k * (cw + SP) + gaps * GP, y = base + r * (ch + SP), p = st(s.pl[i]);
    o += p ? (p.s === 'W' ? '0.98 0.9 0.95 rg ' : '0.89 0.94 0.99 rg ') : '1 1 1 rg '; o += '0.25 G 1 w ' + `${x.toFixed(1)} ${y.toFixed(1)} ${cw.toFixed(1)} ${ch.toFixed(1)} re B\n`; o += '0 g\n';
    if (p) {
      const t = String(p.n).trim().split(/\s+/), l1 = t[0], l2 = t.slice(1).join(' '), m = Math.max(l1.length, l2.length, 1), sz = Math.max(6, Math.min(15, (cw - 6) / (m * 0.52)));
      ctr(l1, x + cw / 2, y + ch / 2 + (l2 ? 3 : -sz / 3), sz, 'F2'); if (l2) ctr(l2, x + cw / 2, y + ch / 2 - sz - 1, sz, 'F1');
    }
  }
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`, `<< /Length ${o.length} >>\nstream\n${o}endstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  let pdf = '%PDF-1.4\n'; const off = [];
  objs.forEach((b, i) => { off.push(pdf.length); pdf += `${i + 1} 0 obj\n${b}\nendobj\n`; });
  const xr = pdf.length; pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
  const u = new Uint8Array(pdf.length); for (let i = 0; i < pdf.length; i++) u[i] = pdf.charCodeAt(i) & 255; return u;
}
Object.assign(actions, {
  seatEditT: () => { ui.seatEdit = !ui.seatEdit; ui.seatSel = null; render(); },
  seatTap: i => { const c = curClass(), s = seatInit(c), sel = ui.seatSel;
    if (ui.seatEdit) { s.rm[i] = !s.rm[i]; if (s.rm[i]) s.pl[i] = null; save(); render(); return; }
    if (sel && sel.t === 'p') { const o = s.pl.indexOf(sel.id); if (o >= 0) s.pl[o] = null; s.pl[i] = sel.id; ui.seatSel = null; }
    else if (sel && sel.t === 's') { if (sel.i !== i) { const t = s.pl[i]; s.pl[i] = s.pl[sel.i]; s.pl[sel.i] = t; } ui.seatSel = null; }
    else ui.seatSel = s.pl[i] ? { t: 's', i } : null;
    save(); render(); },
  seatPick: id => { ui.seatSel = ui.seatSel && ui.seatSel.id === id ? null : { t: 'p', id }; render(); },
  seatRand: () => { const c = curClass(), s = seatInit(c), slots = shuf(s.pl.map((_, i) => i).filter(i => !s.rm[i])), ids = shuf(c.st.map(x => x.id)); s.pl = s.pl.map(() => null); ids.slice(0, slots.length).forEach((id, k) => { s.pl[slots[k]] = id; }); ui.seatSel = null; save(); render(); },
  seatAbc: () => { const c = curClass(), s = seatInit(c), ids = c.st.slice().sort((a, b) => a.n.localeCompare(b.n, 'de')).map(x => x.id); let q = 0; s.pl = s.pl.map((_, i) => s.rm[i] ? null : (ids[q++] || null)); ui.seatSel = null; save(); render(); },
  seatClear: () => { const c = curClass(), s = seatInit(c); s.pl = s.pl.map(() => null); ui.seatSel = null; save(); render(); },
  seatShare: async () => { const c = curClass(); try { await shareFile(new Blob([seatPdf(c)], { type: 'application/pdf' }), `Sitzplan ${c.name}.pdf`); } catch (e) { toast('PDF konnte nicht erstellt werden'); } },
  seatPrint: () => { const c = curClass(), s = seatInit(c), st = id => c.st.find(x => x.id === id);
    let t = '<table style="width:100%;table-layout:fixed;border-collapse:separate;border-spacing:8px"><tr>'; t = `<h2 style="text-align:center;margin:0 0 6px">Sitzplan ${esc(c.name)}</h2>` + t.slice(t.indexOf('<table'));
    for (let r0 = 0; r0 < s.rows; r0++) { const r = s.rows - 1 - r0; if (r0) t += '<tr>'; for (let k = 0; k < s.cols; k++) { const x = st(s.pl[r * s.cols + k]), gap = s.gap && k > 0 && k % s.gap === 0; t += `<td style="${s.rm[r * s.cols + k] ? 'border:0;' : 'border:1.5px solid #333;'}border-radius:6px;height:${Math.max(44, Math.min(96, Math.floor(520 / s.rows)))}px;text-align:center;font-size:${s.cols > 8 ? 12 : 15}px;${gap ? 'border-left-width:1.5px;' : ''}">${x ? seatNm(x.n) : ''}</td>${s.gap && (k + 1) % s.gap === 0 && k + 1 < s.cols ? '<td style="width:20px"></td>' : ''}`; } t += '</tr>'; }
    t += '</table><div style="text-align:center;border:2px solid #333;padding:6px;margin:12px auto 0;width:40%">Tafel / Lehrertisch</div>'; wkPrint(t, true); }
});
document.addEventListener('change', e => {
  const el = e.target.closest && e.target.closest('[data-seat]'); if (!el) return; const c = curClass(); if (!c) return; const s = seatInit(c), k = el.dataset.seat, v = Math.max(k === 'gap' ? 0 : 1, Math.min(12, Math.round(+el.value) || 0));
  if (k === 'gap') s.gap = v; else {
    const old = { rows: s.rows, cols: s.cols, pl: s.pl.slice(), rm: s.rm.slice() }; s.rows = k === 'rows' ? v : s.rows; s.cols = k === 'cols' ? v : s.cols; s.pl = Array(s.rows * s.cols).fill(null); s.rm = Array(s.rows * s.cols).fill(false);
    for (let r = 0; r < Math.min(old.rows, s.rows); r++) for (let q = 0; q < Math.min(old.cols, s.cols); q++) { s.pl[r * s.cols + q] = old.pl[r * old.cols + q]; s.rm[r * s.cols + q] = old.rm[r * old.cols + q]; }
  }
  ui.seatSel = null; save(); render();
});

/* ---------- Shuttle Run (20-m-Pendellauf): Piepton + Werte gleichzeitig eingeben ---------- */
const SH_N = [7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 12, 12, 13, 13, 13, 14, 14, 15, 15, 16, 16];
const shSpeed = l => (l === 1 ? 8 : 8 + 0.5 * l), shInt = l => 72 / shSpeed(l), SH0 = 3.82;
const SH_INFO = ['Zwei Linien mit Hütchen im Abstand von 20 m markieren. Vor jeder Linie liegt eine 2 m breite Toleranzzone (am besten mit Bodenmarkierungen, das beugt Diskussionen vor).', 'Nach dem Start (Vorbereitungstöne, dann höherer Startton) läuft ihr in Intervallen. Bei jedem Signalton soll am anderen Ende der 20-m-Bahn die Linie erreicht sein. Die Geschwindigkeit steigt ständig.', 'Für den richtigen Rhythmus gibt zu Beginn jemand an der Seite das Tempo der ersten Bahnen vor (die Person muss es natürlich können). Nach dem Start bleibt genug Zeit, die Startpositionen einzunehmen.', 'Ist die Linie vor dem Signal erreicht, wartet man dort und läuft erst nach dem Ton weiter.', 'Ist man beim Signal noch nicht an der Linie, läuft man bis zur Linie weiter, wechselt erst dort die Richtung und muss auf der nächsten Bahn das Tempo erhöhen, um wieder pünktlich zu sein.', 'Ist man dreimal beim Signal nicht in der Toleranzzone, ist der Lauf beendet. Die Zonen dienen nur der Orientierung, die Linie muss immer berührt werden. Der Lauf endet auch, wenn man aufgibt.', 'Als Ergebnis zählen das erreichte Level und die Anzahl der gelaufenen Bahnen in diesem Level.'];
const SH_VO = { 4: [[2, 26.8], [4, 27.6], [6, 28.3], [9, 29.5]], 5: [[2, 30.2], [4, 31.0], [6, 31.8], [9, 32.9]], 6: [[2, 33.6], [4, 34.3], [6, 35.0], [8, 35.7], [10, 36.4]], 7: [[2, 37.1], [4, 37.8], [6, 38.5], [8, 39.2], [10, 39.9]], 8: [[2, 40.5], [4, 41.1], [6, 41.8], [8, 42.4], [11, 43.3]], 9: [[2, 43.9], [4, 44.5], [6, 45.2], [8, 45.8], [11, 46.8]], 10: [[2, 47.4], [4, 48.0], [6, 48.7], [8, 49.3], [11, 50.2]], 11: [[2, 50.8], [4, 51.4], [6, 51.9], [8, 52.5], [10, 53.1], [12, 53.7]], 12: [[2, 54.3], [4, 54.8], [6, 55.4], [8, 56.0], [10, 56.5], [12, 57.1]], 13: [[2, 57.6], [4, 58.2], [6, 58.7], [8, 59.3], [10, 59.8], [13, 60.6]], 14: [[2, 61.1], [4, 61.7], [6, 62.2], [8, 62.7], [10, 63.2], [13, 64.0]], 15: [[2, 64.6], [4, 65.1], [6, 65.6], [8, 66.2], [10, 66.7], [13, 67.5]], 16: [[2, 68.0], [4, 68.5], [6, 69.0], [8, 69.5], [10, 69.9], [12, 70.5], [14, 70.9]], 17: [[2, 71.4], [4, 71.9], [6, 72.4], [8, 72.9], [10, 73.4], [12, 73.9], [14, 74.4]] };
function shVo(l, s) {
  const t = SH_VO[l]; if (!t || s <= 0) return null; let v;
  const ex = t.find(r => r[0] === s); if (ex) return { v: ex[1], est: false };
  let lo = null, hi = null; t.forEach(r => { if (r[0] < s) lo = r; if (r[0] > s && !hi) hi = r; });
  if (lo && hi) v = lo[1] + (hi[1] - lo[1]) * (s - lo[0]) / (hi[0] - lo[0]);
  else { const f = t[0], z = t[t.length - 1], sl = (z[1] - f[1]) / (z[0] - f[0]); v = lo ? z[1] + sl * (s - z[0]) : f[1] + sl * (s - f[0]); }
  return { v: Math.round(v * 10) / 10, est: true };
}
const shVoTxt = (l, s) => { const r = shVo(l, s); return r ? String(r.v.toFixed(1)).replace('.', ',') : '–'; };
function ShuttleInfo(c) {
  let cum = 0; const rows = SH_N.map((n, i) => { const l = i + 1, sp = shSpeed(l), tt = 72 / sp; cum += n * 20; return `<tr><td>${l}</td><td>${n}</td><td>${tt.toFixed(2).replace('.', ',')}</td><td>${String(sp.toFixed(1)).replace('.', ',')}</td><td>${n * 20}</td><td>${cum}</td></tr>`; }).join('');
  return `${topBar('Shuttle Run: Erklärung', c.name, `c/${c.id}/shuttle`)}<main>
    <div class="card"><b>So läuft der Test</b><ol class="muted small" style="padding-left:18px">${SH_INFO.map(t => `<li>${t}</li>`).join('')}</ol></div>
    <div class="card"><b>Level, Bahnen, Geschwindigkeit</b>
      <div style="overflow-x:auto"><table class="shtab"><tr><th>Level</th><th>Bahnen</th><th>Zeit/Bahn (s)</th><th>km/h</th><th>Länge (m)</th><th>gesamt (m)</th></tr>${rows}</table></div></div>
    <div class="card"><b>Geschätzter VO2max</b>
      <p class="muted small">Der VO2max ist die maximale Sauerstoffaufnahme in Millilitern pro Kilogramm Körpergewicht und Minute (ml/kg/min). Er gilt als Maß für die Ausdauerleistungsfähigkeit: je höher, desto mehr Sauerstoff kann der Körper bei höchster Belastung verwerten.</p>
      <p class="muted small">Beim Shuttle Run wird er nicht gemessen, sondern aus Level und Bahnen mit einer Tabelle geschätzt (Auszug der Level 4 bis 17). Alle Werte sind Schätzwerte, Zwischenwerte rechnet die App linear aus. Es ist ein grober Richtwert, keine medizinische Messung.</p>
      <div style="overflow-x:auto"><table class="shtab"><tr><th>Level</th><th>Bahn → VO2max</th></tr>${Object.keys(SH_VO).map(l => `<tr><td>${l}</td><td style="text-align:left">${SH_VO[l].map(r => `${r[0]}: ${String(r[1].toFixed(1)).replace('.', ',')}`).join(' · ')}</td></tr>`).join('')}</table></div></div>
  </main>`;
}
let shTimer = null, shG = null, shWake = null;
function shBuild() { const sc = []; let t = SH0; SH_N.forEach((n, i) => { for (let s = 1; s <= n; s++) { t += shInt(i + 1); sc.push({ t, l: i + 1, s, end: s === n }); } }); return sc; }
function shTone(f, at, dur, vol) {
  const a = cpCtx(); if (!a || !shG) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.setValueAtTime(vol, at + dur - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(shG); o.start(at); o.stop(at + dur + 0.02);
}
const shLast = (sh, e) => { let r = { l: 1, s: 0 }; for (let i = 0; i < sh.sc.length && sh.sc[i].t <= e; i++) r = { l: sh.sc[i].l, s: sh.sc[i].s }; return r; };
const shEl = sh => sh.base == null ? 0 : Math.max(0, cpCtx().currentTime - sh.base);
function shTick() {
  const sh = ui.sh; if (!sh || sh.phase !== 'run') { clearInterval(shTimer); shTimer = null; return; }
  const a = cpCtx(), now = a.currentTime;
  while (sh.si < sh.sc.length && sh.base + sh.sc[sh.si].t < now + 1.5) { const b = sh.sc[sh.si], at = sh.base + b.t; if (at >= now - 0.05) { shTone(231.7, at, 0.68, 0.3); } sh.si++; }
  const e = shEl(sh), cur = shLast(sh, e), set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  if (sh.say) { while (sh.ai < sh.sc.length + 1) { const b = sh.ai === 0 ? { l: 1, s: 0, t: SH0 } : sh.sc[sh.ai - 1], tt = b.t + (sh.ai === 0 ? 1 : 0.8); if (e < tt) break; if (e < tt + 1.5) shSay(b.s ? `Level ${b.l}, Bahn ${b.s}` : 'Level 1', b.l >= 12); sh.ai++; } }
  if (e < SH0) { set('shL', 'Start in ' + Math.ceil(SH0 - e)); set('shN', ''); }
  else { const n = SH_N[cur.l - 1]; set('shL', cur.s === 0 ? 'Level 1 · Los!' : `Level ${cur.l} · Bahn ${cur.s}/${n}`); set('shN', `${shSpeed(cur.s === n && cur.l < 21 ? cur.l + 1 : cur.l).toFixed(1).replace('.', ',')} km/h`); }
  set('shT', cpFmt(Math.floor(Math.max(0, e - SH0))));
  if (sh.si >= sh.sc.length && e > sh.sc[sh.sc.length - 1].t + 2) shStop();
}
const shSay = (t, fast) => { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'de-AT'; u.rate = fast ? 1.25 : 1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { } };
function shStop() { const sh = ui.sh; if (!sh) return; const cur = shLast(sh, shEl(sh)); sh.fin = cur; sh.phase = 'done'; sh.order.forEach(id => { if (!sh.out[id]) sh.out[id] = { l: cur.l, s: cur.s }; }); clearInterval(shTimer); shTimer = null; try { shG && shG.disconnect(); } catch (e) { } shG = null; try { shWake && shWake.release(); } catch (e) { } try { speechSynthesis.cancel(); } catch (e) { } try { navigator.vibrate && navigator.vibrate([300, 100, 300]); } catch (e) { } if (/\/shuttle$/.test(location.hash)) render(); }
function Shuttle(c) {
  let sh = ui.sh; if (sh && sh.cid !== c.id) sh = null; const back = `c/${c.id}/sport`;
  if (!sh) sh = ui.shDraft = ui.shDraft && ui.shDraft.cid === c.id ? ui.shDraft : { cid: c.id, phase: 'pick', sel: [] };
  if (sh.phase === 'pick') { const mt = (c.mt || []).length; return `${topBar('Shuttle Run', c.name, back)}<main>
    <p class="muted small">20-m-Pendellauf, Level 1 mit 8,0 km/h, jedes Level +0,5 km/h (21 Level). Töne und Zeiten sind der Original-Aufnahme nachgebaut, der Ton wird in der App erzeugt. Ton am Handy einschalten.</p>
    <button class="btn" ${A('shStart')} ${sh.sel.length ? '' : 'disabled'}>Shuttle Run starten (${sh.sel.length})</button>
    <button class="btn sec" ${A('nav', `c/${c.id}/shinfo`)}>Erklärung, Level-Tabelle, VO2max</button>
    <p class="muted">Wer läuft mit?</p>
    <div class="row"><button class="btn sec" ${A('shAll', 1)}>Alle</button><button class="btn sec" ${A('shAll', 0)}>Keiner</button><button class="btn sec" ${A('shAll', 2)} ${mt ? '' : 'disabled'}>Mittester</button></div>
    <div class="card">${allSt(c).map(s => `<button class="arow ${sh.sel.includes(s.id) ? 'on' : ''}" ${A('shSel', s.id)}><span>${esc(s.n)}${befTag(c, s.id, discOf('la_shuttle'))}</span><b>${sh.sel.includes(s.id) ? '✓' : ''}</b></button>`).join('')}</div>
    <button class="btn sec" ${A('mtAdd')}>+ Mittester:in</button></main>`; }
  setTimeout(() => { if (ui.sh && ui.sh.phase === 'run' && !shTimer) { shTimer = setInterval(shTick, 100); } }, 0);
  const names = id => esc(stud(c, id).n), fm = o => `${o.l}/${o.s}`;
  if (sh.phase === 'ready') return `${topBar('Shuttle Run', c.name, back)}<main>
    <div class="cpT">Bereit</div><button class="btn" ${A('shGo')}>▶ Start</button><p class="muted small" style="text-align:center">${sh.order.length} Läufer:innen. Nach „Start“ kommen 3 Vorbereitungstöne, dann der Startton.</p>
    <div class="card"><b>Angaben zum Test</b><ul class="muted small" style="padding-left:18px">${SH_INFO.map(t => `<li>${t}</li>`).join('')}</ul>
    <button class="btn sec" ${A('shSay')}>${sh.say ? '✓' : '✗'} Ansage nach jedem Ton (Level, Bahn): ${sh.say ? 'an' : 'aus'}</button>
    <button class="btn sec" ${A('shRead')}>🔈 Erklärung vorlesen</button>
    <button class="btn sec" ${A('nav', `c/${c.id}/shinfo`)}>Level-Tabelle und VO2max</button></div>
    <div class="card">${sh.order.map(id => `<div class="cprow"><div class="cpb" style="opacity:.65"><span>${names(id)}</span></div></div>`).join('')}</div>
    <button class="btn sec" ${A('shBack')}>Zurück zur Auswahl</button></main>`;
  if (sh.phase === 'run') {
    const act = sh.order.filter(id => !sh.out[id]), outs = sh.order.filter(id => sh.out[id]);
    return `${topBar('Shuttle Run', c.name, back)}<main>
    <div class="cpT" id="shL" style="font-size:34px"> </div><div class="muted" id="shN" style="text-align:center"></div><div class="muted small" id="shT" style="text-align:center">0:00</div>
    <button class="btn" style="background:#c0392b" ${A('shEnd')}>■ Stopp</button>
    <p class="muted small" style="text-align:center">Tippe den Namen, wenn die Person ausscheidet. Gespeichert wird die zuletzt erreichte Bahn.</p>
    <div class="card">${act.map(id => `<div class="cprow"><button class="cpb" ${A('shOut', id)}><span>${names(id)}</span><b>raus</b></button></div>`).join('')}${outs.map(id => `<div class="cpd"><div class="cpn"><span>${names(id)}</span><b>${fm(sh.out[id])}</b></div><div class="cpq"><button class="cpm" ${A('shAdj', { s: id, d: -1 })}>−1 Bahn</button><button class="cpm" ${A('shAdj', { s: id, d: 1 })}>+1 Bahn</button><button class="cpm" ${A('shUndo', id)}>↩ Rennen</button></div></div>`).join('')}</div>
    <button class="btn danger" ${A('shCancel')}>Abbrechen (nichts speichern)</button></main>`;
  }
  return `${topBar('Shuttle Run', c.name, back)}<main>
    <p class="muted">Test beendet. Werte (Level/Bahn) prüfen, bei Bedarf mit −/+ korrigieren. Der VO2max (ml/kg/min) ist ein geschätzter Richtwert.</p>
    <div class="card">${sh.order.map(id => { const o = sh.out[id]; return `<div class="cpd"><div class="cpn"><span>${names(id)}</span><b>${fm(o)} · VO2max ${shVoTxt(o.l, o.s)}</b></div><div class="cpq"><button class="cpm" ${A('shAdj', { s: id, d: -1 })}>−1 Bahn</button><button class="cpm" ${A('shAdj', { s: id, d: 1 })}>+1 Bahn</button></div></div>`; }).join('')}</div>
    <button class="btn" ${A('shFin')}>Fertig: Werte übernehmen</button><button class="btn danger" ${A('shCancel')}>Abbrechen (nichts speichern)</button></main>`;
}
Object.assign(actions, {
  shOpen: () => nav(`c/${curClass().id}/shuttle`),
  shSel: id => { const c = curClass(); const d = ui.shDraft = ui.shDraft && ui.shDraft.cid === c.id ? ui.shDraft : { cid: c.id, phase: 'pick', sel: [] }; d.sel = d.sel.includes(id) ? d.sel.filter(x => x !== id) : [...d.sel, id]; render(); },
  shAll: v => { const c = curClass(); const d = ui.shDraft = ui.shDraft && ui.shDraft.cid === c.id ? ui.shDraft : { cid: c.id, phase: 'pick', sel: [] }; d.sel = v === 2 ? [...new Set(d.sel.concat((c.mt || []).map(s => s.id)))] : v ? c.st.map(s => s.id).concat(d.sel.filter(id => (c.mt || []).some(m => m.id === id))) : []; render(); },
  shStart: () => { const c = curClass(); if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.'); const d = ui.shDraft; if (!d || !d.sel.length) return; ui.sh = { cid: c.id, sm: sem() || 1, phase: 'ready', order: allSt(c).filter(s => d.sel.includes(s.id)).map(s => s.id), out: {}, sc: shBuild(), si: 0, ai: 0, say: true, base: null }; ui.shDraft = null; render(); },
  shBack: () => { const sh = ui.sh; ui.shDraft = { cid: sh.cid, phase: 'pick', sel: sh.order.slice() }; ui.sh = null; render(); },
  shSay: () => { ui.sh.say = !ui.sh.say; render(); },
  shRead: () => { try { if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; } shSay(SH_INFO.join(' ')); } catch (e) { toast('Sprachausgabe nicht verfügbar'); } },
  shGo: () => {
    const sh = ui.sh; if (!sh || sh.phase !== 'ready') return; const a = cpCtx(); if (!a) return toast('Ton nicht verfügbar');
    shG = a.createGain(); shG.gain.value = 1; shG.connect(a.destination); try { speechSynthesis.cancel(); } catch (e) { } sh.base = a.currentTime + 0.3; sh.si = 0; sh.ai = 0;
    [0, 1.28, 2.56].forEach(k => shTone(231.7, sh.base + k, 0.68, 0.3)); shTone(434.7, sh.base + SH0, 0.68, 0.3);
    sh.phase = 'run'; try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { shWake = w; }).catch(() => { }); } catch (e) { }
    render();
  },
  shOut: id => { const sh = ui.sh; if (!sh || sh.phase !== 'run') return; const cur = shLast(sh, shEl(sh)); sh.out[id] = { l: cur.l, s: cur.s }; try { navigator.vibrate && navigator.vibrate(30); } catch (e) { } render(); },
  shUndo: id => { const sh = ui.sh; if (sh && sh.phase === 'run') { delete sh.out[id]; render(); } },
  shEnd: () => { if (confirm('Test jetzt beenden? Wer noch läuft, bekommt die aktuelle Bahn.')) shStop(); },
  shAdj: ({ s, d }) => { const o = ui.sh.out[s]; let l = o.l, n = o.s + d; if (n < 0) { if (l > 1) { l--; n = SH_N[l - 1]; } else n = 0; } else if (n > SH_N[l - 1]) { if (l < 21) { l++; n = 1; } else n = SH_N[l - 1]; } ui.sh.out[s] = { l, s: n }; render(); },
  shCancel: () => { if (!confirm('Abbrechen? Es wird nichts gespeichert.')) return; ui.sh = null; ui.shDraft = null; clearInterval(shTimer); shTimer = null; try { shG && shG.disconnect(); } catch (e) { } shG = null; nav(`c/${curClass().id}/sport`); },
  shFin: () => {
    const sh = ui.sh, c = curClass(); if (!sh) return; if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.');
    const sp = S(c, sh.sm); let n = 0;
    sh.order.forEach(id => { const o = sh.out[id]; if (!o || o.s <= 0) return; attAdd(c, sh.sm, id, 'la_shuttle', `${o.l}/${o.s}`); n++; });
    ui.sh = null; ui.sport.cat = 'ko'; ui.sport.disc = 'la_shuttle'; save(); toast(n + ' Ergebnis' + (n === 1 ? '' : 'se') + ' übernommen'); nav(`c/${c.id}/sport`);
  }
});

/* ---------- Schulliste + Mittester:innen ---------- */

/* ---------- Dateien lesen: Excel, CSV, Word, PDF -> Tabellenzeilen ---------- */
async function unzipFile(buf, want) {
  const u = new Uint8Array(buf), dv = new DataView(buf); let e = u.length - 22; while (e > 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e <= 0) throw new Error('zip'); const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (name === want) {
      const lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true), st = off + 30 + lnl + lel, data = u.subarray(st, st + csz);
      if (meth === 0) return new TextDecoder().decode(data);
      return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
  }
  throw new Error('nofile');
}
async function docxRows(file) {
  const xml = await unzipFile(await file.arrayBuffer(), 'word/document.xml'), doc = new DOMParser().parseFromString(xml, 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', rows = [];
  const ptxt = p => { let s = ''; p.querySelectorAll('*').forEach(x => { if (x.namespaceURI !== W) return; if (x.localName === 't') s += x.textContent; else if (x.localName === 'tab') s += '\t'; else if (x.localName === 'br') s += ' '; }); return s; };
  const walk = el => [...el.children].forEach(ch => {
    if (ch.namespaceURI !== W) return;
    if (ch.localName === 'tbl') ch.querySelectorAll(':scope > tr').forEach(tr => rows.push([...tr.children].filter(c => c.localName === 'tc').map(tc => [...tc.querySelectorAll('p')].map(ptxt).join(' ').trim())));
    else if (ch.localName === 'p') { const t = ptxt(ch); if (t.trim()) rows.push(t.split('\t').map(x => x.trim())); }
    else if (ch.localName === 'sdt' || ch.localName === 'body' || ch.localName === 'sdtContent') walk(ch);
  });
  walk(doc.getElementsByTagName('w:body')[0] || doc.documentElement); return rows;
}
async function pdfRows(file) {
  await loadScript('pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, rows = [];
  for (let pn = 1; pn <= pdf.numPages; pn++) {
    const tc = await (await pdf.getPage(pn)).getTextContent(), its = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || 10 }));
    its.sort((p, q) => q.y - p.y || p.x - q.x); const lines = [];
    its.forEach(i => { const l = lines.find(L => Math.abs(L.y - i.y) < Math.max(2.5, i.h * 0.4)); if (l) l.a.push(i); else lines.push({ y: i.y, a: [i] }); });
    lines.sort((p, q) => q.y - p.y).forEach(L => {
      L.a.sort((p, q) => p.x - q.x); const cells = []; let cur = null;
      L.a.forEach(i => { const cw = i.w / Math.max(1, i.s.length); if (cur && i.x - (cur.x + cur.w) < Math.max(cw * 1.6, 3)) { cur.s += (i.x - (cur.x + cur.w) > cw * 0.3 ? ' ' : '') + i.s; cur.w = i.x + i.w - cur.x; } else { cur = { s: i.s, x: i.x, w: i.w }; cells.push(cur); } });
      rows.push(cells.map(c => c.s.trim()));
    });
  }
  return rows;
}
function csvRows(tx, sep) {
  const rows = []; let r = [], c = '', q = false; tx = tx.replace(/^\ufeff/, '');
  for (let i = 0; i < tx.length; i++) {
    const h = tx[i];
    if (q) { if (h === '"') { if (tx[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; }
    else if (h === '"' && !c.trim()) { q = true; c = ''; }
    else if (h === sep) { r.push(c); c = ''; }
    else if (h === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; }
    else c += h;
  }
  if (c || r.length) { r.push(c); rows.push(r); } return rows;
}
// Zusatzspalten (Kontaktdaten): Text wie in der Tabelle, Datum lesbar, bei Telefonnummern die in Excel verlorene 0 ergänzen
const PL_PAR = /mutter|vater|eltern|erzieh|vormund|notfall|kontakt|sorge/, PL_TEL = /tel|handy|mobil|phone|notfall|nummer (der|des) (mutter|vater)/i;
function plCell(lab, raw, tx) {
  if (raw == null || raw === '') return '';
  if (raw instanceof Date) return fmtDate(toISO(raw));
  if (typeof raw !== 'number') return String(raw).replace(/\s+/g, ' ').trim();
  const t = String(tx == null ? '' : tx).trim();
  if (/^\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}$/.test(t) && toISO(raw)) return fmtDate(toISO(raw));
  if (PL_TEL.test(lab) && /^\d+$/.test(String(raw)) && (!t || /^\d+$/.test(t) || /e\+/i.test(t))) { const s = String(raw); return /^4[39]\d{9,}$/.test(s) ? '+' + s : '0' + s; }
  return !t || /e\+/i.test(t) ? String(raw) : t;
}
async function readTable(file) {
  const nm = file.name.toLowerCase();
  if (/\.(csv|txt)$/.test(nm)) { const tx = await file.text(); const sep = tx.includes(';') ? ';' : tx.includes('\t') ? '\t' : ','; return csvRows(tx, sep); }
  if (/\.docx$/.test(nm)) return await docxRows(file);
  if (/\.pdf$/.test(nm)) { const r = await pdfRows(file); r.pdf = true; return r; }
  if (/\.doc$/.test(nm)) throw new Error('doc');
  await loadScript('xlsx.min.js'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  let best = [], bn = -1; wb.SheetNames.forEach(sn => { const r = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' }); if (r.length > bn) { bn = r.length; best = r; best.tx = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '' }); } });
  return best;
}
function plParse(rows) {
  const out = []; let hd = null, start = 0, first = [];
  const HX = /^(kl\b|kl\.|klasse|nachname|vorname|name|familienname|zuname|schüler|geb|geburt|geschlecht|sex|gender|m\/w|sv\b|svnr|sv-|sozialvers|tel|handy|mobil|e-?mail|adresse|anschrift|straße|strasse|plz|wohnort|ort$|mutter|vater|erziehungs|notfall)/;
  for (let ri = 0; ri < Math.min(8, rows.length); ri++) { const f = (rows[ri] || []).map(x => String(x == null ? '' : x).trim().toLowerCase()); if (f.filter(x => HX.test(x)).length >= 2 || (f.filter(Boolean).length === 1 && /^(name|namen|nachname|schüler(in)?(nen)?)$/.test(f.find(Boolean)))) { first = f; start = ri; break; } }
  if (first.length) {
    const fi = (...R) => { for (const re of R) { const i = first.findIndex(x => re.test(x) && !PL_PAR.test(x)); if (i >= 0) return i; } return -1; };
    hd = { k: fi(/^(klasse|kl\.?)$/, /^(klasse\b|kl\b|kl\.)/), nn: fi(/^(nachname|familienname|zuname)/), vn: fi(/^vorname/), n: fi(/^(name|schüler(:?in)?(nen)?|schülername)$/, /^name/, /^schüler(?!.*(nummer|nr|kennzahl|id\b))/), s: fi(/^(geschlecht|sex|gender|m\/w)/), b: fi(/^(geburtsdatum|geburtstag|geb\.?-?\s?(dat|am)|geb\.?$)/, /^(geb|geburt)(?!.*(ort|land|name|staat))/) };
    const used = Object.values(hd), lb = {};
    hd.x = (rows[start] || []).map((t, i) => [String(t == null ? '' : t).replace(/\s+/g, ' ').trim(), i]).filter(([t, i]) => t && !used.includes(i)).map(([t, i]) => { lb[t] = (lb[t] || 0) + 1; return [lb[t] > 1 ? t + ' ' + lb[t] : t, i]; });
    hd.len = (rows[start] || []).length; start += 1;
  }
  const HXr = /^(kl\b|kl\.|klasse|nachname|vorname|familienname|zuname|geschlecht|geburt|geb\b|geb\.)/i;
  rows.slice(start).forEach((r0, ri) => {
    const src = r0;
    if (r0 && r0.filter(x => HXr.test(String(x == null ? '' : x).trim())).length >= 2) return;
    if (r0 && r0.filter(x => String(x == null ? '' : x).trim()).length === 1 && !hd) { const t = String(r0.find(x => String(x == null ? '' : x).trim())).trim(); const sp = t.split(/\s{2,}|\t|;/).filter(Boolean); r0 = sp.length > 1 ? sp : t.split(/\s+/); }
    const rr = (r0 || []).map(x => (x == null ? '' : x)), r = rr.map(x => (x instanceof Date ? toISO(x) : String(x).trim())); if (!r.some(Boolean)) return;
    let k = '', s = 'M', b = '', name = '';
    if (hd) {
      k = hd.k >= 0 ? r[hd.k] : ''; b = hd.b >= 0 && rr[hd.b] !== '' ? toISO(rr[hd.b]) : ''; if (hd.s >= 0 && r[hd.s]) s = /^(w|weiblich|g)$/i.test(r[hd.s]) ? 'W' : 'M';
      name = hd.nn >= 0 ? [r[hd.nn], hd.vn >= 0 ? r[hd.vn] : ''].filter(Boolean).join(' ') : (hd.n >= 0 ? r[hd.n] : '');
    } else {
      const nm = []; r.forEach(x => { if (!x) return; if (/^(m|w|männlich|weiblich|b|g)$/i.test(x)) s = /^(w|weiblich|g)$/i.test(x) ? 'W' : 'M'; else if (toISO(x) && !/^\d{1,4}$/.test(x) || /^\d{5}$/.test(x)) b = toISO(x); else if (/^\d{1,2}\s?[A-Za-z]{1,3}$/.test(x)) k = x; else if (/^[\d.,]+$/.test(x)) { } else nm.push(x); });
      name = nm.slice(0, 2).join(' ');
    }
    name = name.replace(/\s+/g, ' ').trim(); if (!name) return; k = String(k || '').replace(/\s+/g, '').toUpperCase();
    const o = { id: uid(), n: name, s, b, k };
    // PDF ohne feste Spalten: bei Lücken wäre die Zuordnung falsch, darum dort nichts übernehmen
    if (hd && hd.x.length) { if (rows.pdf && src.length !== hd.len) out.skip = (out.skip || 0) + 1; else { const tx = (rows.tx && rows.tx[start + ri]) || [], x = hd.x.map(([l, i]) => [l, plCell(l, src[i], tx[i])]).filter(y => y[1]); if (x.length) o.x = x; } }
    out.push(o);
  });
  return out;
}
// Kontaktdaten (Feld x) der gleichen Person zuordnen: Name in beliebiger Reihenfolge, dazu Geburtsdatum oder Klasse, wenn vorhanden
const plKey = n => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[\s,]+/).filter(Boolean).sort().join(' ');
function plMerge(list, from, over) {
  const m = new Map(), done = new Set(); let miss = 0; list.forEach(p => { const k = plKey(p.n); m.has(k) ? m.get(k).push(p) : m.set(k, [p]); });
  from.forEach(f => {
    if (!f.x || !f.x.length) return;
    let c = (m.get(plKey(f.n)) || []).filter(p => !(f.b && p.b && f.b !== p.b));
    if (c.length > 1 && f.k) c = c.filter(p => p.k === f.k);
    if (c.length !== 1) { miss++; return; }
    const p = c[0], x = (p.x || []).slice(); f.x.forEach(([l, v]) => { const i = x.findIndex(y => y[0] === l); if (i < 0) x.push([l, v]); else if (over) x[i] = [l, v]; }); p.x = x; done.add(p);
  });
  return { n: done.size, miss };
}
// Sicherung: ohne Kontaktdaten, weil die Datei das Handy verlässt
const dbOut = () => JSON.stringify(db.pool && db.pool.list ? { ...db, pool: { ...db.pool, list: db.pool.list.map(({ x, ...p }) => p) } } : db);
const plLink = (l, v) => {
  const e = esc(v);
  if (/^\S+@\S+\.\S+$/.test(v)) return `<a href="mailto:${e}">${e}</a>`;
  if (PL_TEL.test(l)) return e.replace(/\+?\d[\d \/()\-]{5,}\d/g, t => `<a href="tel:${t.replace(/[^\d+]/g, '')}">${t}</a>`);
  return e;
};
Object.assign(actions, {
  plOpen: () => { ui.pool = ui.pool || { sort: 'k', q: '', geb: '', k: '', sel: [], target: null }; ui.pool.target = null; ui.pool.sel = []; ui.pool.col = {}; ui.pool.mg = false; nav('pool'); },
  plFromForm: () => { ui.pool = ui.pool || { sort: 'k', q: '', geb: '', k: '', sel: [], target: null }; ui.pool.target = { t: 'form' }; ui.pool.sel = []; ui.pool.col = {}; ui.pool.mg = false; nav('pool'); },
  mtAdd: () => { const c = curClass(); if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.'); ui.pool = ui.pool || { sort: 'k', q: '', geb: '', k: '', sel: [], target: null }; ui.pool.target = { t: 'mt', cid: c.id }; ui.pool.sel = []; ui.pool.col = {}; ui.pool.mg = false; ui.pool.sort = 'k'; ui.pool.q = ''; ui.pool.geb = ''; ui.pool.k = ''; nav('pool'); },
  plSort: ({ v }) => { ui.pool.sort = v; render(); },
  plMg: () => { ui.pool.mg = !ui.pool.mg; const sc = window.scrollY; render(); window.scrollTo(0, sc); },
  plPick: () => { ui.pool.add = false; document.getElementById('pfile').click(); },
  plPickX: () => { ui.pool.add = true; document.getElementById('pfile').click(); },
  plClear: () => { if (!confirm('Schulliste löschen? Auch die Kontaktdaten werden gelöscht. Klassen und Mittester:innen bleiben unverändert.')) return; db.pool = { list: [], at: todayStr() }; save(); render(); },
  plCol: k => { const P = ui.pool; P.col = P.col || {}; P.col[k] = P.col[k] === false ? true : false; const sc = window.scrollY; render(); window.scrollTo(0, sc); },
  plJump: i => plGo(i),
  plTap: id => {
    const P = ui.pool;
    if (P.target) { P.sel = P.sel.includes(id) ? P.sel.filter(x => x !== id) : [...P.sel, id]; const sc = window.scrollY; render(); window.scrollTo(0, sc); return; }
    const p = db.pool.list.find(x => x.id === id); if (!p) return;
    const t = todayStr(), age = p.b ? +t.slice(0, 4) - +p.b.slice(0, 4) - (p.b.slice(5) > t.slice(5) ? 1 : 0) : null;
    const L = [['Klasse', esc(p.k || '–')], ['Geburtsdatum', p.b ? `${fmtDate(p.b)} (${age} J.)` : '–'], ...(p.x || []).map(([l, v]) => [l, plLink(l, v)])];
    overlay(`<h2>${esc(p.n)}</h2><div class="plx">${L.map(([l, v]) => `<div><small>${esc(l)}</small><span>${v}</span></div>`).join('')}</div>${p.x && p.x.length ? '' : '<p class="muted small">Noch keine Kontaktdaten. Du kannst sie unter „Liste verwalten“ mit „Kontaktdaten ergänzen“ einlesen.</p>'}<button class="btn sec" data-k="x">Schließen</button>`, (e, o) => { if (e.target.closest('[data-k="x"]')) o.remove(); });
  },
  plApply: () => {
    const P = ui.pool, tg = P.target, l = db.pool.list.filter(x => P.sel.includes(x.id)); let n = 0;
    if (tg.t === 'form') { l.forEach(p => { if (!ui.form.st.some(x => x.n === p.n && (x.b || '') === (p.b || ''))) { ui.form.st.push({ id: uid(), n: p.n, s: p.s, b: p.b || '' }); n++; } }); ui.form.st.sort(cmpSt); }
    else { n = plAdd(cls(tg.cid), l, 'mt'); save(); }
    P.target = null; P.sel = []; toast(n + ' übernommen'); goUp();
  },
  mtDel: id => { const c = curClass(), s = (c.mt || []).find(x => x.id === id); if (!s || !confirm(`${s.n} als Mittester:in entfernen? Die Ergebnisse dieser Person werden ebenfalls gelöscht.`)) return; c.mt = c.mt.filter(x => x.id !== id); [1, 2].forEach(m => { const sp = S(c, m); ['res', 'rate', 'bmi', 'tur', 'sw'].forEach(k => { if (sp[k]) delete sp[k][id]; }); }); save(); render(); }
});
function plAdd(c, list, t) {
  let n = 0; if (!c) return 0; c.mt = c.mt || [];
  list.forEach(p => {
    if (allSt(c).some(x => x.n === p.n && (x.b || '') === (p.b || ''))) return;
    if (t === 'mt') c.mt.push({ id: uid(), n: p.n, s: p.s, b: p.b || '', k: p.k || 'extern' }); else c.st.push({ id: uid(), n: p.n, s: p.s, b: p.b || '' });
    n++;
  }); return n;
}
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'pfile' && t.files[0]) {
    const file = t.files[0]; let rows;
    try {
      toast('Datei wird gelesen …'); rows = await readTable(file);
      const l = plParse(rows), sk = l.skip ? ` Bei ${l.skip} Personen waren die Spalten im PDF nicht eindeutig, bitte Excel verwenden.` : '';
      if (!l.length) { toast('Keine Personen gefunden'); }
      else if (ui.pool.add) {
        if (!l.some(p => p.x)) toast('Keine Kontaktdaten gefunden. Die erste Zeile muss die Spaltennamen enthalten.' + sk);
        else { const r = plMerge(db.pool.list, l, true); save(); render(); toast(`Kontaktdaten bei ${r.n} Personen ergänzt` + (r.miss ? `, ${r.miss} nicht eindeutig in der Schulliste gefunden` : '') + '.' + sk); }
      }
      else if (!(db.pool && db.pool.list.length) || confirm(`${l.length} Personen einlesen? Die bisherige Schulliste (${db.pool.list.length}) wird ersetzt.`)) { if (db.pool) plMerge(l, db.pool.list); db.pool = { list: l, at: todayStr() }; save(); const nb = l.filter(x => x.b).length; toast(l.length + ' Personen eingelesen, ' + nb + ' mit Geburtsdatum' + (l.some(x => x.x) ? ', ' + l.filter(x => x.x).length + ' mit Kontaktdaten' : '') + '.' + sk); render(); }
    } catch (x) { toast(x && x.message === 'doc' ? 'Alte .doc-Dateien gehen nicht: bitte in Word als .docx oder PDF speichern' : 'Datei konnte nicht gelesen werden'); }
    t.value = '';
  } else if (t.id === 'plk') { ui.pool.k = t.value; render(); }
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id !== 'plq' && t.id !== 'plgeb') return;
  ui.pool[t.id === 'plq' ? 'q' : 'geb'] = t.value; const b = document.getElementById('plbody'); if (b) b.innerHTML = plBody();
});

/* ---------- 100 m Freistil: Stoppuhr mit Bahnen ---------- */
let s1Int = null;
const s1Fmt = ms => { const q = Math.max(0, Math.round(ms / 100)), t = q % 10, s = Math.floor(q / 10); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '.' + t; };
const s1Parse = str => { str = String(str || '').trim().replace(',', '.'); let m; if ((m = str.match(/^(\d+):(\d{1,2})(?:\.(\d)\d*)?$/))) return (+m[1] * 60 + +m[2]) * 1000 + (m[3] ? +m[3] * 100 : 0); if ((m = str.match(/^(\d+)(?:\.(\d)\d*)?$/))) return +m[1] * 1000 + (m[2] ? +m[2] * 100 : 0); return null; };
const s1Save = () => { try { if (ui.s1) localStorage.setItem('notenbox.s1', JSON.stringify(ui.s1)); else localStorage.removeItem('notenbox.s1'); } catch (e) { } };
const s1Lng = L => { const k = Math.floor(100 / L), r = Math.round((100 - k * L) * 10) / 10; return `100 m = ${k} Längen à ${L} m${r ? ' + ' + r + ' m' : ''}`; };
const s1Cnt = (s1, n) => Object.keys(s1.lane).filter(id => s1.lane[id] === n && s1.order.includes(id)).length;
function s1Tick() { const s1 = ui.s1; if (!s1 || s1.phase !== 'run') { clearInterval(s1Int); s1Int = null; return; } const e = document.getElementById('s1T'); if (e) e.textContent = s1Fmt(Date.now() - s1.t0); }
function Swim100(c) {
  const back = `c/${c.id}/sport`;
  if (!ui.s1) { try { const j = JSON.parse(localStorage.getItem('notenbox.s1') || 'null'); if (j && j.cid === c.id && !isLocked(c)) ui.s1 = j; } catch (e) { } }
  let s1 = ui.s1; if (s1 && s1.cid !== c.id) s1 = null;
  const T = '100 m Freistil';
  if (!s1) {
    const d = ui.s1Draft = ui.s1Draft && ui.s1Draft.cid === c.id ? ui.s1Draft : { cid: c.id, sel: [] }; const mt = (c.mt || []).length;
    return `${topBar(T, c.name, back)}<main>
    <p class="muted small">Stoppuhr mit Bahnzuweisung (max. 2 pro Bahn). Wer anschlägt, wird angetippt und rutscht mit der Zeit nach unten.</p>
    <button class="btn" ${A('s1Next')} ${d.sel.length ? '' : 'disabled'}>Weiter: Bahnen zuweisen (${d.sel.length})</button>
    <p class="muted">Wer schwimmt mit?</p>
    <div class="row"><button class="btn sec" ${A('s1All', 1)}>Alle</button><button class="btn sec" ${A('s1All', 0)}>Keiner</button><button class="btn sec" ${A('s1All', 2)} ${mt ? '' : 'disabled'}>Mittester</button></div>
    <div class="card">${allSt(c).map(s => `<button class="arow ${d.sel.includes(s.id) ? 'on' : ''}" ${A('s1Sel', s.id)}><span>${esc(s.n)}${befTag(c, s.id, discOf('sw_100'))}</span><b>${d.sel.includes(s.id) ? '✓' : ''}</b></button>`).join('')}</div>
    <button class="btn sec" ${A('mtAdd')}>+ Mittester:in</button></main>`;
  }
  const nm = id => esc(stud(c, id).n), lb = id => `Bahn ${s1.lane[id]}`;
  if (s1.phase === 'lanes') {
    const un = s1.order.filter(id => !s1.lane[id]);
    return `${topBar(T, c.name, back)}<main>
    <button class="btn" ${A('s1Go')} ${un.length ? 'disabled' : ''}>▶ Start (${s1.order.length} Schwimmer:innen)</button>
    <p class="muted small">${un.length ? un.length + ' ohne Bahn. ' : 'Alle haben eine Bahn. '}Max. 2 pro Bahn. Tippe eine zugewiesene Person an, um sie wieder zu lösen.</p>
    <div class="card"><b>Becken</b><p class="muted small" style="margin:6px 0 4px">Anzahl Bahnen</p><div class="row" style="flex-wrap:wrap">${[1, 2, 3, 4, 5, 6].map(n => `<button class="chip ${s1.nl === n ? 'on' : ''}" ${A('s1Nl', n)}>${n}</button>`).join('')}</div>
    <p class="muted small" style="margin:10px 0 4px">Länge einer Bahn</p><div class="row" style="flex-wrap:wrap">${[20, 25, 33, 50].map(n => `<button class="chip ${s1.len === n ? 'on' : ''}" ${A('s1Len', n)}>${n} m</button>`).join('')}<button class="chip ${[20, 25, 33, 50].includes(s1.len) ? '' : 'on'}" ${A('s1Len', 0)}>${[20, 25, 33, 50].includes(s1.len) ? 'individuell' : s1.len + ' m (ändern)'}</button></div>
    <p class="muted small" style="margin-top:8px">${s1Lng(s1.len)}</p></div>
    <button class="btn sec" ${A('s1Auto')}>Automatisch auf die Bahnen verteilen</button>
    ${Array.from({ length: s1.nl }, (_, i) => i + 1).map(n => `<div class="card"><b>Bahn ${n}</b> <span class="muted small">(${s1Cnt(s1, n)}/2)</span>${s1.order.filter(id => s1.lane[id] === n).map(id => `<button class="arow on" ${A('s1Unl', id)}><span>${nm(id)}</span><b>✕</b></button>`).join('')}</div>`).join('')}
    ${un.length ? `<h3>Noch ohne Bahn</h3><div class="card">${un.map(id => `<div class="cpd"><div class="cpn"><span>${nm(id)}</span></div><div class="cpq">${Array.from({ length: s1.nl }, (_, i) => i + 1).map(n => `<button class="cpm" ${A('s1Lane', { s: id, n })} ${s1Cnt(s1, n) >= 2 ? 'disabled style="opacity:.35"' : ''}>${n}</button>`).join('')}</div></div>`).join('')}</div>` : ''}
    <button class="btn sec" ${A('s1Back')}>Zurück zur Auswahl</button></main>`;
  }
  const ord = (a, b) => s1.lane[a] - s1.lane[b] || stud(c, a).n.localeCompare(stud(c, b).n, 'de');
  const run = s1.phase === 'run', act = s1.order.filter(id => s1.fin[id] == null).sort(ord), dn = s1.order.filter(id => s1.fin[id] != null).sort((a, b) => s1.fin[a] - s1.fin[b]);
  setTimeout(() => { if (ui.s1 && ui.s1.phase === 'run' && !s1Int) { s1Int = setInterval(s1Tick, 100); } s1Tick(); }, 0);
  const fr = id => `<div class="cpd"><div class="cpn"><span>${nm(id)}</span><b>${s1.fin[id] != null ? s1Fmt(s1.fin[id]) : '–'}</b></div><div class="cpq"><button class="cpm" ${A('s1Edit', id)}>✎ Zeit ändern</button>${run && s1.fin[id] != null ? `<button class="cpm" ${A('s1Re', id)}>↩ Rennen</button>` : ''}</div></div>`;
  return `${topBar(T, c.name, back)}<main>
    <p class="muted small" style="text-align:center;margin:0">${s1.nl} ${s1.nl === 1 ? 'Bahn' : 'Bahnen'} · ${s1Lng(s1.len)}</p><div class="cpT" id="s1T">${s1Fmt(run ? Date.now() - s1.t0 : s1.stop)}</div>
    ${run ? `<button class="btn" style="background:#c0392b" ${A('s1End')}>■ Stopp</button><p class="muted small" style="text-align:center">Tippe den Namen, sobald die Person anschlägt.</p>`
      : `<p class="muted">Rennen beendet. Zeiten prüfen, bei Bedarf ändern.</p><button class="btn" ${A('s1Fin')}>Fertig: Zeiten übernehmen</button><button class="btn sec" ${A('s1Resume')}>↩ Rennen</button>`}
    ${[...new Set(s1.order.map(id => s1.lane[id]))].sort((x, y) => x - y).map(n => { const ids = s1.order.filter(id => s1.lane[id] === n), rn = ids.filter(id => s1.fin[id] == null).sort(ord), fn = ids.filter(id => s1.fin[id] != null).sort((x, y) => s1.fin[x] - s1.fin[y]); return `<div class="card s1l"><div class="s1h"><b>Bahn ${n}</b><span>${fn.length}/${ids.length} im Ziel</span></div>${rn.map(id => run ? `<div class="cprow"><button class="cpb" ${A('s1Hit', id)}><span>${nm(id)}</span><b>Ziel</b></button></div>` : fr(id)).join('')}${fn.map(fr).join('')}</div>`; }).join('')}
    <button class="btn danger" ${A('s1Cancel')}>Abbrechen (nichts speichern)</button></main>`;
}
Object.assign(actions, {
  s1Open: () => nav(`c/${curClass().id}/swim100`),
  s1Sel: id => { const c = curClass(); const d = ui.s1Draft = ui.s1Draft && ui.s1Draft.cid === c.id ? ui.s1Draft : { cid: c.id, sel: [] }; d.sel = d.sel.includes(id) ? d.sel.filter(x => x !== id) : [...d.sel, id]; render(); },
  s1All: v => { const c = curClass(); const d = ui.s1Draft = ui.s1Draft && ui.s1Draft.cid === c.id ? ui.s1Draft : { cid: c.id, sel: [] }; const mt = (c.mt || []).map(s => s.id); d.sel = v === 2 ? [...new Set(d.sel.concat(mt))] : v ? c.st.map(s => s.id).concat(d.sel.filter(id => mt.includes(id))) : []; render(); },
  s1Next: () => { const c = curClass(); if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.'); const d = ui.s1Draft; if (!d || !d.sel.length) return; ui.s1 = { cid: c.id, sm: sem() || 1, phase: 'lanes', order: allSt(c).filter(s => d.sel.includes(s.id)).map(s => s.id), lane: {}, fin: {}, t0: 0, stop: 0, nl: (db.cfg.s1 || {}).nl || 6, len: (db.cfg.s1 || {}).len || 25 }; ui.s1Draft = null; s1Save(); render(); },
  s1Back: () => { const s = ui.s1; ui.s1Draft = { cid: s.cid, sel: s.order.slice() }; ui.s1 = null; s1Save(); render(); },
  s1Lane: ({ s, n }) => { const s1 = ui.s1; if (!s1 || s1Cnt(s1, n) >= 2) return; s1.lane[s] = n; s1Save(); render(); },
  s1Nl: n => { const s1 = ui.s1; if (!s1) return; s1.nl = n; s1.order.forEach(id => { if (s1.lane[id] > n) delete s1.lane[id]; }); for (let k = 1; k <= n; k++) { const on = s1.order.filter(id => s1.lane[id] === k); on.slice(2).forEach(id => delete s1.lane[id]); } db.cfg.s1 = Object.assign(db.cfg.s1 || {}, { nl: n }); save(); s1Save(); render(); },
  s1Len: n => { const s1 = ui.s1; if (!s1) return; if (!n) { const v = parseFloat(String(prompt('Länge einer Bahn in Metern', [20, 25, 33, 50].includes(s1.len) ? '' : s1.len) || '').replace(',', '.')); if (!(v > 0 && v <= 200)) return; n = v; } s1.len = n; db.cfg.s1 = Object.assign(db.cfg.s1 || {}, { len: n }); save(); s1Save(); render(); },
  s1Unl: id => { const s1 = ui.s1; if (!s1) return; delete s1.lane[id]; s1Save(); render(); },
  s1Auto: () => { const s1 = ui.s1; if (!s1) return; s1.lane = {}; const cap = s1.nl * 2; s1.order.slice(0, cap).forEach((id, i) => { s1.lane[id] = (i % s1.nl) + 1; }); if (s1.order.length > cap) toast('Nur ' + cap + ' Plätze: ' + (s1.order.length - cap) + ' ohne Bahn.'); s1Save(); render(); },
  s1Go: () => { const s1 = ui.s1; if (!s1 || s1.phase !== 'lanes' || s1.order.some(id => !s1.lane[id])) return; s1.phase = 'run'; s1.t0 = Date.now(); s1.fin = {}; try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { shWake = w; }).catch(() => { }); } catch (e) { } s1Save(); render(); },
  s1Hit: id => { const s1 = ui.s1; if (!s1 || s1.phase !== 'run' || s1.fin[id] != null) return; s1.fin[id] = Date.now() - s1.t0; try { navigator.vibrate && navigator.vibrate(30); } catch (e) { } s1Save(); render(); },
  s1Re: id => { const s1 = ui.s1; if (!s1 || s1.phase !== 'run') return; delete s1.fin[id]; s1Save(); render(); },
  s1Edit: id => {
    const s1 = ui.s1; if (!s1) return; const v = prompt('Zeit für ' + stud(curClass(), id).n + ' (m:ss.t, z. B. 1:45.3)', s1.fin[id] != null ? s1Fmt(s1.fin[id]) : ''); if (v == null) return;
    const ms = s1Parse(v); if (ms == null || ms <= 0) return toast('Ungültige Zeit'); s1.fin[id] = ms; s1Save(); render();
  },
  s1End: () => { const s1 = ui.s1; if (!s1) return; if (s1.order.some(id => s1.fin[id] == null) && !confirm('Es sind noch nicht alle im Ziel. Rennen trotzdem beenden?')) return; s1.stop = Date.now() - s1.t0; s1.phase = 'done'; clearInterval(s1Int); s1Int = null; try { shWake && shWake.release(); } catch (e) { } s1Save(); render(); },
  s1Resume: () => { const s1 = ui.s1; if (!s1) return; s1.t0 = Date.now() - s1.stop; s1.phase = 'run'; s1Save(); render(); },
  s1Cancel: () => { if (!confirm('Abbrechen? Es wird nichts gespeichert.')) return; ui.s1 = null; ui.s1Draft = null; clearInterval(s1Int); s1Int = null; s1Save(); nav(`c/${curClass().id}/sport`); },
  s1Fin: () => {
    const s1 = ui.s1, c = curClass(); if (!s1) return; if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.');
    const sp = S(c, s1.sm); let n = 0;
    s1.order.forEach(id => { const ms = s1.fin[id]; if (ms == null) return; attAdd(c, s1.sm, id, 'sw_100', s1Fmt(ms)); n++; });
    ui.s1 = null; s1Save(); ui.sport.cat = 'sw'; ui.sport.disc = 'sw_100'; save(); toast(n + ' Zeit' + (n === 1 ? '' : 'en') + ' übernommen'); nav(`c/${c.id}/sport`);
  }
});

function plGo(i) { const e = document.getElementById('plg_' + i); if (!e) return; const y = e.getBoundingClientRect().top + window.scrollY - 60; window.scrollTo({ top: Math.max(0, y), behavior: 'instant' }); }
/* Schulliste: Scroll-Leiste (Finger auf die Leiste: Wert wird groß, Liste springt mit) */
(function () {
  let act = null, last = -1;
  const bub = () => { let b = document.getElementById('plbub'); if (!b) { b = document.createElement('div'); b.id = 'plbub'; document.body.appendChild(b); } return b; };
  const hide = () => { const b = document.getElementById('plbub'); if (b) b.style.display = 'none'; document.querySelectorAll('#plrail .on').forEach(x => x.classList.remove('on')); };
  function pick(e) {
    const r = document.getElementById('plrail'); if (!r) return; const it = [...r.children], rc = r.getBoundingClientRect();
    const i = Math.max(0, Math.min(it.length - 1, Math.floor((e.clientY - rc.top) / rc.height * it.length)));
    it.forEach((x, k) => x.classList.toggle('on', k === i));
    const b = bub(); b.textContent = it[i].textContent; b.style.fontSize = b.textContent.length > 2 ? '18px' : '24px'; b.style.top = Math.max(70, e.clientY - 30) + 'px'; b.style.display = 'flex';
    if (i !== last) { last = i; plGo(i); try { navigator.vibrate && navigator.vibrate(6); } catch (x) { } }
  }
  document.addEventListener('pointerdown', e => { const r = e.target.closest && e.target.closest('#plrail'); if (!r) return; act = r; last = -1; try { r.setPointerCapture(e.pointerId); } catch (x) { } pick(e); e.preventDefault(); });
  document.addEventListener('pointermove', e => { if (act) { pick(e); e.preventDefault(); } });
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { if (act) { act = null; hide(); } }));
})();

/* Mitarbeit: Notiz beim Tippen übernehmen, Eingabetaste schließt das Feld */
(() => {
  let tm = null;
  const put = el => { const q = ui.maNote, c = q && cls(q.cid), t = c && pmOf(c, q.subj, q.sm, q.s)[q.day]; if (t) t.n = el.value.trim(); };
  document.addEventListener('input', e => { if (e.target.id !== 'maNote') return; put(e.target); clearTimeout(tm); tm = setTimeout(save, 400); });
  document.addEventListener('keydown', e => { if (e.target.id === 'maNote' && e.key === 'Enter') { e.preventDefault(); actions.maNoteOk(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && ui.maNote) save(); });
})();
// Übersicht: Name antippen öffnet die Seite der Person im selben Fach
Object.assign(actions, { ueOpen: id => { const c = curClass(); if (c) { ui.show.subj = ui.ue.subj; nav(`c/${c.id}/show/${id}`); } } });
// Übersicht neu zeichnen, ohne dass die Tabelle zurückspringt. Mit el (angetippte Sportart) bleibt deren Spalte an der angetippten Stelle.
function ueKeep(draw, el) {
  const tbls = () => [...document.querySelectorAll('.tbl.ue')], col = (t, key) => [...t.querySelectorAll('.hd [data-a="ueExp"]')].find(x => x.dataset.p === key);
  const left = (t, x) => x.getBoundingClientRect().left - t.getBoundingClientRect().left, key = el && el.dataset.p, y = window.scrollY;
  const old = tbls().map(t => { const x = key && (t.contains(el) ? el : col(t, key)); return { s: t.scrollLeft, at: x ? left(t, x) : null }; });
  draw(); if (!old.length) return;
  tbls().forEach((t, i) => {
    const o = old[i]; if (!o) return; t.scrollLeft = o.s;
    const x = o.at != null && col(t, key); if (!x) return;
    const fix = t.querySelector('.hd .s2').getBoundingClientRect().right - t.getBoundingClientRect().left; // feste Spalten links
    t.scrollLeft += left(t, x) - Math.max(o.at, fix);
  });
  window.scrollTo(0, y);
}

/* ---------- Befreiungen (c.rng): st 'bef' = befreit, 'vk' = krank, ar = nur bestimmte Bereiche, n = Notiz ---------- */
const BEF_AR = [['l', 'Laufen'], ['s', 'Springen'], ['t', 'Gerätturnen'], ['w', 'Schwimmen'], ['k', 'Kraft Oberkörper'], ['p', 'Sportspiele']];
const BEF_D = {
  l: ['kf_lauf', 'kf_20', 'kf_bum', 'la_cooper', 'la_shuttle', 'la_60', 'la_100', 'la_110h', 'ko_runde'],
  s: ['kf_sw', 'la_110h', 'la_weit', 'la_hoch', 'la_drei', 'ko_knie', 'koo_seil'],
  k: ['kf_kz', 'la_schlag', 'la_kugel', 'la_speer', 'ko_lieg', 'ko_beuge', 'ko_klimm', 'ko_seil', 'ko_stange', 'ko_plank']
};
const befW = st => (st === 'vk' ? 'krank' : 'befreit');
const dm = x => +x.slice(8, 10) + '.' + +x.slice(5, 7) + '.';
const befArTxt = r => (r.ar ? BEF_AR.filter(([k]) => r.ar.includes(k)).map(x => x[1]).join(', ') : '');
const befCovers = (r, d) => !r.ar || (d.k === 'ge' && r.ar.includes('t')) || (d.k === 'sw' && r.ar.includes('w')) || (d.k === 'sp' && r.ar.includes('p')) || ['l', 's', 'k'].some(x => r.ar.includes(x) && BEF_D[x].includes(d.id));
// Befreiung oder Krankheit an einem Tag: ganzer Zeitraum (r) oder nur dieser Tag aus der Anwesenheit.
// strict: war die Person an dem Tag laut Anwesenheit doch dabei, gilt der Zeitraum für diesen Tag nicht.
function befOn(c, sid, d, date, strict) {
  const own = ((c.att || {})[date + '|sport'] || {})[sid];
  if (strict && own != null && own !== 'bef' && own !== 'vk') return null;
  const r = (c.rng || []).filter(x => x.sid === sid && x.subj === 'sport' && (x.st === 'bef' || x.st === 'vk') && date >= x.from && date <= x.to && befCovers(x, d)).sort((a, b) => b.to.localeCompare(a.to))[0];
  if (r) return { st: r.st, r };
  return own === 'bef' || own === 'vk' ? { st: own, day: date } : null;
}
function befTxt(o) {
  const t = todayStr(), w = befW(o.st);
  if (o.r) return `${o.r.to < t ? 'war ' : ''}${w} bis ${dm(o.r.to)}`;
  return o.day === t ? 'heute ' + w : `war am ${dm(o.day)} ${w}`;
}
const befTag = (c, sid, d) => { const b = befOn(c, sid, d, todayStr()); return b ? ` <i class="tag">${befTxt(b)}</i>` : ''; };
// Rückfrage vor dem Eintragen, einmal je Person und Übung. skip: beim Weiterblättern statt „Abbrechen“ zur nächsten Person
function befAsk(c, sid, did, day, go, skip) {
  const d = discOf(did), b = befOn(c, sid, d, day || todayStr()), k = c.id + sid + did; ui.befOk = ui.befOk || {};
  if (!b || ui.befOk[k]) return go();
  const w = befW(b.st), r = b.r, ar = r ? befArTxt(r) : '';
  overlay(`<div class="sub">${esc(d.n)}</div><h2>${esc(stud(c, sid).n)} ist ${w}</h2><p class="xq">${r ? `${w === 'krank' ? 'Krank' : 'Befreit'} bis ${fmtDate(r.to)}${ar ? ` (nur ${esc(ar)})` : ''}.` : `Am ${fmtDate(b.day)} als ${w} eingetragen.`} Trotzdem testen?</p>${r && r.n ? `<p class="muted small xq">Notiz: ${esc(r.n)}</p>` : ''}
    <button class="btn" data-k="y">Trotzdem testen</button><button class="btn sec" data-k="n">${skip ? 'Überspringen' : 'Abbrechen'}</button><p class="muted small xq ce">Die Befreiung bleibt bestehen.</p>`.replace('Die Befreiung bleibt', w === 'krank' ? 'Der Eintrag bleibt' : 'Die Befreiung bleibt'), (e, ov) => {
    const q = e.target.closest('[data-k]'); if (!q) return; ov.remove();
    if (q.dataset.k === 'y') { ui.befOk[k] = 1; go(); } else if (skip) skip();
  });
}
const befNew = (c, sid) => ({ cid: c.id, id: null, sid: sid || '', st: 'bef', from: todayStr(), to: todayStr(), ar: null, n: '' });
function Bef(c) {
  const f = ui.bf = ui.bf && ui.bf.cid === c.id ? ui.bf : befNew(c), t = todayStr();
  const seg = (arr, cur, a) => `<div class="xseg">${arr.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}" ${A(a, v)}>${l}</button>`).join('')}</div>`;
  const L = (c.rng || []).filter(r => r.subj === 'sport' && r.to >= t && stud(c, r.sid)).sort((x, y) => cmpSt(stud(c, x.sid), stud(c, y.sid)) || x.from.localeCompare(y.from));
  return `${topBar(f.id ? 'Befreiung ändern' : 'Befreiung', c.name + ' · Sport', `c/${c.id}/att`, true)}<main>
    <div class="card xfm"><label>Person <select data-bf="sid"><option value="">bitte wählen</option>${c.st.map(s => `<option value="${s.id}" ${s.id === f.sid ? 'selected' : ''}>${esc(s.n)}</option>`).join('')}</select></label>
    <b class="xl">Status</b>${seg([['bef', 'befreit'], ['vk', 'krank']], f.st, 'befSt')}<p class="muted small xq">„Befreit“ gilt auch bei einer Verletzung oder mit Attest.</p>
    <b class="xl">Zeitraum</b><div class="row"><label>von <input type="date" data-bf="from" value="${f.from}"></label><label>bis <input type="date" data-bf="to" value="${f.to}"></label></div>
    <b class="xl">${f.st === 'vk' ? 'Gilt für' : 'Befreit von'}</b>${seg([['a', 'ganzer Sportunterricht'], ['b', 'nur bestimmte']], f.ar ? 'b' : 'a', 'befAll')}
    ${f.ar ? `<div class="xticks">${BEF_AR.map(([k, l]) => `<button aria-pressed="${f.ar.includes(k)}" class="${f.ar.includes(k) ? 'on' : ''}" ${A('befAr', k)}><i>${f.ar.includes(k) ? '✓' : ''}</i>${l}</button>`).join('')}</div>` : ''}
    <label>Notiz <input data-bf="n" value="${esc(f.n)}" maxlength="200" placeholder="z. B. Attest liegt vor" autocomplete="off"></label></div>
    <div class="xinfo">In den Leistungen steht dann „${befW(f.st)} bis …“. Du kannst die Person trotzdem testen.${f.ar ? ' In der Anwesenheit bleibt sie anwesend, weil sie teilweise mitmacht.' : ' In der Anwesenheit wird der Status in dieser Zeit automatisch gesetzt.'}</div>
    <button class="btn" ${A('befSave')}>Speichern</button>${f.id ? `<button class="btn sec" ${A('befNeu')}>Nicht ändern</button>` : ''}
    ${L.length ? `<h3>Eingetragen</h3><div class="card">${L.map(r => `<div class="xbe"><button ${A('befEdit', r.id)}><b>${esc(stud(c, r.sid).n)}</b><small>${befW(r.st)} ${dm(r.from)} bis ${fmtDate(r.to)}${r.ar ? ' · ' + esc(befArTxt(r)) : ''}${r.n ? '<br>' + esc(r.n) : ''}</small></button><button class="del" aria-label="Löschen" ${A('delRange', r.id)}>✕</button></div>`).join('')}</div><p class="muted small">Antippen zum Ändern.</p>` : ''}</main>`;
}
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.bf; if (k && ui.bf) ui.bf[k] = e.target.value; });
{
  const old = actions.openRange;
  actions.openRange = sid => { if (ui.att.subj !== 'sport') return old(sid); const c = curClass(); ui.bf = befNew(c, sid); nav(`c/${c.id}/bef`); };
}
Object.assign(actions, {
  befSt: v => { ui.bf.st = v; render(); },
  befAll: v => { ui.bf.ar = v === 'b' ? ui.bf.ar || [] : null; render(); },
  befAr: k => { const a = ui.bf.ar; ui.bf.ar = a.includes(k) ? a.filter(x => x !== k) : a.concat(k); render(); },
  befNeu: () => { ui.bf = null; render(); },
  befEdit: id => { const c = curClass(), r = (c.rng || []).find(x => x.id === id); if (!r) return; ui.bf = { cid: c.id, id, sid: r.sid, st: r.st, from: r.from, to: r.to, ar: r.ar ? r.ar.slice() : null, n: r.n || '' }; if (/\/bef$/.test(location.hash)) { render(); window.scrollTo(0, 0); } else nav(`c/${c.id}/bef`); },
  befSave: () => {
    const c = curClass(), f = ui.bf; if (!f.sid) return toast('Bitte eine Person wählen');
    if (!f.from || !f.to || f.to < f.from) return toast('Zeitraum prüfen');
    if (f.ar && !f.ar.length) return toast('Bitte mindestens einen Bereich wählen');
    c.rng = c.rng || []; let r = c.rng.find(x => x.id === f.id); if (!r) c.rng.push(r = { id: uid(), subj: 'sport' });
    Object.assign(r, { sid: f.sid, from: f.from, to: f.to, st: f.st }); if (f.ar) r.ar = f.ar.slice(); else delete r.ar;
    if (f.n.trim()) r.n = f.n.trim(); else delete r.n;
    ui.bf = null; ui.befOk = {}; save(); toast('Gespeichert'); nav(`c/${c.id}/att`);
  }
});

/* ---------- Fehlt noch: wer hat bei welcher Übung noch keinen Wert ---------- */
function fnHas(c, sm, s, d) {
  const sp = S(c, sm);
  if (d.special === 'tur') return rmode(d, c.jg, s.s) ? !!turRes(c, sm, s) : turPts(sp.tur[s.id]) > 0;
  if (d.special === 'sw') return Object.values(sp.sw[s.id] || {}).some(Boolean);
  if (rawBest(d, (sp.res[s.id] || {})[d.id]) != null) return true;
  if (d.special) return false;
  return !!rTx(d, c.jg, s.s, (sp.rate[s.id] || {})[d.id]) || !!oldRate(d, sp, s);
}
const fnDays = (c, sm, s, d) => { const l = attOf(c, sm, s.id, d.id).map(x => x.d).filter(Boolean); if (l.length) return l; const t = (c.dts || {})[sm + '|' + s.id + '|' + d.id]; return t ? [t] : []; };
const dayList = l => (l.length === 1 ? `am ${dm(l[0])}` : l.length === 2 ? `am ${dm(l[0])} und ${dm(l[1])}` : `an ${l.length} Tagen`);
// open: zählt als fehlend. Wer am Testtag befreit oder krank war und es noch ist, steht dabei, zählt aber nicht
function fnCalc(c, sm) {
  const out = [], t = todayStr();
  CATS.forEach(k => dsFor(k.id, c.jg).forEach(d => {
    if (d.special === 'bmi') return;
    const has = c.st.filter(s => fnHas(c, sm, s, d)); if (!has.length) return;
    const days = [...new Set(has.flatMap(s => fnDays(c, sm, s, d)))].sort();
    const miss = c.st.filter(s => !has.includes(s)).map(s => {
      const aff = days.map(x => [x, befOn(c, s.id, d, x, true)]).filter(x => x[1]); if (!aff.length) return { s, open: true };
      const b = aff[aff.length - 1][1], act = b.r ? b.r.to >= t : b.day === t;
      return { s, open: !act, txt: befTxt(b) + (aff.length < days.length && (b.r || aff.length > 1) ? `, nur ${dayList(aff.map(x => x[0]))}` : '') };
    });
    out.push({ d, k: k.id, days, miss, open: miss.filter(m => m.open).length });
  }));
  return out;
}
const fnBadge = c => { const sm = sem() || 1, n = fnCalc(c, sm).filter(x => x.open).length; return `<button class="xib" aria-label="Fehlt noch${n ? `: ${n} Übungen` : ''}" ${A('nav', `c/${c.id}/fehlt`)}>${icon('fehlt', 24)}${n ? `<em>${n}</em>` : ''}</button>`; };
function Fehlt(c) {
  const sm = sem() || 1, L = fnCalc(c, sm), by = ui.fnBy || 'u', n = c.st.length;
  if (ui.fnY != null) { const y = ui.fnY; ui.fnY = null; setTimeout(() => window.scrollTo(0, y), 0); }
  const seg = `<div class="xseg">${[['u', 'Nach Übung'], ['p', 'Nach Person']].map(([v, l]) => `<button class="${by === v ? 'on' : ''}" aria-pressed="${by === v}" ${A('fnBy', v)}>${l}</button>`).join('')}</div>`;
  const card = x => { const h = n - x.miss.length, b = x.miss.length - x.open, dy = x.days;
    return `<div class="card xfc" style="border-left:6px solid ${PAL[x.k][1]}"><div class="xkt"><b>${esc(x.d.n)}</b>${x.open ? `<span class="xcnt">${x.open} ${x.open === 1 ? 'fehlt' : 'fehlen'}</span>` : `<span class="xgut">✓ ${b ? 'sonst komplett' : 'komplett'}</span>`}</div><div class="xbar"><i style="width:${100 * h / n}%;background:${PAL[x.k][1]}"></i></div>
    <small class="muted">${dy.length ? `getestet ${dayList(dy)}${dy.length > 2 ? `, zuletzt ${dm(dy[dy.length - 1])}` : ''} · ` : ''}${h} von ${n} fertig${b ? ` · ${b} befreit/krank` : ''}</small>
    ${x.miss.length ? `<div class="xnms">${x.miss.map(m => `<button${m.txt ? ' class="bo"' : ''} ${A('fnGo', { s: m.s.id, d: x.d.id })}>${esc(m.s.n)}${m.txt ? `<em>${m.txt}</em>` : ''}</button>`).join('')}</div>` : ''}</div>`; };
  let body;
  if (!L.length) body = '<p class="muted">In diesem Semester ist noch kein Wert eingetragen. Hier erscheinen nur Übungen, bei denen schon jemand einen Wert hat.</p>';
  else if (by === 'u') body = L.filter(x => x.miss.length).concat(L.filter(x => !x.miss.length)).map(card).join('');
  else {
    const P = c.st.map(s => [s, L.map(x => [x, x.miss.find(m => m.s === s)]).filter(x => x[1])]).filter(x => x[1].length);
    body = P.length ? `<div class="mzt">${P.map(([s, l]) => `<div class="mzr${s.s === 'W' ? ' w' : s.s === 'M' ? ' m' : ''}"><div class="mzl xpf"><span class="mzname">${esc(s.n)}</span><div>${l.map(([x, m]) => `<button style="background:${PAL[x.k][0]}" ${A('fnGo', { s: s.id, d: x.d.id })}>${esc(x.d.n)} +</button>${m.txt ? `<em>${m.txt}</em>` : ''}`).join('')}</div></div></div>`).join('')}</div>` : '<p class="muted">Alle haben bei jeder Übung einen Wert.</p>';
  }
  return `${topBar('Fehlt noch', c.name + ' · ' + sm + '. Semester', `c/${c.id}/sport`, true)}<main>${chips([[1, '1. Semester', PAL.sem], [2, '2. Semester', PAL.sem]], sm, 'setSem')}${L.length ? seg + '<p class="muted small xq">Antippen und den Wert gleich eintragen. Orange: Am Testtag befreit oder krank.</p>' : ''}${body}</main>`;
}
Object.assign(actions, {
  fnBy: v => { ui.fnBy = v; render(); },
  fnGo: ({ s, d }) => {
    const c = curClass(), st = stud(c, s), dd = discOf(d); if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.');
    if (dd.special === 'tur') { ui.fnY = window.scrollY; return actions.turOpen({ s, g: turKeys(st)[0] }); }
    if (dd.special === 'sw') { ui.fnY = window.scrollY; return nav(`c/${c.id}/sw/${s}`); }
    if (dd.special === 'jong' || !rmode(dd, c.jg, st.s)) return actions.sportEnter({ s, d, miss: 1 });
    ui.fnY = window.scrollY; ui.sport.cat = dd.k; ui.sport.disc = d; nav(`c/${c.id}/sport`);
  }
});

/* ---------- Stoppuhr für Übungen auf Zeit ---------- */
const SWD = ['kf_20', 'kf_bum', 'la_60', 'la_100', 'la_110h', 'ko_runde', 'ko_beuge', 'ko_plank'];
const isSwD = d => SWD.includes(d.id) || (!!d.custom && !d.rate && /^(s|sek\.?|sekunden?)$/i.test((d.u || '').trim()));
const swHold = d => d.id === 'ko_beuge' || d.id === 'ko_plank' || (!!d.custom && !d.lo);
const SWK = 'notenbox.sw'; let swInt = null, xWake = null, swTap = null;
const swSave = () => { try { if (ui.sw) localStorage.setItem(SWK, JSON.stringify(ui.sw)); else localStorage.removeItem(SWK); } catch (e) { } };
ui.sw = (() => { try { return JSON.parse(localStorage.getItem(SWK)) || null; } catch (e) { return null; } })();
if (ui.sw && (!cls(ui.sw.cid) || !discOf(ui.sw.did))) { ui.sw = null; swSave(); }
const xWakeOn = () => { try { navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { xWake = w; }).catch(() => { }); } catch (e) { } };
const xWakeOff = () => { try { xWake && xWake.release(); } catch (e) { } xWake = null; };
const swShow = ms => (Math.floor(ms / 100) / 10).toFixed(1).replace('.', ',');
// Laufzeiten auf Zehntel gerundet, gehaltene Zeiten in ganzen Sekunden
const swRaw = (d, ms) => (swHold(d) ? String(Math.floor(ms / 1000)) : (Math.round(ms / 100) / 10).toFixed(1).replace('.', ','));
function swTick() { const w = ui.sw, e = document.getElementById('swT'); if (!w || w.phase !== 'run' || !e) { clearInterval(swInt); swInt = null; return; } e.textContent = swShow(Date.now() - w.t0); }
// genauer Zeitpunkt: der Moment, in dem der Finger das Glas berührt, nicht das Loslassen
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('[data-a="swHit"],[data-a="swGo"]'); swTap = b ? { b, t: Date.now() } : null; }, true);
const tapT = el => (swTap && swTap.b === el && Date.now() - swTap.t < 1500 ? swTap.t : Date.now());
function askEnd(what, name, time, word, yes, no) {
  overlay(`<h2>${what} beenden?</h2><p class="xq">Alle sind ${word === 'hält' ? 'fertig' : 'im Ziel'}. Zuletzt angetippt: <b>${esc(name)}</b> mit <b>${time}</b>.</p><button class="btn xja" data-k="y">Ja, ${what} beenden</button><button class="btn sec" data-k="n">↩ Nein, ${esc(name)} ${word} noch</button><p class="muted small xq ce">Die Uhr läuft im Hintergrund weiter, bis du bestätigst.</p>`,
    (e, ov) => { const k = e.target.closest('[data-k]'); if (!k) return; ov.remove(); (k.dataset.k === 'y' ? yes : no)(); });
}
const swBtn = (c, d) => (isSwD(d) ? `<button class="btn xsw" ${A('swOpen', d.id)}>${icon('uhr', 22)} Mit Stoppuhr eintragen${ui.sw && ui.sw.cid === c.id && ui.sw.did === d.id ? ' (läuft / offen)' : ''}</button>` : d.id === 'kf_lauf' ? `<button class="btn xsw" ${A('nav', `c/${c.id}/t8`)}>${icon('uhr', 22)} 8-Minuten-Timer${ui.t8 && ui.t8.phase === 'run' ? ' (läuft)' : ''}</button>` : '');
function Stopp(c, did) {
  const d = discOf(did), back = `c/${c.id}/sport`; if (!d || !isSwD(d)) return Sport(c);
  const hold = swHold(d), w = ui.sw && ui.sw.cid === c.id && ui.sw.did === did ? ui.sw : null, nm = id => esc((stud(c, id) || { n: '?' }).n), u = ' <small>s</small>';
  const head = s => topBar(d.n, c.name + ' · ' + s, back);
  if (!w) {
    if (!ui.swD || ui.swD.cid !== c.id || ui.swD.did !== did) ui.swD = { cid: c.id, did, sel: [], done: [] };
    const D = ui.swD, sm = sem() || 1, sp = S(c, sm), k = D.sel.length;
    const row = s => { const on = D.sel.includes(s.id), rb = rawBest(d, (sp.res[s.id] || {})[d.id]); return `<button class="arow ${on ? 'on' : ''}" aria-pressed="${on}" ${A('swSel', s.id)}><span>${esc(s.n)}${mtTag(s)}${befTag(c, s.id, d)}<br><small>${D.done.includes(s.id) ? '✓ gerade gestoppt, ' : ''}${rb != null ? 'Bester ' + esc(rb) + ' s' : 'noch kein Wert'}</small></span><b>${on ? '✓' : ''}</b></button>`; };
    return `${head('Stoppuhr')}<main><p class="muted xq">Wer ${hold ? 'ist' : 'läuft'} in dieser Gruppe?</p>
    <div class="row"><button class="btn sec" ${A('swAll', 1)}>Alle</button><button class="btn sec" ${A('swAll', 0)}>Keiner</button><button class="btn sec" ${A('swAll', 2)}>Alle ohne Wert</button></div>
    <div class="card">${allSt(c).map(row).join('')}</div>
    <div class="xfoot"><button class="btn" ${A('swNext')} ${k ? '' : 'disabled'}>Weiter mit ${k} ${k === 1 ? 'Person' : 'Personen'}</button></div></main>`;
  }
  const act = w.order.filter(id => w.fin[id] == null), dn = w.order.filter(id => w.fin[id] != null).sort((a, b) => (hold ? w.fin[b] - w.fin[a] : w.fin[a] - w.fin[b])), word = hold ? 'Hält' : 'Läuft';
  if (w.phase !== 'done') {
    const run = w.phase === 'run'; if (run) setTimeout(() => { if (!swInt) swInt = setInterval(swTick, 100); swTick(); }, 0);
    return `${head('Stoppuhr')}<main><div class="cpT xT" id="swT">${run ? swShow(Date.now() - w.t0) : '0,0'}</div>
    ${run ? `<button class="btn xstop" ${A('swEnd')}>■ Stopp</button><p class="muted small xq ce">Tippe den Namen, sobald die Person ${hold ? 'aufhört' : 'im Ziel ist'}.</p>` : `<button class="btn xja xgo" ${A('swGo')}>▶ Start</button>`}
    <h3>${run ? word + ' noch' : 'Am Start'} (${act.length})</h3>${act.length ? `<div class="xg2">${act.map(id => `<button class="xtile" ${run ? A('swHit', id) : 'disabled'}><span>${nm(id)}</span><b>${run ? (hold ? 'Stopp' : 'Ziel') : '&nbsp;'}</b></button>`).join('')}</div>` : '<p class="muted xq">niemand mehr</p>'}
    ${dn.length ? `<h3>${hold ? 'Fertig' : 'Im Ziel'} (${dn.length})</h3><div class="card">${dn.map((id, i) => `<div class="xfin"><i>${i + 1}.</i><span>${nm(id)}</span><b>${swRaw(d, w.fin[id])}${u}</b><button aria-label="${nm(id)} ${hold ? 'hält' : 'läuft'} noch" ${A('swRe', id)}>↩</button></div>`).join('')}</div>` : ''}
    ${run ? '' : `<button class="btn sec" ${A('swBack')}>Zurück zur Auswahl</button>`}${run ? `<button class="btn danger" ${A('swCancel')}>Abbrechen (nichts speichern)</button>` : ''}</main>`;
  }
  const sp = S(c, w.sm), pal = PAL[d.k] || PAL.sport;
  const rows = dn.concat(act).map(id => {
    const s = stud(c, id); if (!s) return ''; const a = (sp.res[id] || {})[did] || [], o = rawBest(d, a), t = w.fin[id] == null ? null : w.val && w.val[id] || swRaw(d, w.fin[id]), nb = t != null ? rawBest(d, [o, t].filter(x => x != null)) : o, g = attGrade(d, c, s, nb);
    const sub = t == null ? 'ohne Zeit' : o == null ? (a.length + 1) + '. Versuch' : num(nb) !== num(o) ? '<em class="xup">neuer Bestwert</em>' : `Bester bleibt ${esc(o)} s`;
    return `<div class="mzr${s.s === 'W' ? ' w' : s.s === 'M' ? ' m' : ''}"><div class="mzl"><span class="mzname">${esc(s.n)}<small>${sub}</small></span><button class="lzv bx${t == null ? ' e' : ''}" ${A('swEdit', id)}>${t == null ? '+ Zeit' : esc(t) + u}</button><span class="lzn${g == null ? ' e' : ''}">${fmt(g)}</span></div></div>`; }).join('');
  return `${head('Zeiten prüfen')}<main><p class="muted xq">Zeit antippen, um sie zu ändern.</p>
    <div class="mzt lz" style="--c:${pal[0]};--d:${pal[1]}"><div class="mzl mzh"><span class="mzname">Name</span><span class="lzv h" style="width:100px">Zeit</span><span class="lzn h">Note</span></div>${rows}</div>
    <button class="btn xja" ${A('swFin')} ${dn.length ? '' : 'disabled'}>Zeiten übernehmen</button><button class="btn sec" ${A('swFin', 1)} ${dn.length ? '' : 'disabled'}>Übernehmen und nächste Gruppe stoppen</button>
    <button class="btn sec" ${A('swResume')}>↩ Zurück zur laufenden Uhr</button><button class="btn danger" ${A('swCancel')}>Verwerfen (nichts speichern)</button></main>`;
}
const swStop = () => { const w = ui.sw; if (!w) return; w.phase = 'done'; clearInterval(swInt); swInt = null; xWakeOff(); swSave(); render(); };
Object.assign(actions, {
  swOpen: did => {
    const c = curClass(), w = ui.sw, go = () => nav(`c/${c.id}/stopp/${did}`);
    if (!w || (w.cid === c.id && w.did === did)) return go();
    if (w.phase === 'ready') { ui.sw = null; swSave(); return go(); }
    const o = cls(w.cid);
    overlay(`<h2>Andere Stoppuhr noch offen</h2><p class="xq">${esc(discOf(w.did).n)}, ${esc(o.name)}: Die Zeiten sind noch nicht übernommen.</p><button class="btn" data-k="y">Dorthin wechseln</button><button class="btn danger" data-k="n">Verwerfen und neu beginnen</button>`, (e, ov) => { const k = e.target.closest('[data-k]'); if (!k) return; ov.remove(); if (k.dataset.k === 'y') nav(`c/${w.cid}/stopp/${w.did}`); else { ui.sw = null; swSave(); go(); } });
  },
  swSel: id => { const c = curClass(), D = ui.swD; if (D.sel.includes(id)) { D.sel = D.sel.filter(x => x !== id); return render(); } befAsk(c, id, D.did, null, () => { D.sel.push(id); render(); }); },
  swAll: v => { const c = curClass(), D = ui.swD, d = discOf(D.did), sm = sem() || 1; D.sel = v ? c.st.filter(s => !befOn(c, s.id, d, todayStr()) && (v === 1 || rawBest(d, (S(c, sm).res[s.id] || {})[d.id]) == null)).map(s => s.id) : []; render(); },
  swNext: () => { const c = curClass(), D = ui.swD; if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.'); if (!D || !D.sel.length) return; ui.sw = { cid: c.id, did: D.did, sm: sem() || 1, phase: 'ready', order: allSt(c).filter(s => D.sel.includes(s.id)).map(s => s.id), fin: {}, val: {}, t0: 0 }; swSave(); render(); window.scrollTo(0, 0); },
  swBack: () => { ui.sw = null; swSave(); render(); },
  swGo: (p, el) => { const w = ui.sw; if (!w || w.phase !== 'ready') return; w.t0 = tapT(el); w.day = todayStr(); w.phase = 'run'; xWakeOn(); try { navigator.vibrate && navigator.vibrate(60); } catch (e) { } swSave(); render(); },
  swHit: (id, el) => {
    const w = ui.sw; if (!w || w.phase !== 'run' || w.fin[id] != null) return; w.fin[id] = Math.max(0, tapT(el) - w.t0); try { navigator.vibrate && navigator.vibrate(30); } catch (e) { } swSave(); render();
    if (w.order.some(x => w.fin[x] == null)) return; const c = cls(w.cid), d = discOf(w.did), h = swHold(d);
    askEnd(h ? 'Durchgang' : 'Lauf', stud(c, id).n, swRaw(d, w.fin[id]) + ' s', h ? 'hält' : 'läuft', swStop, () => actions.swRe(id));
  },
  swRe: id => { const w = ui.sw; if (!w || w.phase !== 'run') return; delete w.fin[id]; swSave(); render(); },
  swEnd: () => { const w = ui.sw; if (!w) return; const n = w.order.filter(x => w.fin[x] == null).length; if (n && !confirm(`${n === 1 ? 'Eine Person hat' : n + ' Personen haben'} noch keine Zeit. Trotzdem beenden?`)) return; swStop(); },
  swResume: () => { const w = ui.sw; if (!w) return; w.phase = 'run'; xWakeOn(); swSave(); render(); },
  swCancel: () => { if (!confirm('Alle Zeiten dieser Gruppe verwerfen? Es wird nichts gespeichert.')) return; ui.sw = null; clearInterval(swInt); swInt = null; xWakeOff(); swSave(); render(); },
  swEdit: id => {
    const w = ui.sw, c = curClass(), d = discOf(w.did), s = stud(c, id), sp = S(c, w.sm), ob = rawBest(d, (sp.res[id] || {})[d.id]);
    openKeypad({ title: s.n, sub: d.n + ' · Zeit ändern', unit: 's', edit: true, vals: w.fin[id] == null ? [] : [(w.val && w.val[id]) || swRaw(d, w.fin[id])], preview: (vals, cur) => attPrev(c, s, d, ob, vals, cur),
      onSave: vals => { const v = vals.length ? num(vals[0]) : null; w.val = w.val || {}; if (v == null || v <= 0) { delete w.fin[id]; delete w.val[id]; } else { w.fin[id] = Math.round(v * 1000); w.val[id] = vals[0]; } swSave(); } });
  },
  swFin: again => {
    const w = ui.sw, c = curClass(); if (!w) return; if (isLocked(c)) return toast('Abgeschlossenes Schuljahr: nur Ansicht.'); const d = discOf(w.did), ids = w.order.filter(id => w.fin[id] != null && stud(c, id));
    ids.forEach(id => attAdd(c, w.sm, id, w.did, (w.val && w.val[id]) || swRaw(d, w.fin[id]), w.day)); save();
    const D = ui.swD && ui.swD.cid === c.id && ui.swD.did === w.did ? ui.swD : { cid: c.id, did: w.did, done: [] }; D.done = [...new Set(D.done.concat(ids))]; D.sel = []; ui.swD = again ? D : null;
    ui.sw = null; swSave(); toast(ids.length + (ids.length === 1 ? ' Zeit' : ' Zeiten') + ' übernommen');
    if (again) { render(); window.scrollTo(0, 0); } else { ui.sport.cat = d.k; ui.sport.disc = d.id; nav(`c/${c.id}/sport`); }
  }
});
// 100 m Freistil: gleiche Rückfrage nach der letzten Person
{
  const hit = actions.s1Hit;
  actions.s1Hit = id => {
    const s1 = ui.s1; if (!s1 || s1.phase !== 'run' || s1.fin[id] != null) return; hit(id);
    if (s1.order.some(x => s1.fin[x] == null)) return;
    askEnd('Rennen', stud(curClass(), id).n, s1Fmt(s1.fin[id]), 'schwimmt', () => actions.s1End(), () => actions.s1Re(id));
  };
}

/* ---------- 8-Minuten-Timer: nur Zeit und Signale (Halbzeit, 1 Minute Rest, Ende) ---------- */
const T8K = 'notenbox.t8', T8 = 480; let t8Int = null;
const t8Save = () => { try { if (ui.t8) localStorage.setItem(T8K, JSON.stringify(ui.t8)); else localStorage.removeItem(T8K); } catch (e) { } };
ui.t8 = (() => { try { return JSON.parse(localStorage.getItem(T8K)) || null; } catch (e) { return null; } })();
const t8Left = () => Math.max(0, Math.ceil((ui.t8.end - Date.now()) / 1000));
function t8Tick() {
  const t = ui.t8; if (!t || t.phase !== 'run') { clearInterval(t8Int); t8Int = null; return; }
  const l = t8Left(), e = document.getElementById('t8T'), on = /\/t8$/.test(location.hash); if (e) e.textContent = cpFmt(l);
  if (l <= 240 && !t.h) { t.h = 1; t8Save(); if (l > 230) cpBeep(1); if (on) render(); }
  if (l <= 60 && !t.m) { t.m = 1; t8Save(); if (l > 50) cpBeep(2); if (on) render(); }
  if (l <= 0) { t.phase = 'done'; t8Save(); if (Date.now() - t.end < 10000) cpHorn(); clearInterval(t8Int); t8Int = null; xWakeOff(); if (on) render(); }
}
const t8Run = () => { if (ui.t8 && ui.t8.phase === 'run') { if (!t8Int) t8Int = setInterval(t8Tick, 250); t8Tick(); } };
function Timer8(c) {
  const t = ui.t8, run = t && t.phase === 'run', done = t && t.phase === 'done';
  const st = (ok, l) => `<div class="xsig${ok ? ' on' : ''}"><i>${ok ? '✓' : ''}</i>${l}</div>`;
  return `${topBar('8-Minuten-Timer', '8-Min-Lauf · ' + c.name, `c/${c.id}/sport`, true)}<main>
    <div class="cpT xT8 ${done ? 'end' : ''}" id="t8T">${cpFmt(run ? t8Left() : done ? 0 : T8)}</div>
    ${run ? `<button class="btn xstop" ${A('t8End')}>■ Abbrechen</button>` : `<button class="btn xja xgo" ${A('t8Go')}>▶ ${done ? 'Nochmal starten' : 'Start'}</button>`}
    <div class="card">${st(t && t.h, 'Halbzeit (4 Minuten): ein Ton')}${st(t && t.m, 'Noch 1 Minute: zwei Töne')}${st(done, 'Ende: Tröte')}</div>
    <p class="muted small xq">Ton am Handy einschalten. Der Bildschirm bleibt an. Der Timer trägt nichts ein.</p></main>`;
}
Object.assign(actions, {
  t8Go: () => { cpCtx(); cpTone(880, 0, 0.15, 'sine', 0.4); ui.t8 = { phase: 'run', end: Date.now() + T8 * 1000, h: 0, m: 0 }; t8Save(); xWakeOn(); render(); t8Run(); },
  t8End: () => { if (!confirm('Timer abbrechen?')) return; ui.t8 = null; t8Save(); clearInterval(t8Int); t8Int = null; xWakeOff(); render(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if ((ui.t8 && ui.t8.phase === 'run') || (ui.sw && ui.sw.phase === 'run')) xWakeOn(); t8Tick(); });
if (ui.t8 && ui.t8.phase === 'done') { ui.t8 = null; t8Save(); }
setTimeout(t8Run, 500);

/* ---------- Entwicklung über die Schuljahre (Person oder ganze Klasse) ---------- */
// Dieselbe Person in früheren Schuljahren: gleicher Name und Geburtsdatum; ohne Datum muss die Klassenstufe zum Schuljahr passen
function ewLinks(c, s) {
  const y0 = syStart(c.year || curSY()), nk = nameKey(s.n), by = {};
  db.classes.forEach(x => {
    const y = syStart(x.year || curSY()); if (x === c || y >= y0) return;
    x.st.forEach(p => { if (nameKey(p.n) !== nk) return; const sure = !!s.b && s.b === p.b; if (s.b && p.b ? !sure : y0 - y !== c.jg - x.jg) return; if (!by[y] || sure) by[y] = { y, c: x, s: p }; });
  });
  return Object.values(by).sort((a, b) => a.y - b.y).concat({ y: y0, c, s });
}
const ewDiscs = () => CATS.flatMap(k => DISCS.filter(d => d.k === k.id && !d.rate && !d.pf && d.special !== 'bmi' && d.special !== 'sw'));
const shSum = l => SH_N.slice(0, l).reduce((a, b) => a + b, 0);
// Rechenwert: beim Shuttle Run die Zahl aller Bahnen, sonst der Wert selbst
const ewNum = (d, raw) => { if (d.id !== 'la_shuttle') return num(raw); const m = String(raw).match(/^(\d+)(?:\/(\d+))?$/); return m ? shSum(+m[1] - 1) + +(m[2] || 0) : null; };
function ewFmt(d, x, ax) {
  if (d.id === 'la_shuttle') { let n = Math.round(x), l = 0; while (l < SH_N.length - 1 && n > SH_N[l]) n -= SH_N[l++]; return (l + 1) + '/' + n; }
  if (d.fmt === 'time') { const t = s1Fmt(x * 1000).replace('.', ','); return ax ? t.replace(/,0$/, '') : t; }
  const r = x >= 100 ? String(Math.round(x)) : (Math.round(x * 10) / 10).toFixed(1); return (d.u === 's' && !swHold(d) && !ax ? r : r.replace(/\.0$/, '')).replace('.', ',');
}
const ewU = d => (d.fmt === 'time' ? 'min' : d.id === 'la_shuttle' ? '' : d.special === 'tur' ? 'P' : d.special === 'jong' ? 'Wdh.' : d.u || '');
// Bester Wert einer Person in einem Schuljahr (beide Semester)
function ewVal(L, d) {
  if (d.special === 'tur') { if (rmode(d, L.c.jg, L.s.s)) return null; const p = Math.max(turPts(S(L.c, 1).tur[L.s.id]), turPts(S(L.c, 2).tur[L.s.id])); return p ? { x: p, g: attGrade(d, L.c, L.s, String(p)) } : null; }
  const rb = rawBest(d, [1, 2].flatMap(m => (S(L.c, m).res[L.s.id] || {})[d.id] || [])); if (rb == null) return null; const x = ewNum(d, rb);
  return x == null ? null : { x, g: d.special !== 'jong' && rmode(d, L.c.jg, L.s.s) ? null : attGrade(d, L.c, L.s, rb) };
}
// Reihen: je Schuljahr { y, jg, n Personen mit Wert, x Durchschnitt, g Note (nur Person) }
function ewData(c, links, d) {
  const by = {}, y0 = syStart(c.year || curSY()), one = links.length === 1;
  links.forEach(ls => ls.forEach(L => { const v = ewVal(L, d); if (v) (by[L.y] = by[L.y] || { y: L.y, jg: one ? L.c.jg : c.jg - (y0 - L.y), v: [] }).v.push(v); }));
  return Object.values(by).sort((a, b) => a.y - b.y).map(p => ({ y: p.y, jg: p.jg, n: p.v.length, x: mean(p.v.map(v => v.x)), g: one ? p.v[0].g : null }));
}
function ewDiff(d, P) {
  const rd = x => (d.fmt === 'time' || (x < 100 && d.id !== 'la_shuttle') ? Math.round(x * 10) / 10 : Math.round(x)), a = rd(P[0].x), z = rd(P[P.length - 1].x), f = z - a, up = d.lo ? f < 0 : f > 0;
  if (ewFmt(d, a) === ewFmt(d, z)) return { t: 'gleich', w: '', up: 0 };
  const far = ['kf_sw', 'la_weit', 'la_drei', 'la_schlag', 'la_kugel', 'la_speer'].includes(d.id);
  const w = d.lo ? ['schneller', 'langsamer'] : d.id === 'la_hoch' ? ['höher', 'niedriger'] : far ? ['weiter', 'kürzer'] : swHold(d) || d.u === 's' ? ['länger', 'kürzer'] : ['mehr', 'weniger'], q = Math.abs(f);
  const t = d.id === 'la_shuttle' ? (Math.round(q) || 1) + (Math.round(q) > 1 ? ' Bahnen' : ' Bahn') : d.fmt === 'time' ? (Math.round(q * 10) / 10 + ' s').replace('.', ',') : `${ewFmt(d, q)} ${ewU(d)}`;
  return { t, w: w[up ? 0 : 1], up: up ? 1 : -1 };
}
const ewCol = d => (d.k === 'la' ? '#8a6a00' : (PAL[d.k] || PAL.sport)[1]);
const ewKl = p => p.jg + '. Kl.';
function ewMini(d, P) {
  const v = P.map(p => (d.lo ? -p.x : p.x)), a = Math.min(...v), b = Math.max(...v), X = i => 7 + i * 86 / (v.length - 1), Y = q => (b === a ? 20 : 33 - (q - a) / (b - a) * 26);
  return `<svg width="100" height="40" aria-hidden="true"><polyline points="${v.map((q, i) => X(i).toFixed(1) + ',' + Y(q).toFixed(1)).join(' ')}" fill="none" stroke="${ewCol(d)}" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(v.length - 1)}" cy="${Y(v[v.length - 1])}" r="4" fill="${ewCol(d)}"/></svg>`;
}
function ewTicks(d, a, b) {
  const min = d.id === 'la_shuttle' || d.fmt === 'time' ? 1 : 0.1; if (b - a < min * 2) { a -= min; b += min; }
  const raw = (b - a) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), st = Math.max(min, [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw - 1e-9)), out = [];
  for (let i = Math.floor(a / st + 1e-9); i <= Math.ceil(b / st - 1e-9); i++) out.push(+(i * st).toFixed(4)); return out;
}
// Linie mit Werten; bei Zeiten ist die Achse umgedreht, damit „nach oben“ immer „besser“ heißt
function ewChart(d, P, w, h) {
  const T = ewTicks(d, Math.min(...P.map(p => p.x)), Math.max(...P.map(p => p.x))), lo = T[0], hi = T[T.length - 1], l = 50, r = 28, tp = 30, bt = 30, c = ewCol(d);
  const X = i => l + 22 + i * (w - l - r - 22) / (P.length - 1), Y = v => { const k = (v - lo) / (hi - lo); return tp + (d.lo ? k : 1 - k) * (h - tp - bt); };
  return `<svg viewBox="0 0 ${w} ${h}" style="display:block;width:100%" role="img" aria-label="${esc(d.n)}: ${P.map(p => `${p.jg}. Klasse ${ewFmt(d, p.x)}`).join(', ')}">${T.map(v => `<line x1="${l}" x2="${w - 6}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e8ee"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#52606e">${ewFmt(d, v, 1)}</text>`).join('')}
  <polyline points="${P.map((p, i) => X(i) + ',' + Y(p.x)).join(' ')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>${P.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.x)}" r="5" fill="${c}" stroke="#fff" stroke-width="2"/>${i === 0 || i === P.length - 1 ? `<text x="${X(i)}" y="${Y(p.x) - 13}" text-anchor="middle" font-size="15" font-weight="700" fill="#16202b">${ewFmt(d, p.x)}</text>` : ''}<text x="${X(i)}" y="${h - 8}" text-anchor="middle" font-size="12.5" fill="#52606e">${ewKl(p)}</text>`).join('')}</svg>`;
}
function Entw(c, who, did) {
  const s = who === 'k' ? null : stud(c, who); if (who !== 'k' && !s) return ShowList(c);
  const sx = ui.ewSex || '', links = (s ? [s] : c.st.filter(x => !sx || x.s === sx)).map(x => ewLinks(c, x)), O = s ? '' : 'Ø ';
  const d = did && discOf(did), base = `c/${c.id}/ew/${who}`, fil = s ? '' : chips([['', 'Alle'], ['M', 'M'], ['W', 'W']], sx, 'ewSex');
  const head = topBar('Entwicklung', s ? s.n + ' · ' + c.name : c.name + ' · ganze Klasse', d ? base : s ? `c/${c.id}/show/${who}` : `c/${c.id}/ue`, true);
  if (d) {
    const P = ewData(c, links, d), df = P.length > 1 && ewDiff(d, P), u = ewU(d);
    return `${head}<main>${fil}${P.length ? `<div class="card xch"><div class="xkt"><b>${esc(d.n)}</b>${df ? `<span class="${df.up > 0 ? 'xgut' : 'xneu'}">${df.up > 0 ? '▲ ' : df.up < 0 ? '▼ ' : ''}${df.t} ${df.w}</span>` : ''}</div><small class="muted">${s ? 'Bester Wert pro Schuljahr' : 'Durchschnitt der Klasse'}${d.id === 'la_shuttle' ? ' (Stufe/Bahn)' : u ? ` in ${{ m: 'Metern', cm: 'Zentimetern', s: 'Sekunden', min: 'Minuten', P: 'Punkten', Stk: 'Stück', Pkt: 'Punkten' }[u] || esc(u)}` : ''}${d.lo && df ? ', oben ist schneller' : ''}</small>${df ? ewChart(d, P, 356, 230) : '<p class="muted">Die Kurve entsteht, sobald es Werte aus einem zweiten Schuljahr gibt.</p>'}</div>
    <h3>${s ? 'Werte und Noten' : 'Durchschnitt pro Schuljahr'}</h3><div class="card">${P.slice().reverse().map(p => `<div class="xyr"><span>${p.jg}. Klasse<small>${s ? `${p.y}/${String(p.y + 1).slice(2)}` : `${p.n} mit Wert`}</small></span><b>${ewFmt(d, p.x)} <small>${esc(u)}</small></b>${s ? `<i style="background:${(PAL[d.k] || PAL.sport)[0]}">${fmt(p.g)}</i>` : ''}</div>`).join('')}</div>
    <p class="muted small xq">${s ? 'Die Grenzen für die Noten steigen mit der Klasse.' : 'Es zählt der beste Wert pro Person und Schuljahr. Gerechnet wird mit den Personen, die heute in der Klasse sind. Leere Felder und Mittester:innen zählen nicht.'}</p>` : '<p class="muted">Dafür gibt es noch keine Werte.</p>'}</main>`;
  }
  const L = ewDiscs().map(x => [x, ewData(c, links, x)]).filter(x => x[1].length), two = L.some(x => x[1].length > 1);
  const row = ([x, P]) => { const u = ewU(x), a = P[0], z = P[P.length - 1], df = P.length > 1 && ewDiff(x, P); return `<button class="xen" ${A('nav', base + '/' + x.id)}><span>${esc(x.n)}<small>${O}${df ? `${ewFmt(x, a.x)} → ` : ''}<b>${ewFmt(x, z.x)} ${esc(u)}</b></small></span>${df ? `${ewMini(x, P)}<em class="${df.up > 0 ? 'g' : ''}">${df.t}<small>${df.w}</small></em>` : `<em class="e">${ewKl(z)}<small>1 Schuljahr</small></em>`}</button>`; };
  return `${head}<main>${fil}<p class="muted small xq">${two ? `${s ? 'Bester Wert' : 'Durchschnitt'} pro Schuljahr. Kurve nach oben heißt immer: besser geworden. Antippen öffnet die Übung.` : L.length ? 'Bisher gibt es nur Werte aus einem Schuljahr. Die Kurven entstehen ab dem zweiten.' : 'Noch keine Werte eingetragen.'}</p>
    ${CATS.map(k => { const l = L.filter(x => x[0].k === k.id); return l.length ? `<h3 class="xeh" style="background:${PAL[k.id][0]}">${k.n}</h3><div class="card xec">${l.map(row).join('')}</div>` : ''; }).join('')}</main>`;
}
Object.assign(actions, { ewSex: ({ v }) => { ui.ewSex = v; render(); } });

/* ---------- Datenblatt: eine A4-Seite je Person ---------- */
const EB_AC = { ok: '#2f7d4a', fehlt: '#c27a2a', bef: '#5b6fb0', vk: '#8a94a0', kg: '#a24f9c' };
const ebOpt = () => Object.assign({ ma: 1, no: 0, att: 1, ew: 1, ewd: '', ln: 1, off: [] }, db.cfg.eb);
const ebEwList = (c, L) => { const links = L.map(s => ewLinks(c, s)); return has(c, 'sport') ? ewDiscs().filter(d => links.some(l => ewData(c, [l], d).length > 1)) : []; };
/* ---------- Klug-und-Fit-Blatt: Einzelblatt, Netz und Gesamtansicht der Klasse ---------- */
// Punkte 1 bis 5 wie bei Klug & Fit (3 = Durchschnitt, 5 = das Beste). Grenzen der Tabelle in data.js = M+1s, M+0,5s, M−0,5s, M−1s
const KFT = [['kf_20', 'Schnelligkeit', 1], ['kf_sw', 'Sprungkraft', 0], ['kf_kz', 'Kraft', 0], ['kf_bum', 'Koordination', 1], ['kf_lauf', 'Ausdauer', 0]].map(([id, f, dec]) => { const d = discOf(id); return { id, d, n: d.n, f, u: d.u, dec }; });
const KFL = [['fleißig üben!', '#c43d34', '#f8dedb'], ['bitte üben!', '#e0812b', '#fce8d3'], ['passabel', '#d9b100', '#fbf2c4'], ['gut', '#86b03c', '#e8f2d3'], ['super', '#2f8a4d', '#d3ecd9']];
const KFN = '#14539a', KFI = '#16202b', KFM = '#52606e';
const kfOpt = () => Object.assign({ art: 'a', bd: 1, k: 1, y: 1, net: 0, ln: 0, gp: 1, gm: 1, gy: 1 }, db.cfg.kfb);
const kfArt = (c, who) => { const a = has(c, 'sport') ? kfOpt().art : 'a'; return who === 'k' ? a : { g: 'k', l: 'e' }[a] || a; };
const kfSx = s => (s.s === 'W' ? 'W' : 'M');
const kfCut = (id, sx, jg) => { const t = discOf(id).t[sx]; let j = jg; while (j > 1 && !t[j]) j--; return t[j].map(Number); };
const kfPts = (id, sx, jg, v) => { const c = kfCut(id, sx, jg), lo = c[0] < c[3], M = (c[1] + c[2]) / 2, z = (lo ? M - v : v - M) / Math.abs(c[2] - c[1]); return Math.max(1, Math.min(5, z > 0.5 ? 2.5 + 2 * z : z < -0.5 ? 3.5 + 2 * z : 3 + z)); };
const kfLv = q => { const p = Math.round(q * 10) / 10; return KFL[p < 1.5 ? 0 : p < 2.5 ? 1 : p < 3.5 ? 2 : p < 4.5 ? 3 : 4]; };
const kfDe = (v, n = 1) => (v == null ? '–' : v.toFixed(n).replace('.', ','));
const kfV = (t, v) => (v == null ? '–' : t.dec && Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? kfDe(v, 2) : t.dec || Number.isInteger(v) ? kfDe(v, t.dec) : kfDe(v));
const kfKg = v => kfDe(v).replace(',0', '');
const kfSd = a => { a = a.filter(x => x != null); if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((p, x) => p + (x - m) ** 2, 0) / (a.length - 1)); };
const kfMix = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.55 + 255 * 0.45).toString(16).padStart(2, '0')).join('');
const kfTx = (X, Y, s, o = {}) => `<text x="${X}" y="${Y}" text-anchor="${o.a || 'middle'}" font-size="${o.s || 12}" font-weight="${o.w || 400}" fill="${o.f || KFM}">${s}</text>`;
const kfPX = (p, W) => (p - 0.5) / 5 * W;
const kfZones = (W, h) => KFL.map((l, i) => `<rect x="${i * W / 5 + (i ? 1 : 0)}" y="0" width="${W / 5 - (i && i < 4 ? 2 : 1)}" height="${h}" fill="${l[2]}"/>`).join('');
const kfBar = (p, W, Y, h, old) => `<path d="M0 ${Y}H${kfPX(p, W) - 4}q4 0 4 4V${Y + h - 4}q0 4 -4 4H0Z" fill="${old ? kfMix(kfLv(p)[1]) : kfLv(p)[1]}"/>`;
const kfScale = W => `<svg width="${W}" height="34">${KFL.map((l, i) => kfTx((i + 0.5) * W / 5, 13, l[0], { s: W < 380 ? 10.5 : 12, w: 600, f: KFI }) + kfTx((i + 0.5) * W / 5, 29, i + 1)).join('')}</svg>`;
const kfPill = p => (p == null ? '–' : `<b class="kf-pill" style="background:${kfLv(p)[2]}">${kfDe(p)}</b>`);
const kfLvl = () => `<div class="kf-lvl">${KFL.map((l, i) => `<span><i style="background:${l[1]}"></i>${i + 1} ${l[0]}</span>`).join('')}</div>`;
// BMI-Grenzen im Alter a (P10, P90, P97)
const kfRef = (sx, age) => { const R = BMI_REF[sx], a = Math.min(17, Math.max(10, age)), l = Math.floor(a), h = Math.min(17, l + 1); return R[l].slice(0, 3).map((v, i) => v + (R[h][i] - v) * (a - l)); };
// Werte einer Person in einem Schuljahr: v Messwerte, p Punkte, lk Mittelwert der Punkte, bm Größe/Gewicht/BMI
function kfYear(L, sems) {
  const { c, s } = L, sx = kfSx(s), v = KFT.map(t => { const b = rawBest(t.d, sems.flatMap(m => (S(c, m).res[s.id] || {})[t.id] || [])); return b == null ? null : num(b); });
  const p = v.map((x, i) => (x == null ? null : kfPts(KFT[i].id, sx, c.jg, x))), o = sems.slice().reverse().map(m => S(c, m).bmi[s.id]).find(q => bmiOf(q) != null), y = syStart(c.year || curSY());
  return { y, jg: c.jg, v, p, lk: mean(p), bm: o ? { h: num(o.h), w: num(o.w), b: bmiOf(o), ref: kfRef(sx, ageOf(c, s, y === syStart(curSY()) ? undefined : `${y + 1}-01-15`)) } : null };
}
const kfNow = (c, s, sm) => kfYear({ c, s }, sm ? [sm] : [1, 2]);
const kfAny = Y => Y.lk != null || !!Y.bm;
// Frühere Schuljahre mit Werten, das jüngste zuerst; l = Beschriftung (bei wiederholter Klasse mit Schuljahr)
function kfOld(c, s, bd) {
  const a = ewLinks(c, s).slice(0, -1).map(L => kfYear(L, [1, 2])).filter(Y => Y.lk != null || (bd && Y.bm)).reverse();
  a.forEach(Y => { Y.l = Y.jg + '. Klasse' + (Y.jg === c.jg || a.some(Z => Z !== Y && Z.jg === Y.jg) ? ` ${String(Y.y).slice(2)}/${String(Y.y + 1).slice(2)}` : ''); }); return a;
}
// Durchschnitt der Klasse je Test, erst ab drei Personen, damit niemand erkennbar ist
function kfAvg(c, sm) { const Y = c.st.map(s => kfNow(c, s, sm)), m = a => { a = a.filter(x => x != null); return a.length > 2 ? mean(a) : null; }; return { p: KFT.map((_, i) => m(Y.map(y => y.p[i]))), lk: m(Y.map(y => y.lk)) }; }
const kfHead = (h, sub, r) => `<header><div><h1>${esc(h)}</h1><p>${esc(sub)}</p></div><div class="kf-hr"><span class="kf-ki">Klug und Fit</span><p>${r}</p></div></header>`;
const kfPage = (h, b, f) => `<div class="eb-a4"><div class="eb-in kf-in">${h}${b}${f ? `<footer>${f}</footer>` : ''}</div></div>`;
const kfLines = n => `<section class="eb-ln"><h2>Für das Gespräch</h2>${'<div></div>'.repeat(n)}</section>`;
const kfLegBar = (l, m) => `<span><svg width="26" height="${m ? 9 : 14}">${['#e0812b', '#d9b100', '#86b03c'].map((q, i) => `<rect x="${i * 9}" width="${i === 2 ? 8 : 9}" height="${m ? 9 : 14}" fill="${m ? kfMix(q) : q}"/>`).join('')}</svg>${l}</span>`;
const kfLegK = `<span><svg width="6" height="18"><rect x="1" width="3.5" height="18" fill="${KFN}"/></svg>Durchschnitt der Klasse</span>`;
function kfRow(t, i, N, O, k, sx, jg, hasK, many) {
  const W = hasK ? 352 : 385, no = O.length, bh = no ? (many ? 17 : 20) : 22, y0 = no ? (many ? 3 : 4) : 7, pp = many ? 11.3 : 17, TH = no ? (many ? 26 : 34) + no * pp : 36, c = kfCut(t.id, sx, jg).reverse();
  let q = kfZones(W, TH), j = 0; if (N.p[i] != null) q += kfBar(N.p[i], W, y0, bh); else q += kfTx(5, y0 + bh / 2 + 4, 'Heuer kein Wert', { a: 'start', s: 11 });
  O.forEach(Y => { if (Y.p[i] == null) return; const y = (many ? 23 : 30) + j++ * pp; q += kfBar(Y.p[i], W, y, many ? 10.2 : 11, 1) + kfTx(5, y + (many ? 8.7 : 9.3), `${Y.l}: ${kfV(t, Y.v[i])}`, { a: 'start', s: many ? 9.5 : 10, w: 600, f: KFI }); });
  if (k != null) { const x = kfPX(k, W), h = no ? (many ? 22 : 28) : 36; q += `<rect x="${x - 2.5}" y="0" width="5" height="${h}" fill="#fff"/><rect x="${x - 1.75}" y="0" width="3.5" height="${h}" fill="${KFN}"/>`; }
  q += c.map((v, n) => kfTx((n + 1) * W / 5, TH + 13, kfDe(v, t.dec), { s: 11 })).join('');
  const l = N.p[i] == null ? null : kfLv(N.p[i]);
  return `<div class="kf-r"><div class="kf-nm"><b>${t.n}</b><small>${t.f}</small></div><div class="kf-va"><b>${kfV(t, N.v[i])}</b>${N.v[i] == null ? '' : ' ' + t.u}</div><svg width="${W}" height="${TH + 17}">${q}</svg><div class="kf-pt"><b>${kfDe(N.p[i])}</b>${l ? `<span><i style="background:${l[1]}"></i>${l[0]}</span>` : ''}</div>${hasK ? `<div class="kf-kl">${kfDe(k)}</div>` : ''}</div>`;
}
const KFB = [['darunter', '#d6e2ef'], ['Normalbereich', '#cfe9d8'], ['darüber', '#fbe8c8'], ['deutlich darüber', '#f6d6c4']];
function kfBody(N, O) {
  const R = [N, ...O].filter(Y => Y.bm); if (!R.length) return ''; const H = R[0], one = R.length === 1, W = one ? 390 : 400;
  const a = Math.min(12, ...R.map(Y => Math.floor(Y.bm.b) - 1)), b = Math.max(32, ...R.map(Y => Math.ceil(Y.bm.b) + 1)), X = v => (v - a) / (b - a) * W, e = r => [a, ...r, b];
  const zo = (r, y, h) => KFB.map((z, k) => { const E = e(r); return `<rect x="${X(E[k]) + (k ? 1 : 0)}" y="${y}" width="${Math.max(0, X(E[k + 1]) - X(E[k]) - 2)}" height="${h}" fill="${z[1]}"/>`; }).join('');
  const lab = y => { const E = e(H.bm.ref), g = X(E[3]) - X(E[2]) < 62; return KFB.map((z, k) => kfTx(g && k === 2 ? X(E[3]) - 5 : g && k === 3 ? X(E[3]) + 5 : (X(E[k]) + X(E[k + 1])) / 2, y, z[0], { s: 11, a: g && k === 2 ? 'end' : g && k === 3 ? 'start' : 'middle', w: k === 1 ? 700 : 400, f: k === 1 ? KFI : KFM })).join(''); };
  const nr = y => H.bm.ref.map(v => kfTx(X(v), y, kfDe(v), { s: 11 })).join(''), kg = `${Math.round(H.bm.ref[0] * (H.bm.h / 100) ** 2)}–${Math.round(H.bm.ref[1] * (H.bm.h / 100) ** 2)} kg`, hd = '<h2>Körperdaten</h2>';
  if (one) return `${hd}<section class="kf-bm"><div class="kf-bd"><div><b>${kfKg(H.bm.h)}</b> cm<small>Größe</small></div><div><b>${kfKg(H.bm.w)}</b> kg<small>Gewicht</small></div><div><b>${kfDe(H.bm.b)}</b><small>BMI</small></div></div><div><svg width="${W}" height="64" style="overflow:visible">${zo(H.bm.ref, 20, 22)}${lab(58)}${nr(14)}<circle cx="${X(H.bm.b)}" cy="31" r="7" fill="${KFI}" stroke="#fff" stroke-width="2"/></svg><p>${H === N ? '' : `Werte aus der ${H.l}. `}Normalbereich für das Gewicht: ${kg}.</p></div></section>`;
  const row = Y => { const he = Y === N, h = he ? 22 : 17, x = X(Y.bm.b); return `<tr class="${he ? 'he' : ''}"><td>${he ? Y.jg + '. Klasse' : Y.l}</td><td>${kfKg(Y.bm.h)}</td><td>${kfKg(Y.bm.w)}</td><td><b>${kfDe(Y.bm.b)}</b></td><td><svg width="${W}" height="${h}" style="display:block;overflow:visible">${zo(Y.bm.ref, 0, h)}${he ? `<circle cx="${x}" cy="11" r="9" fill="${KFI}" stroke="#fff" stroke-width="1.5"/>` + kfTx(x, 15, Y.jg, { s: 11.5, w: 700, f: '#fff' }) : `<circle cx="${x}" cy="8.5" r="7.3" fill="#fff" stroke="${KFI}" stroke-width="1.6"/>` + kfTx(x, 12.2, Y.jg, { s: 10.5, w: 700, f: KFI })}</svg></td></tr>`; };
  return `${hd}<section><table class="kf-by"><tr><th></th><th>Größe<br>cm</th><th>Gewicht<br>kg</th><th><br>BMI</th><th><svg width="${W}" height="28" style="display:block;overflow:visible">${lab(10)}${nr(25)}</svg></th></tr>${R.map(row).join('')}</table><p class="kf-p">Die Zahl im Punkt ist die Klasse. Normalbereich für das Gewicht${H === N ? ' heuer' : ''}: ${kg}.</p></section>`;
}
function kfNet(N, O, K, tight) {
  const W = 718, k0 = tight ? 0.74 : 1, R = 205 * k0, CX = 359, CY = R + 73, H = Math.round(CY + R * 0.81 + 76), G = '#2a8a7a', P = (i, p) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5, r = p / 5 * R; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
  const poly = (a, q) => (a.filter(p => p != null).length < 3 ? '' : `<polygon points="${a.map((p, i) => (p == null ? '' : P(i, p).map(n => n.toFixed(1)).join())).filter(Boolean).join(' ')}" ${q}/>`), F = O.filter(Y => Y.p.filter(p => p != null).length > 2).pop();
  let q = [5, 4, 3, 2, 1].map(k => poly(Array(5).fill(k), `fill="${k === 5 ? '#f6f8fb' : 'none'}" stroke="${k === 3 ? '#7b8794' : '#d5dce4'}" stroke-width="${k === 3 ? 1.8 : 1}" ${k === 3 ? 'stroke-dasharray="6 5"' : ''}`)).join('') + KFT.map((t, i) => { const [a, b] = P(i, 5); return `<line x1="${CX}" y1="${CY}" x2="${a}" y2="${b}" stroke="#d5dce4"/>`; }).join('');
  q += poly(N.p, `fill="${G}" fill-opacity=".18" stroke="${G}" stroke-width="3.5" stroke-linejoin="round"`);
  if (F) q += poly(F.p, 'fill="none" stroke="#c27a2a" stroke-width="2.6" stroke-dasharray="1 6" stroke-linecap="round"');
  if (K) q += poly(K.p, `fill="none" stroke="${KFN}" stroke-width="2.4" stroke-dasharray="10 5"`);
  q += [1, 2, 3, 4, 5].map(k => kfTx(CX - 9, P(0, k)[1] + 4, k, { a: 'end', s: 11, w: 600 }).replace('<text', '<text paint-order="stroke" stroke="#fff" stroke-width="4"')).join('');
  KFT.forEach((t, i) => { const [c, d] = P(i, 5.45), an = ['middle', 'start', 'start', 'end', 'end'][i], y = d + [-22, -8, 10, 10, -8][i]; if (N.p[i] != null) { const [a, b] = P(i, N.p[i]); q += `<circle cx="${a}" cy="${b}" r="6.5" fill="${G}" stroke="#fff" stroke-width="2"/>`; } q += kfTx(c, y, t.f, { a: an, s: 15, w: 700, f: KFI }) + kfTx(c, y + 17, `${t.n}: <tspan font-weight="700" fill="${KFI}">${kfDe(N.p[i])}</tspan>`, { a: an, s: 12.5 }); });
  const L = (c, w, d, l, r) => `<span><svg width="30" height="8"><line x1="2" x2="28" y1="4" y2="4" stroke="${c}" stroke-width="${w}" ${d ? `stroke-dasharray="${d}"` : ''} ${r ? 'stroke-linecap="round"' : ''}/></svg>${l}</span>`, Q = O.filter(Y => Y.lk != null);
  const rows = KFT.map((t, i) => [t.n, t.f, Y => Y.p[i], K && K.p[i]]).concat([['Gesamtergebnis', '', Y => Y.lk, K && K.lk]]);
  return `<h2>Die fünf Tests im Überblick</h2><div class="kf-leg">${L(G, 3.5, '', 'Heuer')}${F ? L('#c27a2a', 2.6, '1 6', F.l, 1) : ''}${K ? L(KFN, 2.4, '10 5', 'Durchschnitt der Klasse') : ''}${L('#7b8794', 1.8, '6 5', 'Durchschnitt Österreich (3)')}</div><svg width="${W}" height="${H}" style="display:block">${q}</svg>
    <h2>Punkte</h2><table class="kf-ct"><tr><th>Test</th><th>Heuer</th>${Q.map(Y => `<th>${Y.l}</th>`).join('')}${K ? `<th class="kf-kl">Ø Klasse</th>` : ''}</tr>${rows.map(([n, f, g, k], i) => `<tr${i === 5 ? ' class="ges"' : ''}><td><b>${n}</b><small>${f}</small></td><td>${kfPill(g(N))}</td>${Q.map(Y => `<td>${kfPill(g(Y))}</td>`).join('')}${K ? `<td class="kf-kl">${kfDe(k)}</td>` : ''}</tr>`).join('')}</table>${kfLvl()}`;
}
// Alle Seiten einer Person: Balken, dazu nach Wunsch Netz und leere Zeilen
function kfSheets(c, s, sm, o, avg) {
  const N = kfNow(c, s, sm), O = o.y ? kfOld(c, s, o.bd) : [], Q = O.filter(Y => Y.lk != null), many = Q.length > 3, sx = kfSx(s), K = o.k && (avg || (avg = kfAvg(c, sm))).lk != null ? avg : null, W = K ? 352 : 385, w = sx === 'W' ? 'Mädchen' : 'Burschen', age = s.b ? Math.floor(ageOf(c, s)) : 0;
  const sub = `${s.k || c.name} · Schuljahr ${c.year || curSY()} · ${sx === 'W' ? 'Mädchen' : 'Bursch'}${age ? `, ${age} Jahre` : ''}`, st = 'Stand ' + fmtDate(todayStr()), h = n => kfHead(s.n, sub, (n > 1 ? `Seite ${n} · ` : '') + st), out = [];
  const T = KFT.map((t, i) => ({ t, p: N.p[i] })).filter(x => x.p != null).sort((a, b) => b.p - a.p), hi = T[0], lo = T[T.length - 1], g = N.lk == null ? null : kfLv(N.lk);
  const ti = (l, b) => `<div class="kf-ti"><span>${l}</span>${b}</div>`, sw = (l, x) => `<div><i style="background:${kfLv(x.p)[1]}"></i><span>${l}</span><b>${x.t.f}</b></div>`;
  const top = g ? `<section class="kf-lk"><div class="kf-big" style="border-color:${g[1]}"><b>${kfDe(N.lk)}</b><span>von 5</span></div><div class="kf-lt"><small>Gesamtergebnis heuer</small><strong>${g[0]}</strong></div><div class="kf-tis">${K ? ti('Ø Klasse', `<b>${kfDe(K.lk)}</b>`) : ''}${Q.length ? ti('Frühere Schuljahre', `<div class="kf-g">${Q.map(Y => `<div><em>${Y.l.replace('Klasse', 'Kl.')}</em><b>${kfDe(Y.lk)}</b></div>`).join('')}</div>`) : ''}</div></section>${T.length > 1 && hi.p - lo.p > 0.05 ? `<div class="kf-sw">${sw('Stärke', hi)}${sw('Am meisten zu holen', lo)}</div>` : ''}` : '';
  const bars = g || Q.length ? `<section class="kf-A${Q.length ? '' : ' one'}${many ? ' many' : ''}"><h2>Sportmotorische Tests</h2><div class="kf-leg">${kfLegBar('Heuer')}${Q.length ? kfLegBar('Frühere Schuljahre', 1) : ''}${K ? kfLegK : ''}</div><div class="kf-r hd"><div class="kf-nm">Test</div><div class="kf-va">Ergebnis</div>${kfScale(W)}<div class="kf-pt">Punkte</div>${K ? '<div class="kf-kl">Ø<br>Klasse</div>' : ''}</div>${KFT.map((t, i) => kfRow(t, i, N, Q, K && K.p[i], sx, c.jg, !!K, many)).join('')}</section>` : '';
  const ft = `Die Punkte vergleichen mit gleichaltrigen ${w} in Österreich (Normwerte von Klug &amp; Fit): <b>3 ist der Durchschnitt, 5 ist das Beste.</b> Es sind keine Schulnoten. Die kleinen Zahlen unter den Balken sind die Grenzen der Stufen.`, net = o.net && T.length > 2, on1 = o.ln && !O.length;
  out.push(kfPage(h(1), top + bars + (o.bd ? kfBody(N, O) : '') + (on1 ? kfLines(3) : '') || '<p class="m">Noch keine Klug-und-Fit-Werte eingetragen.</p>', ft));
  if (net) out.push(kfPage(h(2), kfNet(N, O, K, o.ln && !on1) + (o.ln && !on1 ? kfLines(4) : ''), `Je weiter außen, desto besser. <b>3 ist der Durchschnitt, 5 ist das Beste.</b> Es sind keine Schulnoten. Verglichen wird mit gleichaltrigen ${w} in Österreich (Normwerte von Klug &amp; Fit).`));
  else if (o.ln && !on1) out.push(kfPage(h(2), kfLines(14), ''));
  return out;
}
// Gesamtansicht: Durchschnitt mit Streuung, Punkte und Messwerte aller Personen
function kfClass(c, sm, o) {
  const L = c.st.map(s => ({ s, N: kfNow(c, s, sm) })), y0 = syStart(c.year || curSY()), by = {}, W = 400;
  if (o.gy) c.st.forEach(s => ewLinks(c, s).slice(0, -1).forEach(l => { const Y = kfYear(l, [1, 2]); if (Y.lk != null) (by[Y.y] = by[Y.y] || []).push(Y); }));
  const P = Object.keys(by).map(Number).sort((a, b) => b - a).map(y => ({ l: `${c.jg - (y0 - y)}. Klasse`, p: KFT.map((_, i) => mean(by[y].map(Y => Y.p[i]))), lk: mean(by[y].map(Y => Y.lk)) }));
  const col = f => L.map(x => f(x.N)).filter(v => v != null), sub = `Schuljahr ${c.year || curSY()} · ${c.st.length} Personen`, out = [], hd = () => kfHead('Klasse ' + c.name, sub, `Gesamtansicht${out.length ? `, Seite ${out.length + 1}` : ''}<br>Stand ${fmtDate(todayStr())}`);
  const row = (n, f, a, old) => {
    const m = mean(a), sd = kfSd(a), pv = old.filter(x => x.v != null), H = P.length ? 24 + P.length * 12 : 30; let q = kfZones(W, H);
    if (m != null) q += kfBar(m, W, 3, 18); pv.forEach((x, k) => { const Y = 24 + k * 12; q += kfBar(x.v, W, Y, 10, 1) + kfTx(5, Y + 8.5, `${x.l}: ${kfDe(x.v)}`, { a: 'start', s: 9.5, w: 600, f: KFI }); });
    if (sd != null) { const l = kfPX(Math.max(1, m - sd), W), r = kfPX(Math.min(5, m + sd), W); q += `<path d="M${l} 12H${r}M${l} 7V17M${r} 7V17" stroke="${KFI}" stroke-width="1.8" fill="none"/>`; }
    return `<div class="kf-r kf-c"><div class="kf-nm"><b>${n}</b><small>${f}</small></div><svg width="${W}" height="${H + 4}">${q}</svg><div class="kf-pt"><b>${kfDe(m)}</b>${m == null ? '' : `<span><i style="background:${kfLv(m)[1]}"></i>${kfLv(m)[0]}</span>`}</div><div class="kf-kl">${kfDe(sd)}</div></div>`;
  };
  const avg = `<h2>Durchschnitt der Klasse</h2><div class="kf-leg">${kfLegBar('Heuer')}${P.length ? kfLegBar('Frühere Schuljahre', 1) : ''}<span><svg width="26" height="12"><path d="M1 6H25M1 1V11M25 1V11" stroke="${KFI}" stroke-width="1.8"/></svg>Streuung</span></div><div class="kf-r kf-c hd"><div class="kf-nm">Test</div>${kfScale(W)}<div class="kf-pt">Mittelwert</div><div class="kf-kl">Streuung</div></div>${KFT.map((t, i) => row(t.n, t.f, col(N => N.p[i]), P.map(x => ({ l: x.l, v: x.p[i] })))).join('')}${row('Gesamtergebnis', 'alle fünf Tests', col(N => N.lk), P.map(x => ({ l: x.l, v: x.lk })))}`;
  const age = s => (s.b ? Math.floor(ageOf(c, s)) : '–'), td = p => (p == null ? '<td class="no">–</td>' : `<td style="background:${kfLv(p)[2]}">${kfDe(p)}</td>`), foot = (l, f, n, x) => `<tr class="${l}"><td>${n}</td><td></td><td></td>${x}${f}</tr>`;
  const pt = `<h2 class="kf-h">Punkte heuer</h2><table class="kf-gt"><tr><th>Name</th><th>m/w</th><th>Alter</th><th>BMI</th>${KFT.map(t => `<th>${t.n}</th>`).join('')}<th>Gesamt</th></tr>${L.map(({ s, N }) => `<tr><td>${esc(s.n)}</td><td>${kfSx(s).toLowerCase()}</td><td>${age(s)}</td><td>${N.bm ? kfDe(N.bm.b) : '–'}</td>${N.p.map(td).join('')}${td(N.lk).replace('<td', '<td class="b"')}</tr>`).join('')}${foot('mi', KFT.map((_, i) => `<td>${kfDe(mean(col(N => N.p[i])))}</td>`).join('') + `<td>${kfDe(mean(col(N => N.lk)))}</td>`, 'Mittelwert', `<td>${kfDe(mean(col(N => N.bm && N.bm.b)))}</td>`)}${foot('st', KFT.map((_, i) => `<td>${kfDe(kfSd(col(N => N.p[i])))}</td>`).join('') + `<td>${kfDe(kfSd(col(N => N.lk)))}</td>`, 'Streuung', `<td>${kfDe(kfSd(col(N => N.bm && N.bm.b)))}</td>`)}</table>`;
  const two = o.gp && 205 + 6 * ((P.length ? 24 + P.length * 12 : 30) + 13) + 60 + (L.length + 2) * 20 > 1240; // zu lang für eine lesbare Seite
  out.push(kfPage(hd(), avg + (o.gp && !two ? pt : ''), '')); if (two) out.push(kfPage(hd(), pt, ''));
  if (o.gm) {
    const ms = (f, d) => `<td>${kfDe(f(col(N => N.bm && N.bm.h)), d)}</td><td>${kfDe(f(col(N => N.bm && N.bm.w)), d)}</td>`, mv = f => KFT.map((t, i) => `<td>${kfDe(f(col(N => N.v[i])), t.dec || t.id === 'kf_kz' ? 1 : 0)}</td>`).join('');
    out.push(kfPage(hd(), `<h2>Messwerte heuer</h2><table class="kf-gt big"><tr><th>Name</th><th>m/w</th><th>Alter</th><th>Größe<small>cm</small></th><th>Gewicht<small>kg</small></th>${KFT.map(t => `<th>${t.n}<small>${t.u}</small></th>`).join('')}</tr>${L.map(({ s, N }) => `<tr><td>${esc(s.n)}</td><td>${kfSx(s).toLowerCase()}</td><td>${age(s)}</td><td>${N.bm ? kfKg(N.bm.h) : '–'}</td><td>${N.bm ? kfKg(N.bm.w) : '–'}</td>${KFT.map((t, i) => `<td${N.v[i] == null ? ' class="no"' : ''}>${kfV(t, N.v[i])}</td>`).join('')}</tr>`).join('')}${foot('mi', mv(mean), 'Mittelwert', ms(mean, 0))}${foot('st', mv(kfSd), 'Streuung', ms(kfSd, 0))}</table><p class="kf-p"><b>Streuung</b> (Standardabweichung): Eine kleine Zahl heißt, die Klasse ist ähnlich stark. Eine große Zahl heißt, es gibt große Unterschiede.</p>`, ''));
  }
  return out;
}
// Seiten für Ansicht und Druck, je nach gewähltem Blatt
function ebPages(c, who) {
  const a = kfArt(c, who), sm = sem(), W = ebWho(c, who); if (a === 'a') return W.map(s => ebSheet(c, s, sm, ebOpt(), ui.ebPriv));
  if (a === 'e') return W.flatMap(s => eaSheets(c, s, sm)); if (a === 'l') return eaList(c, sm);
  const o = kfOpt(); if (a === 'g') return kfClass(c, sm, o); const avg = kfAvg(c, sm); return W.flatMap(s => kfSheets(c, s, sm, o, avg));
}
const kfHas = (c, s) => kfAny(kfNow(c, s, sem()));
function kfMenu(c, who, sw) {
  const a = kfArt(c, who), G = who === 'k', o = kfOpt(), k = (x, t, sub) => sw('kf:' + x, t, o[x], sub), pc = (v, l, p) => `<button class="chip pc ${a === v ? 'on' : ''}" aria-pressed="${a === v}" style="--c:${p[0]};--d:${p[1]}" ${A('ebArt', v)}>${l}</button>`;
  const pick = has(c, 'sport') ? `<h3>Welches Blatt?</h3>${G ? `<div class="chips">${pc('a', 'Allgemein', PAL.sport)}</div><div class="chips">${pc('k', 'Klug und Fit einzeln', PAL.kf)}${pc('g', 'Klug und Fit gesamt', PAL.kf)}</div><div class="chips">${pc('e', 'Auswahl einzeln', PAL.koo)}${pc('l', 'Auswahl gesamt', PAL.koo)}</div>` : `<div class="chips wrap">${pc('a', 'Allgemein', PAL.sport)}${pc('k', 'Klug und Fit', PAL.kf)}${pc('e', 'Eigene Auswahl', PAL.koo)}</div>`}` : '';
  const opts = a === 'g' ? k('gp', 'Punkte', 'Tabelle mit allen Personen') + k('gm', 'Messwerte', 'eigene Seite') + k('gy', 'Frühere Schuljahre', 'wenn Werte vorhanden sind') : k('bd', 'Körperdaten', 'Größe, Gewicht und BMI') + k('k', 'Durchschnitt der Klasse', 'nur Punkte, keine Namen') + k('y', 'Frühere Schuljahre', 'wenn Werte vorhanden sind') + k('net', 'Netz', 'zusätzliche Seite zu den Balken') + k('ln', 'Leere Zeilen für das Gespräch');
  return { a, pick, opts };
}
Object.assign(actions, { ebArt: v => { db.cfg.kfb = Object.assign(kfOpt(), { art: v }); save(); render(); } });

/* ---------- Eigene Auswahl: Einzelblatt und Gesamtliste mit angehakten Übungen ---------- */
// db.cfg.eba: on = angehakte Übungen, k = Werte der Mitschüler:innen, a = Durchschnitt der Klasse
const eaOpt = () => Object.assign({ on: [], k: 0, a: 0 }, db.cfg.eba);
const EAC = ['#bfe0c8', '#dfeecb', '#f7efc3', '#f9dfc4', '#f3c9c3'], EAL = ['#cfe8d6', '#e6f1d5', '#faf3cd', '#fae3cb', '#f5d0ca'], EAN = ['Nicht genügend', 'Genügend', 'Befriedigend', 'Gut', 'Sehr gut'];
const eaG = v => Math.max(1, Math.min(5, Math.round(v)));
const eaDe = t => String(t).replace(' 🍕', '').replace(/(\d)\.(\d)/g, '$1,$2');
const eaNm = d => (d.special === 'bmi' ? 'Größe, Gewicht, BMI' : d.special === 'tur' ? 'Gerätturnen' : d.n);
// Werte einer Person je Übung; bei „Jahr“ zählt wie überall der bessere
function eaVals(c, s, sm) {
  const b = kfNow(c, s, sm).bm, C = sportCats(c, sm, s), o = {}; if (b) o.kf_bmi = { txt: `${kfKg(b.h)} cm · ${kfKg(b.w)} kg · BMI ${kfDe(b.b)}`, bm: b };
  CATS.forEach(k => C[k.id].items.forEach(i => { if (!i.off) o[i.d.id] = { txt: eaDe(i.txt), v: i.v, raw: i.raw }; })); return o;
}
const eaCats = (c, V) => CATS.map(k => ({ k, ds: dsFor(k.id, c.jg).filter(d => V.some(v => v[d.id])) })).filter(x => x.ds.length);
const eaHas = (c, s) => { const v = eaVals(c, s, sem()); return eaOpt().on.some(id => v[id]); };
function eaMenu(c, who, sw) {
  const s = who === 'k' ? null : stud(c, who), o = eaOpt(), sm = sem(), V = (s ? [s] : c.st).map(x => eaVals(c, x, sm)), K = eaCats(c, V), n = K.reduce((a, x) => a + x.ds.filter(d => o.on.includes(d.id)).length, 0);
  if (!K.length) return `<p class="muted">${sm ? `Im ${sm}. Semester` : 'In diesem Schuljahr'} sind noch keine Werte eingetragen.</p>`;
  return `<h3 class="eah">Welche Werte?<small>${n ? n + ' ausgewählt' : 'bitte anhaken'}</small></h3>${K.map(({ k, ds }) => { const m = ds.filter(d => o.on.includes(d.id)).length, all = m === ds.length; return `<div class="eac"><div class="eak" style="background:${PAL[k.id][0]}"><b>${k.n}</b><span>${m} von ${ds.length}</span><button aria-label="${k.n}: ${all ? 'keine' : 'alle'}" ${A('eaAll', { ids: ds.map(d => d.id), on: !all })}>${all ? 'Keine' : 'Alle'}</button></div>${ds.map(d => { const on = o.on.includes(d.id); return `<button class="ear${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" ${A('eaSel', d.id)}><i>${on ? '✓' : ''}</i><span>${esc(eaNm(d))}</span><small>${esc(s ? V[0][d.id].txt : V.filter(v => v[d.id]).length + ' von ' + V.length)}</small></button>`; }).join('')}</div>`; }).join('')}
    ${kfArt(c, who) === 'e' ? `<h3>Vergleich mit der Klasse</h3><div class="card">${sw('ea:k', 'Werte der Mitschüler:innen', o.k, 'graue Punkte, ohne Namen')}${sw('ea:a', 'Durchschnitt der Klasse', o.a, 'gestrichelte Linie mit Ø')}</div>` : ''}`;
}
Object.assign(actions, {
  eaSel: id => { const o = eaOpt(); o.on = o.on.includes(id) ? o.on.filter(x => x !== id) : o.on.concat(id); db.cfg.eba = o; save(); render(); },
  eaAll: ({ ids, on }) => { const o = eaOpt(); o.on = o.on.filter(x => !ids.includes(x)).concat(on ? ids : []); db.cfg.eba = o; save(); render(); }
});
const eaHead = (n, sub, x) => `<header><div><h1>${esc(n)}</h1><p>${esc(sub)}</p></div><p>${x || ''}Stand ${fmtDate(todayStr())}</p></header>`;
const eaSub = (c, sm) => `Sport · ${sm ? sm + '. Semester' : 'Schuljahr'} ${c.year || curSY()}`;
// Platz auf der Notenskala: fünf gleich breite Felder von 5 bis 1
const eaPos = v => { const g = eaG(v); return ((5 - g) + (g === 1 ? 0.5 : Math.min(1, Math.max(0, (g + 0.4 - v) / 0.8)))) / 5; };
function eaSheets(c, s, sm) {
  const o = eaOpt(), v = eaVals(c, s, sm), ds = eaCats(c, [v]).flatMap(x => x.ds).filter(d => o.on.includes(d.id)), cmp = o.k || o.a, V = cmp ? c.st.filter(x => x !== s).map(x => eaVals(c, x, sm)) : [], W = 718, w = W / 5, TX = '#16202b', MU = '#52606e';
  const bars = ds.filter(d => v[d.id].v != null), txt = ds.filter(d => v[d.id].v == null), pages = [], MX = 850; let pg = null, h = 0;
  bars.map(d => [d, 56]).concat(txt.map(d => [d, 32])).forEach(([d, x]) => { if (!pg || h + x > MX) { pages.push(pg = { b: [], t: [] }); h = 0; } h += x; pg[x === 56 ? 'b' : 't'].push(d); });
  return pages.map((P, pi) => {
    const n = P.b.length, H = n ? Math.min(84, Math.floor((MX - P.t.length * 32) / n)) : 0, b = Math.min(34, H - 33), r = Math.min(6, b / 5), T = n ? 30 : 0, X = z => eaPos(z) * W; let any = 0, anyA = 0;
    const row = (d, i) => {
      const y = T + i * H, m = y + 25 + b / 2, i0 = v[d.id], kl = V.map(z => z[d.id] && z[d.id].v).filter(z => z != null), ok = kl.length >= 2, av = o.a && ok ? mean(own(s) ? kl.concat(i0.v) : kl) : null, L = [[], [], []];
      const dots = o.k && ok ? kl.slice().sort((p, q) => p - q).map(z => { any = 1; const x = X(z); let l = [0, 1, 2].find(l => L[l].every(q => Math.abs(q - x) >= 2 * r - 1)); if (l == null) l = L.map((a, j) => [Math.min(...a.map(q => Math.abs(q - x))), j]).sort((p, q) => q[0] - p[0])[0][1]; L[l].push(x); return `<circle cx="${x.toFixed(1)}" cy="${(m + [0, -1, 1][l] * (2 * r - 1.5)).toFixed(1)}" r="${r}" fill="#8a97a5" stroke="#fff" stroke-width="1.2"/>`; }).join('') : ''; if (av != null) anyA = 1;
      const ax = av == null ? 0 : X(av).toFixed(1), al = (c1, c2, q) => `<line x1="${ax}" x2="${ax}" y1="${y + 22}" y2="${y + 28 + b}" stroke="${c1}" stroke-width="${c2}" ${q || ''}/>`;
      return `<text x="0" y="${y + 17}" font-size="19" font-weight="700" fill="${TX}">${esc(eaNm(d))}</text><text x="${W}" y="${y + 17}" text-anchor="end" font-size="17" fill="${TX}"><tspan font-weight="700">${esc(i0.txt)} · Note ${fmt(i0.v)}</tspan>${av != null ? `<tspan fill="${MU}" font-size="15" dx="12">Ø ${fmt(av)}</tspan>` : ''}</text>${EAC.map((q, j) => `<rect x="${(4 - j) * w + 1}" y="${y + 25}" width="${w - 2}" height="${b}" rx="4" fill="${q}"/>`).join('')}${dots}${av != null ? al('#fff', 5) + al(TX, 2.2, 'stroke-dasharray="5 2.5"') : ''}<circle cx="${X(i0.v).toFixed(1)}" cy="${m}" r="${Math.min(11, b / 2 - 2)}" fill="${TX}" stroke="#fff" stroke-width="2.5"/>`;
    };
    const own = x => c.st.includes(x), rows = P.b.map(row).join(''), svg = n ? `<svg class="ea-s" width="${W}" height="${T + n * H}">${EAN.map((t, j) => `<text x="${j * w + w / 2}" y="12" text-anchor="middle" font-size="14.5" font-weight="600" fill="${MU}">${t}</text>`).join('')}${rows}</svg>` : '';
    const leg = any || anyA ? `<p class="ea-lg"><span><i style="background:${TX}"></i>${esc(s.n)}</span>${any ? '<span><i style="background:#8a97a5"></i>andere in der Klasse, ohne Namen</span>' : ''}${anyA ? `<span><svg width="4" height="16"><line x1="2" x2="2" y1="0" y2="16" stroke="${TX}" stroke-width="2.2" stroke-dasharray="5 2.5"/></svg>Durchschnitt der Klasse</span>` : ''}</p>` : '';
    return `<div class="eb-a4"><div class="eb-in">${eaHead(s.n, `${s.k || c.name} · ${eaSub(c, sm)}`, pages.length > 1 ? `Seite ${pi + 1} von ${pages.length}<br>` : '')}${leg}${svg}${P.t.map(d => `<div class="ea-t"><b>${esc(eaNm(d))}</b><span>${esc(v[d.id].txt)}</span></div>`).join('')}</div></div>`;
  });
}
// Ganze Klasse: bis 10 Spalten Hochformat, darüber Querformat, ab 17 Spalten weitere Seiten
function eaList(c, sm) {
  const on = eaOpt().on, V = c.st.map(s => eaVals(c, s, sm)), cols = eaCats(c, V).flatMap(({ k, ds }) => ds.filter(d => on.includes(d.id)).flatMap(d => (d.special === 'bmi' ? [['Größe', 'cm', 'h', 0], ['Gewicht', 'kg', 'w', 0], ['BMI', '', 'b', 1]].map(([n, u, f, z]) => ({ k, n, u, t: x => (x.bm ? (z ? kfDe(x.bm[f]) : kfKg(x.bm[f])) : ''), a: L => { const m = mean(L.map(x => x.bm && x.bm[f])); return m == null ? '' : z ? kfDe(m) : kfDe(m, 0); }, d }))
    : [{ k, d, n: eaNm(d).replace(' (230 m)', ''), u: d.special === 'tur' ? (V.some(x => x[d.id] && x[d.id].raw != null) ? 'Punkte' : '') : d.fmt === 'shuttle' ? '' : d.fmt === 'time' ? 'min' : d.rate || d.pf ? '' : ewU(d), g: 1, t: x => { if (d.pf) return x.txt === d.pf.l[0] ? '✓' : '✗'; if (d.special === 'sw') return x.txt.split(' + ').map(z => z[0]).join('+'); if (d.special === 'tur' && x.raw == null || d.lv && x.txt.length > 9) return ''; const u = d.special === 'tur' ? 'P' : d.u; return u && x.txt.endsWith(' ' + u) ? x.txt.slice(0, -u.length - 1) : x.txt; }, a: L => { const m = d.fmt === 'shuttle' ? null : mean(L.map(x => x.raw)); return m == null ? '' : ewFmt(d, m); } }])));
  const q = cols.length > 10, mx = q ? 16 : 10, N = Math.ceil(cols.length / mx), per = Math.ceil(cols.length / N), pages = []; for (let i = 0; i < cols.length; i += per) pages.push(cols.slice(i, i + per));
  const rh = Math.max(14, Math.min(q ? 24 : 31, Math.floor((q ? 460 : 770) / (c.st.length + 1)))), fs = Math.min(q ? 12.5 : 13.5, rh * 0.72);
  return pages.map((C, pi) => {
    const G = []; C.forEach(x => { const l = G[G.length - 1]; if (l && l.k === x.k) l.n++; else G.push({ k: x.k, n: 1 }); });
    const em = v => (v == null ? '' : `<em>${fmt(v)}</em>`), body = c.st.map((s, i) => `<tr><td${s.n.length > 17 ? ` style="font-size:${Math.max(8, fs * 17 / s.n.length).toFixed(1)}px"` : ''}>${esc(s.n)}</td>${C.map(x => { const z = V[i][x.d.id]; if (!z) return '<td class="no">–</td>'; const t = x.t(z); return `<td${t.length > 6 ? ' class="eax"' : ''}${x.g && z.v != null ? ` style="background:${EAL[eaG(z.v) - 1]}"` : ''}>${esc(t)}${x.g ? em(z.v) : ''}</td>`; }).join('')}</tr>`).join('');
    const ft = C.map(x => { const L = V.map(z => z[x.d.id]).filter(Boolean); return `<td>${esc(x.a(L))}${x.g ? em(mean(L.map(z => z.v))) : ''}</td>`; }).join('');
    return `<div class="eb-a4${q ? ' eaq' : ''}"><div class="ea-in">${eaHead(c.name, eaSub(c, sm), pages.length > 1 ? `Seite ${pi + 1} von ${pages.length}<br>` : '')}<table class="ea-l" style="font-size:${fs}px;--rh:${rh}px"><tr class="h"><td></td>${G.map(x => `<td colspan="${x.n}" style="background:${PAL[x.k.id][0]}">${x.n === 1 ? { kf: 'K+F', la: 'Leicht.', ge: 'Turnen', sw: 'Schw.', ko: 'Kond.', koo: 'Koord.', sp: 'Spiel' }[x.k.id] : x.k.n}</td>`).join('')}</tr><tr class="u"><td>Name</td>${C.map(x => `<td><div><span>${esc(x.n)}${x.u ? ` <small>${esc(x.u)}</small>` : ''}</span></div></td>`).join('')}</tr>${body}<tr class="f"><td>Durchschnitt</td>${ft}</tr></table><p class="ea-lg n">${EAL.map((x, i) => `<span><i style="background:${x}"></i>Note ${i + 1}</span>`).join('')}${C.some(x => x.d.special === 'sw') ? '<span>F = Fahrten, A = Allround, H = Helfer</span>' : ''}</p></div></div>`;
  });
}

/* ---------- Allgemeines Datenblatt ---------- */
function ebSheet(c, s, sm, o, priv) {
  const T = v => `<b>${fmt(v)}</b>`, sub = ALLS.filter(k => has(c, k) && !o.off.includes(k)), own = c.st.includes(s), sems = sm ? [sm] : [1, 2];
  const box = (l, v, b) => `<div class="eb-nb${b ? ' b' : ''}">${T(v)}<span>${l}</span></div>`, tr = (a, b, g, bg) => `<tr${bg ? ` class="ebk" style="background:${bg}"` : ''}><td>${esc(a)}</td><td>${esc(b)}</td><td>${g}</td></tr>`;
  const sec = (h, b, lg) => `<section${lg ? ' class="lg2"' : ''}><h2>${h}</h2>${b}</section>`, parts = [];
  sub.slice().sort((a, b) => (b === 'sport') - (a === 'sport')).forEach(k => {
    let R, rows = '';
    if (k === 'sport') {
      R = sportAll(c, sm, s);
      // „Jahr“: jede Sportart einmal, beide Semester; der graue Wert zählt nicht
      rows = CATS.map(q => { const cc = R.r.cats[q.id]; return cc.items.length ? tr(q.n, '', cc.mean == null ? '' : fmt(cc.mean), PAL[q.id][0]) + cc.items.map(i => tr(i.d.n + (sm ? '' : ` (${i.sem}. Sem.)`), String(i.txt).replace(' 🍕', ''), i.v == null ? '' : i.off ? `(${fmt(i.v)})` : fmt(i.v)).replace('<tr', i.off ? '<tr class="of"' : '<tr')).join('') : ''; }).join('');
    } else {
      R = geoAll(c, sm, s, undefined, k);
      rows = R.r.items.filter(i => i.g != null).map(i => { const v = (i.e.r || {})[s.id]; return tr(i.e.title, i.e.mode === 'pts' ? `${v}/${i.e.max}` : i.e.mode === 'r4' ? RATE[v - 1] : i.e.mode === 'r5' ? ['++', '+', '○', '−', '−−'][v - 1] : '', fmt(i.g)); }).join('') + (R.r.plus ? tr(R.r.plus === 1 ? '1 Plusaufgabe' : R.r.plus + ' Plusaufgaben', '', '−' + (R.r.plus * db.cfg.geo.plus).toFixed(1).replace('.', ',')) : '');
    }
    parts.push(sec(SN[k], `<div class="eb-nbs">${box('Leistung', R.L)}${box('Mitarbeit', R.M)}${box('Gesamt', R.T, 1)}</div>${rows ? `<table>${rows}</table>` : '<p class="m">Noch keine Leistungen eingetragen.</p>'}`, rows.split('<tr').length > 17));
  });
  if (o.ma) sub.forEach(k => {
    const e = sems.flatMap(x => Object.entries(pmOf(c, k, x, s.id))).sort((a, b) => b[0].localeCompare(a[0])); if (!e.length) return;
    const n = v => e.filter(x => x[1].v === v).length, nt = o.no ? e.filter(x => x[1].n) : [], mx = 12;
    parts.push(sec('Mitarbeit ' + SN[k], `<p class="pm"><i class="p">+</i><b>${n('+')}</b> Plus <i class="n">−</i><b>${n('-')}</b> Minus</p>${nt.length ? `<table class="ml">${nt.slice(0, mx).map(([d, x]) => `<tr><td>${dm(d)}</td><td>${x.v === '+' ? '+' : '−'}</td><td>${esc(x.n)}</td></tr>`).join('')}</table>${nt.length > mx ? `<p class="m">und ${nt.length - mx} ältere Einträge</p>` : ''}` : ''}`));
  });
  if (o.att && own) sub.forEach(k => {
    const [f, t] = periodOf(c, sm ? 'sem' + sm : 'year'), a = attCounts(c, k, f, t); if (!a.days.length) return;
    const l = STATUS[k].map(([q, n]) => [q, n, a.res[s.id][q]]).filter(x => x[2]);
    parts.push(sec('Anwesenheit ' + SN[k], `<div class="eb-at">${l.map(x => `<i style="flex:${x[2]};background:${EB_AC[x[0]]}"></i>`).join('')}</div><p class="lg">${l.map(x => `<span><i style="background:${EB_AC[x[0]]}"></i>${x[2]} ${x[1]}</span>`).join('')}</p>`));
  });
  if (o.ew && sub.includes('sport')) {
    const L = ewLinks(c, s), all = ewDiscs().map(d => [d, ewData(c, [L], d)]).filter(x => x[1].length > 1), q = all.find(x => x[0].id === o.ewd) || (o.ewd ? null : all.sort((a, b) => b[1].length - a[1].length)[0]);
    if (q) parts.push(sec(`Entwicklung: ${esc(q[0].n)}${ewU(q[0]) ? ` (${esc(ewU(q[0]))})` : ''}`, ewChart(q[0], q[1], 330, 170)));
  }
  if (priv && s.note) parts.push(sec('Notiz', `<p class="nt">${esc(s.note)}</p>`));
  const y = c.year || curSY(), t = todayStr();
  return `<div class="eb-a4"><div class="eb-in"><header><div><h1>${esc(s.n)}</h1><p>${esc(s.k || c.name)} · ${sm ? sm + '. Semester' : 'Schuljahr'} ${esc(y)}</p></div><p>Elternsprechtag<br>Stand ${fmtDate(t)}</p></header><div class="eb-co">${parts.join('') || '<p class="m">Nichts ausgewählt.</p>'}</div>${o.ln ? `<section class="eb-ln"><h2>Für das Gespräch</h2>${'<div></div>'.repeat(5)}</section>` : ''}</div></div>`;
}
// Inhalt so weit verkleinern, dass jede Person auf genau eine Seite passt
function ebFit(root) {
  root.querySelectorAll('.eb-in').forEach(e => { for (let z = 1; z > 0.44; z -= 0.04) { e.style.width = (718 / z).toFixed(1) + 'px'; e.style.transform = z === 1 ? '' : `scale(${z.toFixed(2)})`; if (e.classList.contains('kf-in')) { e.style.minHeight = ''; if (e.offsetHeight * z <= 1038) { e.style.minHeight = (1036 / z).toFixed(1) + 'px'; break; } } else if (e.offsetHeight * z <= 1038) break; } });
}
const ebWho = (c, who) => (who === 'k' ? c.st.filter(s => !(ui.ebNo || []).includes(s.id)) : [stud(c, who)].filter(Boolean)).filter(s => ebHas(c, who, s));
// Klug-und-Fit-Blatt und eigene Auswahl nur für Personen mit passenden Werten
const ebHas = (c, who, s) => { const a = kfArt(c, who); return a === 'k' ? kfHas(c, s) : a !== 'e' || eaHas(c, s); };
function Eb(c, who) {
  const s = who === 'k' ? null : stud(c, who); if (who !== 'k' && !s) return ShowList(c);
  if (ui.ebW !== c.id + who) { ui.ebW = c.id + who; ui.ebPriv = 0; ui.ebNo = []; }
  const o = ebOpt(), W = ebWho(c, who), ew = ebEwList(c, s ? [s] : c.st), sm = sem(), own = !s || c.st.includes(s);
  const sw = (k, t, on, sub) => `<button class="xswt" role="switch" aria-checked="${!!on}" ${A('ebT', k)}><span>${t}${sub ? `<small>${sub}</small>` : ''}</span><i class="${on ? 'on' : ''}"></i></button>`;
  const KF = kfMenu(c, who, sw), ea = KF.a === 'e' || KF.a === 'l', g = KF.a === 'g' || KF.a === 'l', none = KF.a !== 'a' && !(s ? [s] : c.st).some(x => (ea ? eaHas : kfHas)(c, x)), off = (g ? !none : W.length) ? '' : 'disabled';
  return `${topBar(g ? 'Gesamtansicht' : s ? 'Datenblatt' : 'Datenblätter', (s ? s.n + ' · ' : '') + c.name + ' · ' + (sm ? sm + '. Semester' : 'Jahr'), s ? `c/${c.id}/show/${who}` : `c/${c.id}/ue`, true)}<main>${semBar()}${KF.pick}
    ${ea ? eaMenu(c, who, sw) : `<h3>Was soll drauf?</h3><div class="card">${KF.a !== 'a' ? KF.opts : `${ALLS.filter(k => has(c, k)).map(k => sw('s:' + k, 'Noten ' + SN[k], !o.off.includes(k))).join('')}${sw('ma', 'Mitarbeit', o.ma, 'Anzahl Plus und Minus')}${o.ma ? sw('no', 'Notizen zur Mitarbeit', o.no, o.no ? 'stehen wörtlich am Blatt' : 'nur die Anzahl steht am Blatt') : ''}${own ? sw('att', 'Anwesenheit', o.att) : ''}${ew.length ? sw('ew', 'Entwicklung', o.ew) + (o.ew ? `<label class="xsel"><select id="ebewd" aria-label="Übung für die Entwicklung"><option value="">Übung mit den meisten Schuljahren</option>${ew.map(d => `<option value="${d.id}" ${o.ewd === d.id ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select></label>` : '') : ''}${sw('priv', 'Meine private Notiz', ui.ebPriv, 'normalerweise aus, damit sie privat bleibt')}${sw('ln', 'Leere Zeilen für das Gespräch', o.ln)}`}</div>`}
    ${ea ? '' : none ? `<p class="muted small xq">${sm ? `Im ${sm}. Semester` : 'In diesem Schuljahr'} sind noch keine Klug-und-Fit-Werte eingetragen.${sm ? ' Werte aus beiden Semestern zeigt „Jahr“.' : ''}</p>` : KF.a !== 'a' || ew.length || !has(c, 'sport') ? '' : '<p class="muted small xq">Die Entwicklung kommt dazu, sobald es Werte aus zwei Schuljahren gibt.</p>'}
    <button class="btn" ${A('nav', `c/${c.id}/ebv/${who}`)} ${off}>${g ? 'Gesamtansicht ansehen' : s ? 'Blatt ansehen' : `${W.length} ${W.length === 1 ? 'Blatt' : 'Blätter'} ansehen`}</button><button class="btn sec" ${A('ebPrint', who)} ${off}>Drucken oder als PDF speichern</button>
    ${s || g ? '' : `<h3>Für wen?</h3><div class="row"><button class="btn sec" ${A('ebAll', 1)}>Alle</button><button class="btn sec" ${A('ebAll', 0)}>Keiner</button></div><div class="card">${c.st.map(x => { const on = W.includes(x); return !ebHas(c, who, x) ? `<div class="arow kf-no"><span>${esc(x.n)}</span><small>keine Werte</small></div>` : `<button class="arow ${on ? 'on' : ''}" aria-pressed="${on}" ${A('ebSel', x.id)}><span>${esc(x.n)}</span><b>${on ? '✓' : ''}</b></button>`; }).join('')}</div>`}</main>`;
}
function EbView(c, who) {
  const W = ebWho(c, who), P = ebPages(c, who), g = 'gl'.includes(kfArt(c, who));
  setTimeout(() => { const r = document.querySelector('.ebv'); if (!r) return; ebFit(r); r.querySelectorAll('.eb-pg').forEach(p => { const q = p.firstElementChild.classList.contains('eaq'), z = r.clientWidth / (q ? 1123 : 794); p.style.height = (q ? 794 : 1123) * z + 'px'; p.firstElementChild.style.transform = `scale(${z})`; }); }, 0);
  return `${topBar(g ? 'Gesamtansicht' : W.length === 1 ? 'Datenblatt' : 'Datenblätter', c.name + (P.length > 1 ? ` · ${P.length} Seiten` : ''), `c/${c.id}/eb/${who}`, true)}<main><button class="btn" ${A('ebPrint', who)}>Drucken oder als PDF speichern</button><div class="ebv">${P.map(h => `<div class="eb-pg">${h}</div>`).join('')}</div></main>`;
}
Object.assign(actions, {
  ebT: k => { if (k.startsWith('ea:')) { const q = eaOpt(), x = k.slice(3); q[x] = q[x] ? 0 : 1; db.cfg.eba = q; save(); return render(); } if (k === 'priv') { ui.ebPriv = ui.ebPriv ? 0 : 1; return render(); } if (k.startsWith('kf:')) { const q = kfOpt(), x = k.slice(3); q[x] = q[x] ? 0 : 1; db.cfg.kfb = q; save(); return render(); } const o = ebOpt(); if (k.startsWith('s:')) { const x = k.slice(2); o.off = o.off.includes(x) ? o.off.filter(y => y !== x) : o.off.concat(x); } else o[k] = o[k] ? 0 : 1; db.cfg.eb = o; save(); render(); },
  ebAll: v => { ui.ebNo = v ? [] : curClass().st.map(s => s.id); render(); },
  ebSel: id => { const n = ui.ebNo || []; ui.ebNo = n.includes(id) ? n.filter(x => x !== id) : n.concat(id); render(); },
  ebPrint: who => {
    const c = curClass(), a = kfArt(c, who), W = ebWho(c, who); if (a !== 'g' && a !== 'l' && !W.length) return; const t = document.createElement('div'); t.className = 'eb-ms';
    const H = ebPages(c, who); if (!H.length) return; t.innerHTML = H.join(''); document.body.appendChild(t); ebFit(t); const h = t.innerHTML; t.remove();
    const ti = document.title; document.title = (a === 'k' || a === 'g' ? 'Klug und Fit ' : '') + (a === 'g' ? c.name : a === 'l' ? 'Gesamtansicht ' + c.name : W.length === 1 ? 'Datenblatt ' + W[0].n : 'Datenblätter ' + c.name); window.addEventListener('afterprint', () => { document.title = ti; }, { once: true }); wkPrint(h, a === 'l' && h.includes('eb-a4 eaq'));
  }
});
document.addEventListener('change', e => { if (e.target.id === 'ebewd') { const o = ebOpt(); o.ewd = e.target.value; db.cfg.eb = o; save(); } });
// Testbeschreibung: aufgeklappt bleibt sie bei dieser Übung, bis man sie schließt oder die Übung wechselt
document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.desc')) ui.dOpen = d.open ? d.dataset.d : ui.dOpen === d.dataset.d ? null : ui.dOpen; }, true);
['befSave', 'swNext', 'swFin'].forEach(k => LOCKED.add(k));
