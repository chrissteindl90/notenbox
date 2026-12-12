'use strict';
/* ---------- Grundlagen ---------- */
const KEY = 'notenbox.v1';
const RATE = ['++', '+', '−', '−−'];
const $app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const fmt = v => (v == null || isNaN(v)) ? '–' : v.toFixed(1).replace('.', ',');
const A = (a, p) => `data-a="${a}"${p !== undefined ? ` data-p="${esc(JSON.stringify(p))}"` : ''}`;
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const mean = a => { a = a.filter(x => x != null && !isNaN(x)); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; };

function defaults() {
  return { v: 1, cfg: { geo: { w: { test: 3, mp: 3, chk: 2, mwh: 1, swh: 1 }, plus: 0.1, split: [70, 30], cuts: [19, 17, 14, 11], max: 21 }, sport: { split: [70, 30] } }, classes: [], thr: {}, custom: [], mig2: 1, ui: { sem: 1, last: null } };
}
let db = (() => { try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); const f = defaults(); d.cfg = Object.assign(f.cfg, d.cfg); d.ui = Object.assign(f.ui, d.ui); d.thr = d.thr || {}; d.custom = d.custom || []; if (!d.mig2) { d.cfg.geo.split = [70, 30]; d.cfg.sport.split = [70, 30]; d.mig2 = 1; } return d; } } catch (e) { } return defaults(); })();
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Speichern fehlgeschlagen – Speicher voll?'); } }
function toast(t) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); }

const cls = id => db.classes.find(c => c.id === id);
const stud = (c, id) => c.st.find(s => s.id === id);
const sem = () => db.ui.sem;
function S(c, sm) { c.sp = c.sp || {}; const o = c.sp[sm] = c.sp[sm] || { res: {}, tur: {}, sw: {}, rate: {}, ma: {} }; o.bmi = o.bmi || {}; return o; }
const subjs = c => c.subj || ['sport', 'geo'];
const has = (c, k) => subjs(c).includes(k);
const fmtDate = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
const stamp = (c, sm, sid, key) => { c.dts = c.dts || {}; c.dts[sm + '|' + sid + '|' + key] = todayStr(); };
const dtl = (c, sm, sid, key) => { const d = (c.dts || {})[sm + '|' + sid + '|' + key]; return d ? `<br><small class="dt">eingetragen ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(2, 4)}</small>` : ''; };
const sortCls = a => a.slice().sort((x, y) => x.name.localeCompare(y.name, 'de', { numeric: true, sensitivity: 'base' }));
function rangeStatus(c, subj, date, sid) { const r = (c.rng || []).find(x => x.sid === sid && x.subj === subj && date >= x.from && date <= x.to); return r ? r.st : null; }
function effStatus(c, subj, date, sid) { const d = (c.att || {})[date + '|' + subj]; if (d && d[sid] != null) return d[sid]; return rangeStatus(c, subj, date, sid) || 'ok'; }
const isoD = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function schoolYearRange(c) {
  const m = (c.year || '').match(/(\d{4})/); const n = new Date(); const y = m ? +m[1] : (n.getMonth() >= 8 ? n.getFullYear() : n.getFullYear() - 1);
  return [y + '-09-01', (y + 1) + '-08-31'];
}
function periodOf(c, mode, from, to) {
  const [y0, y1] = schoolYearRange(c), y = +y0.slice(0, 4), s2 = db.cfg.sem2 || { d: 1, m: 2 };
  const start2 = new Date(y + 1, s2.m - 1, s2.d), end1 = new Date(start2); end1.setDate(end1.getDate() - 1);
  if (mode === 'sem1') return [y0, isoD(end1)]; if (mode === 'sem2') return [isoD(start2), y1]; if (mode === 'range') return [from || y0, to || y1]; return [y0, y1];
}
function attCounts(c, subj, from, to) {
  const keys = Object.keys(c.att || {}).filter(k => { const p = k.split('|'); return p[1] === subj && p[0] >= from && p[0] <= to; }).map(k => k.split('|')[0]).sort();
  const list = STATUS[subj], res = {};
  c.st.forEach(s => { const cnt = {}; list.forEach(([k]) => cnt[k] = 0); keys.forEach(d => { const st = effStatus(c, subj, d, s.id); if (cnt[st] != null) cnt[st]++; }); res[s.id] = cnt; });
  return { days: keys, res };
}
function G(c) { c.geo = c.geo || { ex: [], ma: { 1: {}, 2: {} } }; c.geo.ma = c.geo.ma || { 1: {}, 2: {} }; return c.geo; }

/* ---------- Zahlen / Noten ---------- */
function num(s) {
  if (s == null) return null; s = String(s).trim(); if (!s) return null;
  let m;
  if ((m = s.match(/^(\d+):(\d{1,2})$/))) return +m[1] * 60 + +m[2];
  if ((m = s.match(/^(\d+)\/(\d+)$/))) return +m[1] + +m[2] / 100;
  const v = parseFloat(s.replace(',', '.')); return isNaN(v) ? null : v;
}
// x: "Güte" (größer = besser), c: Grenzen für Note 1..4 (absteigend)
function fineGrade(x, c, lo, hi) {
  const [c1, c2, c3, c4] = c;
  const g = x >= c1 ? 1 : x >= c2 ? 2 : x >= c3 ? 3 : x >= c4 ? 4 : 5;
  const L = [0, c1, c2, c3, c4, lo != null ? lo : c4 - (c3 - c4)][g];
  const U = [0, hi != null ? hi : c1 + (c1 - c2), c1, c2, c3, c4][g];
  let v = U === L ? g : g + 0.4 - 0.8 * (x - L) / (U - L);
  v = Math.min(5, Math.max(1, v));
  return { g, v };
}
const rateGrade = (i, n) => 1 + 4 * (i - 1) / (n - 1);
function thrOf(d, sex, jg) {
  const k = d.id + '|' + sex + '|' + jg;
  if (db.thr[k]) return db.thr[k];
  const t = d.t && d.t[sex]; if (!t) return null;
  let j = jg; while (j >= 1 && !(j in t)) j--;
  return (j >= 1 && t[j]) || null;
}
function gradeOf(d, jg, sex, raw) {
  const t = thrOf(d, sex, jg); if (!t || t.length < 4) return null;
  const x = num(raw); if (x == null) return null;
  const s = d.lo ? -1 : 1; const cs = t.map(v => { const n = num(v); return n == null ? NaN : s * n; });
  if (cs.some(isNaN)) return null;
  const f = fineGrade(s * x, cs); if (f.g === 1) f.v = 1; return f;
}
const bestOf = (d, arr) => { const v = (arr || []).map(num).filter(x => x != null); if (!v.length) return null; return d.lo ? Math.min(...v) : Math.max(...v); };
const rawBest = (d, arr) => { let b = null, bv = null; (arr || []).forEach(r => { const n = num(r); if (n == null) return; if (bv == null || (d.lo ? n < bv : n > bv)) { bv = n; b = r; } }); return b; };
const catOf = id => CATS.find(c => c.id === id);
const discOf = id => DISCS.find(d => d.id === id);

/* ---------- Gerätturnen / Schwimmen ---------- */
function turPts(o) {
  o = o || {}; let p = 0;
  ['B', 'O', 'R'].forEach(k => { TUR[k].ex.forEach((_, i) => { if (o[k + i]) p++; }); });
  let sp = 0; TUR.S.ex.forEach((_, i) => { if (o['S' + i]) sp = Math.max(sp, TUR.S.pts[i]); });
  return p + sp;
}
function swStatus(o) {
  o = o || {}; const r = [];
  if (SW.fahrt.ex.every((_, i) => o['f' + i])) r.push('Fahrten');
  if (SW.all.ex.every((_, i) => o['a' + i])) r.push('Allround');
  if (SW.helfer.ex.every((_, i) => o['h' + i])) r.push('Helfer');
  return r.length ? r.join(' + ') : null;
}

/* ---------- BMI ---------- */
const ageOf = (c, s, on) => { if (s.b) { const a = ((on ? new Date(on) : new Date()) - new Date(s.b)) / 31557600000; if (a > 5 && a < 25) return a; } return c.jg + 9; };
const bmiOf = o => { const h = num(o && o.h), w = num(o && o.w); if (!h || !w || h < 100 || h > 230 || w < 15 || w > 250) return null; return w / ((h / 100) * (h / 100)); };
function bmiCat(bmi, age, sex) {
  const ref = BMI_REF[sex === 'W' ? 'W' : 'M']; const a = Math.min(17, Math.max(10, age)); const lo = Math.floor(a), hi = Math.min(17, lo + 1), f = a - lo;
  const th = ref[lo].map((v, i) => v + (ref[hi][i] - v) * f);
  if (bmi < th[0]) return ['u', 'Untergewicht']; if (bmi <= th[1]) return ['n', 'normal']; if (bmi <= th[2]) return ['o', 'Übergewicht']; if (bmi <= th[3]) return ['a', 'Adipositas']; return ['x', 'extreme Adipositas'];
}

/* ---------- Sport berechnen ---------- */
function sportCalc(c, sm, s) {
  const sp = S(c, sm), cats = {};
  CATS.forEach(cat => {
    const items = [];
    DISCS.filter(d => d.k === cat.id).forEach(d => {
      if (d.special === 'bmi') { }
      else if (d.rate) { const r = (sp.rate[s.id] || {})[d.id]; if (r) items.push({ d, txt: RATE[r - 1], v: rateGrade(r, 4) }); }
      else if (d.special === 'tur') { const p = turPts(sp.tur[s.id]); if (p > 0) { const f = gradeOf(d, c.jg, s.s, p); items.push({ d, txt: p + ' P', v: f && f.v, g: f && f.g }); } }
      else if (d.special === 'sw') { const st = swStatus(sp.sw[s.id]); if (st) items.push({ d, txt: st, v: null }); }
      else if (d.special === 'jong') { const a = (sp.res[s.id] || {})[d.id]; const b = bestOf(d, a); if (b != null) items.push({ d, txt: String(b), v: null, ok: b >= JONG[c.jg][1] }); }
      else { const a = (sp.res[s.id] || {})[d.id]; const rb = rawBest(d, a); if (rb != null) { const f = gradeOf(d, c.jg, s.s, rb); items.push({ d, txt: rb + ' ' + (d.u || '') + extraInfo(d, rb) + (d.pizza && num(rb) >= PIZZA[c.jg] * 230 ? ' 🍕' : ''), v: f && f.v, g: f && f.g, pizza: d.pizza && num(rb) >= PIZZA[c.jg] * 230 }); } }
    });
    cats[cat.id] = { items, mean: mean(items.map(i => i.v)) };
  });
  const L = mean(CATS.filter(x => x.id !== 'sw').map(x => cats[x.id].mean));
  return { cats, L };
}
const maOf = (c, subj, sm, sid) => {
  const m = subj === 'geo' ? G(c).ma : (c.spma = c.spma || { 1: {}, 2: {} });
  const g = x => { const v = (m[x] || {})[sid]; return v == null || v === '' ? null : +v; };
  return sm === 0 ? mean([g(1), g(2)]) : g(sm);
};
const getSplit = (c, subj) => (c.split && c.split[subj]) || db.cfg[subj].split;
function total(c, subj, L, M) { if (L == null || M == null) return null; const [a, b] = getSplit(c, subj); return (L * a + M * b) / (a + b); }
function sportAll(c, sm, s) {
  const one = x => { const r = sportCalc(c, x, s); const M = maOf(c, 'sport', x, s.id); return { r, L: r.L, M, T: total(c, 'sport', r.L, M) }; };
  if (sm) return one(sm);
  const a = one(1), b = one(2), calc = mean([a.r.L, b.r.L]);
  return { r: a.r, L: calc, M: maOf(c, 'sport', 0, s.id), T: mean([a.T, b.T]) };
}

/* ---------- GEO berechnen ---------- */
function examGrade(e, sid) {
  const v = (e.r || {})[sid]; if (v == null || v === '') return null;
  if (e.mode === 'pts') { const p = num(v); if (p == null) return null; const cu = e.cuts.map(Number); return fineGrade(p, cu, 0, +e.max).v; }
  if (e.mode === 'r4') return rateGrade(+v, 4);
  if (e.mode === 'r5') return rateGrade(+v, 5);
  if (e.mode === 'grade') return num(v);
  return null;
}
function geoCalc(c, sm, s, cfg) {
  cfg = cfg || db.cfg.geo;
  const ex = G(c).ex.filter(e => !sm || e.sem === sm), items = []; let sw = 0, sg = 0, plus = 0;
  ex.forEach(e => {
    if (e.type === 'plus') { if ((e.r || {})[s.id]) plus++; return; }
    const g = examGrade(e, s.id); items.push({ e, g }); if (g != null) { const w = cfg.w[e.type] ?? 1; sw += w; sg += w * g; }
  });
  let L = sw ? sg / sw : null; if (L != null) L = Math.max(1, L - plus * cfg.plus);
  return { L, plus, items };
}
function geoAll(c, sm, s, cfg) {
  const one = x => { const r = geoCalc(c, x, s, cfg); const M = maOf(c, 'geo', x, s.id); return { r, L: r.L, M, T: total(c, 'geo', r.L, M) }; };
  if (sm) return one(sm);
  const r = geoCalc(c, 0, s, cfg); const a = one(1), b = one(2);
  return { r, L: r.L, M: maOf(c, 'geo', 0, s.id), T: mean([a.T, b.T]) };
}
const half = v => v != null && fmt(v).endsWith(',5');

/* ---------- UI Hilfen ---------- */
function topBar(title, sub, back) {
  return `<header class="top">${back != null ? `<button class="bk" ${A('nav', back)}>‹</button>` : ''}<div class="tt"><div class="sub">${esc(sub || '')}</div><h1>${esc(title)}</h1></div><img class="mini" src="icons/icon-192.png" alt=""><button class="hb" ${A('menu')} aria-label="Menü"><i></i><i></i><i></i></button></header>`;
}
const chips = (arr, sel, act, extra) => `<div class="chips">${arr.map(([v, l]) => `<button class="chip ${String(v) === String(sel) ? 'on' : ''}" ${A(act, Object.assign({ v }, extra || {}))}>${esc(l)}</button>`).join('')}</div>`;
const semBar = () => chips([[1, '1. Semester'], [2, '2. Semester'], [0, 'Jahr']], sem(), 'setSem');
const sexTxt = c => { const m = c.st.filter(s => s.s === 'M').length, w = c.st.length - m; return `${c.st.length} Schüler · ${m} M · ${w} W`; };

function overlay(html, onClick) {
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="sheet">${html}</div>`;
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); else onClick && onClick(e, ov); });
  document.body.appendChild(ov); return ov;
}
// Tastatur-Eingabe (einzeln oder mit mehreren Versuchen, optional mit Eingabearten)
function openKeypad(o) {
  let cur = '', vals = (o.vals || []).slice(), mode = 0;
  const M = o.modes || null, md = () => (M ? M[mode] : null);
  const cv = s => { const m = md(); if (!m || !m.conv) return s; const v = m.conv(s); return v == null ? null : String(Math.round(v)); };
  const ov = document.createElement('div'); ov.className = 'ov'; document.body.appendChild(ov);
  const all = () => { if (!cur) return vals; const c = cv(cur); if (c == null) return vals; return o.multi ? vals.concat([c]) : [c]; };
  const draw = () => {
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', ',', '0', 'bs'];
    const extra = (o.fmt === 'time' ? [[':', ':']] : o.fmt === 'shuttle' ? [['/', '/']] : []).concat(md() && md().extra ? md().extra : []);
    const bad = cur && cv(cur) == null;
    const conv = cur && !bad && md() && md().conv ? `<div class="muted">= ${cv(cur)} ${esc(o.unit || '')}</div>` : '';
    ov.innerHTML = `<div class="sheet"><div class="sub">${esc(o.sub || '')}</div><h2>${esc(o.title)}</h2>
      ${M && M.length > 1 ? `<div class="chips">${M.map((m, i) => `<button class="chip ${i === mode ? 'on' : ''}" data-k="mode" data-i="${i}">${esc(m.l)}</button>`).join('')}</div>` : ''}
      ${md() && md().hint ? `<div class="muted small">${esc(md().hint)}</div>` : ''}
      ${o.multi && vals.length ? `<div class="chips">${vals.map((v, i) => `<button class="chip" data-k="del" data-i="${i}">${esc(v)} ✕</button>`).join('')}</div>` : ''}
      <div class="disp">${esc(cur) || '<span class="ph">Wert eingeben</span>'} <span class="u">${md() && md().conv ? '' : esc(o.unit || '')}</span></div>
      ${conv}${bad ? '<div class="warn">Eingabe ungültig</div>' : ''}
      <div class="prev">${o.preview ? o.preview(all()) : ''}</div>
      <div class="pad">${keys.map(k => `<button data-k="${k}">${k === 'bs' ? '⌫' : k}</button>`).join('')}${extra.map(([l, v]) => `<button data-k="x" data-s="${esc(v)}">${l}</button>`).join('')}</div>
      <div class="row">${o.multi ? '<button class="btn sec" data-k="add">+ Versuch</button>' : ''}<button class="btn sec" data-k="clear">Löschen</button></div>
      <div class="row"><button class="btn sec" data-k="cancel">Abbrechen</button><button class="btn" data-k="ok">Speichern</button></div></div>`;
  };
  ov.addEventListener('click', e => {
    if (e.target === ov) return ov.remove();
    const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
    if (k === 'bs') cur = cur.slice(0, -1);
    else if (k === 'mode') { mode = +b.dataset.i; cur = ''; }
    else if (k === 'del') vals.splice(+b.dataset.i, 1);
    else if (k === 'add') { if (cur) { const c = cv(cur); if (c != null) { vals.push(c); cur = ''; } } }
    else if (k === 'clear') { o.onSave([]); ov.remove(); render(); return; }
    else if (k === 'cancel') return ov.remove();
    else if (k === 'ok') { const r = all(); o.onSave(r); ov.remove(); render(); return; }
    else if (k === 'x') { const v = b.dataset.s; if (v.startsWith(',') ? !/[,:\/]/.test(cur) : !/[,:\/]/.test(cur)) cur += v; }
    else if (cur.length < 8) { if ((k === ',' || k === ':' || k === '/') && /[,:\/]/.test(cur)) { } else cur += k; }
    draw();
  });
  draw();
}

/* ---------- Router ---------- */
const ui = { cm: null, as: { mode: 'year', from: '', to: '', sid: null }, att: { date: todayStr(), subj: 'sport', tab: 'in' }, sport: { cat: 'kf', disc: null }, ue: { subj: 'sport', sex: '', exp: null }, show: { open: {}, subj: null }, wz: { sex: 'M', cat: 'kf', disc: null, jg: null }, tur: 'B', form: null };
const nav = p => { location.hash = '#/' + p; };
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
function render() {
  const p = (location.hash || '#/').slice(2).split('/').filter(Boolean);
  let h;
  try {
    if (!p.length) h = Home();
    else if (p[0] === 'set') h = Settings();
    else if (p[0] === 'new') h = ClassForm(null);
    else if (p[0] === 'c') {
      const c = cls(p[1]); if (!c) { nav(''); return; }
      const r = p[2];
      if (!r) h = ClassMenu(c);
      else if (r === 'edit') h = ClassForm(c);
      else if (r === 'att') h = Att(c);
      else if (r === 'sport') h = Sport(c);
      else if (r === 'tur') h = Tur(c, p[3]);
      else if (r === 'sw') h = Swim(c, p[3]);
      else if (r === 'bmi') h = Bmi(c);
      else if (r === 'attstat') { ui.att.tab = 'out'; h = Att(c); }
      else if (r === 'geo') h = p[3] ? GeoExam(c, p[3]) : Geo(c);
      else if (r === 'ma') h = Ma(c, p[3]);
      else if (r === 'ue') h = Uebersicht(c);
      else if (r === 'show') h = p[3] ? ShowStudent(c, p[3]) : ShowList(c);
      else if (r === 'werte') h = Werte(c);
      else if (r === 'cset') h = ClassSet(c);
      else h = ClassMenu(c);
    } else h = Home();
  } catch (e) { console.error(e); h = `<div class="pad2"><h2>Fehler</h2><pre>${esc(e.stack || e)}</pre><button class="btn" ${A('nav', '')}>Start</button></div>`; }
  $app.innerHTML = h;
  document.querySelectorAll('.chips .chip.on').forEach(e => { try { e.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (x) { } });
}

/* ---------- Screens ---------- */
function Home() {
  ui.form = null;
  const act = sortCls(db.classes.filter(c => !c.arch)), arch = sortCls(db.classes.filter(c => c.arch));
  const days = db.lastBackup ? Math.floor((Date.now() - new Date(db.lastBackup)) / 864e5) : null, lim = db.cfg.bkDays || 7;
  const due = db.classes.length && (days == null || days >= lim);
  return `${topBar('Notenbox', 'Sport · GEO')}<main>
    ${due ? `<div class="card due"><b>Sicherung fällig</b><span class="muted small">${days == null ? 'Noch nie gesichert.' : 'Letzte Sicherung vor ' + days + ' Tagen.'}</span><button class="btn" ${A('backupAll')}>Jetzt sichern (OneDrive)</button></div>` : ''}
    ${act.map(c => `<button class="card cl" ${A('nav', 'c/' + c.id)}><b>${esc(c.name)}</b><span>${esc(sexTxt(c))} · ${esc(c.year || '')}</span></button>`).join('') || '<p class="muted">Noch keine Klasse. Lege unten deine erste Klasse an.</p>'}
    <button class="btn" ${A('nav', 'new')}>+ Neue Klasse</button>
    ${arch.length ? `<h3>Archiv</h3>${arch.map(c => `<button class="card cl arch" ${A('nav', 'c/' + c.id)}><b>${esc(c.name)}</b><span>${esc(c.year || '')} · archiviert</span></button>`).join('')}` : ''}
    <p class="muted small">Alle Daten liegen nur auf diesem Handy. Sicherung und Einstellungen findest du oben rechts im Menü (drei Striche).</p></main>`;
}

function ClassMenu(c) {
  const sb = subjs(c); if (!sb.includes(ui.cm)) ui.cm = sb[0]; const cm = ui.cm;
  const T = (label, a, p) => `<button class="tile" ${A(a, p)}><b>${label}</b></button>`;
  const go = (label, path) => T(label, 'goSub', path);
  return `${topBar(c.name, `${sexTxt(c)} · ${c.year || ''}${c.arch ? ' · Archiv' : ''}`, '')}<main>
    ${sb.length > 1 ? chips(sb.map(k => [k, k === 'geo' ? 'GEO' : 'Sport']), cm, 'cmSubj') : ''}
    ${semBar()}
    <section class="cl2 cl-g"><h4>Eintragungen</h4><div class="grid">
      ${go('Anwesenheit', `c/${c.id}/att`)}${go('Leistungen', `c/${c.id}/${cm}`)}${go('Mitarbeit', `c/${c.id}/ma/${cm}`)}
    </div></section>
    <section class="cl2 cl-b"><h4>Noten</h4><div class="grid">
      ${go('Gesamte Klasse', `c/${c.id}/ue`)}${go('Einzelansicht', `c/${c.id}/show`)}
    </div></section>
    <section class="cl2 cl-o"><h4>Werte</h4><div class="grid">
      ${cm === 'sport' ? go('Sport-Werte', `c/${c.id}/werte`) + T('Test erstellen', 'addCustom', ui.sport.cat) : go('Gewichtung &amp; Skala', 'set') + T('Test erstellen', 'newExam', c.id)}
    </div></section>
  </main>`;
}

function ClassSet(c) {
  const gs = getSplit(c, 'geo'), ss = getSplit(c, 'sport');
  return `${topBar('Einstellungen ' + c.name, 'Nur diese Klasse', 'c/' + c.id)}<main>
    <div class="card"><label class="row"><input type="checkbox" id="ov" ${c.split ? 'checked' : ''}> <b>Verhältnis für diese Klasse anders</b></label>
    <p class="muted small">Sonst gilt die allgemeine Einstellung.</p>
    <label>GEO: Leistung % <input id="gl" type="number" value="${gs[0]}"> Mitarbeit % <input id="gm" type="number" value="${gs[1]}"></label>
    <label>Sport: Leistung % <input id="sl" type="number" value="${ss[0]}"> Mitarbeit % <input id="sm" type="number" value="${ss[1]}"></label></div>
    <button class="btn" ${A('saveClassSet', c.id)}>Speichern</button>
    <hr><button class="btn sec" ${A('archive', c.id)}>${c.arch ? 'Aus Archiv holen' : 'Archivieren (abgeschlossenes Jahr)'}</button>
    <button class="btn sec" ${A('newYear', c.id)}>Neues Schuljahr: Klasse mit Schülerliste kopieren</button>
    <button class="btn danger" ${A('delClass', c.id)}>Klasse löschen</button></main>`;
}

/* --- Klasse anlegen / bearbeiten --- */
function ClassForm(c) {
  if (!ui.form || ui.form.id !== (c ? c.id : null)) {
    const y = new Date(); const sy = (y.getMonth() >= 8 ? y.getFullYear() : y.getFullYear() - 1);
    ui.form = c ? { id: c.id, name: c.name, jg: c.jg, year: c.year, subj: subjs(c).slice(), st: c.st.map(s => ({ ...s })) } : { id: null, name: '', jg: 5, year: sy + '/' + String(sy + 1).slice(2), subj: ['sport', 'geo'], st: [] };
  }
  const f = ui.form, m = f.st.filter(s => s.s === 'M').length;
  return `${topBar(c ? 'Klasse bearbeiten' : 'Neue Klasse', '', c ? 'c/' + c.id : '')}<main>
    <label>Klasse <input id="fname" value="${esc(f.name)}" placeholder="z. B. 3A"></label>
    <label>Jahrgang (Klasse) <select id="fjg">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${f.jg == n ? 'selected' : ''}>${n}. Klasse (${n + 4}. Schulstufe)</option>`).join('')}</select></label>
    <label>Schuljahr <input id="fyear" value="${esc(f.year)}"></label>
    <h3>Fächer in dieser Klasse</h3>
    <div class="card"><label class="row chk"><input type="checkbox" data-sub="sport" ${f.subj.includes('sport') ? 'checked' : ''}> Sport</label><label class="row chk"><input type="checkbox" data-sub="geo" ${f.subj.includes('geo') ? 'checked' : ''}> Geographie und Wirtschaftskunde (GEO)</label></div>
    <h3>Schülerliste</h3>
    <div class="row"><button class="btn sec" ${A('pickFile')}>Excel / CSV</button><button class="btn sec" ${A('pickPhoto')}>Foto / Screenshot</button></div>
    <button class="btn sec" ${A('pasteList')}>Namen einfügen</button>
    <p class="muted small">Excel/CSV: erste Spalte Name, optional M/W und Geburtsdatum (auch aus OneDrive wählbar). Foto: Namen werden am Handy erkannt – danach bitte kurz prüfen.</p>
    <input type="file" id="file" accept=".xlsx,.xls,.csv,.txt" hidden><input type="file" id="photo" accept="image/*" hidden>
    <div class="card">${f.st.map((s, i) => `<div class="sg"><div class="srow"><input class="nm" data-i="${i}" value="${esc(s.n)}" placeholder="Name"><button class="sx ${s.s === 'M' ? 'on' : ''}" ${A('sex', { i, s: 'M' })} aria-label="männlich">M</button><button class="sx ${s.s === 'W' ? 'on' : ''}" ${A('sex', { i, s: 'W' })} aria-label="weiblich">W</button><button class="del" ${A('rmSt', i)}>✕</button></div><div class="srow bdr"><span class="muted small">Geburtsdatum</span><input type="date" class="bd" data-i="${i}" value="${esc(s.b || '')}"></div></div>`).join('') || '<p class="muted">Noch niemand. Datei oder Foto wählen, einfügen oder unten hinzufügen.</p>'}
    <button class="btn sec" ${A('addSt')}>+ Person hinzufügen</button></div>
    <p><b>${f.st.length} Schüler · ${m} M · ${f.st.length - m} W</b></p>
    <button class="btn" ${A('saveClass')}>Klasse speichern</button></main>`;
}

/* --- Anwesenheit (Eintragen + Auswertung) --- */
function Att(c) {
  const a = ui.att, sb = subjs(c); if (!sb.includes(a.subj)) a.subj = sb[0];
  return `${topBar('Anwesenheit', c.name, 'c/' + c.id)}<main>
    ${sb.length > 1 ? chips(sb.map(k => [k, k === 'geo' ? 'GEO' : 'Sport']), a.subj, 'attSubj') : ''}
    ${chips([['in', 'Eintragen'], ['out', 'Auswertung']], a.tab, 'attTab')}
    ${a.tab === 'in' ? AttIn(c) : (ui.as.sid ? AttDetail(c, ui.as.sid) : AttOut(c))}</main>`;
}
function AttIn(c) {
  const a = ui.att, key = a.date + '|' + a.subj; c.att = c.att || {}; const day = c.att[key] || {}; const held = !!c.att[key];
  const list = STATUS[a.subj]; const cnt = {};
  c.st.forEach(s => { const v = effStatus(c, a.subj, a.date, s.id); cnt[v] = (cnt[v] || 0) + 1; });
  return `<label><input type="date" id="attdate" value="${a.date}"></label>
    <div class="card">${c.st.map(s => { const v = effStatus(c, a.subj, a.date, s.id); const auto = day[s.id] == null && v !== 'ok'; const l = list.find(x => x[0] === v); const bd = s.b && a.date && s.b.slice(5) === a.date.slice(5); return `<button class="arow st-${v} ${bd ? 'bday' : ''}" ${A('attTap', s.id)}><span>${bd ? '🎂 ' : ''}${esc(s.n)}${s.b ? `<br><small>${fmtDate(s.b)}${bd ? ' · Geburtstag!' : ''}</small>` : ''}</span><b>${l ? l[1] : v}${auto ? '<br><small>Zeitraum</small>' : ''}</b></button>`; }).join('')}</div>
    <p class="muted">${list.map(([k, l]) => `${l}: ${cnt[k] || 0}`).join(' · ')}</p>
    <button class="btn ${held ? 'sec' : ''}" ${A('attDone')}>${held ? '✓ Stunde gespeichert' : 'Fertig – Stunde speichern'}</button>
    <button class="btn sec" ${A('openRange', '')}>Befreiung / Krankheit für einen Zeitraum eintragen</button>
    <p class="muted small">Antippen wechselt den Status. Standard ist anwesend. Nur gespeicherte Stunden zählen in der Auswertung.</p>`;
}
const pct = (n, t) => t ? Math.round(100 * n / t) + ' %' : '–';
function AttOut(c) {
  const u = ui.as, subj = ui.att.subj, [from, to] = periodOf(c, u.mode, u.from, u.to), list = STATUS[subj], ac = attCounts(c, subj, from, to), t = ac.days.length;
  return `${chips([['sem1', '1. Semester'], ['sem2', '2. Semester'], ['year', 'Schuljahr'], ['range', 'Zeitraum']], u.mode, 'asMode')}
    ${u.mode === 'range' ? `<div class="row"><label>von <input type="date" id="asfrom" value="${from}"></label><label>bis <input type="date" id="asto" value="${to}"></label></div>` : `<p class="muted small">${fmtDate(from)} bis ${fmtDate(to)}</p>`}
    <p><b>${t}</b> gespeicherte Stunden im Zeitraum. Namen antippen für Einzelheiten.</p>
    <div class="tbl"><div class="r hd"><div class="s1">Name</div>${list.map(([k, l]) => `<div class="c w">${esc(l)}</div>`).join('')}</div>${c.st.map(s => `<div class="r tap" ${A('asSid', s.id)}><div class="s1">${esc(s.n)}</div>${list.map(([k]) => { const n = ac.res[s.id][k]; return `<div class="c w ${k !== 'ok' && n ? 'hot' : ''}">${n}<small> · ${pct(n, t)}</small></div>`; }).join('')}</div>`).join('')}</div>`;
}
function AttDetail(c, sid) {
  const u = ui.as, subj = ui.att.subj, s = stud(c, sid), [from, to] = periodOf(c, u.mode, u.from, u.to), list = STATUS[subj], ac = attCounts(c, subj, from, to), t = ac.days.length, rg = (c.rng || []).filter(r => r.sid === sid && r.subj === subj);
  const lab = k => (list.find(x => x[0] === k) || [k, k])[1];
  return `<button class="chip" ${A('asSid', '')}>‹ alle Personen</button>
    <h2>${esc(s.n)}</h2><p class="muted small">${fmtDate(from)} bis ${fmtDate(to)} · ${t} Stunden</p>
    <div class="card">${list.map(([k, l]) => `<div class="dl"><span>${l}</span><b>${ac.res[sid][k]} · ${pct(ac.res[sid][k], t)}</b></div>`).join('')}</div>
    <h3>Alle gespeicherten Stunden</h3>
    <div class="card">${ac.days.slice().reverse().map(d => { const st = effStatus(c, subj, d, sid); const viaR = ((c.att[d + '|' + subj] || {})[sid] == null) && st !== 'ok'; return `<div class="dl st-${st}"><span>${fmtDate(d)}</span><b>${lab(st)}${viaR ? ' <small>(Zeitraum)</small>' : ''}</b></div>`; }).join('') || '<p class="muted">Noch keine Stunde gespeichert.</p>'}</div>
    <h3>Eingetragene Zeiträume</h3>
    <div class="card">${rg.map(r => `<div class="dl"><span>${lab(r.st)}: ${fmtDate(r.from)} bis ${fmtDate(r.to)}</span><button class="del" ${A('delRange', r.id)}>✕</button></div>`).join('') || '<p class="muted">Keine.</p>'}</div>
    <button class="btn sec" ${A('openRange', sid)}>+ Zeitraum eintragen (befreit / krank)</button>`;
}

/* --- Sport --- */
function Sport(c) {
  const u = ui.sport, sm = sem() || 1, sp = S(c, sm);
  const ds = DISCS.filter(d => d.k === u.cat); if (!ds.find(d => d.id === u.disc)) u.disc = ds[0].id;
  const d = discOf(u.disc);
  let rows = '', info = '';
  if (d.special === 'jong') info = `Ziel: ${JONG[c.jg][1]} Wiederholungen · ${JONG[c.jg][0]}`;
  if (d.info) info = d.info(c.jg);
  if (d.pizza) info = `Pizza-Wertung ab ${PIZZA[c.jg]} Runden (${PIZZA[c.jg] * 230} m)`;
  if (d.special === 'bmi') rows = `<div class="card"><button class="btn" ${A('nav', `c/${c.id}/bmi`)}>Raster öffnen: Größe, Gewicht, BMI</button></div>`;
  else rows = '<div class="card">' + c.st.map(s => {
    const ast = effStatus(c, 'sport', todayStr(), s.id);
    const dt = k => dtl(c, sm, s.id, k);
    const tag = ast && ast !== 'ok' ? `<i class="tag">${STATUS.sport.find(x => x[0] === ast)[1]}</i>` : '';
    if (d.rate) { const r = (sp.rate[s.id] || {})[d.id]; return `<div class="rrow"><div class="rn">${esc(s.n)} ${tag}${dt(d.id)}</div><div class="rb">${RATE.map((l, i) => `<button class="rt ${r === i + 1 ? 'on' : ''}" ${A('rate', { s: s.id, d: d.id, i: i + 1 })}>${l}</button>`).join('')}</div></div>`; }
    if (d.special === 'tur') { const p = turPts(sp.tur[s.id]); const f = p ? gradeOf(d, c.jg, s.s, p) : null; return `<button class="arow" ${A('nav', `c/${c.id}/tur/${s.id}`)}><span>${esc(s.n)} ${tag}${dt(d.id)}</span><b>${p ? p + ' P · ' + (f ? 'Note ' + f.g + ' (' + fmt(f.v) + ')' : '–') : '–'}</b></button>`; }
    if (d.special === 'sw') { const st = swStatus(sp.sw[s.id]); return `<button class="arow" ${A('nav', `c/${c.id}/sw/${s.id}`)}><span>${esc(s.n)} ${tag}${dt(d.id)}</span><b>${st || '–'}</b></button>`; }
    const a = (sp.res[s.id] || {})[d.id]; const rb = rawBest(d, a); const f = rb != null && !d.special ? gradeOf(d, c.jg, s.s, rb) : null;
    const jok = d.special === 'jong' && rb != null ? (num(rb) >= JONG[c.jg][1] ? ' ✓' : '') : '';
    const piz = d.pizza && rb != null && num(rb) >= PIZZA[c.jg] * 230;
    return `<button class="arow ${piz ? 'pizza' : ''}" ${A('sportEnter', { s: s.id, d: d.id })}><span>${esc(s.n)} ${tag}${piz ? '<i class="tag pz">🍕 Pizza</i>' : ''}${dt(d.id)}</span><b>${rb != null ? esc(rb) + ' ' + esc(d.u || '') + esc(extraInfo(d, rb)) + jok + (f ? ' · ' + fmt(f.v) : '') : '–'}${a && a.length > 1 ? ` <small>(${a.length} Vers.)</small>` : ''}</b></button>`;
  }).join('') + '</div>';
  const missW = !d.rate && !d.special && c.st.some(s => s.s === 'W') && !(d.t && d.t.W) && !Object.keys(db.thr).some(k => k.startsWith(d.id + '|W|')) ? `<p class="warn">Für W sind hier noch keine Werte hinterlegt (unter „Sport-Werte“ ergänzbar). Eintragen geht trotzdem.</p>` : '';
  return `${topBar('Sport', c.name + ' · ' + (sem() ? sem() + '. Semester' : '1. Semester'), 'c/' + c.id)}<main>
    ${semBar()}
    ${chips(CATS.map(x => [x.id, x.n]), u.cat, 'sportCat')}
    ${chips(ds.map(x => [x.id, x.id === 'sp_praxis' && SPIEL[c.jg] ? 'Sportspiel: ' + SPIEL[c.jg] : x.n]), u.disc, 'sportDisc')}
    ${info ? `<p class="muted">${esc(info)}</p>` : ''}${missW}
    ${rows}
    <p class="muted small">${d.rate ? 'Nochmal auf die gewählte Bewertung tippen entfernt sie.' : 'Mehrere Versuche: es zählt immer der beste.'}</p>
</main>`;
}
function Tur(c, sid) {
  const s = stud(c, sid), sm = sem() || 1, sp = S(c, sm); const o = sp.tur[sid] || {};
  const idx = c.st.findIndex(x => x.id === sid), prev = c.st[idx - 1], next = c.st[idx + 1];
  const g = TUR[ui.tur], d = discOf('ge_pkt'), p = turPts(o), f = p ? gradeOf(d, c.jg, s.s, p) : null;
  const t = thrOf(d, s.s, c.jg); let need = '';
  if (f && t && f.g > 1) { const nx = num(t[f.g - 2]); need = `noch ${nx - p} Punkt${nx - p === 1 ? '' : 'e'} bis Note ${f.g - 1}`; }
  return `${topBar('Gerätturnen', c.name, `c/${c.id}/sport`)}<main>
    <div class="who"><button ${prev ? A('nav', `c/${c.id}/tur/${prev.id}`) : 'disabled'}>‹</button><b>${esc(s.n)}</b><button ${next ? A('nav', `c/${c.id}/tur/${next.id}`) : 'disabled'}>›</button></div>
    ${chips(Object.keys(TUR).map(k => [k, TUR[k].n]), ui.tur, 'turTab')}
    <div class="card">${g.ex.map((n, i) => `<button class="arow ${o[ui.tur + i] ? 'on' : ''}" ${A('turTick', { s: sid, k: ui.tur + i })}><span>${o[ui.tur + i] ? '✓' : '○'} ${esc(n)}</span><b>${ui.tur === 'S' ? '(' + g.pts[i] + ')' : '1'}</b></button>`).join('')}</div>
    <div class="card sum stick"><b>${p} Punkte</b> ${f ? `· Note ${f.g} (${fmt(f.v)})` : ''}<br><span class="muted">${need}</span><br><span class="muted small">Sprung: alle anhakbar, der höchste zählt.</span></div></main>`;
}
function Swim(c, sid) {
  const s = stud(c, sid), sm = sem() || 1, sp = S(c, sm); const o = sp.sw[sid] || {};
  const idx = c.st.findIndex(x => x.id === sid), prev = c.st[idx - 1], next = c.st[idx + 1];
  const grp = (k, key) => `<h3>${SW[k].n}</h3><div class="card">${SW[k].ex.map((n, i) => `<button class="arow ${o[key + i] ? 'on' : ''}" ${A('swTick', { s: sid, k: key + i })}><span>${o[key + i] ? '✓' : '○'} ${esc(n)}</span></button>`).join('')}</div>`;
  return `${topBar('Schwimmen', c.name, `c/${c.id}/sport`)}<main>
    <div class="who"><button ${prev ? A('nav', `c/${c.id}/sw/${prev.id}`) : 'disabled'}>‹</button><b>${esc(s.n)}</b><button ${next ? A('nav', `c/${c.id}/sw/${next.id}`) : 'disabled'}>›</button></div>
    ${grp('fahrt', 'f')}${grp('all', 'a')}${grp('helfer', 'h')}
    <div class="card sum"><b>${swStatus(o) || 'noch nicht bestanden'}</b></div></main>`;
}

function bmiHtml(c, s, o) {
  const b = bmiOf(o); if (b == null) return '<span class="muted">–</span>';
  const [k, l] = bmiCat(b, ageOf(c, s), s.s); return `<b>${fmt(b)}</b><span class="bc bc-${k}">${l}</span>`;
}
function Bmi(c) {
  const sp = S(c, sem() || 1);
  return `${topBar('Größe, Gewicht, BMI', c.name + ' · Klug und Fit', `c/${c.id}/sport`)}<main>
    <div class="card">${c.st.map(s => { const o = sp.bmi[s.id] || {}; return `<div class="brow"><div class="bn">${esc(s.n)} <small>${s.s}</small>${dtl(c, sem() || 1, s.id, 'kf_bmi')}</div><input inputmode="decimal" data-bs="${s.id}" data-f="h" value="${esc(o.h ?? '')}" placeholder="cm"><input inputmode="decimal" data-bs="${s.id}" data-f="w" value="${esc(o.w ?? '')}" placeholder="kg"><div class="bv" id="bv-${s.id}">${bmiHtml(c, s, o)}</div></div>`; }).join('')}</div>
    <p class="muted small">Größe in cm, Gewicht in kg. Der BMI wird automatisch mit Alter (aus Geburtsdatum, sonst aus der Klasse) und Geschlecht bewertet: Kromeyer-Hauschild-Grenzen ab 10 Jahren, Untergewicht = unter P10. Gesundheitsdaten: bitte vorher mit der Schule klären.</p></main>`;
}

/* --- GEO --- */
const typeOf = id => GEO_TYPES.find(t => t.id === id);
function Geo(c) {
  const sm = sem(), ex = G(c).ex.filter(e => !sm || e.sem === sm);
  return `${topBar('GEO', c.name + ' · ' + (sm ? sm + '. Semester' : 'Jahr'), 'c/' + c.id)}<main>
    ${semBar()}
    <button class="btn" ${A('newExam', c.id)}>+ Neue Leistung</button>
    <div class="card">${ex.map(e => { const n = c.st.filter(s => (e.r || {})[s.id] != null && (e.r || {})[s.id] !== '').length; return `<button class="arow" ${A('nav', `c/${c.id}/geo/${e.id}`)}><span><b>${esc(e.title)}</b><br><small>${esc(typeOf(e.type).n)} · ${esc(e.date || '')}</small></span><b>${n}/${c.st.length}</b></button>`; }).join('') || '<p class="muted">Noch keine Leistung in diesem Zeitraum.</p>'}</div>
    <button class="btn sec" ${A('nav', `c/${c.id}/ma/geo`)}>Mitarbeit eintragen</button></main>`;
}
function GeoExam(c, eid) {
  const e = G(c).ex.find(x => x.id === eid); if (!e) { nav(`c/${c.id}/geo`); return ''; }
  e.r = e.r || {};
    const rows = c.st.map(s => {
    const v = e.r[s.id], ab = effStatus(c, 'geo', e.date || todayStr(), s.id) === 'fehlt' ? '<i class="tag">nicht da</i>' : '', dt = dtl(c, e.sem, s.id, 'ex_' + e.id);
    if (e.mode === 'pts') { const g = examGrade(e, s.id); return `<button class="arow" ${A('examPts', { e: eid, s: s.id })}><span>${esc(s.n)} ${ab}${dt}</span><b>${v != null && v !== '' ? esc(v) + ' P · ' + fmt(g) : '–'}</b></button>`; }
    if (e.mode === 'check') return `<button class="arow ${v ? 'on' : ''}" ${A('examSet', { e: eid, s: s.id, v: 1 })}><span>${v ? '✓' : '○'} ${esc(s.n)} ${ab}${dt}</span><b>${v ? '+' + db.cfg.geo.plus.toString().replace('.', ',') : ''}</b></button>`;
    const labels = e.mode === 'r4' ? RATE : e.mode === 'r5' ? ['++', '+', '○', '−', '−−'] : ['1', '2', '3', '4', '5'];
    const gradeBtns = e.mode === 'grade';
    return `<div class="rrow"><div class="rn">${esc(s.n)} ${ab}${dt}</div><div class="rb">${labels.map((l, i) => `<button class="rt ${(gradeBtns ? String(v) === String(i + 1) : +v === i + 1) ? 'on' : ''}" ${A('examSet', { e: eid, s: s.id, v: i + 1 })}>${l}</button>`).join('')}</div></div>`;
  }).join('');
  const t = typeOf(e.type);
  return `${topBar(e.title, `${t.n} · ${e.date || ''} · ${e.sem}. Sem.`, `c/${c.id}/geo`)}<main>
    ${e.mode === 'pts' ? `<div class="card sum">${e.max} Punkte · Note 1 ab ${e.cuts[0]}, 2 ab ${e.cuts[1]}, 3 ab ${e.cuts[2]}, 4 ab ${e.cuts[3]}</div>` : ''}
    <div class="card">${rows}</div>
    <p class="muted small">${e.mode === 'pts' ? 'Antippen, Punkte tippen, speichern.' : 'Nochmal auf die gewählte Bewertung tippen entfernt sie.'}</p>
    <div class="row"><button class="btn sec" ${A('editExam', { c: c.id, e: eid })}>Test / Punkteskala ändern</button><button class="btn danger" ${A('delExam', { c: c.id, e: eid })}>Löschen</button></div></main>`;
}
function Ma(c, subj) {
  const sm = sem() || 1; const m = subj === 'geo' ? G(c).ma : (c.spma = c.spma || { 1: {}, 2: {} }); m[sm] = m[sm] || {};
  return `${topBar('Mitarbeit ' + (subj === 'geo' ? 'GEO' : 'Sport'), c.name + ' · ' + sm + '. Semester', 'c/' + c.id)}<main>
    ${chips([[1, '1. Semester'], [2, '2. Semester']], sm, 'setSem')}
    <div class="card">${c.st.map(s => `<button class="arow" ${A('maEnter', { s: s.id, subj })}><span>${esc(s.n)}${dtl(c, sm, s.id, 'ma_' + subj)}</span><b>${m[sm][s.id] != null && m[sm][s.id] !== '' ? fmt(+m[sm][s.id]) : '–'}</b></button>`).join('')}</div>
    <p class="muted small">Eine Mitarbeitsnote pro Semester, z. B. 2,3.</p></main>`;
}

/* --- Übersicht --- */
function Uebersicht(c) {
  const sm = sem(), u = ui.ue; if (!has(c, u.subj)) u.subj = subjs(c)[0]; const sts = c.st.filter(s => !u.sex || s.s === u.sex);
  let head = '', body = '';
  if (u.subj === 'sport') {
    const catsShown = CATS;
    head = `<div class="s1">Name</div><div class="s2">Gesamt</div><div class="c">Leist.</div><div class="c">Mitarb.</div>` + catsShown.map(k => u.exp === k.id ? DISCS.filter(d => d.k === k.id && d.special !== 'bmi').map(d => `<div class="c x" ${A('ueExp', k.id)}>${esc(d.n)}</div>`).join('') : `<div class="c" ${A('ueExp', k.id)}>${esc(k.n)} ▾</div>`).join('');
    body = sts.map(s => {
      const r = sportAll(c, sm, s); const calc = sm ? r.r : sportCalc(c, 1, s);
      const att = (c.att || {})[todayStr() + '|sport'] || {}; const bef = att[s.id] === 'bef';
      const cells = catsShown.map(k => {
        if (u.exp === k.id) return DISCS.filter(d => d.k === k.id && d.special !== 'bmi').map(d => { const it = calc.cats[k.id].items.find(i => i.d.id === d.id); return `<div class="c x">${it ? esc(it.v != null ? fmt(it.v) : it.txt) : '–'}</div>`; }).join('');
        const cc = calc.cats[k.id]; if (k.id === 'sw') { const it = cc.items[0]; return `<div class="c g">${it ? it.txt : '–'}</div>`; }
        return `<div class="c ${cc.mean == null ? 'g' : ''}">${fmt(cc.mean)}</div>`;
      }).join('');
      return `<div class="r"><div class="s1">${esc(s.n)}</div><div class="s2">${r.T != null ? fmt(r.T) : r.L != null ? fmt(r.L) : '–'}</div><div class="c">${fmt(r.L)}</div><div class="c">${fmt(r.M)}</div>${cells}</div>`;
    }).join('');
  } else {
    const ex = G(c).ex.filter(e => e.type !== 'plus' && (!sm || e.sem === sm));
    head = `<div class="s1">Name</div><div class="s2">Gesamt</div><div class="c">Leist.</div><div class="c">Mitarb.</div><div class="c">Plus</div>` + ex.map(e => `<div class="c x">${esc(e.title)}</div>`).join('');
    body = sts.map(s => { const r = geoAll(c, sm, s); return `<div class="r"><div class="s1">${esc(s.n)}</div><div class="s2">${r.T != null ? fmt(r.T) : r.L != null ? fmt(r.L) : '–'}</div><div class="c">${fmt(r.L)}</div><div class="c">${fmt(r.M)}</div><div class="c">${r.r.plus || '–'}</div>${ex.map(e => `<div class="c">${fmt(examGrade(e, s.id))}</div>`).join('')}</div>`; }).join('');
  }
  return `${topBar('Übersicht', c.name + ' · ' + (sm ? sm + '. Semester' : 'Jahr'), 'c/' + c.id)}<main>
    ${semBar()}${subjs(c).length > 1 ? chips([['sport', 'Sport'], ['geo', 'GEO']], u.subj, 'ueSubj') : ''}${chips([['', 'Alle'], ['M', 'M'], ['W', 'W']], u.sex, 'ueSex')}
    <div class="tbl"><div class="r hd">${head}</div>${body}</div>
    <p class="muted small">Gesamt = Gesamtvorschlag (mit Mitarbeit); ohne Mitarbeitsnote steht die Leistung. Kategorie antippen zeigt die einzelnen Disziplinen. Strich = noch nichts eingetragen.</p>
</main>`;
}

/* --- Herzeigen --- */
function ShowList(c) {
  return `${topBar('Herzeigen', c.name, 'c/' + c.id)}<main>${semBar()}<p class="muted">Eine Person wählen. Es wird nur diese Person angezeigt.</p><div class="card">${c.st.map(s => `<button class="arow" ${A('nav', `c/${c.id}/show/${s.id}`)}><span>${esc(s.n)}</span><b>›</b></button>`).join('')}</div></main>`;
}
function ShowStudent(c, sid) {
  const s = stud(c, sid), sm = sem(), o = ui.show.open;
  const sa = sportAll(c, sm, s), ga = geoAll(c, sm, s);
  const decide = v => half(v) ? '<div class="warn">bitte entscheiden (genau ,5)</div>' : '';
  const toggle = k => A('showToggle', k);
  const sportCats = sm ? sa.r.cats : sportCalc(c, 1, s).cats;
  let html = `${topBar(s.n, c.name + ' · ' + (sm ? sm + '. Semester' : 'Jahr'), `c/${c.id}/show`)}<main>
    ${semBar()}
    <h2>GEO</h2>
    <div class="card"><button class="arow" ${toggle('gl')}><span>Leistung ${o.gl ? '▴' : '▾'}</span><b>${fmt(ga.L)}</b></button>
      ${o.gl ? `<div class="detail">${ga.r.items.map(i => `<div class="dl"><span>${esc(i.e.title)} <small>${esc(typeOf(i.e.type).n)}</small>${dtl(c, i.e.sem, sid, 'ex_' + i.e.id)}</span><b>${i.e.mode === 'pts' ? esc((i.e.r || {})[sid] ?? '–') + '/' + i.e.max + ' → ' : ''}${fmt(i.g)}</b></div>`).join('')}${ga.r.plus ? `<div class="dl"><span>${ga.r.plus} Plusaufgabe${ga.r.plus > 1 ? 'n' : ''}</span><b>−${(ga.r.plus * db.cfg.geo.plus).toFixed(1).replace('.', ',')}</b></div>` : ''}</div>` : ''}
      <div class="dl big"><span>Mitarbeit</span><b>${fmt(ga.M)}</b></div>
      <div class="dl big tot"><span>Gesamtvorschlag</span><b>${fmt(ga.T)}</b></div>${decide(ga.T)}
      <p class="muted small">${getSplit(c, 'geo')[0]} % Leistung · ${getSplit(c, 'geo')[1]} % Mitarbeit</p></div>
    <h2>Sport</h2>
    <div class="card"><button class="arow" ${toggle('sl')}><span>Leistung ${o.sl ? '▴' : '▾'}</span><b>${fmt(sa.L)}</b></button>
      ${o.sl && sm ? `<div class="detail">${CATS.map(k => { const cc = sportCats[k.id]; if (!cc.items.length) return ''; return `<div class="dl cat"><span>${k.n}</span><b>${k.id === 'sw' ? cc.items[0].txt : fmt(cc.mean)}</b></div>` + cc.items.map(i => `<div class="dl"><span>${esc(i.d.n)}${dtl(c, sm, sid, i.d.id)}</span><b>${esc(i.txt)}${i.v != null ? ' · ' + fmt(i.v) : ''}</b></div>`).join(''); }).join('')}</div>` : ''}
      <div class="dl big"><span>Mitarbeit</span><b>${fmt(sa.M)}</b></div>
      <div class="dl big tot"><span>Gesamtvorschlag</span><b>${fmt(sa.T)}</b></div>${decide(sa.T)}
      <p class="muted small">${getSplit(c, 'sport')[0]} % Leistung · ${getSplit(c, 'sport')[1]} % Mitarbeit</p></div>
    <p class="muted small">Gewichtung der Disziplinen und Kategorien: gleich gewichtet. Rundung bei ,5 entscheidest du.</p></main>`;
  const sj = ui.show.subj; if (sj && has(c, sj)) { if (sj === 'sport') html = html.replace(/<h2>GEO<\/h2>[\s\S]*?(?=<h2>Sport<\/h2>)/, ''); else html = html.replace(/<h2>Sport<\/h2>[\s\S]*?(?=<p class="muted small">Gewichtung)/, ''); }
  if (!has(c, 'geo')) html = html.replace(/<h2>GEO<\/h2>[\s\S]*?(?=<h2>Sport<\/h2>)/, '');
  if (!has(c, 'sport')) html = html.replace(/<h2>Sport<\/h2>[\s\S]*?(?=<p class="muted small">Gewichtung)/, '');
  return html;
}

/* --- Werte zeigen --- */
function fmtThr(d, raw) { return raw === '' || raw == null ? '–' : raw; }
function Werte(c) {
  const w = ui.wz; if (!w.jg) w.jg = c.jg;
  const ds = DISCS.filter(d => d.k === w.cat); if (!ds.find(d => d.id === w.disc)) w.disc = ds[0].id;
  const d = discOf(w.disc);
  let body = '', foot = '';
  if (d.special === 'bmi') { const r = BMI_REF[w.sex], a = Math.min(17, Math.max(10, w.jg + 9)); const t = r[a]; body = `<div class="card"><p><b>BMI-Grenzen mit ${a} Jahren (${w.sex})</b></p><div class="dl"><span>Untergewicht</span><b>unter ${fmt(t[0])}</b></div><div class="dl"><span>normal</span><b>${fmt(t[0])} bis ${fmt(t[1])}</b></div><div class="dl"><span>Übergewicht</span><b>bis ${fmt(t[2])}</b></div><div class="dl"><span>Adipositas</span><b>bis ${fmt(t[3])}</b></div><div class="dl"><span>extreme Adipositas</span><b>über ${fmt(t[3])}</b></div></div>`; }
  else if (d.special === 'sw') body = ['fahrt', 'all', 'helfer'].map(k => `<div class="card"><b>${SW[k].n}</b><ul class="ul">${SW[k].ex.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`).join('');
  else if (d.rate) body = `<div class="card"><p>Bewertung mit ++ / + / − / −− (4-stufig).</p></div>`;
  else if (d.special === 'jong') body = `<div class="card"><div class="wrow"><div class="wn">Z</div><div class="wv">${JONG[w.jg][1]} Wiederholungen</div></div><p>${JONG[w.jg][0]} · 3er-Kaskade</p></div>`;
  else if (d.special === 'sw') body = '';
  else {
    const t = thrOf(d, w.sex, w.jg);
    if (!t) body = `<div class="card"><p>Für ${w.sex === 'W' ? 'W' : 'M'} / ${w.jg}. Klasse sind noch keine Werte hinterlegt. Mit „Werte ändern“ kannst du sie eintragen.</p></div>`;
    else { const u = d.u && !['Punkte', 'Stk', 'Stufe/Bahn'].includes(d.u) ? ' ' + d.u : d.u === 'Punkte' ? ' P' : d.u === 'Stk' ? ' Stk.' : ''; const lo = d.lo;
      body = [0, 1, 2, 3].map(i => `<div class="wrow"><div class="wn">${i + 1}</div><div class="wv">${lo ? 'bis' : 'ab'} ${esc(fmtThr(d, t[i]))}${u}</div></div>`).join('') + `<div class="wrow bad"><div class="wn r5">5</div><div class="wv">${lo ? 'über' : 'unter'} ${esc(fmtThr(d, t[3]))}${u}</div></div>`; }
    foot = `<p class="muted">Gilt für ${w.jg}. Klasse.${d.info ? ' ' + d.info(w.jg) : ''}${d.pizza ? ' Pizza-Wertung ab ' + PIZZA[w.jg] + ' Runden (' + PIZZA[w.jg] * 230 + ' m).' : ''}</p>`;
  }
  return `<div class="wz" id="wz">${topBar(d.n, 'Sport · Werte zeigen', 'c/' + c.id)}<main>
    <div class="chips"><button class="chip ${w.sex === 'M' ? 'on' : ''}" ${A('wzSex', 'M')}>M</button><button class="chip ${w.sex === 'W' ? 'on' : ''}" ${A('wzSex', 'W')}>W</button>
    <select id="wzjg" class="chip">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${w.jg == n ? 'selected' : ''}>${n}. Klasse</option>`).join('')}</select></div>
    ${chips(CATS.map(x => [x.id, x.n]), w.cat, 'wzCat')}${chips(ds.map(x => [x.id, x.n]), w.disc, 'wzDisc')}
    ${body}${foot}
    <div class="row">${(!d.special || d.special === 'tur') && !d.rate ? `<button class="btn sec" ${A('editThr', d.id)}>Werte ändern</button>` : ''}${d.custom ? `<button class="btn danger" ${A('delCustom', d.id)}>Test löschen</button>` : ''}</div></main></div>`;
}

/* --- Einstellungen --- */
function Settings() {
  const g = db.cfg.geo;
  return `${topBar('Einstellungen und Daten', '', '')}<main>
    <h3>GEO: Gewichtung der Leistungen</h3>
    <div class="card">${GEO_TYPES.filter(t => t.id !== 'plus').map(t => `<label class="inl">${t.n} <input type="number" step="0.5" min="0" data-w="${t.id}" value="${g.w[t.id]}"></label>`).join('')}
    <label class="inl">Plusaufgabe: Bonus je Aufgabe <input type="number" step="0.05" min="0" id="plus" value="${g.plus}"></label></div>
    <h3>Standard-Punkteskala neuer Tests</h3>
    <div class="card"><label class="inl">Punkte gesamt <input type="number" id="dmax" value="${g.max}"></label>
    <label class="inl">Note 1 ab <input type="number" id="dc0" value="${g.cuts[0]}"></label><label class="inl">Note 2 ab <input type="number" id="dc1" value="${g.cuts[1]}"></label>
    <label class="inl">Note 3 ab <input type="number" id="dc2" value="${g.cuts[2]}"></label><label class="inl">Note 4 ab <input type="number" id="dc3" value="${g.cuts[3]}"></label></div>
    <h3>Verhältnis Leistung / Mitarbeit (allgemein)</h3>
    <div class="card"><label class="inl">GEO Leistung % <input type="number" id="gl" value="${g.split[0]}"></label><label class="inl">GEO Mitarbeit % <input type="number" id="gm" value="${g.split[1]}"></label>
    <label class="inl">Sport Leistung % <input type="number" id="sl" value="${db.cfg.sport.split[0]}"></label><label class="inl">Sport Mitarbeit % <input type="number" id="sm" value="${db.cfg.sport.split[1]}"></label>
    <p class="muted small">Pro Klasse abweichend: in der Klasse unter „Einstellungen für diese Klasse“.</p></div>
    <h3>Semesterbeginn und Sicherung</h3>
    <div class="card"><label class="inl">2. Semester beginnt am <span><input type="number" id="s2d" min="1" max="31" value="${(db.cfg.sem2 || { d: 1 }).d}" style="width:60px"> . <input type="number" id="s2m" min="1" max="12" value="${(db.cfg.sem2 || { m: 2 }).m}" style="width:60px"> .</span></label>
    <label class="inl">Sicherung erinnern nach (Tagen) <input type="number" id="bkd" min="1" max="60" value="${db.cfg.bkDays || 7}"></label></div>
    <button class="btn" ${A('saveSettings')}>Speichern</button>
    <h3>Daten sichern</h3>
    <button class="btn sec" ${A('backup')}>Sicherung speichern (Datei → OneDrive)</button>
    <button class="btn sec" ${A('restore')}>Sicherung einspielen</button>
    <input type="file" id="rfile" accept=".json,application/json" hidden>
    <p class="muted small">Vor dem Einspielen wird automatisch der aktuelle Stand zurückgesichert (auf diesem Handy).</p>
    <button class="btn danger" ${A('wipe')}>Alles löschen</button>
    <p class="muted small">Notenbox · Daten nur auf diesem Gerät · Version 3</p></main>`;
}
