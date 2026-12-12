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
const val = id => (document.getElementById(id) || {}).value;

function examForm(c, e) {
  const dg = db.cfg.geo, pct = dg.cuts.map(x => x / dg.max);
  const types = GEO_TYPES.map(t => `<option value="${t.id}" ${e && e.type === t.id ? 'selected' : ''}>${t.n}</option>`).join('');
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
    if (e) Object.assign(e, o); else { o.id = uid(); o.r = {}; G(c).ex.push(o); }
    save(); if (e) render(); else nav(`c/${c.id}/geo/${o.id}`);
  },
  ov => {
    const f = n => ov.querySelector('[name=' + n + ']');
    f('type').onchange = () => { f('mode').value = typeOf(f('type').value).mode; };
    f('max').oninput = () => { const m = +f('max').value; if (m > 0) pct.forEach((p, i) => { f('c' + i).value = Math.round(m * p); }); };
  });
}

const actions = {
  nav: p => nav(p),
  setSem: ({ v }) => { db.ui.sem = +v; save(); render(); },
  attSubj: ({ v }) => { ui.att.subj = v; render(); },
  attTap: (sid, el) => {
    const c = cls(location.hash.split('/')[2]); const key = ui.att.date + '|' + ui.att.subj; c.att = c.att || {}; const day = c.att[key] = c.att[key] || {};
    const list = STATUS[ui.att.subj].map(x => x[0]); const i = list.indexOf(day[sid] || 'ok'); const nx = list[(i + 1) % list.length];
    if (nx === 'ok') delete day[sid]; else day[sid] = nx; save(); render();
  },
  sportCat: ({ v }) => { ui.sport.cat = v; ui.sport.disc = null; render(); },
  sportDisc: ({ v }) => { ui.sport.disc = v; render(); },
  sportEnter: ({ s, d }) => {
    const c = curClass(), sm = sem() || 1, sp = S(c, sm), st = stud(c, s), dd = discOf(d);
    const arr = ((sp.res[s] || {})[d] || []);
    openKeypad({
      title: st.n, sub: dd.n, unit: dd.u, fmt: dd.fmt, multi: true, vals: arr,
      preview: vals => {
        if (dd.special === 'jong') { const b = bestOf(dd, vals); return b == null ? '' : `Bester: ${b} · Ziel ${JONG[c.jg][1]} ${b >= JONG[c.jg][1] ? '✓' : ''}`; }
        const rb = rawBest(dd, vals); if (rb == null) return ''; const f = gradeOf(dd, c.jg, st.s, rb);
        return `Bester Versuch: <b>${esc(rb)} ${esc(dd.u || '')}</b>${f ? ` · Note ${f.g} · <b>${fmt(f.v)}</b>` : ' · (keine Werte für Note hinterlegt)'}`;
      },
      onSave: vals => { sp.res[s] = sp.res[s] || {}; if (vals.length) sp.res[s][d] = vals; else delete sp.res[s][d]; save(); }
    });
  },
  rate: ({ s, d, i }) => { const c = curClass(), sp = S(c, sem() || 1); sp.rate[s] = sp.rate[s] || {}; if (sp.rate[s][d] === i) delete sp.rate[s][d]; else sp.rate[s][d] = i; save(); render(); },
  turTab: ({ v }) => { ui.tur = v; render(); },
  turTick: ({ s, k }) => { const c = curClass(), sp = S(c, sem() || 1); const o = sp.tur[s] = sp.tur[s] || {}; if (o[k]) delete o[k]; else o[k] = 1; save(); render(); },
  swTick: ({ s, k }) => { const c = curClass(), sp = S(c, sem() || 1); const o = sp.sw[s] = sp.sw[s] || {}; if (o[k]) delete o[k]; else o[k] = 1; save(); render(); },
  newExam: id => examForm(cls(id), null),
  editExam: ({ c, e }) => examForm(cls(c), G(cls(c)).ex.find(x => x.id === e)),
  delExam: ({ c, e }) => { if (confirm('Diese Leistung mit allen Ergebnissen löschen?')) { const cc = cls(c); G(cc).ex = G(cc).ex.filter(x => x.id !== e); save(); nav(`c/${c}/geo`); } },
  examPts: ({ e, s }) => {
    const c = curClass(), ex = G(c).ex.find(x => x.id === e), st = stud(c, s);
    openKeypad({
      title: st.n, sub: `${ex.title} · ${ex.max} Punkte`, unit: 'Punkte', multi: false, vals: ex.r[s] != null && ex.r[s] !== '' ? [String(ex.r[s])] : [],
      preview: vals => { if (!vals.length) return ''; const tmp = Object.assign({}, ex, { r: { x: vals[0] } }); const p = num(vals[0]); if (p == null) return ''; if (p > ex.max) return '<span class="warn">mehr als die Maximalpunkte</span>'; const f = fineGrade(p, ex.cuts.map(Number), 0, +ex.max); return `Note ${f.g} · <b>${fmt(f.v)}</b>`; },
      onSave: vals => { if (vals.length) ex.r[s] = vals[0]; else delete ex.r[s]; save(); }
    });
  },
  examSet: ({ e, s, v }) => { const c = curClass(), ex = G(c).ex.find(x => x.id === e); ex.r = ex.r || {}; if (String(ex.r[s]) === String(v)) delete ex.r[s]; else ex.r[s] = v; save(); render(); },
  maEnter: ({ s, subj }) => {
    const c = curClass(), sm = sem() || 1, st = stud(c, s); const m = subj === 'geo' ? G(c).ma : (c.spma = c.spma || { 1: {}, 2: {} }); m[sm] = m[sm] || {};
    openKeypad({ title: st.n, sub: `Mitarbeit ${subj === 'geo' ? 'GEO' : 'Sport'} · ${sm}. Semester`, multi: false, vals: m[sm][s] != null && m[sm][s] !== '' ? [String(m[sm][s]).replace('.', ',')] : [],
      preview: vals => { const n = vals.length ? num(vals[0]) : null; return n == null ? '' : (n < 1 || n > 5 ? '<span class="warn">Note zwischen 1 und 5</span>' : `Mitarbeit <b>${fmt(n)}</b>`); },
      onSave: vals => { const n = vals.length ? num(vals[0]) : null; if (n == null) delete m[sm][s]; else m[sm][s] = Math.min(5, Math.max(1, n)); save(); } });
  },
  ueSubj: ({ v }) => { ui.ue.subj = v; render(); },
  ueSex: ({ v }) => { ui.ue.sex = v; render(); },
  ueExp: k => { ui.ue.exp = ui.ue.exp === k ? null : k; render(); },
  showToggle: k => { ui.show.open[k] = !ui.show.open[k]; render(); },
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

  /* Klasse */
  sex: ({ i, s }) => { ui.form.st[i].s = s; render(); },
  rmSt: i => { ui.form.st.splice(i, 1); render(); },
  addSt: () => { ui.form.st.push({ id: uid(), n: '', s: 'M', b: '' }); render(); setTimeout(() => { const l = document.querySelectorAll('.nm'); l[l.length - 1] && l[l.length - 1].focus(); }, 30); },
  pickFile: () => document.getElementById('file').click(),
  pasteList: () => openFormSheet(`<h2>Namen einfügen</h2><p class="muted small">Eine Person pro Zeile. Optional mit Semikolon oder Tab: Name; M/W; Geburtsdatum.</p><textarea name="t" rows="10"></textarea>`, v => { addParsed(v('t').split(/\r?\n/).map(l => l.includes('\t') ? l.split('\t') : l.includes(';') ? l.split(';') : [l])); }),
  saveClass: () => {
    const f = ui.form; f.st = f.st.filter(s => s.n.trim()); if (!f.name.trim()) return toast('Bitte Klassennamen eingeben');
    if (f.id) { const c = cls(f.id); Object.assign(c, { name: f.name.trim(), jg: +f.jg, year: f.year, st: f.st }); }
    else db.classes.push({ id: uid(), name: f.name.trim(), jg: +f.jg, year: f.year, st: f.st, arch: false, att: {}, sp: {}, spma: { 1: {}, 2: {} }, geo: { ex: [], ma: { 1: {}, 2: {} } } });
    const id = f.id || db.classes[db.classes.length - 1].id; ui.form = null; save(); nav('c/' + id);
  },
  saveClassSet: id => {
    const c = cls(id); if (document.getElementById('ov').checked) c.split = { geo: [+val('gl'), +val('gm')], sport: [+val('sl'), +val('sm')] }; else delete c.split;
    save(); toast('Gespeichert'); nav('c/' + id);
  },
  archive: id => { const c = cls(id); c.arch = !c.arch; save(); nav(''); },
  newYear: id => {
    const c = cls(id); if (!confirm(`Neue Klasse mit der Schülerliste von ${c.name} anlegen? Die bisherige Klasse wird archiviert und bleibt mit allen Noten erhalten.`)) return;
    const m = (c.year || '').match(/(\d{4})\/(\d{2})/); const y = m ? `${+m[1] + 1}/${String(+m[2] + 1).padStart(2, '0')}` : '';
    db.classes.push({ id: uid(), name: c.name, jg: Math.min(8, c.jg + 1), year: y, st: c.st.map(s => ({ ...s })), arch: false, att: {}, sp: {}, spma: { 1: {}, 2: {} }, geo: { ex: [], ma: { 1: {}, 2: {} } } });
    c.arch = true; save(); nav('');
  },
  delClass: id => { const c = cls(id); if (confirm(`Klasse ${c.name} wirklich löschen? Das kann nicht rückgängig gemacht werden.`) && confirm('Wirklich sicher? Alle Noten dieser Klasse gehen verloren.')) { db.classes = db.classes.filter(x => x.id !== id); save(); nav(''); } },

  /* Einstellungen */
  saveSettings: () => {
    const old = JSON.parse(JSON.stringify(db.cfg.geo)); const g = JSON.parse(JSON.stringify(old));
    document.querySelectorAll('[data-w]').forEach(i => { g.w[i.dataset.w] = Math.max(0, +i.value || 0); });
    g.plus = Math.max(0, +val('plus') || 0); g.max = +val('dmax') || 21; g.cuts = [0, 1, 2, 3].map(i => +val('dc' + i)); g.split = [+val('gl'), +val('gm')];
    if (!(g.cuts[0] > g.cuts[1] && g.cuts[1] > g.cuts[2] && g.cuts[2] > g.cuts[3])) return toast('Standardskala: Grenzen müssen absteigen');
    let n = 0, tot = 0; db.classes.forEach(c => c.st.forEach(s => { const a = geoCalc(c, 0, s, old).L, b = geoCalc(c, 0, s, g).L; if (a != null) { tot++; if (Math.abs(a - b) > 0.049) n++; } }));
    if (!confirm(`Mit den neuen Einstellungen ändern sich ${n} von ${tot} GEO-Leistungsnoten (alle Klassen). Übernehmen?`)) return;
    db.cfg.geo = g; db.cfg.sport.split = [+val('sl'), +val('sm')]; save(); toast('Gespeichert'); nav('');
  },
  backup: async () => { const b = new Blob([JSON.stringify(db)], { type: 'application/json' }); await shareFile(b, 'Notenbox_Sicherung_' + todayStr() + '.json'); },
  restore: () => document.getElementById('rfile').click(),
  wipe: () => { if (confirm('ALLE Daten auf diesem Gerät löschen?') && confirm('Wirklich? Mache vorher eine Sicherung.')) { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.prev'); db = defaults(); nav(''); render(); } },
  exportXlsx: id => exportXlsx(cls(id))
};
const curClass = () => cls(location.hash.split('/')[2]);

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.closest('.ov [data-k]')) return;
  const f = actions[el.dataset.a]; if (!f) return;
  let p; try { p = el.dataset.p !== undefined ? JSON.parse(el.dataset.p) : undefined; } catch (x) { p = el.dataset.p; }
  f(p, el);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (ui.form) { if (t.id === 'fname') ui.form.name = t.value; else if (t.id === 'fyear') ui.form.year = t.value; else if (t.classList.contains('nm')) ui.form.st[+t.dataset.i].n = t.value; }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'fjg' && ui.form) ui.form.jg = +t.value;
  else if (t.id === 'attdate') { ui.att.date = t.value || todayStr(); render(); }
  else if (t.id === 'wzjg') { ui.wz.jg = +t.value; render(); }
  else if (t.id === 'file' && t.files[0]) {
    const file = t.files[0]; let rows;
    try {
      if (/\.(csv|txt)$/i.test(file.name)) { const tx = await file.text(); const sep = tx.includes(';') ? ';' : tx.includes('\t') ? '\t' : ','; rows = tx.split(/\r?\n/).map(l => sep === ',' && !/"/.test(l) && l.split(',').length > 4 ? l.split(',') : l.split(sep)); }
      else { const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, dateNF: 'dd.mm.yyyy' }); }
      addParsed(rows);
    } catch (x) { toast('Datei konnte nicht gelesen werden'); }
    t.value = '';
  } else if (t.id === 'rfile' && t.files[0]) {
    try {
      const d = JSON.parse(await t.files[0].text()); if (!d || !Array.isArray(d.classes)) throw 0;
      if (!confirm(`Sicherung mit ${d.classes.length} Klasse(n) einspielen? Der aktuelle Stand wird vorher gesichert.`)) return;
      localStorage.setItem(KEY + '.prev', JSON.stringify(db)); db = Object.assign(defaults(), d); save(); toast('Sicherung eingespielt'); nav('');
    } catch (x) { toast('Das ist keine gültige Notenbox-Sicherung'); }
    t.value = '';
  }
});

function addParsed(rows) {
  let n = 0;
  rows.forEach((r, ri) => {
    r = (r || []).map(x => (x == null ? '' : String(x).trim())); if (!r.some(Boolean)) return;
    if (ri === 0 && /^(name|namen|schüler(in)?(nen)?|nachname|nr\.?|lfd\.?)$/i.test(r[0])) return;
    let sx = 'M', b = '', nm = [];
    r.forEach(x => { if (!x) return; if (/^(m|w|männlich|weiblich|b|g)$/i.test(x)) sx = /^(w|weiblich|g)$/i.test(x) ? 'W' : 'M'; else if (/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(x) || /^\d{4}-\d{2}-\d{2}/.test(x)) b = x; else if (/^[\d.,]+$/.test(x) || /^\d{1,2}\s?[A-Za-z]{1,3}$/.test(x)) { } else nm.push(x); });
    const name = nm.slice(0, 2).join(' '); if (!name) return;
    ui.form.st.push({ id: uid(), n: name, s: sx, b }); n++;
  });
  toast(n + ' Personen übernommen – bitte kurz prüfen (M/W)'); render();
}

/* ---------- Excel ---------- */
async function shareFile(blob, name) {
  const f = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Datei wurde heruntergeladen (Ordner „Downloads“)');
}
const r1 = v => v == null ? '' : Math.round(v * 10) / 10;
async function exportXlsx(c) {
  if (typeof XLSX === 'undefined') return toast('Excel-Bibliothek fehlt');
  const sm = sem(); const wb = XLSX.utils.book_new(); const lab = sm ? sm + '. Semester' : 'Jahr';
  const sport = [[`Sport · ${c.name} · ${c.year || ''} · ${lab}`], ['Name', 'M/W', ...CATS.map(k => k.n), 'Leistung', 'Mitarbeit', 'Gesamtvorschlag']];
  c.st.forEach(s => { const r = sportAll(c, sm, s), cats = sm ? r.r.cats : sportCalc(c, 1, s).cats; sport.push([s.n, s.s, ...CATS.map(k => k.id === 'sw' ? (cats.sw.items[0] ? cats.sw.items[0].txt : '') : r1(cats[k.id].mean)), r1(r.L), r1(r.M), r1(r.T)]); });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sport), 'Sport');
  const dl = DISCS.filter(d => !d.special || d.special === 'tur'); const sp1 = sm || 1;
  const det = [['Name', 'M/W', ...dl.flatMap(d => [d.n, d.n + ' Note'])]];
  c.st.forEach(s => { const sp = S(c, sp1); det.push([s.n, s.s, ...dl.flatMap(d => { if (d.rate) { const r = (sp.rate[s.id] || {})[d.id]; return [r ? RATE[r - 1] : '', r ? r1(rateGrade(r, 4)) : '']; } if (d.special === 'tur') { const p = turPts(sp.tur[s.id]); const f = p ? gradeOf(d, c.jg, s.s, p) : null; return [p || '', f ? r1(f.v) : '']; } const rb = rawBest(d, (sp.res[s.id] || {})[d.id]); const f = rb != null ? gradeOf(d, c.jg, s.s, rb) : null; return [rb ?? '', f ? r1(f.v) : '']; })]); });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(det), 'Sport Einzelwerte');
  const ex = G(c).ex.filter(e => e.type !== 'plus' && (!sm || e.sem === sm));
  const geo = [[`GEO · ${c.name} · ${c.year || ''} · ${lab}`], ['Name', 'M/W', ...ex.flatMap(e => [e.title + (e.mode === 'pts' ? ' (Punkte)' : ''), e.title + ' Note']), 'Plusaufgaben', 'Leistung', 'Mitarbeit', 'Gesamtvorschlag']];
  c.st.forEach(s => { const r = geoAll(c, sm, s); geo.push([s.n, s.s, ...ex.flatMap(e => { const v = (e.r || {})[s.id]; return [e.mode === 'pts' ? (v ?? '') : (v != null ? ({ r4: RATE[v - 1], r5: ['++', '+', '○', '−', '−−'][v - 1], grade: v }[e.mode] ?? '') : ''), r1(examGrade(e, s.id))]; }), r.r.plus, r1(r.L), r1(r.M), r1(r.T)]); });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(geo), 'GEO');
  const att = [['Name', 'M/W', 'Sport: fehlt', 'Sport: befreit', 'Sport: verletzt/krank', 'Sport: kein Turngewand', 'GEO: nicht da']]; const cnt = (sub, st, sid) => Object.keys(c.att || {}).filter(k => k.endsWith('|' + sub) && c.att[k][sid] === st).length;
  c.st.forEach(s => att.push([s.n, s.s, cnt('sport', 'fehlt', s.id), cnt('sport', 'bef', s.id), cnt('sport', 'vk', s.id), cnt('sport', 'kg', s.id), cnt('geo', 'fehlt', s.id)]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(att), 'Anwesenheit');
  wb.SheetNames.forEach(n => { const ws = wb.Sheets[n]; ws['!cols'] = [{ wch: 26 }, { wch: 6 }].concat(Array(60).fill({ wch: 14 })); });
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  await shareFile(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `Notenbox_${c.name}_${todayStr()}.xlsx`);
}

/* ---------- Start ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
render();
