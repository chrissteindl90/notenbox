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
  return { v: 1, cfg: { geo: { w: { test: 3, mp: 3, chk: 2, mwh: 1, swh: 1, sa: 5, vwh: 3, dik: 3 }, plus: 0.1, split: [70, 30], cuts: [19, 17, 14, 11], max: 21 }, sport: { split: [70, 30] } }, classes: [], thr: {}, custom: [], mig2: 1, ui: { sem: 1, last: null, sy: null } };
}
let db = (() => { try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); const f = defaults(); d.cfg = Object.assign(f.cfg, d.cfg); d.cfg.geo.w = Object.assign({ sa: 5, vwh: 3, dik: 3 }, d.cfg.geo.w); if (!d.mig3) { if (d.cfg.geo.w.vwh === 1) d.cfg.geo.w.vwh = 3; if (d.cfg.geo.w.dik === 2) d.cfg.geo.w.dik = 3; d.mig3 = 1; } d.ui = Object.assign(f.ui, d.ui); d.thr = d.thr || {}; d.custom = d.custom || []; if (!d.mig2) { d.cfg.geo.split = [70, 30]; d.cfg.sport.split = [70, 30]; d.mig2 = 1; } return d; } } catch (e) { } return defaults(); })();
// v7.67: Plank in Sekunden statt min:s; Klimmzug-Bewertungen der 1.–4. Klasse gehören zum Beugehang
function mig67() {
  const sec = v => { const m = /^\s*(\d+):(\d{1,2})\s*$/.exec(v); return m ? String(+m[1] * 60 + +m[2]) : v; };
  Object.keys(db.thr || {}).filter(k => k.startsWith('ko_plank|')).forEach(k => { db.thr[k] = db.thr[k].map(sec); });
  db.classes.forEach(c => Object.entries(c.sp || {}).forEach(([sm, sp]) => {
    Object.values(sp.res || {}).forEach(o => { if (o && Array.isArray(o.ko_plank)) o.ko_plank = o.ko_plank.map(sec); });
    if (c.jg > 4 || ['M', 'W'].some(x => (db.thr || {})['ko_klimm|' + x + '|' + c.jg])) return;
    Object.entries(sp.rate || {}).forEach(([sid, o]) => {
      if (!o || !o.ko_klimm) return; if (!o.ko_beuge) o.ko_beuge = o.ko_klimm; delete o.ko_klimm;
      const a = sm + '|' + sid + '|ko_klimm', b = sm + '|' + sid + '|ko_beuge'; if (c.dts && c.dts[a]) { c.dts[b] = c.dts[b] || c.dts[a]; delete c.dts[a]; }
    });
  }));
}
mig67();
const cmpSt = (x, y) => String(x.n || '').trim().localeCompare(String(y.n || '').trim(), 'de', { sensitivity: 'base' });
const sortAllSt = () => db.classes.forEach(c => { if (c.st) c.st.sort(cmpSt); });
sortAllSt();
function save() { sortAllSt(); try { localStorage.setItem(KEY, JSON.stringify(db)); if (typeof odTouch === 'function') odTouch(); } catch (e) { toast('Speichern fehlgeschlagen – Speicher voll?'); } }
function undoable(label, fn) {
  const snap = JSON.stringify(db); fn();
  const e = document.createElement('div'); e.className = 'toast undo'; e.innerHTML = `<span></span><button type="button">Rückgängig</button>`; e.firstChild.textContent = label;
  e.querySelector('button').onclick = () => { const ui0 = db.ui; db = JSON.parse(snap); db.ui = ui0; save(); e.remove(); render(); toast('Rückgängig gemacht'); };
  document.body.appendChild(e); setTimeout(() => e.remove(), 9000);
}
const prevSY = sy => { const m = String(sy).match(/(\d{4})\/(\d{2})/); return m ? `${+m[1] - 1}/${String((+m[2] + 99) % 100).padStart(2, '0')}` : null; };
const carryList = sy => { const p = prevSY(sy); return p ? db.classes.filter(c => (c.year || '') === p && !db.classes.some(x => x.from === c.id)) : []; };
function toast(t) { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); }

const cls = id => db.classes.find(c => c.id === id);
const allSt = c => c.st.concat(c.mt || []);
const stud = (c, id) => allSt(c).find(s => s.id === id);
const gx = s => s && s.s === 'W' ? ' gw' : s && s.s === 'M' ? ' gm' : '';
const gxs = s => s && s.s === 'W' ? ' gsw' : s && s.s === 'M' ? ' gsm' : '';
const mtTag = s => s.k ? `<i class="tag mt">Mittest · ${esc(s.k)}</i>` : '';
// Semestrierte Klassen (c.semi) kennen kein „Jahr“: steht die Auswahl noch darauf, gilt das laufende Semester
const hashCls = () => { const p = location.hash.split('/'); return p[1] === 'c' ? cls(p[2]) : null; };
const sem = () => { const x = db.ui.sem; if (x) return x; const c = hashCls(); return c && c.semi ? (todayStr() >= periodOf(c, 'sem2')[0] ? 2 : 1) : 0; };
function S(c, sm) { c.sp = c.sp || {}; const o = c.sp[sm] = c.sp[sm] || { res: {}, tur: {}, sw: {}, rate: {}, ma: {} }; o.bmi = o.bmi || {}; o.rd = o.rd || {}; o.turR = o.turR || {}; return o; }
const subjs = c => c.subj || ['sport', 'geo'];
const has = (c, k) => subjs(c).includes(k);
function curSY() { const y = new Date(), s = y.getMonth() >= 8 ? y.getFullYear() : y.getFullYear() - 1; return s + '/' + String(s + 1).slice(2); }
const syStart = y => parseInt(y, 10) || 0;
const selSY = () => db.ui.sy || curSY();
const isPast = c => syStart(c.year || curSY()) < syStart(curSY());
const isLocked = c => !!c && isPast(c) && !c.unlocked;
function syList() { const s = new Set(db.classes.map(c => c.year || curSY())); s.add(curSY()); s.add(selSY()); return [...s].sort().reverse(); }
function syOpts(cur) { const y0 = syStart(curSY()), s = new Set(); if (cur) s.add(cur); for (let y = y0 - 4; y <= y0 + 1; y++) s.add(y + '/' + String(y + 1).slice(2)); return [...s].sort().reverse(); }
const IC = { cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.3 4.7 4.7 0 0 0 7 18.5z"/>', share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.7l7.4-4.3M8.3 13.3l7.4 4.3"/>', down: '<path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 20h14"/>', hist: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', liste: '<path d="M4 6h16M4 12h16M4 18h10"/>', kurve: '<path d="M4 4v16h16"/><path d="M7.5 15.5c4.5 0 4.5-8.5 12-9.5"/>', blatt: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>', fehlt: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M9.8 10.2a2.2 2.2 0 1 1 3.2 2c-.7.4-1 .8-1 1.6M12 17v.01"/>', uhr: '<circle cx="12" cy="14" r="8"/><path d="M12 14V9.5M9.5 2.5h5M19 6.5l1.4 1.4"/>', coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 10h4a1.5 1.5 0 0 1 0 3h-4"/>', seat: '<rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="4" width="7" height="6" rx="1"/><rect x="3" y="14" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/>', spk: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>', trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>', cnt: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M12 9v6M9 12h6"/>', check: '<path d="M4 12l5 5L20 6"/>', trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>', person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>', sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', plus: '<path d="M12 5v14M5 12h14"/>', cam: '<path d="M3 7h12v10H3z"/><path d="M15 11l6-3v8l-6-3"/>', dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/>', team: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-4 12-4 12 0M15 15c4-1 6 1 6 4"/>', up: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 14h16"/><path d="M12 9c-3 0-4-4-1.5-4S12 9 12 9zM12 9c3 0 4-4 1.5-4S12 9 12 9z"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>' };
const icon = (n, s) => `<svg width="${s || 30}" height="${s || 30}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const fmtDate = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
const stamp = (c, sm, sid, key) => { c.dts = c.dts || {}; c.dts[sm + '|' + sid + '|' + key] = todayStr(); };
const descOf = d => (db.desc && db.desc[d.id]) || d.desc || '';
const descBox = d => { const t = descOf(d); return `<details class="card desc" data-d="${esc(d.id)}" ${ui.dOpen === d.id ? 'open' : ''}><summary><span><b>Testbeschreibung</b>${t ? '' : '<small class="muted"> noch keine</small>'}</span></summary>${t ? `<p>${esc(t)}</p>` : ''}<button class="lnk" ${A('editDesc', d.id)}>${t ? 'Bearbeiten' : '+ Testbeschreibung hinzufügen'}</button></details>`; };
const unstamp = (c, sm, sid, key) => { if (c.dts) delete c.dts[sm + '|' + sid + '|' + key]; };
const dtl = (c, sm, sid, key) => { const d = (c.dts || {})[sm + '|' + sid + '|' + key]; return d ? `<br><small class="dt">eingetragen ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(2, 4)}</small>` : ''; };
// Versuche: Werte in res[Schüler][Disziplin], Datum je Versuch an gleicher Stelle in rd (null = unbekannt)
const wdOf = d => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(d + 'T12:00').getDay()];
function attOf(c, sm, sid, did) {
  const sp = S(c, sm), r = (sp.res[sid] || {})[did] || []; let t = (sp.rd[sid] || {})[did];
  // Daten aus Versionen vor 7.61: nur das Datum der letzten Eingabe ist bekannt
  if (!t || t.length > r.length) t = r.map((_, i) => i === r.length - 1 ? (c.dts || {})[sm + '|' + sid + '|' + did] || null : null);
  return r.map((x, i) => ({ r: x, d: t[i] || null }));
}
function attSet(c, sm, sid, did, list) {
  const sp = S(c, sm), k = sm + '|' + sid + '|' + did;
  sp.res[sid] = sp.res[sid] || {}; sp.rd[sid] = sp.rd[sid] || {};
  if (!list.length) { delete sp.res[sid][did]; delete sp.rd[sid][did]; unstamp(c, sm, sid, did); return; }
  const L = list.map((x, i) => [x, i]).sort((a, b) => (a[0].d || '').localeCompare(b[0].d || '') || a[1] - b[1]).map(x => x[0]);
  sp.res[sid][did] = L.map(x => x.r); sp.rd[sid][did] = L.map(x => x.d || null);
  const last = L[L.length - 1].d; if (last) { c.dts = c.dts || {}; c.dts[k] = last; }
}
const attAdd = (c, sm, sid, did, raw, day) => attSet(c, sm, sid, did, attOf(c, sm, sid, did).concat([{ r: raw, d: day || todayStr() }]));
const attGrade = (d, c, s, rb) => { if (rb == null) return null; if (d.special === 'jong') return jongGr(d, c.jg, num(rb)); const f = gradeOf(d, c.jg, s.s, rb); return f ? f.v : null; };
// Runden zum Meterwert (8-Min-Lauf, Cooper) und Pizza-Wertung (Cooper), beide nur als kleine Zusätze
const lapTxt = (d, raw) => extraInfo(d, raw).trim().replace(/^\(|\)$/g, '');
const lapSub = (d, raw) => { const t = lapTxt(d, raw); return t ? `<small class="lap">${esc(t)}</small>` : ''; };
const isPiz = (d, c, raw) => !!d.pizza && raw != null && num(raw) >= PIZZA[c.jg] * LAP().coop;
const PIZ = '<i class="pzz" role="img" aria-label="Pizza">🍕</i>';
const sortCls = a => a.slice().sort((x, y) => x.name.localeCompare(y.name, 'de', { numeric: true, sensitivity: 'base' }));
function rangeStatus(c, subj, date, sid) { const r = (c.rng || []).find(x => x.sid === sid && x.subj === subj && !x.ar && date >= x.from && date <= x.to); return r ? r.st : null; }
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
const gkey = () => (isG(ui.cm) ? ui.cm : 'geo');
function G(c, k) { k = k || gkey(); c[k] = c[k] || { ex: [], ma: { 1: {}, 2: {} } }; c[k].ex = c[k].ex || []; c[k].ma = c[k].ma || { 1: {}, 2: {} }; return c[k]; }

/* ---------- Zahlen / Noten ---------- */
function num(s) {
  if (s == null) return null; s = String(s).trim(); if (!s) return null;
  let m;
  if ((m = s.match(/^(\d+):(\d{1,2}(?:[.,]\d+)?)$/))) return +m[1] * 60 + parseFloat(m[2].replace(',', '.'));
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
const rateGrade = (i, n) => n === 4 ? [1, 2, 4, 5][i - 1] : 1 + 4 * (i - 1) / (n - 1);
function thrOf(d, sex, jg) {
  const k = d.id + '|' + sex + '|' + jg;
  if (db.thr[k]) return db.thr[k];
  const t = d.t && d.t[sex]; if (!t) return null;
  if (d.exact && !(jg in t)) return null;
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
// Verfügbarkeit je Klasse ('x' in der Tabelle oder keine Übung für die Klasse) und Bewertungs-Ersatz (++/+/−/−−)
const ownThr = (d, jg) => ['M', 'W'].some(x => db.thr[d.id + '|' + x + '|' + jg]);
const isNA = (d, jg) => !!((d.cls && !d.cls.includes(jg) && !ownThr(d, jg)) || (d.jt && !d.jt[jg]) || (d.t && d.t.M && d.t.M[jg] === null));
const dsFor = (cat, jg) => DISCS.filter(d => d.k === cat && !isNA(d, jg));
const rmode = (d, jg, sex) => (d.rate || d.pf) ? 1 : (((!d.special || d.special === 'tur') && !thrOf(d, sex, jg)) ? 1 : 0);
const rLab = d => (d.pf ? d.pf.l : RATE);
// Klettern: Stufe 1 bis 5 wird als 11 bis 15 gespeichert, 1 bis 4 sind frühere Bewertungen mit ++ bis −−
const lvOf = (d, jg, sex) => [...(d.lv[sex] || d.lv.M)[jg - 1], 'darunter'];
const rTx = (d, jg, sex, r) => (!r ? '' : d.lv && r > 10 ? lvOf(d, jg, sex)[r - 11] : rLab(d)[r - 1]) || '';
const rGr = (d, r) => (d.pf ? d.pf.g[r - 1] : r > 10 ? r - 10 : rateGrade(r, 4));
// Früher mit ++ bis −− bewertet, inzwischen gibt es Werte: gilt weiter, bis ein Versuch eingetragen ist
const oldRate = (d, sp, s) => { const r = (sp.rate[s.id] || {})[d.id]; return !d.special && !d.rate && !d.pf && RATE[r - 1] ? r : 0; };
const jtOf = (d, jg) => { let j = jg; while (j >= 1 && !d.jt[j]) j--; if (j < 1) { j = jg; while (j <= 8 && !d.jt[j]) j++; } return d.jt[j]; };
const jongGr = (d, jg, b) => { const t = jtOf(d, jg); return b >= t[0] ? 1 : (t[1] != null && b >= t[1] ? 3 : 5); };
const jongTxt = (d, jg) => { const t = jtOf(d, jg); return `Bestanden ab ${t[0]} Wdh.` + (t[1] != null ? ` · teilweise ab ${t[1]}` : ''); };

/* ---------- Gerätturnen / Schwimmen ---------- */
function turPts(o) {
  o = o || {}; let p = 0;
  ['B', 'O', 'R'].forEach(k => { TUR[k].ex.forEach((_, i) => { if (o[k + i]) p++; }); });
  let sp = 0; TUR.S.ex.forEach((_, i) => { if (o['S' + i]) sp = Math.max(sp, TUR.S.pts[i]); });
  return p + sp;
}
// Mädchen turnen am Balken statt am Barren (Schlüssel K); die Übungen dafür fehlen noch
const TURK = { n: 'Balken', ex: [] }, turD = k => (k === 'K' ? TURK : TUR[k]);
const turKeys = (s, o) => [s.s === 'W' && !TUR.B.ex.some((_, i) => (o || {})['B' + i]) ? 'K' : 'B', 'O', 'R', 'S'];
// Bewertung je Gerät mit ++ bis −−, wenn keine Punktewerte hinterlegt sind; sonst gilt die frühere Gesamtbewertung
function turRes(c, sm, s) {
  const sp = S(c, sm), m = sp.turR[s.id] || {}, ks = turKeys(s).filter(k => m[k]);
  if (ks.length) return { v: mean(ks.map(k => rateGrade(m[k], 4))), txt: ks.map(k => turD(k).n + ' ' + RATE[m[k] - 1]).join(', ') };
  const r = (sp.rate[s.id] || {}).ge_pkt; return r && RATE[r - 1] ? { v: rateGrade(r, 4), txt: RATE[r - 1], old: 1 } : null;
}
const turG = (o, k) => (k === 'S' ? TUR.S.ex.reduce((m, _, i) => (o || {})['S' + i] ? Math.max(m, TUR.S.pts[i]) : m, 0) : turD(k).ex.filter((_, i) => (o || {})[k + i]).length);
const turMax = k => (k === 'S' ? Math.max(...TUR.S.pts) : turD(k).ex.length);
const turNext = (c, sid) => { const L = allSt(c); return L[L.findIndex(x => x.id === sid) + 1]; };
const swAllOk = o => { o = o || {}; return SW.all.ex.every((_, i) => i === SW.all.th || o['a' + i]); };
function swStatus(o) {
  o = o || {}; const r = [];
  if (SW.fahrt.ex.every((_, i) => o['f' + i])) r.push('Fahrten');
  if (swAllOk(o)) r.push('Allround');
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
const SW_SUB = [['fahrt', 'Fahrten'], ['all', 'Allround'], ['helfer', 'Helfer']];
function grpChips(ds, sel, act, pal, sw) {
  const cur = ds.find(d => d.id === sel), seen = {}, top = [];
  ds.forEach(d => { if (d.g) { if (seen[d.g]) return; seen[d.g] = 1; top.push([d.id, d.gn, pal]); } else top.push([d.id, d.n, pal]); });
  const selTop = cur && cur.g ? ds.find(d => d.g === cur.g).id : sel;
  let h = chips(top, selTop, act);
  if (cur && cur.g) h += chips(ds.filter(d => d.g === cur.g).map(d => [d.id, d.sn || d.n, pal]), sel, act);
  else if (sw && cur && cur.special === 'sw') h += chips(SW_SUB.map(([k, l]) => [k, l, pal]), ui.sport.sw || 'fahrt', 'sportSw');
  return h;
}
function sportCalc(c, sm, s) {
  const sp = S(c, sm), cats = {};
  CATS.forEach(cat => {
    const items = [];
    dsFor(cat.id, c.jg).forEach(d => {
      if (d.special === 'bmi') { }
      else if (d.special === 'tur' && rmode(d, c.jg, s.s)) { const R = turRes(c, sm, s); if (R) items.push({ d, txt: R.txt, v: R.v }); }
      else if (d.special !== 'sw' && d.special !== 'jong' && rmode(d, c.jg, s.s)) { const r = (sp.rate[s.id] || {})[d.id]; const tx = rTx(d, c.jg, s.s, r); if (tx) items.push({ d, txt: d.lv ? lvShort(tx) : tx, v: rGr(d, r) }); }
      else if (d.special === 'tur') { const p = turPts(sp.tur[s.id]); if (p > 0) { const f = gradeOf(d, c.jg, s.s, p); items.push({ d, txt: p + ' P', raw: p, v: f && f.v, g: f && f.g }); } }
      else if (d.special === 'sw') { const st = swStatus(sp.sw[s.id]); if (st) { const ok = swAllOk(sp.sw[s.id]); items.push({ d, txt: st, v: ok ? 1 : null, g: ok ? 1 : null }); } }
      else if (d.special === 'jong') { const a = (sp.res[s.id] || {})[d.id]; const b = bestOf(d, a); if (b != null) items.push({ d, txt: String(b), raw: b, v: jongGr(d, c.jg, b) }); }
      else { const a = (sp.res[s.id] || {})[d.id]; const rb = rawBest(d, a); if (rb != null) { const f = gradeOf(d, c.jg, s.s, rb); items.push({ d, txt: rb + ' ' + (d.u || '') + (isPiz(d, c, rb) ? ' 🍕' : ''), sub: lapTxt(d, rb), raw: num(rb), v: f && f.v, g: f && f.g, pizza: isPiz(d, c, rb) }); } else { const r = oldRate(d, sp, s); if (r) items.push({ d, txt: RATE[r - 1], v: rGr(d, r) }); } }
    });
    cats[cat.id] = { items, mean: mean(items.map(i => i.v)) };
  });
  const L = mean(CATS.filter(x => x.id !== 'sw').map(x => cats[x.id].mean));
  return { cats, L };
}
const maOf = (c, subj, sm, sid) => {
  const m = isG(subj) ? G(c, subj).ma : (c.spma = c.spma || { 1: {}, 2: {} });
  const g = x => { const v = (m[x] || {})[sid]; return v == null || v === '' ? null : +v; };
  return sm === 0 ? g(2) ?? g(1) : g(sm); // „Jahr“ läuft fort: die neuere Note gilt, kein Schnitt
};
const getSplit = (c, subj) => (c.split && c.split[subj]) || (db.cfg[subj] || db.cfg.geo).split;
function total(c, subj, L, M) { if (L == null || M == null) return null; const [a, b] = getSplit(c, subj); return (L * a + M * b) / (a + b); }
// Vom 1. zum 2. Semester: 1 = besser, -1 = schlechter, 0 = gleich. Verglichen wird der Messwert, ohne Messwert die Note
const trendOf = (d, a, b) => (a.raw != null && b.raw != null ? Math.sign(b.raw - a.raw) * (d.lo ? -1 : 1) : a.v != null && b.v != null ? Math.sign(a.v - b.v) : null);
// Sportarten für die Anzeige: ein Semester, oder bei „Jahr“ (sm = 0) beide. Im Jahr zählt pro Übung nur der bessere Wert (off = zählt nicht, tr = Entwicklung)
function sportCats(c, sm, s) {
  const rs = (sm ? [sm] : [1, 2]).map(x => [x, sportCalc(c, x, s).cats]), out = {};
  CATS.forEach(k => {
    const items = dsFor(k.id, c.jg).flatMap(d => {
      const its = rs.flatMap(([x, cs]) => cs[k.id].items.filter(i => i.d.id === d.id).map(i => Object.assign({ sem: x }, i)));
      if (its.length === 2) { const [a, b] = its, t = trendOf(d, a, b); if (t != null) { b.tr = t; (t > 0 ? a : b).off = 1; } else if (a.v != null && b.v == null) b.off = 1; else a.off = 1; }
      return its;
    });
    const on = items.filter(i => !i.off);
    out[k.id] = { items, mean: mean(on.map(i => i.v)), txt: on.length ? on[on.length - 1].txt : '' };
  });
  return out;
}
function sportAll(c, sm, s) {
  const cats = sportCats(c, sm, s), L = mean(CATS.filter(x => x.id !== 'sw').map(x => cats[x.id].mean)), M = maOf(c, 'sport', sm, s.id);
  return { r: { cats, L }, L, M, T: total(c, 'sport', L, M) };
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
function geoCalc(c, sm, s, cfg, k) {
  cfg = cfg || db.cfg.geo;
  const ex = G(c, k).ex.filter(e => !sm || e.sem === sm), items = []; let sw = 0, sg = 0, plus = 0;
  ex.forEach(e => {
    if (e.type === 'plus') { if ((e.r || {})[s.id]) plus++; return; }
    const g = examGrade(e, s.id); items.push({ e, g }); if (g != null) { const w = cfg.w[e.type] ?? 1; sw += w; sg += w * g; }
  });
  let L = sw ? sg / sw : null; if (L != null) L = Math.max(1, L - plus * cfg.plus);
  return { L, plus, items };
}
function geoAll(c, sm, s, cfg, k) {
  k = k || gkey();
  const r = geoCalc(c, sm, s, cfg, k), M = maOf(c, k, sm, s.id);
  return { r, L: r.L, M, T: total(c, k, r.L, M) };
}
/* ---------- Eingetragene Noten: c.zn[Fach][Zeitraum][Person] = { n: 1–5, d: Datum }. Zeitraum 1/2 = Semester, 0 = Jahr ---------- */
const znOf = (c, k, p, sid) => (((c.zn || {})[k] || {})[p] || {})[sid] || null;
const znAll = c => (c.semi ? [1, 2] : [1, 0]);
const znCols = (c, sm) => (c.semi ? [sm] : sm === 0 ? [1, 0] : sm === 1 ? [1] : []);
const znName = (c, p) => (c.semi ? p + '. Semester' : p ? 'Semesternote' : 'Jahresnote');
const znDate = iso => (iso ? `${+iso.slice(8, 10)}.${+iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');
const znPal = p => (p ? PAL.sem : PAL.jahr)[0];
const half = v => v != null && fmt(v).endsWith(',5');

/* ---------- UI Hilfen ---------- */
function topBar(title, sub, back) {
  return `<header class="top">${back != null ? `<button class="bk" ${A('up')} aria-label="Zurück">‹</button>` : ''}<div class="tt"><div class="sub">${esc(sub || '')}</div><h1>${esc(title)}</h1></div><button class="lgo" ${A('nav', '')} aria-label="Zur Startseite"><img class="mini" src="icons/icon-192.png" alt=""></button><button class="hb" ${A('menu')} aria-label="Menü"><i></i><i></i><i></i></button></header>`;
}
const chips = (arr, sel, act, extra) => `<div class="chips">${arr.map(([v, l, pal]) => `<button class="chip ${pal ? 'pc ' : ''}${String(v) === String(sel) ? 'on' : ''}" ${pal ? `style="--c:${pal[0]};--d:${pal[1]}"` : ''} ${A(act, Object.assign({ v }, extra || {}))}>${esc(l)}</button>`).join('')}</div>`;
const semBar = () => chips([[1, '1. Semester', PAL.sem], [2, '2. Semester', PAL.sem], ...((hashCls() || {}).semi ? [] : [[0, 'Jahr', PAL.jahr]])], sem(), 'setSem');
const semRow = x => `<div class="semr">${semBar()}${x}</div>`;
// Kurve = Entwicklung, Blatt = Datenblatt (k = ganze Klasse, sonst Schüler-ID)
const semIcons = (c, who) => (has(c, 'sport') ? `<button class="xib" aria-label="Entwicklung" ${A('nav', `c/${c.id}/ew/${who}`)}>${icon('kurve', 24)}</button>` : '') + `<button class="xib" aria-label="${who === 'k' ? 'Datenblätter' : 'Datenblatt'}" ${A('nav', `c/${c.id}/eb/${who}`)}>${icon('blatt', 24)}</button>`;
const sexTxt = c => { const m = c.st.filter(s => s.s === 'M').length, w = c.st.length - m; return `${c.st.length} Schüler · ${m} M · ${w} W`; };

function overlay(html, onClick) {
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="sheet">${html}</div>`;
  ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); else onClick && onClick(e, ov); });
  document.body.appendChild(ov); return ov;
}
// Tastatur-Eingabe (einzeln oder mit mehreren Versuchen, optional mit Eingabearten)
function openKeypad(o) {
  let cur = '', vals = (o.vals || []).slice(), mode = o.mode || 0, fresh = false, day = o.date || '';
  // edit: vorhandener Wert steht im Feld; ⌫ kürzt ihn, eine neue Ziffer ersetzt ihn, leer speichern entfernt ihn
  if (o.edit && vals.length) { cur = vals[0]; vals = []; fresh = true; }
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
      ${o.att ? `<div class="kdr"><b>${esc(o.att(day))}</b><label class="kdt"><span>${!day ? 'ohne Datum' : (day === todayStr() ? 'Heute, ' : '') + `${wdOf(day)} ${+day.slice(8, 10)}.${+day.slice(5, 7)}.${day.slice(0, 4) === todayStr().slice(0, 4) ? '' : day.slice(0, 4)}`} ▾</span><input type="date" aria-label="Datum des Versuchs" value="${day}" max="${todayStr()}"></label></div>` : ''}
      ${M && M.length > 1 ? `<div class="chips">${M.map((m, i) => `<button class="chip ${i === mode ? 'on' : ''}" data-k="mode" data-i="${i}">${esc(m.l)}</button>`).join('')}</div>` : ''}
      ${md() && md().hint ? `<div class="muted small">${esc(md().hint)}</div>` : ''}
      ${o.multi && vals.length ? `<div class="chips">${vals.map((v, i) => `<button class="chip" data-k="del" data-i="${i}">${esc(v)} ✕</button>`).join('')}</div>` : ''}
      <div class="disp">${esc(cur) || '<span class="ph">Wert eingeben</span>'} <span class="u">${md() && md().conv ? '' : esc(o.unit || '')}</span></div>
      ${conv}${bad ? '<div class="warn">Eingabe ungültig</div>' : ''}
      <div class="prev">${o.preview ? o.preview(all(), cur) : ''}</div>
      <div class="pad">${keys.map(k => `<button data-k="${k}">${k === 'bs' ? '⌫' : k}</button>`).join('')}${extra.map(([l, v]) => `<button data-k="x" data-s="${esc(v)}">${l}</button>`).join('')}</div>
      ${o.edit ? (o.next ? '<div class="row"><button class="btn mzn" data-k="next">Speichern &amp; Nächste:r ›</button></div>' : '') : `<div class="row">${o.multi ? '<button class="btn sec" data-k="add">+ Versuch</button>' : ''}<button class="btn sec" data-k="clear">Löschen</button></div>`}
      ${o.del ? '<div class="row"><button class="btn danger" data-k="clear">Versuch löschen</button></div>' : ''}<div class="row"><button class="btn sec" data-k="cancel">Abbrechen</button><button class="btn" data-k="ok">Speichern</button></div>
      ${o.next && !o.edit ? '<div class="row"><button class="btn" style="background:#2e9e5b" data-k="next">Speichern &amp; nächster Schüler ›</button></div>' : ''}</div>`;
  };
  ov.addEventListener('click', e => {
    if (e.target === ov) return ov.remove();
    if (e.target.matches('.kdt input')) { try { e.target.showPicker(); } catch (x) { } return; }
    const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
    if (o.att && (k === 'ok' || k === 'next') && cur && num(cv(cur)) == null) return toast('Eingabe ungültig');
    if (fresh && /^\d$/.test(k)) cur = '';
    fresh = false;
    if (k === 'bs') cur = cur.slice(0, -1);
    else if (k === 'mode') { mode = +b.dataset.i; cur = ''; }
    else if (k === 'del') vals.splice(+b.dataset.i, 1);
    else if (k === 'add') { if (cur) { const c = cv(cur); if (c != null) { vals.push(c); cur = ''; } } }
    else if (k === 'clear') { o.onSave([]); ov.remove(); render(); return; }
    else if (k === 'cancel') return ov.remove();
    else if (k === 'next') { const r = all(); o.onSave(r, day); ov.remove(); render(); o.next(day, mode); return; }
    else if (k === 'ok') { const r = all(); o.onSave(r, day); ov.remove(); render(); return; }
    else if (k === 'x') { const v = b.dataset.s; if (v.startsWith(',') ? !/[,:\/]/.test(cur) : !/[,:\/]/.test(cur)) cur += v; }
    else if (cur.length < 8) { if ((k === ',' || k === ':' || k === '/') && /[,:\/]/.test(cur)) { } else cur += k; }
    draw();
  });
  ov.addEventListener('change', e => { if (!e.target.matches('.kdt input')) return; const v = e.target.value; day = !v ? o.date : v > todayStr() ? todayStr() : v; draw(); });
  draw();
}

/* ---------- Router ---------- */
const ui = { cm: null, as: { mode: 'year', from: '', to: '', sid: null }, att: { date: todayStr(), subj: 'sport', tab: 'in' }, sport: { cat: 'kf', disc: null }, ue: { subj: 'sport', sex: '', exp: null }, show: { open: {}, subj: null }, wz: { sex: 'M', cat: 'kf', disc: null, jg: null }, tur: 'B', turG: '', form: null };
// Zurück heißt immer: eine Ebene nach oben. Darum liegt im Verlauf des Browsers nie der Klickweg, sondern nur der Weg
// Startseite › Klasse › … › aktueller Bildschirm (_st). So tun „‹“ und die Zurück-Taste des Handys dasselbe.
let _st = ['#/'], _want = null, _hold = false;
const _top = () => _st[_st.length - 1];
// übergeordneter Bildschirm; bei mehreren möglichen zählt der, über den man gekommen ist (Übersicht, „Fehlt noch“)
function parentOf(h) {
  const p = h.slice(2).split('/').filter(Boolean), up = (...l) => '#/' + l.join('/');
  if (p[0] === 'pool' || (p[0] === 'wk' && !p[1])) return _top() === h ? '#/' : _top();
  if (p[0] === 'wk') { const t = (db.wk || []).find(x => x.id === p[1]); return p[2] && !(t && t.kind === 'tour' && !t.started) ? up('wk', p[1]) : up('wk'); }
  if (p[0] === 'od' && p[1]) return '#/od';
  if (p[0] !== 'c' || !p[2]) return '#/';
  const c = ['c', p[1]], r = p[2], via = (a, b) => (_st.includes(up(...c, a)) ? up(...c, a) : up(...c, b));
  if (['fehlt', 'stopp', 't8', 'cooper', 'shuttle', 'swim100', 'bmi', 'kfh'].includes(r)) return up(...c, 'sport');
  if (['tur', 'sw', 'spv'].includes(r)) return via('fehlt', 'sport');
  if (r === 'shinfo') return up(...c, 'shuttle');
  if (r === 'bef') return up(...c, 'att');
  if (r === 'ebv') return up(...c, 'eb', p[3]);
  if (r === 'ew' && p[4]) return up(...c, 'ew', p[3]);
  if (r === 'ew' || r === 'eb') return p[3] && p[3] !== 'k' ? up(...c, 'show', p[3]) : up(...c, 'ue');
  if (r === 'show' && p[3]) return via('ue', 'show');
  if (r === 'ma' && p[4]) return up(...c, 'ma', p[3]);
  if (isG(r) && p[3]) return up(...c, r);
  return up(...c);
}
const chainOf = h => { const i = _st.indexOf(h); return h === '#/' ? ['#/'] : i >= 0 ? _st.slice(0, i + 1) : chainOf(parentOf(h)).concat(h); };
const _put = (l, how) => { _st = l; history[how]({ st: l }, '', l[l.length - 1]); };
const _show = () => { render(); window.scrollTo(0, 0); };
// im Verlauf zurückspringen; kommt vom Browser nichts, den Eintrag direkt ersetzen
function _go(n, h) {
  const w = _want = { h }; history.go(n);
  setTimeout(() => { if (_want !== w) return; _want = null; _put(chainOf(w.h), 'replaceState'); _show(); }, 1000);
}
const nav = p => {
  const h = '#/' + (p || ''); if (_want) { _want.h = h; return; }
  const t = chainOf(h); let k = 0; while (k < t.length && k < _st.length && t[k] === _st[k]) k++;
  if (k < _st.length && (k === t.length || k < _st.length - 1)) return _go(Math.max(k, 1) - _st.length, h);
  for (let i = k; i < t.length; i++) _put(t.slice(0, i + 1), i === k && k < _st.length ? 'replaceState' : 'pushState');
  setTimeout(_show, 0);
};
// offenes Fenster oder Unteransicht im selben Bildschirm: zuerst das schließen
const _layer = () => [...document.querySelectorAll('.ov, .dly')].pop() || (/\/att$/.test(_top()) && ui.att.tab === 'out' && ui.as.sid ? 'sid' : null);
function _closeLayer() {
  const l = _layer(); if (!l) return; if (l === 'sid') { ui.as.sid = null; return _show(); }
  const x = l.querySelector('[data-x="close"]'); if (x) x.click(); else l.remove();
}
const goUp = () => { if (_want) return; if (_layer()) return _closeLayer(); if (_st.length > 1) _go(-1, _st[_st.length - 2]); };
// Einstieg über eine Adresse (Neuladen, Lesezeichen): Ebenen darüber ergänzen
function _enter() {
  const h = location.hash || '#/', s = history.state && history.state.st;
  if (Array.isArray(s) && s[s.length - 1] === h) { _st = s; return; }
  _st = ['#/']; const t = chainOf(h); t.forEach((x, i) => _put(t.slice(0, i + 1), i ? 'pushState' : 'replaceState'));
}
try { history.scrollRestoration = 'manual'; } catch (e) { }
_enter();
window.addEventListener('popstate', e => {
  if (_hold) { _hold = false; if (location.hash === _top()) return _closeLayer(); }
  const s = e.state && e.state.st;
  if (!s) { _want = null; _enter(); return _show(); }
  if (_want) { const h = _want.h; _want = null; _st = s; if (_top() === h) _show(); else nav(h.slice(2)); return; }
  // Zurück-Taste bei offenem Fenster: Bildschirm behalten, nur das Fenster schließen
  if (s.length < _st.length && _layer()) { _hold = true; history.forward(); return; }
  _st = s; _show();
});
function render() {
  if (ui.show.at !== location.hash) { ui.show.at = location.hash; ui.show.note = false; } // Notiz ist beim Öffnen einer Person immer eingeklappt
  const p = (location.hash || '#/').slice(2).split('/').filter(Boolean);
  let h;
  try {
    if (!p.length) h = Home();
    else if (p[0] === 'set') h = Settings();
    else if (p[0] === 'od') h = typeof OdView === 'function' ? (p[1] ? OdSet(p[1]) : OdView()) : '';
    else if (p[0] === 'new') h = ClassForm(null);
    else if (p[0] === 'pool') h = Pool();
    else if (p[0] === 'wk') h = typeof Wk === 'function' ? Wk(p) : '';
    else if (p[0] === 'c') {
      const c = cls(p[1]); if (!c) { nav(''); return; }
      const r = p[2];
      if (!r) h = ClassMenu(c);
      else if (r === 'edit') h = ClassForm(c);
      else if (r === 'att') h = Att(c);
      else if (r === 'sport') h = Sport(c);
      else if (r === 'tur') h = Tur(c, p[3]);
      else if (r === 'bef') h = Bef(c);
      else if (r === 'fehlt') h = Fehlt(c);
      else if (r === 'stopp') h = Stopp(c, p[3]);
      else if (r === 't8') h = Timer8(c);
      else if (r === 'ew') h = Entw(c, p[3], p[4]);
      else if (r === 'eb') h = Eb(c, p[3]);
      else if (r === 'ebv') h = EbView(c, p[3]);
      else if (r === 'spv') h = discOf(p[3]) && stud(c, p[4]) ? SpStud(c, p[3], p[4]) : Sport(c);
      else if (r === 'cooper') h = Cooper(c);
      else if (r === 'shuttle') h = Shuttle(c);
      else if (r === 'swim100') h = Swim100(c);
      else if (r === 'shinfo') h = ShuttleInfo(c);
      else if (r === 'rand') { ui.dc = ui.dc || { mode: 'stud', n: 1, sides: 6, cnt: { K: 0, Z: 0 }, last: null }; ui.dc.mode = 'stud'; h = DiceCoin(c); }
      else if (r === 'cnt') h = Counter(c);
      else if (r === 'snd') h = Sounds(c);
      else if (r === 'team') h = Team(c);
      else if (r === 'sw') h = Swim(c, p[3]);
      else if (r === 'bmi') h = Bmi(c);
      else if (r === 'kfh') h = KfHelp(c);
      else if (r === 'dc') h = DiceCoin(c);
      else if (r === 'seat') h = Seat(c);
      else if (r === 'attstat') { ui.att.tab = 'out'; h = Att(c); }
      else if (isG(r)) { ui.cm = r; h = p[3] ? GeoExam(c, p[3]) : Geo(c); }
      else if (r === 'ma') { if (isG(p[3])) ui.cm = p[3]; h = p[4] && stud(c, p[4]) ? MaStud(c, p[3], p[4]) : Ma(c, p[3]); }
      else if (r === 'ue') h = Uebersicht(c);
      else if (r === 'show') h = p[3] ? ShowStudent(c, p[3]) : ShowList(c);
      else if (r === 'werte') h = Werte(c);
      else if (r === 'gew') h = Gew(c);
      else if (r === 'cset') h = ClassForm(c, 'set');
      else h = ClassMenu(c);
    } else h = Home();
  } catch (e) { console.error(e); h = `<div class="pad2"><h2>Fehler</h2><pre>${esc(e.stack || e)}</pre><button class="btn" ${A('nav', '')}>Start</button></div>`; }
  $app.innerHTML = h;
  // Gewählten Knopf nur seitlich in die Mitte holen; scrollIntoView würde auch die Seite nach oben ziehen
  document.querySelectorAll('.chips .chip.on').forEach(e => { const k = e.closest('.chips'), a = e.getBoundingClientRect(), b = k.getBoundingClientRect(); k.scrollLeft += a.left - b.left - (b.width - a.width) / 2; });
}

/* ---------- Screens ---------- */
const nameKey = n => String(n || '').toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ');
const clsSet = k => {
  const out = new Set(); let dg = '';
  String(k || '').toLowerCase().split(/[,;\/&+\s]+/).filter(Boolean).forEach(tk => {
    const m = tk.match(/^(\d*)([a-zäöü]*)$/); if (!m) { out.add(tk); return; }
    if (m[1]) dg = m[1]; if (!m[2]) { if (m[1]) out.add(m[1]); return; }
    m[2].split('').forEach(ch => out.add(dg + ch)); out.add(tk);
  });
  return out;
};
function birthdays(list) {
  const t = todayStr(), md = t.slice(5), y = +t.slice(0, 4), out = [], used = new Set(), P = (db.pool && db.pool.list) || [];
  list.forEach(c => {
    const cn = String(c.name || '').toLowerCase().replace(/[^a-z0-9äöü]/g, '');
    c.st.forEach(s => {
      const nk = nameKey(s.n), pm = P.find(p => nameKey(p.n) === nk && clsSet(p.k).has(cn));
      if (pm) used.add(pm.id);
      const b = s.b || (pm && pm.b) || '';
      if (b && b.slice(5) === md) out.push({ n: s.n, c: c.name, own: true, s: s.s || (pm && pm.s) || '', yr: +b.slice(0, 4), age: y - +b.slice(0, 4) });
    });
  });
  const oth = P.filter(p => p.b && p.b.slice(5) === md && !used.has(p.id)).map(p => ({ n: p.n, c: p.k || '', own: false, s: p.s || '', yr: +p.b.slice(0, 4), age: y - +p.b.slice(0, 4) }));
  oth.sort((x, y) => cmpK(x.c, y.c) || String(x.n).localeCompare(y.n, 'de'));
  return out.concat(oth);
}
function Home() {
  ui.form = null;
  const sy = selSY(), all = sortCls(db.classes.filter(c => (c.year || curSY()) === sy)), list = all.filter(c => !c.arch), arch = all.filter(c => c.arch);
  const days = db.lastBackup ? Math.floor((Date.now() - new Date(db.lastBackup)) / 864e5) : null, lim = db.cfg.bkDays || 7;
  const od = typeof odTile === 'function' ? odTile() : null, due = od ? od.warn : db.classes.length && (days == null || days >= lim);
  const bd = birthdays(all), att = all.reduce((n, c) => n + Object.keys(c.att || {}).filter(k => k.startsWith(todayStr() + '|')).length, 0);
  const past = syStart(sy) < syStart(curSY());
  const date = new Date().toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
  const q = (tone, ic, t, s, act) => `<button class="q ${tone}" ${A(act)}>${icon(ic, 22)}<b>${t}</b><span>${esc(s)}</span></button>`;
  const tile = c => { const m = c.st.filter(s => s.s === 'M').length, w = c.st.length - m;
    return `<button class="k ${isPast(c) ? 'ro' : ''}" ${A('nav', 'c/' + c.id)}>${c.kv ? '<i class="kv">KV</i>' : ''}<b class="n">${esc(c.name)}</b><span class="ch">${ALLS.filter(k => has(c, k)).map(k => `<em class="s-${k}">${SN[k]}</em>`).join('')}</span><span class="s">${c.st.length} · ${m} M · ${w} W</span></button>`; };
  return `<header class="top home"><div class="tt"><div class="sub">${esc(date)}</div><h1>Notenbox</h1>
    <select id="sysel" class="sy" aria-label="Schuljahr">${syList().map(y => `<option value="${y}" ${y === sy ? 'selected' : ''}>Schuljahr ${y}</option>`).join('')}</select></div>
    <img class="mini" src="icons/icon-192.png" alt=""><button class="hb" ${A('menu')} aria-label="Menü"><i></i><i></i><i></i></button></header>
  <main class="hm"><div class="qbox">
    ${q(due ? 'q-a due' : 'q-a', 'up', 'Sicherung', od ? od.t : days == null ? 'noch nie gesichert' : days === 0 ? 'heute gesichert' : 'vor ' + days + ' Tagen', 'odOpen')}
    ${q('q-o', 'gift', 'Geburtstag', bd.length ? bd[0].n + (bd.length > 1 ? ' +' + (bd.length - 1) : '') + ' (' + bd[0].c + ')' : 'heute keiner', 'bdays')}
    ${q('q-g', 'cal', 'Anwesenheit', att ? 'heute ' + att + ' gespeichert' : 'heute noch keine', 'attPick')}</div>
    <button class="qw" ${A('plOpen')}>${icon('team', 22)}<b>Schulliste</b><span>${db.pool && db.pool.list.length ? db.pool.list.length + (db.pool.list.length === 1 ? ' Person' : ' Personen') : ''}</span></button>
    ${due && od ? `<button class="card due bk" ${A('odOpen')}><b>${esc(od.w[0])}</b> – ${esc(od.w[1])}</button>` : due ? `<button class="card due bk" ${A('odOpen')}><b>${days == null ? 'Noch nie gesichert' : 'Letzte Sicherung vor ' + days + ' Tagen'}</b> – jetzt sichern</button>` : ''}
    ${carryList(sy).length ? `<button class="btn sec" ${A('carryOver')}>Von Vorjahr übernehmen (${carryList(sy).map(c => esc(c.name)).join(', ')})</button>` : ''}
    ${past ? '<p class="note">Vergangenes Schuljahr: nur Ansicht. Zum Bearbeiten in der Klasse im Menü freigeben.</p>' : ''}
    <div class="g3h">${list.map(tile).join('')}<button class="k newk" ${A('nav', 'new')}><b>+ Neu</b></button></div>
    ${arch.length ? `<h3>Archiv ${esc(sy)}</h3><div class="g3h">${arch.map(tile).join('')}</div>` : ''}
    ${!all.length ? '<p class="muted">In diesem Schuljahr gibt es noch keine Klasse.</p>' : ''}
    <p class="muted small">${od && od.name ? `Deine Daten liegen auf diesem Gerät und verschlüsselt in ${od.name}.` : 'Alle Daten liegen nur auf diesem Handy.'} Einstellungen und Sicherung einspielen: Menü oben rechts.</p></main>`;
}

function ClassMenu(c) {
  const sb = subjs(c); if (!sb.includes(ui.cm)) ui.cm = sb[0]; const cm = ui.cm; const isSp = sb.includes('sport'), isOt = sb.some(k => k !== 'sport');
  const B = (label, ic, a, p, tone) => `<button class="cb ${tone}" ${A(a, p)}><span>${icon(ic)}</span>${label}</button>`;
  const go = (label, ic, path, tone) => B(label, ic, 'goSub', path, tone);
  const lock = isPast(c) ? (c.unlocked ? `<div class="card due">Vergangenes Schuljahr, zur Bearbeitung freigegeben. <button class="btn sec" ${A('unlock', c.id)}>Wieder sperren</button></div>` : `<div class="card due"><b>Schuljahr ${esc(c.year)} abgeschlossen: nur Ansicht.</b><button class="btn sec" ${A('unlock', c.id)}>Zur Bearbeitung freigeben</button></div>`) : '';
  return `${topBar(c.name, `${sexTxt(c)} · ${c.year || ''}${c.kv ? ' · KV' : ''}${c.arch ? ' · Archiv' : ''}`, '')}<main>
    ${lock}
    ${sb.length > 1 ? chips(ALLS.filter(k => sb.includes(k)).map(k => [k, SN[k], PAL[k]]), cm, 'cmSubj') : ''}
    ${semBar()}
    <section class="cl2 cl-g"><h4>Eintragungen</h4><div class="g3c">
      ${go('Anwesenheit', 'check', `c/${c.id}/att`, 't-g')}${go('Leistungen', 'trend', `c/${c.id}/${cm}`, 't-g')}${go('Mitarbeit', 'chat', `c/${c.id}/ma/${cm}`, 't-g')}
    </div></section>
    <section class="cl2 cl-b"><h4>Noten</h4><div class="gc">
      ${go('Gesamte Klasse', 'table', `c/${c.id}/ue`, 't-b')}${go('Einzelansicht', 'person', `c/${c.id}/show`, 't-b')}
    </div></section>
    <section class="cl2 cl-o"><h4>Werte</h4><div class="gc">
      ${cm === 'sport' ? go('Sport-Werte', 'sliders', `c/${c.id}/werte`, 't-o') + B('Test erstellen', 'plus', 'addCustom', ui.sport.cat, 't-o') : go('Gewichtung der Leistungen', 'sliders', `c/${c.id}/gew`, 't-o')}
    </div></section>
    <section class="cl2 cl-p"><h4>Tools</h4><div class="gc g3">
      ${(isSp ? B('Videodelay', 'cam', 'delayCam', undefined, 't-p') : '')}${B('Teamplaner', 'team', 'nav', `c/${c.id}/team`, 't-p')}${isOt ? B('Sitzplan', 'seat', 'nav', `c/${c.id}/seat`, 't-p') : ''}${B('Zufalls&shy;generator', 'dice', 'nav', `c/${c.id}/dc`, 't-p')}${B('Klick&shy;zähler', 'cnt', 'nav', `c/${c.id}/cnt`, 't-p')}${B('Sounds', 'spk', 'nav', `c/${c.id}/snd`, 't-p')}${isSp ? B('Wett&shy;kämpfe', 'trophy', 'wkOpen', c.id, 't-p') : ''}
    </div></section>
  </main>`;
}

const SCOL = { geo: '#2e9e5b', gpb: '#9b6a3c', it: '#d64545', sport: '#2f6fd0' };
function ClassSetBody(c) {
  const ss = getSplit(c, 'sport');
  return `<div class="card"><label class="row"><input type="checkbox" id="ov" ${c.split ? 'checked' : ''}> <b>Verhältnis Leistung / Mitarbeit für diese Klasse anders</b></label>
    <p class="muted small">Sonst gilt die allgemeine Einstellung.</p>
    ${GK.filter(k => has(c, k)).map(k => { const g = getSplit(c, k); return `<div class="sbox" style="border-left-color:${SCOL[k]}"><h4>${SFULL[k] || SN[k]}</h4><label class="inl">Leistung % <input id="gl_${k}" type="number" value="${g[0]}"></label><label class="inl">Mitarbeit % <input id="gm_${k}" type="number" value="${g[1]}"></label></div>`; }).join('')}
    ${has(c, 'sport') ? `<div class="sbox" style="border-left-color:${SCOL.sport}"><h4>Sport</h4><label class="inl">Leistung % <input id="sl" type="number" value="${ss[0]}"></label><label class="inl">Mitarbeit % <input id="sm" type="number" value="${ss[1]}"></label></div>` : ''}</div>
    <button class="btn" ${A('saveClassSet', c.id)}>Speichern</button>
    <hr><button class="btn sec" ${A('archive', c.id)}>${c.arch ? 'Aus Archiv holen' : 'Archivieren (abgeschlossenes Jahr)'}</button>
    <button class="btn sec" ${A('newYear', c.id)}>Neues Schuljahr: Klasse mit Schülerliste kopieren</button>
    <button class="btn danger" ${A('delClass', c.id)}>Klasse löschen</button>`;
}

/* --- Klasse anlegen / bearbeiten (Reiter: Klasse & Fächer, Schüler, Einstellungen) --- */
const mtBlock = c => `<button class="btn sec" ${A('mtAdd')}>+ Mittester:in</button>` + ((c.mt && c.mt.length) ? `<h3>Mittester:innen entfernen</h3><div class="card">${c.mt.map(s => `<div class="dl"><span>${esc(s.n)} <i class="tag mt">${esc(s.k || '')}</i></span><button class="sx" ${A('mtDel', s.id)}>✕</button></div>`).join('')}</div>` : '');
const clsKey = k => { const m = String(k || '').match(/^(\d+)\s*(.*)$/); return m ? [+m[1], m[2].toUpperCase()] : [99, String(k || '').toUpperCase()]; };
const cmpK = (x, y) => { const a = clsKey(x), b = clsKey(y); return a[0] - b[0] || a[1].localeCompare(b[1], 'de'); };
function plFiltered() {
  const P = ui.pool, q = P.q.trim().toLowerCase(), g = P.geb.trim().toLowerCase();
  let l = (db.pool && db.pool.list || []).filter(p => (!q || p.n.toLowerCase().includes(q)) && (!P.k || p.k === P.k) && (!g || (p.b || '').toLowerCase().includes(g) || fmtDate(p.b).toLowerCase().includes(g)));
  const nm = (x, y) => cmpSt(x, y);
  if (P.sort === 'k') l.sort((x, y) => cmpK(x.k, y.k) || nm(x, y)); else if (P.sort === 'n') l.sort(nm); else { const cm = +todayStr().slice(5, 7), bk = p => p.b ? ((+p.b.slice(5, 7) - cm + 12) % 12) * 100 + +p.b.slice(8, 10) : 9999; l.sort((x, y) => bk(x) - bk(y) || nm(x, y)); }
  return l;
}
const PL_MF = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], PL_MS = ['Jän', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
function plBody() {
  const P = ui.pool, l = plFiltered(), tgt = P.target, c = tgt && tgt.cid ? cls(tgt.cid) : null, t = todayStr(), md = t.slice(5), ty = +t.slice(0, 4);
  const cur = tgt && tgt.t === 'form' ? (ui.form ? ui.form.st : []) : c ? allSt(c) : [];
  const have = p => tgt && cur.some(x => x.n === p.n && (x.b || '') === (p.b || ''));
  const row = p => {
    const sel = P.sel.includes(p.id), hv = have(p), col = p.s === 'W' ? '#D4537E' : '#378ADD', age = p.b ? ty - +p.b.slice(0, 4) - (p.b.slice(5) > md ? 1 : 0) : null;
    let left = '', right = p.b ? fmtDate(p.b) : '';
    if (P.sort === 'b') { left = `<span class="plchip ${p.b && p.b.slice(5) === md ? 't' : ''}">${p.b ? p.b.slice(8, 10) + '.' + p.b.slice(5, 7) + '.' : '–'}</span>`; right = p.b ? fmtDate(p.b) + ' · ' + age + ' J.' : ''; }
    return `<button class="plr ${sel ? 'on' : ''}${hv ? ' hv' : ''}" style="border-left-color:${col}" ${A('plTap', p.id)}>${left}<span class="pln">${esc(p.n)}${P.sort === 'k' ? '' : ' <small>' + esc(p.k || '') + '</small>'}${hv ? ' <em class="plhv">schon dabei</em>' : ''}</span><span class="pld">${right}</span>${tgt ? `<b class="plck">${sel ? '✓' : ''}</b>` : ''}</button>`;
  };
  const G = [];
  l.forEach(p => {
    let key, lab, rl;
    if (P.sort === 'k') { key = p.k || '–'; lab = key; rl = key; }
    else if (P.sort === 'n') { key = (p.n[0] || '?').toUpperCase(); lab = key; rl = key; }
    else { key = p.b ? p.b.slice(5, 7) : '00'; lab = p.b ? PL_MF[+key - 1] : 'Ohne Datum'; rl = p.b ? PL_MS[+key - 1] : '–'; }
    let g = G[G.length - 1]; if (!g || g.key !== key) G.push(g = { key, lab, rl, a: [] }); g.a.push(p);
  });
  const col = P.col = P.col || {};
  let out = '';
  G.forEach((g, i) => {
    if (P.sort === 'k') {
      const m = g.a.filter(x => x.s !== 'W').length, w = g.a.length - m, cl = !(P.q || P.geb || P.k) && col[g.key] !== false;
      out += `<div class="plgrp"><span class="plan" id="plg_${i}"></span><button class="plkh" ${A('plCol', g.key)}><b>${esc(g.lab)}</b><span>${g.a.length} Schüler:innen · ${m} M · ${w} W</span><i>${cl ? '⌃' : '⌄'}</i></button>${cl ? '' : g.a.map(row).join('')}</div>`;
    } else out += `<div class="plgrp"><span class="plan" id="plg_${i}"></span><h3 class="plh">${esc(g.lab)}</h3>${g.a.map(row).join('')}</div>`;
  });
  const rail = G.length > 1 ? `<div class="plrail2" id="plrail">${G.map(g => `<b>${esc(g.rl)}</b>`).join('')}</div>` : '';
  return `<div class="plwrap"><div class="plmain">${out || '<p class="muted">Keine Treffer.</p>'}</div>${rail}</div><p class="muted small">${l.length} von ${(db.pool && db.pool.list || []).length} Personen</p>${setTimeout(plRailPos, 0) && ''}`;
}
function plRailPos() { const r = document.getElementById('plrail'), m = document.querySelector('.plmain'); if (!r || !m) return; r.style.top = Math.max(72, m.getBoundingClientRect().top + 4) + 'px'; }
window.addEventListener('scroll', plRailPos, { passive: true }); window.addEventListener('resize', plRailPos);
function Pool() {
  const P = ui.pool = ui.pool || { sort: 'k', q: '', geb: '', k: '', sel: [], target: null }, tgt = P.target;
  const ks = [...new Set((db.pool && db.pool.list || []).map(p => p.k).filter(Boolean))].sort(cmpK), c = tgt && tgt.cid ? cls(tgt.cid) : null;
  const n = (db.pool && db.pool.list || []).length;
  return `${topBar('Schulliste', tgt ? (tgt.t === 'mt' ? `Mittester:in für ${c ? c.name : ''}` : 'Zur Klasse hinzufügen') : `${n} Personen`, '', true)}<main>
    <div class="plm">${n ? `<button class="plmh" aria-expanded="${!!P.mg}" ${A('plMg')}>${icon('liste', 22)}<b>Liste verwalten</b><i>${P.mg ? 'zuklappen' : 'aufklappen'}</i></button>` : ''}${P.mg || !n ? `<div class="plmi"><div class="row"><button class="btn sec" ${A('plPick')}>Liste importieren (Excel, Word, PDF)</button>${n ? `<button class="btn sec" ${A('plClear')}>Liste löschen</button>` : ''}</div>${n ? `<button class="btn sec" ${A('plPickX')}>Kontaktdaten ergänzen</button>` : ''}<p class="muted small">Die Liste bleibt nur auf diesem Handy (in der Sicherung enthalten, aber ohne Kontaktdaten) und wird nie veröffentlicht.</p></div>` : ''}</div>
    <input type="file" id="pfile" accept=".xlsx,.xls,.csv,.txt,.docx,.pdf" hidden>
    ${n ? `<div class="seg">${[['k', 'Klasse'], ['n', 'Name'], ['b', 'Geburtstag']].map(([v, t]) => `<button class="${P.sort === v ? 'on' : ''}" ${A('plSort', { v })}>${t}</button>`).join('')}</div>
    <div class="plf"><input id="plq" placeholder="Nachname" value="${esc(P.q)}"><input id="plgeb" placeholder="Geb. (z. B. 2011)" value="${esc(P.geb)}"><select id="plk"><option value="">Klasse: alle</option>${ks.map(k => `<option ${P.k === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></div>
    <div id="plbody">${plBody()}</div>` : '<p class="muted">Noch keine Liste importiert.</p>'}
    ${tgt ? `<div class="plbar"><button class="btn" ${A('plApply')} ${P.sel.length ? '' : 'disabled'}>Übernehmen (${P.sel.length})</button></div>` : ''}
  </main>`;
}
function ClassForm(c, tab) {
  ui.wkImp = false;
  if (!ui.form || ui.form.id !== (c ? c.id : null)) {
    ui.form = c ? { id: c.id, name: c.name, jg: c.jg, year: c.year, kv: !!c.kv, semi: !!c.semi, subj: subjs(c).slice(), st: c.st.map(s => ({ ...s })) } : { id: null, name: '', jg: 5, year: selSY(), kv: false, subj: ['sport', 'geo'], st: [] };
    ui.ce = c ? 'st' : 'cl';
  }
  if (tab) ui.ce = tab;
  if (!c && ui.ce === 'set') ui.ce = 'cl';
  const f = ui.form, m = f.st.filter(s => s.s === 'M').length;
  const tabs = chips(c ? [['cl', 'Klasse & Fächer'], ['st', 'Schüler'], ['set', 'Einstellungen']] : [['cl', 'Klasse & Fächer'], ['st', 'Schüler']], ui.ce, 'ceTab');
  let body;
  if (ui.ce === 'cl') body = `<label>Klasse <input id="fname" value="${esc(f.name)}" placeholder="z. B. 3A"></label>
    <label>Jahrgang (Klasse) <select id="fjg">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${f.jg == n ? 'selected' : ''}>${n}. Klasse (${n + 4}. Schulstufe)</option>`).join('')}</select></label>
    <label>Schuljahr <select id="fyear">${syOpts(f.year).map(y => `<option value="${y}" ${y === f.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
    <h3>Zeugnis</h3>
    <div class="zg">${[[0, 'Schulnachricht und Jahreszeugnis', 'Semesternote und Jahresnote, das ganze Jahr zählt'], [1, 'Semestriert', 'Jedes Semester hat eine eigene Note und zählt für sich']].map(([v, t, x]) => `<button type="button" class="${+!!f.semi === v ? 'on' : ''}" aria-pressed="${+!!f.semi === v}" ${A('ceSemi', v)}>${t}<small>${x}</small></button>`).join('')}</div>
    <div class="card"><label class="row chk"><input type="checkbox" id="fkv" ${f.kv ? 'checked' : ''}> Ich bin Klassenvorstand (KV) dieser Klasse</label></div>
    <h3>Fächer in dieser Klasse</h3>
    <div class="card">${ALLS.map(k => `<label class="row chk"><input type="checkbox" data-sub="${k}" ${f.subj.includes(k) ? 'checked' : ''}> ${SFULL[k]}</label>`).join('')}</div>`;
  else if (ui.ce === 'st') body = `    <div class="row"><button class="btn sec" ${A('pickFile')}>Excel / CSV</button><button class="btn sec" ${A('pickPhoto')}>Foto / Screenshot</button></div>
    <button class="btn sec" ${A('pasteList')}>Namen einfügen</button>
    <button class="btn sec" ${A('plFromForm')}>Aus Schulliste hinzufügen</button>
    <p class="warn"><b>Namensformat: Nachname Vorname</b> (z. B. „Mustermann Max“). Danach sortiert die App alle Listen alphabetisch.</p>
    <button class="btn sec" ${A('swapNames')}>Alle Namen umdrehen (Vorname Nachname → Nachname Vorname)</button>
    <p class="muted small">Excel/CSV: erste Spalte Name, optional M/W und Geburtsdatum (auch aus OneDrive wählbar). Foto: Namen werden am Handy erkannt – danach bitte kurz prüfen.</p>
    <input type="file" id="file" accept=".xlsx,.xls,.csv,.txt,.docx,.pdf" hidden><input type="file" id="photo" accept="image/*" hidden>
    <div class="card">${f.st.map((s, i) => `<div class="sg"><div class="srow"><input class="nm" data-i="${i}" value="${esc(s.n)}" placeholder="Nachname Vorname"><button class="sx ${s.s === 'M' ? 'on' : ''}" ${A('sex', { i, s: 'M' })} aria-label="männlich">M</button><button class="sx ${s.s === 'W' ? 'on' : ''}" ${A('sex', { i, s: 'W' })} aria-label="weiblich">W</button><button class="del" ${A('rmSt', i)}>✕</button></div><div class="srow bdr"><span class="muted small">Geburtsdatum</span><input type="date" class="bd" data-i="${i}" value="${esc(s.b || '')}"></div></div>`).join('') || '<p class="muted">Noch niemand. Datei oder Foto wählen, einfügen oder unten hinzufügen.</p>'}
    <button class="btn sec" ${A('addSt')}>+ Person hinzufügen</button></div>
    <p><b>${f.st.length} Schüler · ${m} M · ${f.st.length - m} W</b></p>
`;
  else body = ClassSetBody(c);
  return `${topBar(c ? 'Klasse bearbeiten' : 'Neue Klasse', c ? c.name : '', c ? 'c/' + c.id : '')}<main>${tabs}${body}${ui.ce === 'set' ? '' : `<button class="btn" ${A('saveClass')}>Klasse speichern</button>`}</main>`;
}

/* --- Anwesenheit (Eintragen + Auswertung) --- */
function Att(c) {
  const a = ui.att, sb = subjs(c); if (!sb.includes(a.subj)) a.subj = sb[0];
  return `${topBar('Anwesenheit', c.name, 'c/' + c.id)}<main>
    ${sb.length > 1 ? chips(ALLS.filter(k => sb.includes(k)).map(k => [k, SN[k]]), a.subj, 'attSubj') : ''}
    ${chips([['in', 'Eintragen'], ['out', 'Auswertung']], a.tab, 'attTab')}
    ${a.tab === 'in' ? AttIn(c) : (ui.as.sid ? AttDetail(c, ui.as.sid) : AttOut(c))}</main>`;
}
function AttIn(c) {
  const a = ui.att, key = a.date + '|' + a.subj; c.att = c.att || {}; const day = c.att[key] || {}; const held = !!c.att[key];
  const list = STATUS[a.subj]; const cnt = {};
  c.st.forEach(s => { const v = effStatus(c, a.subj, a.date, s.id); cnt[v] = (cnt[v] || 0) + 1; });
  return `<label><input type="date" id="attdate" value="${a.date}"></label>
    <div class="card">${c.st.map(s => { const v = effStatus(c, a.subj, a.date, s.id); const auto = day[s.id] == null && v !== 'ok'; const l = list.find(x => x[0] === v); const bd = s.b && a.date && s.b.slice(5) === a.date.slice(5); return `<button class="arow${gx(s)} st-${v} ${bd ? 'bday' : ''}" ${A('attTap', s.id)}><span>${bd ? '🎂 ' : ''}${esc(s.n)}${s.b ? `<br><small>${fmtDate(s.b)}${bd ? ' · Geburtstag!' : ''}</small>` : ''}</span><b>${l ? l[1] : v}${auto ? '<br><small>Zeitraum</small>' : ''}</b></button>`; }).join('')}</div>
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
    <div class="tbl"><div class="r hd"><div class="s1">Name</div>${list.map(([k, l]) => `<div class="c w">${esc(l)}</div>`).join('')}</div>${c.st.map(s => `<div class="r tap" ${A('asSid', s.id)}><div class="s1${gxs(s)}">${esc(s.n)}</div>${list.map(([k]) => { const n = ac.res[s.id][k]; return `<div class="c w ${k !== 'ok' && n ? 'hot' : ''}">${n}<small> · ${pct(n, t)}</small></div>`; }).join('')}</div>`).join('')}</div>`;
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
    <div class="card">${rg.map(r => `<div class="dl"><span>${subj === 'sport' ? `<button class="lnk" ${A('befEdit', r.id)}>${befW(r.st)}</button>` : lab(r.st)}: ${fmtDate(r.from)} bis ${fmtDate(r.to)}${r.ar ? `<br><small class="muted">nur ${esc(befArTxt(r))}</small>` : ''}${r.n ? `<br><small class="muted">${esc(r.n)}</small>` : ''}</span><button class="del" ${A('delRange', r.id)}>✕</button></div>`).join('') || '<p class="muted">Keine.</p>'}</div>
    <button class="btn sec" ${A('openRange', sid)}>+ Zeitraum eintragen (befreit / krank)</button>`;
}

/* --- Sport --- */
function Sport(c) {
  const u = ui.sport, sm = sem() || 1, sp = S(c, sm);
  const ds = dsFor(u.cat, c.jg); if (!ds.find(d => d.id === u.disc)) u.disc = ds[0].id;
  const d = discOf(u.disc);
  let rows = '', info = '';
  if (d.special === 'jong') info = jongTxt(d, c.jg) + ' (3er-Kaskade)';
  if (d.info) info = d.info(c.jg);
  if (d.special === 'bmi') rows = `<div class="card"><button class="btn" ${A('nav', `c/${c.id}/bmi`)}>Raster öffnen: Größe, Gewicht, BMI</button></div>`;
  else {
    const cat = catOf(d.k) || {}, u3 = d.u && d.u.length <= 3 ? d.u : '', gs = Object.keys(TUR), tg = gs.includes(ui.turG) ? ui.turG : '';
    const anyW = allSt(c).some(x => x.s === 'W'), turMix = anyW && allSt(c).some(x => x.s !== 'W');
    const note = v => `<span class="lzn${v == null ? ' e' : ''}">${fmt(v)}</span>`;
    const rowFn = s => {
      const ast = effStatus(c, 'sport', todayStr(), s.id), q = { s: s.id, d: d.id };
      const bf = befOn(c, s.id, d, todayStr()), tag = mtTag(s) + (ast && ast !== 'ok' && !(bf && (ast === 'bef' || ast === 'vk')) ? `<i class="tag">${STATUS.sport.find(x => x[0] === ast)[1]}</i>` : '');
      const box = (k, act, sb, inner) => { if (bf) { k += ' dim'; sb = `<em class="bf">${befTxt(bf)}</em>` + (sb && sb !== 'noch kein Versuch' ? '<br>' + sb : ''); } return `<div class="mzr${s.s === 'W' ? ' w' : s.s === 'M' ? ' m' : ''}${k}"><div class="mzl"><button class="mzname" ${act}>${esc(s.n)} ${tag}${sb ? `<small>${sb}</small>` : ''}</button>${inner}</div></div>`; };
      const hist = A('spHist', q);
      if (d.special === 'tur' && rmode(d, c.jg, s.s)) {
        const ks = turKeys(s), m = sp.turR[s.id] || {}, R = turRes(c, sm, s), open = g => A('turOpen', { s: s.id, g });
        if (tg) { const g = tg === 'B' ? ks[0] : tg; return box(' lz2', open(g), turMix && tg === 'B' ? turD(g).n : '', `<span class="lzb">${RATE.map((l, i) => `<button class="lzr${m[g] === i + 1 ? ' on' : ''}" aria-pressed="${m[g] === i + 1}" ${A('turMark', { s: s.id, g, i: i + 1 })}>${l}</button>`).join('')}</span>${note(R && R.v)}`); }
        return box(' lz2 lzt', open(ks.find(g => m[g]) || ks[0]), '', `<span class="lzb">${ks.map(g => `<button class="lzg${m[g] ? ' lzm' : ' e'}" aria-label="${turD(g).n}" ${open(g)}><i>${turD(g).n}</i>${m[g] ? RATE[m[g] - 1] : ''}</button>`).join('')}</span>${rm ? '' : '<b class="lzs">–</b>'}${note(R && R.v)}`);
      }
      if (d.lv) {
        const r = (sp.rate[s.id] || {})[d.id];
        return box(' lz5', hist, r && r < 10 ? `bisher ${RATE[r - 1]}` : '', `${note(r ? rGr(d, r) : null)}<span class="lzb">${lvOf(d, c.jg, s.s).map((l, i) => `<button class="lzr${r === i + 11 ? ' on' : ''}" aria-pressed="${r === i + 11}" aria-label="Note ${i + 1}: ${esc(l)}" ${A('rate', { s: s.id, d: d.id, i: i + 11 })}><i>${i + 1}</i>${esc(lvShort(l))}</button>`).join('')}</span>`);
      }
      if (d.special !== 'sw' && d.special !== 'jong' && rmode(d, c.jg, s.s)) {
        const r = (sp.rate[s.id] || {})[d.id], L = rLab(d), two = !!d.pf && L.length === 2, gm = !d.rate && !d.pf ? rawBest(d, (sp.res[s.id] || {})[d.id]) : null;
        return box(' lz2', hist, gm != null ? `gemessen: ${esc(gm)} ${esc(d.u || '')}${esc(extraInfo(d, gm))}` : '', `<span class="lzb">${L.map((l, i) => `<button class="lzr${two ? (i ? ' no' : ' ok') : ''}${r === i + 1 ? ' on' : ''}" aria-pressed="${r === i + 1}" ${two ? `aria-label="${esc(l)}" ` : ''}${A('rate', { s: s.id, d: d.id, i: i + 1 })}>${two ? (i ? '✗' : '✓') : l}</button>`).join('')}</span>${note(r && L[r - 1] ? rGr(d, r) : null)}`);
      }
      if (d.special === 'tur') {
        const o = sp.tur[s.id] || {}, p = turPts(o), f = p ? gradeOf(d, c.jg, s.s, p) : null, ks = turKeys(s, o), open = g => A('turOpen', { s: s.id, g });
        const has1 = g => turD(g).ex.some((_, i) => o[g + i]);
        if (tg) { const g = tg === 'B' ? ks[0] : tg; return box('', open(g), p ? `alle Geräte: ${p} ${p === 1 ? 'Punkt' : 'Punkte'}` : '', `<button class="lzv bx${has1(g) ? '' : ' e'}" ${open(g)}>${turMix && tg === 'B' ? `${has1(g) ? turG(o, g) : '+'} <small>${turD(g).n}</small>` : has1(g) ? `${turG(o, g)} <small>von ${turMax(g)}</small>` : 'Übungen'}</button>${note(f && f.v)}`); }
        return box(' lz2 lzt', open(ks.find(has1) || ks[0]), '', `<span class="lzb">${ks.map(g => `<button class="lzg${has1(g) ? '' : ' e'}" aria-label="${turD(g).n}" ${open(g)}><i>${turD(g).n}</i>${has1(g) ? turG(o, g) : '+'}</button>`).join('')}</span><b class="lzs">${p || '–'}</b>${note(f && f.v)}`);
      }
      if (d.special === 'sw') { const o = sp.sw[s.id] || {}, sub = ui.sport.sw || 'fahrt', kk = { fahrt: 'f', all: 'a', helfer: 'h' }[sub], ex = SW[sub].ex; const idxs = ex.map((_, x) => x).filter(x => !(sub === 'all' && x === SW.all.th)); const n = idxs.filter(x => o[kk + x]).length, ok = n === idxs.length, go = A('nav', `c/${c.id}/sw/${s.id}`); return box('', go, '', `<button class="lzv bx sw${ok ? ' ok' : n ? '' : ' e'}" ${go}>${ok ? '✓ bestanden' : n ? `${n} <small>von ${idxs.length}</small>` : 'Übungen'}</button>`); }
      const a = (sp.res[s.id] || {})[d.id] || [], rb = rawBest(d, a), or = rb == null ? oldRate(d, sp, s) : 0, g = or ? rGr(d, or) : attGrade(d, c, s, rb);
      const piz = isPiz(d, c, rb);
      const tz = bf && bf.r ? attOf(c, sm, s.id, d.id).filter(x => x.d && x.d >= bf.r.from && x.d <= bf.r.to).length : 0;
      const sb = [a.length ? a.length + (a.length === 1 ? ' Versuch' : ' Versuche') + (tz ? (tz === a.length ? '' : `, ${tz}`) + ` trotz ${bf.st === 'vk' ? 'Krankheit' : 'Befreiung'}` : '') : or ? 'bisher ' + RATE[or - 1] : 'noch kein Versuch', d.special === 'jong' && rb != null ? ['', 'bestanden', '', 'teilweise', '', 'nicht bestanden'][jongGr(d, c.jg, num(rb))] : ''].filter(Boolean).join(' · ');
      return box(piz ? ' pizza' : '', hist, sb, bf && rb == null && !or ? `<button class="bfb" ${hist}>${befW(bf.st)}</button><button class="lzp" aria-label="Neuer Versuch für ${esc(s.n)}" ${A('sportEnter', q)}>+</button>${note(g)}` : `<button class="lzv" aria-label="Verlauf" ${hist}>${rb != null ? esc(rb) + (u3 ? ` <small>${esc(u3)}</small>` : '') + (piz ? PIZ : '') + lapSub(d, rb) : '–'}</button><button class="lzp" aria-label="Neuer Versuch für ${esc(s.n)}" ${A('sportEnter', q)}>+</button>${note(g)}`);
    };
    const all = allSt(c), rm = d.special !== 'sw' && d.special !== 'jong' && all.length && all.every(s => rmode(d, c.jg, s.s));
    const hdOf = L => {
      const w = L.some(x => x.s === 'W'), m = L.some(x => x.s !== 'W'), mix = w && m;
      const n1 = mix ? '<em class="cm">Barren</em><em class="cw">Balken</em>' : w ? 'Balken' : 'Barren';
      return d.lv ? '<span class="lzn h">Note</span>' : d.special === 'tur' && !tg ? `<span class="lzb h">${gs.map(g => `<span class="lzg">${g === 'B' ? n1 : TUR[g].n}</span>`).join('')}</span>${rm ? '' : '<span class="lzs">Ges.</span>'}<span class="lzn h">Note</span>`
      : d.special === 'tur' && !rm ? `<span class="lzv h">${tg !== 'B' ? TUR[tg].n : mix ? 'Gerät' : w ? 'Balken' : 'Barren'}</span><span class="lzn h">Note ges.</span>`
      : rm ? `<span class="lzb h">${d.pf && d.pf.l.length === 2 ? 'Bestanden' : 'Bewertung'}</span><span class="lzn h">${d.special === 'tur' ? 'Note ges.' : 'Note'}</span>`
      : d.special === 'sw' ? '<span class="lzv sw h">Abzeichen</span>' : `<span class="lzv h">Bester${d.u && !u3 ? `<small>${esc(d.u)}</small>` : ''}</span><span class="lzp h">Neu</span><span class="lzn h">Note</span>`;
    };
    const tab = L => `<div class="mzt lz" style="--c:${PAL[cat.id] ? PAL[cat.id][0] : '#d6def2'};--d:${PAL[cat.id] ? PAL[cat.id][1] : '#3f63ad'}"><div class="mzl mzh${rm || (d.special === 'tur' && !tg) ? ' lz2h' : ''}${d.special === 'tur' && !tg ? ' lzt' : ''}"><span class="mzname">Name</span>${hdOf(L)}</div>${L.map(rowFn).join('')}</div>`;
    if (d.special === 'tur') rows = chips([['', 'Alle Geräte', PAL.ge], ...gs.map(g => [g, g === 'B' ? (turMix ? 'Barren / Balken' : anyW ? 'Balken' : 'Barren') : TUR[g].n, PAL.ge])], tg, 'turGer');
    rows += tab(c.st); if (c.mt && c.mt.length) rows += '<div style="height:18px"></div><h3>Mittester:innen</h3>' + tab(c.mt);
    if (ui.spY != null) { const y = ui.spY; ui.spY = null; setTimeout(() => window.scrollTo(0, y), 0); }
  }
  const missW = !d.rate && !d.pf && !d.special && c.st.some(s => rmode(d, c.jg, s.s)) ? `<p class="warn">Für ${c.st.some(s => s.s === 'W' && rmode(d, c.jg, 'W')) && c.st.some(s => s.s === 'M' && rmode(d, c.jg, 'M')) ? 'M und W' : c.st.some(s => s.s === 'W' && rmode(d, c.jg, 'W')) ? 'W' : 'M'} sind hier keine Werte hinterlegt: Bewertung mit ++ / + / − / −− (zählt als 1, 2, 4, 5). Unter „Sport-Werte“ können Werte ergänzt werden.</p>` : '';
  return `${topBar('Sport', c.name + ' · ' + (sem() ? sem() + '. Semester' : '1. Semester'), 'c/' + c.id)}<main>
    ${semRow(fnBadge(c))}
    ${chips(CATS.map(x => [x.id, x.n, PAL[x.id]]), u.cat, 'sportCat')}
    ${ds.length === 1 && d.special === 'tur' ? '' : grpChips(ds, u.disc, 'sportDisc', PAL[u.cat], true)}
    ${descBox(d)}
    ${lapBox(d)}${swBtn(c, d)}${d.pizza ? `<button class="btn" ${A('cpOpen')}>⏱ Cooper-Test starten${ui.cp && ui.cp.cid === c.id ? ' (läuft / offen)' : ''}</button>` : ''}${d.id === 'la_shuttle' ? `<button class="btn" ${A('shOpen')}>🔊 Shuttle Run starten${ui.sh && ui.sh.cid === c.id ? ' (läuft / offen)' : ''}</button>` : ''}${d.id === 'sw_100' ? `<button class="btn" ${A('s1Open')}>🏊 100 m starten${ui.s1 && ui.s1.cid === c.id ? ' (läuft / offen)' : ''}</button>` : ''}${info ? `<p class="muted">${esc(info)}</p>` : ''}${missW}
    ${d.lv ? '<p class="muted">Erreichte Markierung antippen. Die kleine Zahl ist die Note.</p>' : ''}${rows}
    ${ui.sport.cat === 'kf' ? `<button class="btn sec" style="width:100%;margin:10px 0" ${A('nav', `c/${c.id}/kfh`)}>Abtipphilfe</button>` : ''}
    ${d.pizza || d.id === 'sw_100' || d.id === 'la_shuttle' ? '' : mtBlock(c)}
    ${d.pizza ? `<p class="muted">${esc(pizzaTxt(c.jg))}</p>` : ''}
    <p class="muted small">${d.rate || d.pf || missW ? 'Nochmal auf die gewählte Bewertung tippen entfernt sie.' : d.special === 'sw' ? '' : d.special === 'tur' ? 'Die Note zählt alle Geräte zusammen.' + (allSt(c).some(s => rmode(d, c.jg, s.s)) ? ' Wo noch keine Punktewerte hinterlegt sind, wird jedes Gerät mit ++ bis −− bewertet (zählt als 1, 2, 4, 5).' : '') : 'Mehrere Versuche: es zählt immer der beste.'}</p>
</main>`;
}
function Tur(c, sid) {
  const s = stud(c, sid), sm = sem() || 1, sp = S(c, sm); const o = sp.tur[sid] || {};
  const d = discOf('ge_pkt'), rm = rmode(d, c.jg, s.s), ks = turKeys(s, rm ? null : o); if (!ks.includes(ui.tur)) ui.tur = ks[0];
  const g = turD(ui.tur), p = turPts(o), f = p ? gradeOf(d, c.jg, s.s, p) : null, next = turNext(c, sid);
  const t = thrOf(d, s.s, c.jg); let need = '';
  if (f && t && f.g > 1) { const nx = num(t[f.g - 2]); need = `noch ${nx - p} Punkt${nx - p === 1 ? '' : 'e'} bis Note ${f.g - 1}`; }
  const foot = next ? `<button class="btn mzn" ${A('turNext', sid)}>Nächste:r ›</button>` : `<button class="btn sec" ${A('nav', `c/${c.id}/sport`)}>Zur Liste</button>`;
  // ohne Punktewerte (derzeit Mädchen): jedes Gerät mit ++ bis −− bewerten
  if (rm) {
    const m = sp.turR[sid] || {}, R = turRes(c, sm, s), n = ks.filter(k => m[k]).length, cur = m[ui.tur];
    return `${topBar(s.n, 'Gerätturnen · ' + c.name + ' · ' + sm + '. Semester', `c/${c.id}/sport`)}<main class="lz" style="--c:${PAL.ge[0]};--d:${PAL.ge[1]}">
    ${chips(ks.map(k => [k, turD(k).n + (m[k] ? ' ' + RATE[m[k] - 1] : ''), PAL.ge]), ui.tur, 'turTab')}
    <div class="lzb lzw">${RATE.map((l, i) => `<button class="lzr${cur === i + 1 ? ' on' : ''}" aria-pressed="${cur === i + 1}" ${A('turMark', { s: sid, g: ui.tur, i: i + 1 })}>${l}</button>`).join('')}</div>
    <div class="mzs lzk"><div><b>${cur ? RATE[cur - 1] : '–'}</b><span>${g.n}</span></div><div><b>${n} von 4</b><span>bewertet</span></div><div class="n"><b>${fmt(R && R.v)}</b><span>Note</span></div></div>
    ${R && R.old ? `<p class="muted small">Bisherige Gesamtbewertung: ${R.txt}. Sie gilt, bis du ein Gerät bewertest.</p>` : ''}
    <p class="muted small">Punkte und Übungen folgen mit den Werten. Bis dahin ist die Note der Durchschnitt der bewerteten Geräte (++ = 1, + = 2, − = 4, −− = 5).</p>
    ${foot}</main>`;
  }
  return `${topBar(s.n, 'Gerätturnen · ' + c.name + ' · ' + sm + '. Semester', `c/${c.id}/sport`)}<main class="lz" style="--c:${PAL.ge[0]};--d:${PAL.ge[1]}">
    ${chips(ks.map(k => [k, turD(k).n + ' ' + turG(o, k), PAL.ge]), ui.tur, 'turTab')}
    ${g.ex.length ? '' : '<p class="muted">Für dieses Gerät sind noch keine Übungen hinterlegt.</p>'}<div class="mzt">${g.ex.map((n, i) => `<button class="lzx${o[ui.tur + i] ? ' on' : ''}" aria-pressed="${!!o[ui.tur + i]}" ${A('turTick', { s: sid, k: ui.tur + i })}><i>${o[ui.tur + i] ? '✓' : ''}</i><span>${esc(n)}</span>${ui.tur === 'S' ? `<small>${g.pts[i]} P</small>` : ''}</button>`).join('')}</div>
    ${ui.tur === 'S' ? '<p class="muted small">Sprung: alle anhakbar, der höchste zählt.</p>' : ''}
    <div class="mzs lzk"><div><b>${turG(o, ui.tur)} von ${turMax(ui.tur)}</b><span>${g.n}</span></div><div><b>${p}</b><span>alle Geräte</span></div><div class="n"><b>${fmt(f && f.v)}</b><span>Note</span></div></div>
    ${need ? `<p class="muted small">${need}</p>` : ''}
    ${foot}</main>`;
}
// Verlauf einer Person in einer Disziplin: alle Versuche mit Datum
function SpStud(c, did, sid) {
  const d = discOf(did), s = stud(c, sid), sm = sem() || 1, sp = S(c, sm), q = { s: sid, d: did }, pal = PAL[d.k] || PAL.sport;
  const head = topBar(s.n, d.n + ' · ' + c.name + ' · ' + sm + '. Semester', `c/${c.id}/sport`), open = `<main class="lz" style="--c:${pal[0]};--d:${pal[1]}">`;
  const day = x => x ? `<b>${+x.slice(8, 10)}.${+x.slice(5, 7)}.</b><small>${wdOf(x)}</small>` : '<small>ohne Datum</small>';
  const L = attOf(c, sm, sid, did), rb = rawBest(d, L.map(x => x.r)), u = d.u && d.u.length <= 6 ? ' ' + d.u : '';
  const or = rb == null && !rmode(d, c.jg, s.s) ? oldRate(d, sp, s) : 0;
  let bi = L.findIndex(x => x.r === rb), g = or ? rGr(d, or) : attGrade(d, c, s, rb), top = '';
  if (d.special !== 'jong' && rmode(d, c.jg, s.s)) {
    const r = (sp.rate[sid] || {})[did], lab = rTx(d, c.jg, s.s, r), dt = (c.dts || {})[sm + '|' + sid + '|' + did];
    top = `<div class="mzs lzk"><div><b${d.lv ? ' class="lzq"' : ''}>${lab || '–'}</b><span>${d.lv && !(r < 10) ? 'Erreicht' : 'Bewertung'}</span></div><div class="n"><b>${fmt(lab ? rGr(d, r) : null)}</b><span>Note</span></div></div>${lab && dt ? `<p class="muted">Eingetragen am ${wdOf(dt)}, ${fmtDate(dt)}</p>` : ''}`;
    if (!L.length) return head + open + top + '</main>';
  } else top = `<div class="mzs lzk"><div><b>${rb != null ? esc(rb) + `<small>${esc(u)}</small>` + (isPiz(d, c, rb) ? PIZ : '') + lapSub(d, rb) : '–'}</b><span>Bester</span></div><div><b>${L.length}</b><span>${L.length === 1 ? 'Versuch' : 'Versuche'}</span></div><div class="n"><b>${fmt(g)}</b><span>Note</span></div></div>`;
  return `${head}${open}${top}<h3>Alle Versuche</h3>
    ${L.length ? `<div class="mzt">${L.map((x, i) => [x, i]).reverse().map(([x, i]) => `<button class="lza${i === bi ? ' best' : ''}" ${A('attEdit', Object.assign({ i }, q))}><span class="mzdt">${day(x.d)}</span><span class="t">${i + 1}. Versuch${i === bi ? '<i class="tag">bester</i>' : ''}</span><b>${esc(x.r)}<small>${esc(u)}</small>${isPiz(d, c, x.r) ? PIZ : ''}${lapSub(d, x.r)}</b><em>›</em></button>`).join('')}</div><p class="muted small">Versuch antippen: Wert oder Datum ändern, oder löschen.</p>` : '<p class="muted">Noch keine Versuche in diesem Semester.</p>' + (or ? `<p class="muted">Bisher mit ${RATE[or - 1]} bewertet. Das gilt, bis du einen Versuch einträgst.</p>` : '')}</main>`;
}
function Swim(c, sid) {
  const s = stud(c, sid), sm = sem() || 1, sp = S(c, sm); const o = sp.sw[sid] || {};
  const L = allSt(c), idx = L.findIndex(x => x.id === sid), prev = L[idx - 1], next = L[idx + 1];
  const key = { fahrt: 'f', all: 'a', helfer: 'h' }, done = { fahrt: SW.fahrt.ex.every((_, i) => o['f' + i]), all: swAllOk(o), helfer: SW.helfer.ex.every((_, i) => o['h' + i]) };
  const grp = k => `<h3 class="${done[k] ? 'ok3' : ''}">${done[k] ? '✓ ' : ''}${SW[k].n}</h3><div class="card">${SW[k].ex.map((n, i) => `<button class="arow ${o[key[k] + i] ? 'on' : ''}" ${A('swTick', { s: sid, k: key[k] + i })}><span>${o[key[k] + i] ? '✓' : '○'} ${esc(n)}${k === 'all' && i === SW.all.th ? ' <small>(Theorie – für die Note nicht nötig)</small>' : ''}</span></button>`).join('')}</div>`;
  const fk = ui.sport.sw || 'fahrt', order = ['fahrt', 'all', 'helfer'].sort((x, y) => (x === fk ? -2 : done[x] ? -1 : 0) - (y === fk ? -2 : done[y] ? -1 : 0));
  return `${topBar('Schwimmabzeichen', c.name, `c/${c.id}/sport`)}<main>
    <div class="who"><button ${prev ? A('nav', `c/${c.id}/sw/${prev.id}`) : 'disabled'}>‹</button><b>${esc(s.n)}</b><button ${next ? A('nav', `c/${c.id}/sw/${next.id}`) : 'disabled'}>›</button></div>
    <div class="card sum"><b>${swStatus(o) ? 'Bestanden: ' + swStatus(o) : 'Noch nichts bestanden'}</b>${swAllOk(o) ? '<br><span class="muted">Allround geschafft = Note 1 für den Ausweis. Die 100-m-Zeit zählt zusätzlich.</span>' : ''}</div>
    ${order.map(grp).join('')}</main>`;
}
function bmiHtml(c, s, o) {
  const b = bmiOf(o); if (b == null) return '<span class="muted">–</span>';
  const [k, l] = bmiCat(b, ageOf(c, s), s.s); return `<b>${fmt(b)}</b><span class="bmc bmc-${k}">${l}</span>`;
}
function Bmi(c) {
  const sp = S(c, sem() || 1);
  return `${topBar('Größe, Gewicht, BMI', c.name + ' · Klug und Fit', `c/${c.id}/sport`)}<main>
    <div class="card">${allSt(c).map(s => { const o = sp.bmi[s.id] || {}; return `<div class="brow${gx(s)}"><div class="bn">${esc(s.n)} <small>${s.s}</small>${dtl(c, sem() || 1, s.id, 'kf_bmi')}</div><input inputmode="decimal" data-bs="${s.id}" data-f="h" value="${esc(o.h ?? '')}" placeholder="cm"><input inputmode="decimal" data-bs="${s.id}" data-f="w" value="${esc(o.w ?? '')}" placeholder="kg"><div class="bv" id="bv-${s.id}">${bmiHtml(c, s, o)}</div></div>`; }).join('')}</div>
    <p class="muted small">Größe in cm, Gewicht in kg. Der BMI wird automatisch mit Alter (aus Geburtsdatum, sonst aus der Klasse) und Geschlecht bewertet: Kromeyer-Hauschild-Grenzen ab 10 Jahren, Untergewicht = unter P10. Gesundheitsdaten: bitte vorher mit der Schule klären.</p></main>`;
}

/* --- GEO --- */
const LTC = { sa: 'r', test: 'r', mp: 'r', mwh: 'b', swh: 'b', vwh: 'b', dik: 'b', plus: 'y', chk: 'o' };
const typeOf = id => GEO_TYPES.find(t => t.id === id);
function Geo(c) {
  ui.examNew = null; ui.exShow = null;
  const k = gkey(), sm = sem(), ex = G(c, k).ex.filter(e => !sm || e.sem === sm);
  return `${topBar(SN[k], c.name + ' · ' + (sm ? sm + '. Semester' : 'Jahr'), 'c/' + c.id)}<main>
    ${semBar()}
    <button class="btn" ${A('newExam', c.id)}>+ Neue Leistung</button>
    <div class="card">${ex.slice().sort((p, q) => (q.type === 'sa') - (p.type === 'sa')).map(e => { const n = c.st.filter(s => (e.r || {})[s.id] != null && (e.r || {})[s.id] !== '').length; return `<button class="arow lt-${LTC[e.type] || 'x'}" ${A('nav', `c/${c.id}/${k}/${e.id}`)}><span><b>${esc(e.title)}</b><br><small>${esc(typeOf(e.type).n)} · ${esc(e.date || '')}</small></span><b>${n}/${c.st.length}</b></button>`; }).join('') || '<p class="muted">Noch keine Leistung in diesem Zeitraum.</p>'}</div>
    <button class="btn sec" ${A('nav', `c/${c.id}/ma/${k}`)}>Mitarbeit eintragen</button></main>`;
}
function GeoExam(c, eid) {
  const k = gkey(), e = G(c, k).ex.find(x => x.id === eid); if (!e) { nav(`c/${c.id}/${k}`); return ''; }
  e.r = e.r || {};
    const rows = c.st.map(s => {
    const v = e.r[s.id], ab = effStatus(c, k, e.date || todayStr(), s.id) === 'fehlt' ? '<i class="tag">nicht da</i>' : '', dt = dtl(c, e.sem, s.id, 'ex_' + e.id);
    if (e.mode === 'pts') { const g = examGrade(e, s.id); return `<button class="arow${gx(s)}" ${A('examPts', { e: eid, s: s.id })}><span>${esc(s.n)} ${ab}${dt}</span><b>${v != null && v !== '' ? esc(v) + ' P · ' + fmt(g) : '–'}</b></button>`; }
    if (e.mode === 'check') return `<button class="arow${gx(s)} ${v ? 'on' : ''}" ${A('examSet', { e: eid, s: s.id, v: 1 })}><span>${v ? '✓' : '○'} ${esc(s.n)} ${ab}${dt}</span><b>${v ? '+' + db.cfg.geo.plus.toString().replace('.', ',') : ''}</b></button>`;
    const labels = e.mode === 'r4' ? RATE : e.mode === 'r5' ? ['++', '+', '○', '−', '−−'] : ['1', '2', '3', '4', '5'];
    const gradeBtns = e.mode === 'grade';
    return `<div class="rrow${gx(s)}"><div class="rn">${esc(s.n)} ${ab}${dt}</div><div class="rb">${labels.map((l, i) => `<button class="rt ${(gradeBtns ? String(v) === String(i + 1) : +v === i + 1) ? 'on' : ''}" ${A('examSet', { e: eid, s: s.id, v: i + 1 })}>${l}</button>`).join('')}</div></div>`;
  }).join('');
  const t = typeOf(e.type);
  return `${topBar(e.title, `${t.n} · ${e.date || ''} · ${e.sem}. Sem.`, `c/${c.id}/${k}`)}<main>
    ${e.mode === 'pts' && (ui.examNew === e.id || ui.exShow === e.id) ? `<div class="card sum">${e.max} Punkte · Note 1 ab ${e.cuts[0]}, 2 ab ${e.cuts[1]}, 3 ab ${e.cuts[2]}, 4 ab ${e.cuts[3]}</div>` : e.mode === 'pts' ? `<button class="btn sec" style="width:100%;margin-bottom:8px" ${A('exShow', e.id)}>Punkteverteilung anzeigen</button>` : ''}
    <div class="card">${rows}</div>
    <p class="muted small">${e.mode === 'pts' ? 'Antippen, Punkte tippen, speichern.' : 'Nochmal auf die gewählte Bewertung tippen entfernt sie.'}</p>
    <div class="row"><button class="btn sec" ${A('editExam', { c: c.id, e: eid })}>Test / Punkteskala ändern</button><button class="btn danger" ${A('delExam', { c: c.id, e: eid })}>Löschen</button></div></main>`;
}
function Gew(c) {
  const k = gkey(), g = db.cfg.geo, ts = typesFor(k).filter(t => t.id !== 'plus');
  return `${topBar('Gewichtung der Leistungen', SFULL[k] + ' · ' + c.name, `c/${c.id}`)}<main>
    <div class="card">${ts.map(t => `<label class="inl">${t.n} <input type="number" step="0.5" min="0" data-gw="${t.id}" value="${g.w[t.id]}"></label>`).join('')}
    <label class="inl">Plusaufgabe: Bonus je Aufgabe <input type="number" step="0.05" min="0" id="gwplus" value="${g.plus}"></label></div>
    <p class="muted small">Je höher die Zahl, desto stärker zählt die Leistungsart in der Leistungsnote. Die Gewichtung gilt für alle Klassen.</p>
    <button class="btn" ${A('gewSave')}>Speichern</button></main>`;
}
// Plus/Minus je Tag: c.pm[Fach][Semester][Schüler-ID][Datum] = { v: '+' | '-', n: Notiz }
function pmOf(c, subj, sm, sid, make) {
  const f = isG(subj) ? subj : 'sport';
  if (!make) return ((((c.pm || {})[f] || {})[sm] || {})[sid]) || {};
  c.pm = c.pm || {}; const a = c.pm[f] = c.pm[f] || {}, b = a[sm] = a[sm] || {}; return b[sid] = b[sid] || {};
}
const pmCount = o => { const v = Object.values(o); return [v.filter(x => x.v === '+').length, v.filter(x => x.v === '-').length]; };
const pmBtns = (o, act, p) => ['+', '-'].map(v => `<button class="mzb ${v === '+' ? 'p' : 'm'}${o && o.v === v ? ' on' : ''}" aria-label="${v === '+' ? 'Plus' : 'Minus'}" aria-pressed="${!!(o && o.v === v)}" ${A(act, Object.assign({}, p, { v }))}>${v === '+' ? '+' : '−'}</button>`).join('');
function Ma(c, subj) {
  const sm = sem() || 1, day = todayStr(), op = ui.maNote || {};
  if (ui.maY != null) { const y = ui.maY; ui.maY = null; setTimeout(() => window.scrollTo(0, y), 0); }
  const row = s => {
    const o = pmOf(c, subj, sm, s.id), t = o[day], [p, m] = pmCount(o), g = maOf(c, subj, sm, s.id), q = { s: s.id, subj };
    const open = t && op.s === s.id && op.subj === subj && op.sm === sm && op.day === day && op.cid === c.id;
    return `<div class="mzr${s.s === 'W' ? ' w' : s.s === 'M' ? ' m' : ''}${open ? ' op' : ''}"><div class="mzl"><button class="mzname" ${A('maHist', q)}>${esc(s.n)}</button>${pmBtns(t, 'maPm', q)}<button class="mzc" aria-label="Verlauf: ${p} Plus, ${m} Minus" ${A('maHist', q)}><i>${p}</i>/<em>${m}</em></button><button class="mzg${g == null ? ' e' : ''}" ${A('maEnter', q)}>${g == null ? 'Note' : fmt(g)}</button></div>${open ? `<div class="mzn1"><input id="maNote" value="${esc(t.n || '')}" placeholder="Kurze Notiz" maxlength="200" autocomplete="off" enterkeyhint="done"><button class="btn" ${A('maNoteOk')}>OK</button></div>` : ''}</div>`;
  };
  return `${topBar('Mitarbeit ' + SN[subj], c.name + ' · ' + sm + '. Semester', 'c/' + c.id)}<main>
    ${chips([[1, '1. Semester', PAL.sem], [2, '2. Semester', PAL.sem]], sm, 'setSem')}
    <div class="mzt"><div class="mzl mzh"><span class="mzname">Name</span><span class="mzd">Heute</span><span class="mzc">Gesamt</span><span class="mzgh">Note</span></div>${c.st.map(row).join('')}</div></main>`;
}
function MaStud(c, subj, sid) {
  const sm = sem() || 1, s = stud(c, sid), o = pmOf(c, subj, sm, sid), [p, m] = pmCount(o), g = maOf(c, subj, sm, sid), q = { s: sid, subj };
  const days = Object.keys(o).sort().reverse(), wd = d => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(d + 'T12:00').getDay()];
  return `${topBar(s.n, 'Mitarbeit ' + SN[subj] + ' · ' + c.name + ' · ' + sm + '. Semester', `c/${c.id}/ma/${subj}`)}<main>
    <div class="mzs"><div class="p"><b>${p}</b><span>Plus</span></div><div class="m"><b>${m}</b><span>Minus</span></div><button class="n" ${A('maEnter', q)}><b>${fmt(g)}</b><span>Note</span></button></div>
    <div class="mzhd"><h3>Alle Einträge</h3><button class="mzadd" ${A('maAdd', q)}>+ Nachtragen</button></div>
    ${days.length ? `<div class="card">${days.map(d => `<button class="mze" ${A('maEdit', Object.assign({ d }, q))}><span class="mzdt"><b>${+d.slice(8, 10)}.${+d.slice(5, 7)}.</b><small>${wd(d)}</small></span><span class="mzpm ${o[d].v === '+' ? 'p' : 'm'}">${o[d].v === '+' ? '+' : '−'}</span><span class="mztx${o[d].n ? '' : ' e'}">${esc(o[d].n || 'ohne Notiz')}</span></button>`).join('')}</div>` : '<p class="muted">Noch keine Einträge in diesem Semester.</p>'}</main>`;
}

/* --- Übersicht --- */
function Uebersicht(c) {
  const sm = sem(), u = ui.ue; if (!has(c, u.subj)) u.subj = subjs(c)[0]; const sts = c.st.filter(s => !u.sex || s.s === u.sex);
  const nm = s => `<div class="s1 lk${gxs(s)}" ${A('ueOpen', s.id)}>${esc(s.n)}</div>`;
  // Zeile „Durchschnitt“: nur ausgefüllte Felder der gezeigten Klasse, ohne Mittester:innen
  const avRow = (all, cells) => `<div class="r av"><div class="s1">Durchschnitt</div><div class="s2">${fmt(mean(all.map(r => r.T != null ? r.T : r.L)))}</div>${znAv()}<div class="c nl">${fmt(mean(all.map(r => r.L)))}</div><div class="c nl nz">${fmt(mean(all.map(r => r.M)))}</div>${cells}</div>`;
  // Spalten für die eingetragenen Noten; Mittester:innen bekommen hier keine
  const zc = znCols(c, sm), znH = zc.map(p => `<div class="c nn" style="background:${znPal(p)}">${c.semi ? `Note<br>${p}. Sem.` : p ? 'Semester-<br>note' : 'Jahres-<br>note'}</div>`).join('');
  const znC = s => zc.map(p => { if (!c.st.includes(s)) return '<div class="nn"></div>'; const z = znOf(c, u.subj, p, s.id); return `<div class="nn"><button class="${z ? 'f' : ''}" aria-label="${znName(c, p)} ${esc(s.n)}${z ? ': ' + z.n : ' eintragen'}" ${A('znOpen', { k: u.subj, p, s: s.id })}>${z ? z.n : '+'}</button></div>`; }).join('');
  const znAv = () => zc.map(p => `<div class="nn">${fmt(mean(sts.map(s => (znOf(c, u.subj, p, s.id) || {}).n)))}</div>`).join('');
  let head = '', body = '', mtBody = ''; const mtl = (c.mt || []).filter(s => !u.sex || s.s === u.sex);
  if (u.subj === 'sport') {
    const catsShown = CATS, pst = id => `style="--c:${PAL[id][0]};--d:${PAL[id][1]}"`;
    head = `<div class="s1">Name</div><div class="s2">Gesamt</div>${znH}<div class="c nl">Leist.</div><div class="c nl nz">Mitarb.</div>` + catsShown.map(k => u.exp === k.id ? dsFor(k.id, c.jg).filter(d => d.special !== 'bmi').map(d => `<div class="c x kc op" ${pst(k.id)} ${A('ueExp', k.id)}>${esc(d.n)}</div>`).join('') : `<div class="c kc" ${pst(k.id)} ${A('ueExp', k.id)}>${esc(k.n)} ▾</div>`).join('');
    const mkr = s => {
      const r = sportAll(c, sm, s), cats = sportCats(c, sm, s);
      const att = (c.att || {})[todayStr() + '|sport'] || {}; const bef = att[s.id] === 'bef';
      const cells = catsShown.map(k => {
        if (u.exp === k.id) return dsFor(k.id, c.jg).filter(d => d.special !== 'bmi').map(d => { const its = cats[k.id].items.filter(i => i.d.id === d.id); return `<div class="c x kc" ${pst(k.id)}>${its.length ? '<span>' + its.map(i => { const x = esc(i.v != null ? fmt(i.v) : i.txt); return i.off ? `<i class="of">${x}</i>` : x; }).join(' · ') + '</span>' : '–'}</div>`; }).join('');
        const cc = cats[k.id]; if (k.id === 'sw') return `<div class="c g kc" ${pst(k.id)}>${cc.txt || '–'}</div>`;
        return `<div class="c kc ${cc.mean == null ? 'g' : ''}" ${pst(k.id)}>${fmt(cc.mean)}</div>`;
      }).join('');
      return `<div class="r">${nm(s)}<div class="s2">${r.T != null ? fmt(r.T) : r.L != null ? fmt(r.L) : '–'}</div>${znC(s)}<div class="c nl">${fmt(r.L)}</div><div class="c nl nz">${fmt(r.M)}</div>${cells}</div>`;
    };
    body = sts.map(mkr).join('');
    if (sts.length) {
      const all = sts.map(s => sportAll(c, sm, s)), cs = sts.map(s => sportCats(c, sm, s));
      body += avRow(all, catsShown.map(k => u.exp === k.id
        ? dsFor(k.id, c.jg).filter(d => d.special !== 'bmi').map(d => `<div class="c x kc" ${pst(k.id)}>${d.special === 'sw' ? '–' : fmt(mean(cs.map(x => { return mean(x[k.id].items.filter(i => i.d.id === d.id && !i.off).map(i => i.v)); })))}</div>`).join('')
        : `<div class="c kc" ${pst(k.id)}>${k.id === 'sw' ? '–' : fmt(mean(cs.map(x => x[k.id].mean)))}</div>`).join(''));
    }
    mtBody = mtl.map(mkr).join('');
  } else {
    const ex = G(c, u.subj).ex.filter(e => e.type !== 'plus' && (!sm || e.sem === sm));
    head = `<div class="s1">Name</div><div class="s2">Gesamt</div>${znH}<div class="c nl">Leist.</div><div class="c nl nz">Mitarb.</div><div class="c">Plus</div>` + ex.map(e => `<div class="c x">${esc(e.title)}</div>`).join('');
    body = sts.map(s => { const r = geoAll(c, sm, s, undefined, u.subj); return `<div class="r">${nm(s)}<div class="s2">${r.T != null ? fmt(r.T) : r.L != null ? fmt(r.L) : '–'}</div>${znC(s)}<div class="c nl">${fmt(r.L)}</div><div class="c nl nz">${fmt(r.M)}</div><div class="c">${r.r.plus || '–'}</div>${ex.map(e => `<div class="c x">${fmt(examGrade(e, s.id))}</div>`).join('')}</div>`; }).join('');
    if (sts.length) body += avRow(sts.map(s => geoAll(c, sm, s, undefined, u.subj)), `<div class="c"></div>` + ex.map(e => `<div class="c x">${fmt(mean(sts.map(s => examGrade(e, s.id))))}</div>`).join(''));
  }
  return `${topBar('Übersicht', c.name + ' · ' + (sm ? sm + '. Semester' : 'Jahr'), 'c/' + c.id)}<main>
    ${semRow(semIcons(c, 'k'))}${subjs(c).length > 1 ? chips(ALLS.filter(k => has(c, k)).map(k => [k, SN[k]]), u.subj, 'ueSubj') : ''}${chips([['', 'Alle'], ['M', 'M'], ['W', 'W']], u.sex, 'ueSex')}
    <div class="tbl ue"><div class="uein"><div class="r hd">${head}</div>${body}${mtBody ? `<div class="uesep"><h3>Mittester:innen</h3></div><div class="r hd">${head}</div>${mtBody}` : ''}</div></div>
    <p class="muted small">${zc.length ? 'Plus oder Note antippen: Zeugnisnote eintragen, ändern und das Datum sehen. ' : ''}Gesamt = Gesamtvorschlag (mit Mitarbeit); ohne Mitarbeitsnote steht die Leistung. Name antippen öffnet die Person${u.subj === 'sport' ? ', Kategorie antippen zeigt die einzelnen Disziplinen' + (sm ? '' : ' (zwei Noten in einem Feld = 1. und 2. Semester, die graue zählt nicht)') : ''}. Durchschnitt = Schnitt der angezeigten Personen, leere Felder zählen nicht. Strich = noch nichts eingetragen.</p>
</main>`;
}

/* --- Herzeigen --- */
function ShowList(c) {
  const tbl = l => `<div class="tbl">${l.map(s => `<button class="r shr" ${A('nav', `c/${c.id}/show/${s.id}`)}><span class="s1${gxs(s)}">${esc(s.n)}${mtTag(s)}</span><b>›</b></button>`).join('')}</div>`;
  return `${topBar('Herzeigen', c.name, 'c/' + c.id)}<main>${semBar()}<p class="muted">Eine Person wählen. Es wird nur diese Person angezeigt.</p>${tbl(c.st)}${c.mt && c.mt.length ? `<div style="height:18px"></div><h3>Mittester:innen</h3>${tbl(c.mt)}` : ''}</main>`;
}
function ShowStudent(c, sid) {
  const s = stud(c, sid), sm = sem(), tabs = ui.show.tab = ui.show.tab || {}, sems = sm ? [sm] : [1, 2];
  const decide = v => half(v) ? '<div class="warn ezw">Gesamt: bitte entscheiden (genau ,5)</div>' : '';
  const none = t => `<p class="muted small">${t}</p>`;
  const row = (n, sub, val, g, off) => `<div class="ezr${off ? ' off' : ''}"><div class="n">${n}${sub ? `<small>${sub}</small>` : ''}</div><div class="v">${val}</div><div class="g">${off && g ? `(${g})` : g}</div></div>`;
  const tag = t => (t == null ? '' : ` <span class="tg ${t > 0 ? 'up' : t < 0 ? 'dn' : 'eq'}">${t > 0 ? '▲ besser' : t < 0 ? '▼ schlechter' : '= gleich'}</span>`);
  // Datum der Eingabe; in der Ansicht „Jahr“ steht immer das Semester dabei
  const day = (x, key) => { const d = (c.dts || {})[x + '|' + sid + '|' + key]; return sm ? (d ? fmtDate(d) : '') : d ? `${x}. Sem. · ${znDate(d)}` : x + '. Semester'; };
  const sportList = () => { const cats = sportCats(c, sm, s);
    return CATS.map(k => { const cc = cats[k.id]; if (!cc.items.length) return '';
      return `<div class="ezc" style="--c:${PAL[k.id][0]}"><b>${k.n}</b><b>${k.id === 'sw' ? cc.txt : fmt(cc.mean)}</b></div>` + cc.items.map(i => row(esc(i.d.n), day(i.sem, i.d.id) + tag(i.tr) + (i.off && i.tr !== 0 ? ` <span class=nw>${i.tr == null ? '· ' : ''}zählt nicht</span>` : ''), esc(i.txt) + (i.sub ? `<small class="lap">${esc(i.sub)}</small>` : ''), i.v != null ? fmt(i.v) : '', i.off)).join('');
    }).join('') || none('Noch keine Werte.'); };
  const examList = k => { const r = geoCalc(c, sm, s, undefined, k), its = r.items.slice().sort((a, b) => a.e.sem - b.e.sem);
    return its.map(i => { const w = (i.e.r || {})[sid]; return row(esc(i.e.title), [esc(typeOf(i.e.type).n), day(i.e.sem, 'ex_' + i.e.id)].filter(Boolean).join(' · '), i.e.mode === 'pts' ? (w == null || w === '' ? '–' : esc(w)) + '/' + i.e.max : '', fmt(i.g)); }).join('')
      + (r.plus ? row(`${r.plus} Plusaufgabe${r.plus > 1 ? 'n' : ''}`, '', '', '−' + (r.plus * db.cfg.geo.plus).toFixed(1).replace('.', ',')) : '') || none('Noch keine Werte.'); };
  const maList = k => { const es = sems.map(x => pmOf(c, k, x, sid)), sum = i => es.reduce((t, e) => t + pmCount(e)[i], 0);
    const all = es.flatMap(e => Object.entries(e)).sort((a, b) => b[0].localeCompare(a[0]));
    const g1 = sm ? null : maOf(c, k, 1, sid), g2 = sm ? null : maOf(c, k, 2, sid); // Jahr: beide Semesternoten, die neuere gilt
    const run = g1 != null && g2 != null ? row('Note Mitarbeit', '1. Semester zählt nicht mehr', '', fmt(g1), 1) + row('Note Mitarbeit', `2. Semester${tag(Math.sign(g1 - g2))} gilt jetzt`, '', fmt(g2)) : '';
    return run + `<div class="ezp"><span class="p">${sum(0)} Plus</span><span class="m">${sum(1)} Minus</span></div>` + (all.map(([d, e]) => `<div class="mze"><span class="mzdt"><b>${+d.slice(8, 10)}.${+d.slice(5, 7)}.</b><small>${wdOf(d)}</small></span><span class="mzpm ${e.v === '+' ? 'p' : 'm'}">${e.v === '+' ? '+' : '−'}</span><span class="mztx${e.n ? '' : ' e'}">${esc(e.n || 'ohne Notiz')}</span></div>`).join('') || none('Noch kein Plus oder Minus.')); };
  const znRow = k => (c.st.includes(s) ? `<div class="zn2">${znAll(c).map(p => { const z = znOf(c, k, p, sid); return `<button style="background:${znPal(p)}" ${A('znOpen', { k, p, s: sid })}><span>${znName(c, p)}<small>${z ? znDate(z.d) : 'noch offen'}</small></span><i class="${z ? 'f' : ''}">${z ? z.n : '+'}</i></button>`; }).join('')}</div>` : '');
  // Reiter: g = Gesamt (alles untereinander), l = Leistung, m = Mitarbeit
  const block = k => {
    const sp = k === 'sport', r = sp ? sportAll(c, sm, s) : geoAll(c, sm, s, undefined, k), [pl, pm] = getSplit(c, k), t = tabs[k] || 'g';
    const tab = (id, v, n) => `<button class="${id}${t === id ? ' on' : ''}" aria-pressed="${t === id}" ${A('showTab', { k, t: id })}><b>${fmt(v)}</b><span>${n}</span></button>`;
    const li = `<div class="ezh"><span class="n">${sp ? 'Übung' : 'Prüfung'}</span><span class="v">${sp ? 'Wert' : 'Punkte'}</span><span class="g">Note</span></div>` + (sp ? sportList() : examList(k));
    const card = (n, v, h) => `<div class="ezb"><div class="ezt"><span>${n}</span><b>${fmt(v)}</b></div><div class="ezi">${h}</div></div>`;
    return `<h2>${SN[k]}</h2><div class="ez"><div class="ezn">${tab('g', r.T, 'Gesamt')}${tab('l', r.L, `Leistung ${pl} %`)}${tab('m', r.M, `Mitarbeit ${pm} %`)}</div>${t === 'g'
      ? znRow(k) + decide(r.T) + card('Leistung', r.L, li) + card('Mitarbeit', r.M, maList(k))
      : `<div class="ezb on"><div class="ezi">${t === 'l' ? li : maList(k)}</div></div>`}</div>`;
  };
  const sj = ui.show.subj; let keys = ALLS.filter(k => has(c, k)); if (sj && keys.includes(sj)) keys = [sj];
  return `${topBar(s.n, c.name + ' · ' + (sm ? sm + '. Semester' : 'Jahr'), `c/${c.id}/show`, true)}<main>
    ${semRow(semIcons(c, sid))}
    <button class="nz" aria-expanded="${!!ui.show.note}" ${A('showNote')}><b>Notiz</b><span>${s.note ? 'vorhanden' : ''}</span><i>${ui.show.note ? '▴' : '▾'}</i></button>${ui.show.note ? `<div class="card"><textarea id="snote" data-sid="${esc(sid)}" rows="3" placeholder="z. B. Elterngespräch, Besonderheiten …" style="width:100%">${esc(s.note || '')}</textarea></div>` : ''}
    ${keys.map(block).join('')}
    <p class="muted small">Gewichtung der Disziplinen und Kategorien: gleich gewichtet. Rundung bei ,5 entscheidest du.</p></main>`;
}

/* --- Werte zeigen --- */
const needHtml = (d, v) => { const n = needInfo(d, v); return n ? ` <small class="muted">= ${esc(n)}</small>` : ''; };
function lapBox(d) {
  if (d.id !== 'la_cooper') return ''; const L = LAP();
  return `<div class="card lapbox"><label>Länge einer Runde (m)<input type="number" inputmode="decimal" data-lap="${d.id === 'kf_lauf' ? 'kf' : 'coop'}" value="${d.id === 'kf_lauf' ? L.kf : L.coop}"></label>${d.id === 'kf_lauf' ? `<label>Abstand der Hütchen (m) <input type="number" inputmode="decimal" data-lap="hut" value="${L.hut}"></label>` : ''}</div>`;
}
function fmtThr(d, raw) { return raw === '' || raw == null ? '–' : raw; }
function Werte(c) {
  const w = ui.wz; if (!w.jg) w.jg = c.jg;
  const ds = dsFor(w.cat, w.jg); if (!ds.find(d => d.id === w.disc)) w.disc = ds[0].id;
  const d = discOf(w.disc);
  let body = '', foot = '';
  if (d.special === 'bmi') { const r = BMI_REF[w.sex], a = Math.min(17, Math.max(10, w.jg + 9)); const t = r[a]; body = `<div class="card"><p><b>BMI-Grenzen mit ${a} Jahren (${w.sex})</b></p><div class="dl"><span>Untergewicht</span><b>unter ${fmt(t[0])}</b></div><div class="dl"><span>normal</span><b>${fmt(t[0])} bis ${fmt(t[1])}</b></div><div class="dl"><span>Übergewicht</span><b>bis ${fmt(t[2])}</b></div><div class="dl"><span>Adipositas</span><b>bis ${fmt(t[3])}</b></div><div class="dl"><span>extreme Adipositas</span><b>über ${fmt(t[3])}</b></div></div>`; }
  else if (d.special === 'sw') body = ['fahrt', 'all', 'helfer'].map(k => `<div class="card"><b>${SW[k].n}</b><ul class="ul">${SW[k].ex.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`).join('');
  else if (d.pf) body = `<div class="card"><p>${d.pf.l.map((l, i) => l + ' = Note ' + d.pf.g[i]).join(' · ')}</p></div>`;
  else if (d.special === 'jong') body = `<div class="card"><p>${jongTxt(d, w.jg)} · 3er-Kaskade</p><p class="muted">Bestanden = Note 1 · teilweise = Note 3 · nicht bestanden = Note 5</p></div>`;
  else if (d.lv) body = lvOf(d, w.jg, w.sex).map((l, i) => `<div class="wrow${i === 4 ? ' bad' : ''}"><div class="wn${i === 4 ? ' r5' : ''}">${i + 1}</div><div class="wv${l.length > 16 ? ' wvs' : ''}">${esc(l)}</div></div>`).join('');
  else if (rmode(d, w.jg, w.sex) && d.special !== 'tur' || (d.special === 'tur' && rmode(d, w.jg, w.sex))) body = `<div class="card"><p>${d.rate ? '' : 'Für ' + w.sex + ' / ' + w.jg + '. Klasse sind keine Werte hinterlegt. '}Bewertung mit ++ / + / − / −−: ++ = 1,0 · + = 2,0 · − = 4,0 · −− = 5,0</p></div>`;
  else if (d.special === 'sw') body = '';
  else {
    const t = thrOf(d, w.sex, w.jg);
    if (!t) body = `<div class="card"><p>Für ${w.sex === 'W' ? 'W' : 'M'} / ${w.jg}. Klasse sind noch keine Werte hinterlegt. Mit „Werte ändern“ kannst du sie eintragen.</p></div>`;
    else { const u = d.u && !['Punkte', 'Stk', 'Stufe/Bahn'].includes(d.u) ? ' ' + d.u : d.u === 'Punkte' ? ' P' : d.u === 'Stk' ? ' Stk.' : ''; const lo = d.lo;
      body = [0, 1, 2, 3].map(i => `<div class="wrow"><div class="wn">${i + 1}</div><div class="wv">${lo ? 'bis' : 'ab'} ${esc(fmtThr(d, t[i]))}${u}${needHtml(d, t[i])}</div></div>`).join('') + `<div class="wrow bad"><div class="wn r5">5</div><div class="wv">${lo ? 'über' : 'unter'} ${esc(fmtThr(d, t[3]))}${u}${needHtml(d, t[3])}</div></div>`; }
    foot = d.pizza ? `<p class="muted">${esc(pizzaTxt(w.jg))}</p>` : '';
  }
  return `<div class="wz" id="wz">${topBar(d.n, 'Sport · Werte zeigen', 'c/' + c.id)}<main>
    <div class="chips"><button class="chip ${w.sex === 'M' ? 'on' : ''}" ${A('wzSex', 'M')}>M</button><button class="chip ${w.sex === 'W' ? 'on' : ''}" ${A('wzSex', 'W')}>W</button>
    <select id="wzjg" class="chip">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${w.jg == n ? 'selected' : ''}>${n}. Klasse</option>`).join('')}</select></div>
    ${chips(CATS.map(x => [x.id, x.n, PAL[x.id]]), w.cat, 'wzCat')}${grpChips(ds, w.disc, 'wzDisc', PAL[w.cat], false)}
    ${descBox(d)}
    ${d.info && d.info(w.jg) ? `<p class="muted">${esc(d.info(w.jg))}</p>` : ''}
    ${lapBox(d)}
    ${body}${foot}
    <div class="row"><button class="btn sec" ${A('exportWerte')}>Alle Sport-Werte als Excel</button></div>
    <div class="row">${(!d.special || d.special === 'tur') && !d.rate && !d.pf ? `<button class="btn sec" ${A('editThr', d.id)}>Werte ändern</button>` : ''}${d.custom ? `<button class="btn danger" ${A('delCustom', d.id)}>Test löschen</button>` : ''}</div></main></div>`;
}

/* --- Einstellungen --- */
function Settings() {
  const g = db.cfg.geo;
  return `${topBar('Einstellungen und Daten', '', '')}<main>
    <h3>GEO / GPB / IT: Gewichtung der Leistungen</h3>
    <div class="card">${GEO_TYPES.filter(t => t.id !== 'plus').map(t => `<label class="inl">${t.n}${t.only ? ' (nur IT)' : ''} <input type="number" step="0.5" min="0" data-w="${t.id}" value="${g.w[t.id]}"></label>`).join('')}
    <label class="inl">Plusaufgabe: Bonus je Aufgabe <input type="number" step="0.05" min="0" id="plus" value="${g.plus}"></label></div>
    <h3>Standard-Punkteskala neuer Tests</h3>
    <div class="card"><label class="inl">Punkte gesamt <input type="number" id="dmax" value="${g.max}"></label>
    <label class="inl">Note 1 ab <input type="number" id="dc0" value="${g.cuts[0]}"></label><label class="inl">Note 2 ab <input type="number" id="dc1" value="${g.cuts[1]}"></label>
    <label class="inl">Note 3 ab <input type="number" id="dc2" value="${g.cuts[2]}"></label><label class="inl">Note 4 ab <input type="number" id="dc3" value="${g.cuts[3]}"></label></div>
    <h3>Verhältnis Leistung / Mitarbeit (allgemein)</h3>
    <div class="card"><label class="inl">GEO / GPB / IT Leistung % <input type="number" id="gl" value="${g.split[0]}"></label><label class="inl">GEO / GPB / IT Mitarbeit % <input type="number" id="gm" value="${g.split[1]}"></label>
    <label class="inl">Sport Leistung % <input type="number" id="sl" value="${db.cfg.sport.split[0]}"></label><label class="inl">Sport Mitarbeit % <input type="number" id="sm" value="${db.cfg.sport.split[1]}"></label>
    <p class="muted small">Pro Klasse abweichend: in der Klasse unter „Einstellungen für diese Klasse“.</p></div>
    <h3>Semesterbeginn und Sicherung</h3>
    <div class="card"><label class="inl">2. Semester beginnt am <span><input type="number" id="s2d" min="1" max="31" value="${(db.cfg.sem2 || { d: 1 }).d}" style="width:60px"> . <input type="number" id="s2m" min="1" max="12" value="${(db.cfg.sem2 || { m: 2 }).m}" style="width:60px"> .</span></label>
    <label class="inl">Sicherung erinnern nach (Tagen) <input type="number" id="bkd" min="1" max="60" value="${db.cfg.bkDays || 7}"></label></div>
    <button class="btn" ${A('saveSettings')}>Speichern</button>
    <h3>Sicherung</h3>
    <button class="btn sec" ${A('odOpen')}>Sichern (Cloud, Teilen, Herunterladen)</button>
    <h3>Sicherung einspielen</h3>
    <button class="btn sec" ${A('restore')}>Sicherung einspielen (Excel- oder Datendatei)</button>
    <p class="muted small">Vor dem Einspielen wird automatisch der aktuelle Stand zurückgesichert (auf diesem Handy).</p>
    <button class="btn danger" ${A('wipe')}>Alles löschen</button>
    <p class="muted small">Notenbox · Version 8.4 · <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutz</a></p></main>`;
}
