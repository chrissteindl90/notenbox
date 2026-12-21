// Notenbox – Grunddaten (Sport-Tabellen aus der Notenmappe, Burschen; Klug & Fit auch Mädchen)
const R = (...rows) => { const o = {}; rows.forEach((r, i) => { o[i + 1] = r === 'x' ? null : r.split(' '); }); return o; };

const CATS = [
  { id: 'kf', n: 'Klug und Fit' },
  { id: 'la', n: 'Leichtathletik' },
  { id: 'ge', n: 'Gerätturnen' },
  { id: 'sw', n: 'Schwimmen' },
  { id: 'ko', n: 'Kondition' },
  { id: 'koo', n: 'Koordination' },
  { id: 'sp', n: 'Sportspiel' }
];

const PF2 = { l: ['Bestanden', 'Nicht bestanden'], g: [1, 5] };
const SPD = (() => {
  const ALL = v => { const o = {}; for (let j = 1; j <= 8; j++) o[j] = v; return o; };
  const V = '10 8 6 4'.split(' ');
  const tst = (g, gn, id, sn, desc, vals) => ({ id: 'sp_' + g + '_' + id, k: 'sp', g, gn, sn, n: gn + ': ' + sn, u: 'Pkt', desc, t: { M: ALL(vals || V), W: ALL(vals || V) } });
  const rt = (g, gn, id, sn, desc) => ({ id: 'sp_' + g + '_' + id, k: 'sp', g, gn, sn, n: gn + ': ' + sn, rate: 1, desc });
  return [
    rt('fb', 'Fußball', 'th', 'Theorie'),
    tst('fb', 'Fußball', 'tor', 'Torschuss', 'Torschuss auf ein Tor, der Ball muss in der Luft die Torlinie überqueren.'),
    tst('fb', 'Fußball', 'pass', 'Pass', 'Pass aus einer bestimmten Distanz gegen eine liegende Langbank.'),
    rt('fb', 'Fußball', 'dri', 'Dribbling', 'Einen Parkour bewältigen.'),
    rt('fb', 'Fußball', 'sf', 'Spielfähigkeit'),
    rt('hb', 'Handball', 'th', 'Theorie'),
    tst('hb', 'Handball', 'wurf', 'Torwurf', 'Sprungwurf auf das Tor (Ziele im Tor).'),
    tst('hb', 'Handball', 'pass', 'Pass', 'Passen in der Bewegung zu zweit.'),
    rt('hb', 'Handball', 'sf', 'Spielfähigkeit'),
    rt('bb', 'Basketball', 'th', 'Theorie'),
    tst('bb', 'Basketball', 'leger', 'Korbleger', '5 Korbleger rechts, 5 Korbleger links. Technik wichtiger als Treffer.'),
    rt('bb', 'Basketball', 'park', 'Parkour', 'Dribbling-Parkour auf Zeit.'),
    tst('bb', 'Basketball', 'pass', 'Pass', 'Druckpass gegen die Wand.'),
    rt('bb', 'Basketball', 'sf', 'Spielfähigkeit'),
    rt('vb', 'Volleyball', 'th', 'Theorie'),
    tst('vb', 'Volleyball', 'pritsch', 'Pritschen', '10-mal selbst Pritschen in einem Bereich.'),
    tst('vb', 'Volleyball', 'bagger', 'Baggern', '10-mal selbst Baggern. Das erste Aufwerfen wird gepritscht.'),
    tst('vb', 'Volleyball', 'serv', 'Service', 'Service von unten oder oben über das Netz ins andere Feld.', '5 4 3 2'.split(' ')),
    rt('vb', 'Volleyball', 'sf', 'Spielfähigkeit')
  ];
})();

// Klettern: erreichte Markierung für Note 1 bis 4 je Klasse, alles darunter ist eine 5
const LV_SEIL = (() => {
  const u = ['Kette', '4. Rote', '3. Rote', '2. Rote'], o = a => [a, 'Kette', '4. Rote', '3. Rote'];
  const x2 = o('Kette ohne Beine oder 2× hintereinander mit Beinen'), w = o('Kette ohne Beine oder 1× ganz oben + 3. Rote mit Beinen');
  return { M: [u, u, u, u, x2, x2, x2, x2], W: [u, u, u, u, w, w, x2, x2] };
})();
const LV_STANGE = (() => {
  const k1 = ['ganz oben', '2. Blaue', '2. Rote', '1. Blaue'], k2 = ['ganz oben', '3. Blaue', '3. Rote', '2. Blaue'], x2 = ['2× ganz oben', 'ganz oben', '2. Blaue', '1. Blaue'], x3 = ['3× ganz oben', '2× ganz oben', 'ganz oben', '2. Rote'];
  return { M: [k1, k2, x2, x2, x3, x3, x3, x3], W: [k1, k2, k2, k2, x2, x2, x2, x2] };
})();
// Kurzform für Knöpfe und Einzelansicht
const lvShort = l => l.replace(' oder 2× hintereinander mit Beinen', ' / 2×').replace(' oder 1× ganz oben + 3. Rote mit Beinen', ' / 1× + 3. Rote');

// lo = kleiner ist besser, fmt = Eingabeformat
const DISCS = [
  { id: 'kf_bmi', k: 'kf', n: 'Größe, Gewicht (BMI)', special: 'bmi' },
  { id: 'kf_lauf', k: 'kf', n: '8-Min-Lauf', u: 'm', modes: 'kf_lauf', t: {
    M: R('1758 1655 1447 1343', '1740 1634 1419 1311', '1757 1638 1399 1280', '1763 1640 1393 1270', '1808 1681 1425 1297', '1827 1708 1469 1349'),
    W: R('1538 1455 1286 1201', '1571 1487 1315 1229', '1598 1501 1305 1206', '1613 1510 1301 1196', '1593 1496 1300 1202', '1570 1477 1289 1195') } },
  { id: 'kf_sw', k: 'kf', n: 'Standweitsprung', u: 'cm', t: {
    M: R('183.4 173.2 152.8 142.5', '180.3 170.1 149.4 139.1', '186.8 175.1 151.7 140', '194 181.1 154.9 141.8', '209.1 195.3 167.4 153.4', '220.2 207 180.5 167.2'),
    W: R('163.4 154.2 135.6 126.3', '171.2 160.9 140.2 129.8', '178.2 167.1 144.7 133.4', '181.7 169.9 145.9 134', '188.8 176.7 152.3 140.1', '190.6 177.8 152 139') } },
  { id: 'kf_20', k: 'kf', n: '20-m-Sprint', u: 's', lo: 1, t: {
    M: R('3.9 3.9 4.3 4.5', '3.8 3.9 4.3 4.5', '3.7 3.8 4.2 4.4', '3.7 3.8 4.2 4.4', '3.5 3.6 4 4.2', '3.4 3.5 3.9 4.1'),
    W: R('4.1 4.2 4.5 4.7', '4 4.1 4.4 4.6', '3.8 3.9 4.3 4.5', '3.8 3.9 4.3 4.5', '3.7 3.8 4.2 4.4', '3.7 3.8 4.2 4.4') } },
  { id: 'kf_kz', k: 'kf', n: 'Klimmzüge', u: 'Stk', t: {
    M: R('13.5 11.5 7.3 5.2', '13.5 11.6 7.5 5.4', '14.8 11.6 8.2 6', '15 11.6 8.4 6.2', '15.3 11.6 8.7 6.4', '15.3 11.6 8.6 6.3'),
    W: R('11.4 9.6 5.6 3.6', '12.4 10.5 6.6 4.7', '13.7 11.6 7.4 5.2', '13.5 11.4 7.1 5', '13 10.9 6.6 4.5', '13 10.7 5.9 3.5') } },
  { id: 'kf_bum', k: 'kf', n: 'Bumerang-Lauf', u: 's', lo: 1, t: {
    M: R('14.4 15.8 18.9 20.4', '14.3 15.8 18.8 20.3', '14.1 15.7 19.2 20.9', '13.9 15.7 19.4 21.2', '13.5 14.9 18.1 19.6', '13.1 14.5 17.5 18.9'),
    W: R('15.9 17.5 20.9 22.6', '15.5 16.9 19.8 21.3', '15.3 16.9 20.2 21.9', '15.1 16.8 20.2 22', '14.8 16.4 19.7 21.3', '15.3 16.8 19.9 21.4') } },

  { id: 'la_cooper', k: 'la', n: 'Cooper-Test', u: 'm', modes: 'la_cooper', pizza: 1, t: { M: R('2300 2070 1840 1380', '2415 2185 1955 1495', '2530 2300 2070 1610', '2645 2415 2185 1725', '2760 2530 2300 1840', '2760 2530 2300 1840', '2760 2530 2300 1840', '2760 2530 2300 1840') } },
  { id: 'la_shuttle', k: 'ko', n: 'Shuttle Run', u: 'Stufe/Bahn', fmt: 'shuttle', t: { M: R('8/5 7/2 5/5 4/1', '8/5 7/2 5/5 4/1', '8/9 7/6 6/5 5/3', '8/9 7/6 6/5 5/3', '9/9 8/10 7/5 6/2', '9/9 8/10 7/5 6/2', '11/4 9/10 8/3 6/9', '11/4 9/10 8/3 6/9') } },
  { id: 'la_60', k: 'la', n: '60-m-Lauf', u: 's', lo: 1, t: { M: R('10 10.5 11 12', '9.5 10 10.5 11.5', '9 9.5 10 11', '9 9.5 10 11', '8 8.5 9 10', '8 8.5 9 10', '8 8.5 9 10', '8 8.5 9 10') } },
  { id: 'la_100', k: 'la', n: '100-m-Lauf', u: 's', lo: 1, t: { M: R('15.5 16 16.5 17.5', '15 15.5 16 17', '14.5 15 15.5 16.5', '14 14.5 15 16', '13.5 14 14.5 15.5', '13.5 14 14.5 15.5', '13 13.5 14 15', '13 13.5 14 15') } },
  { id: 'la_110h', k: 'la', n: '110-m-Hürden', u: 's', lo: 1, t: { M: R('23 24.5 26 28.5', '22.5 24 25.5 28', '22 23.5 25 27.5', '21.5 23 24.5 27', '21 22.5 24 26.5', '20 21.5 23 25.5', '19 20.5 22 24.5', '19 20.5 22 24.5') } },
  { id: 'la_weit', k: 'la', n: 'Weitsprung', u: 'cm', t: { M: R('325 300 275 225', '350 325 300 250', '375 350 325 275', '400 375 350 300', '425 400 375 325', '450 425 400 350', '475 450 425 375', '475 450 425 375') } },
  { id: 'la_hoch', k: 'la', n: 'Hochsprung', u: 'cm', t: { M: R('105 100 95 85', '110 105 100 90', '120 115 105 95', '125 120 110 100', '130 120 115 105', '140 130 120 110', '150 140 130 115', '150 140 130 115') } },
  { id: 'la_drei', k: 'la', n: 'Dreisprung', u: 'cm', t: { M: R('x', 'x', '850 750 650 500', '875 775 675 525', '900 800 700 550', '925 825 725 575', '950 850 750 600', '950 850 750 600') } },
  { id: 'la_schlag', k: 'la', n: 'Schlagball', u: 'm', info: c => (c === 2 ? 'Für die 2. Klasse wird ein Softball verwendet.' : ''), t: { M: R('27.5 25 22.5 17.5', '30 27.5 25 20', '32.5 30 27.5 22.5', '35 32.5 30 25', '37.5 35 32.5 27.5', '40 37.5 35 30', '42.5 40 37.5 32.5', '42.5 40 37.5 32.5') } },
  { id: 'la_kugel', k: 'la', n: 'Kugelstoßen', u: 'cm', info: c => (c >= 5 ? '5 kg' : '4 kg'), t: { M: R('x', 'x', '600 550 500 400', '700 650 600 500', '700 650 600 500', '700 650 600 500', '800 750 700 600', '800 750 700 600') } },
  { id: 'la_speer', k: 'la', n: 'Speerwurf', u: 'm', t: { M: R('x', 'x', 'x', 'x', '25 22 19 15', '25 22 19 15', '28 25 22 18', '28 25 22 18') } },

  { id: 'ge_pkt', k: 'ge', n: 'Gerätturnen (Punkte)', u: 'Punkte', special: 'tur', t: { M: R('16 14 11 8', '20 17 14 11', '24 21 18 14', '26 23 20 16', '26 23 20 16', '26 23 20 16', '28 24 21 17', '28 24 21 17') } },

  { id: 'sw_check', k: 'sw', n: 'Schwimmabzeichen', special: 'sw' },
  { id: 'sw_100', k: 'sw', n: '100 m Freistil', u: 'min:s', lo: 1, fmt: 'time', exact: 1, t: { M: { 2: ['2:30', '2:45', '3:00', '3:20'] } } },

  { id: 'ko_lieg', k: 'ko', n: 'Liegestütz', u: 'Stk', desc: 'Liegestützausführung mit geradem Rücken. Lehrer:in hält den Ball zwischen den aufgesetzten Armen. Die Brust darf nicht nach vorne geschoben werden und die Hände dürfen nicht vom Boden genommen werden.', info: c => (c <= 2 ? 'Softball' : 'Tennisball'), t: { M: R('10 8 6 3', '15 12 9 5', '15 12 9 5', '20 15 12 8', '25 19 15 10', '25 19 15 10', '30 24 20 14', '30 24 20 14') } },
  { id: 'ko_runde', k: 'ko', n: 'Schnellste Runde (230 m)', u: 's', lo: 1, t: { M: R('50 54 58 65', '46 50 54 61', '42 46 50 57', '40 44 48 55', '38 42 46 53', '37 41 45 52', '36 40 44 51', '35 39 43 50') } },
  { id: 'ko_knie', k: 'ko', n: 'Kniebeugen', u: 'Stk', desc: 'In 60 Sekunden, korrekte Ausführung, Oberschenkel mindestens parallel zum Boden.\n\nAusführung: Füße schulterbreit, Fersen bleiben am Boden, Arme vor der Brust verschränkt oder nach vorne gestreckt. Unten mindestens Oberschenkel waagrecht, oben Hüfte und Knie ganz gestreckt.\n\nTiefe objektiv kontrollieren: Das ist der wichtigste Tipp. Stell hinter jede:n einen Kasten oder ein Kastenoberteil in passender Höhe. Eine Wiederholung zählt nur, wenn das Gesäß den Kasten kurz berührt, ohne sich abzusetzen. So gibt es keine Diskussionen über halbe Kniebeugen.', t: { M: R('40 30 20 10', '42 32 22 12', '45 35 25 15', '47 37 27 17', '50 40 30 20', '50 40 30 20', '55 45 35 25', '55 45 35 25') } },
  // 1.–4. Klasse Beugehang in Sekunden, ab der 5. Klasse Klimmzüge
  { id: 'ko_beuge', k: 'ko', n: 'Beugehang', u: 's', cls: [1, 2, 3, 4], desc: 'Wertung in Sekunden. Obergriff schulterbreit. Mit Hilfe (Kasten oder Partner) in die Endposition: Kinn über der Stange, Arme ganz gebeugt.\n\nDie Zeit läuft, sobald die Hilfe weg ist. Sie stoppt, wenn das Kinn die Stange berührt, das Kinn unter die Stange sinkt oder der Kopf in den Nacken geht, um oben zu bleiben.\n\nBeine ruhig, kein Schwingen.', t: { M: R('16 12 8 4', '20 15 10 5', '24 18 12 6', '28 21 14 7') } },
  { id: 'ko_klimm', k: 'ko', n: 'Klimmzüge', u: 'Stk', cls: [5, 6, 7, 8], desc: 'Obergriff schulterbreit, Start im ruhigen Streckhang mit ganz gestreckten Armen, Kinn über die Stange. Kein Schwungholen, kein Strampeln. Nur saubere Wiederholungen zählen.', t: { M: { 5: ['5', '4', '2', '1'], 6: ['7', '5', '2', '1'], 7: ['8', '6', '3', '1'], 8: ['10', '7', '4', '1'] } } },
  { id: 'ko_seil', k: 'ko', n: 'Seilklettern', rate: 1, lv: LV_SEIL, desc: 'Es zählt die erreichte Markierung. Start im Stand mit gestreckten Armen, ohne Absprung.\n\nTechnik: Klemmen mit den Füßen ist erlaubt. Wer es kann, darf auch nur mit den Armen klettern.\n\nAbstieg nur Hand über Hand, nie abrutschen lassen (Verbrennungen an den Händen). Matte unter dem Tau.' },
  { id: 'ko_stange', k: 'ko', n: 'Stangenklettern', rate: 1, lv: LV_STANGE, desc: 'Es zählt die erreichte Markierung. Start im Stand, Hände über Kopf an der Stange, kein Absprung.' },
  { id: 'ko_plank', k: 'ko', n: 'Plank', u: 's', desc: 'Wertung in Sekunden. Ausgangsposition: Ellbogen unter den Schultern, Unterarme parallel, Füße hüftbreit. Kopf, Schultern, Hüfte und Fersen bilden eine Linie.\n\nAbbruch: Die Hüfte sinkt durch oder geht deutlich nach oben, die Knie berühren den Boden, die Ellbogen rutschen weg. Nach einem Hinweis ist beim zweiten Fehler Schluss.', t: { M: R('90 70 45 25', '100 80 50 25', '110 90 55 30', '120 100 60 30', '150 115 75 40', '150 115 75 40', '180 130 85 45', '180 130 85 45') } },

  { id: 'koo_tuch', k: 'koo', g: 'jong', gn: 'Jonglieren', sn: 'Tücher', n: 'Jonglieren Tücher', special: 'jong', jt: { 1: [30, 15], 2: [40, 20] } },
  { id: 'koo_ball', k: 'koo', g: 'jong', gn: 'Jonglieren', sn: 'Bälle', n: 'Jonglieren Bälle', special: 'jong', jt: { 3: [30, 15], 4: [30, 15], 5: [30, 20], 6: [30, 20], 7: [30], 8: [30] } },
  { id: 'koo_keule', k: 'koo', g: 'jong', gn: 'Jonglieren', sn: 'Keulen', n: 'Jonglieren Keulen', special: 'jong', jt: { 4: [30, 15], 5: [30, 15], 6: [30, 15], 7: [30, 15], 8: [30, 15] } },
  { id: 'koo_stelz', k: 'koo', n: 'Stelzen gehen', pf: PF2 },
  { id: 'koo_slack', k: 'koo', n: 'Slackline gehen', pf: PF2 },
  { id: 'koo_einrad', k: 'koo', n: 'Einrad fahren', pf: PF2 },
  { id: 'koo_pedalo', k: 'koo', n: 'Pedalo fahren', pf: PF2 },
  { id: 'koo_seil', k: 'koo', n: 'Seilspringen Choreo', pf: PF2 },

  // Sportspiele: alle vier Sportarten in allen Klassen
  ...SPD
];

// Jonglieren: Material und Ziel je Klasse
const JONG = { 1: ['Tücher', 30], 2: ['Tücher', 40], 3: ['Bälle', 30], 4: ['Bälle', 30], 5: ['Bälle', 40], 6: ['Bälle', 40], 7: ['Keulen', 30], 8: ['Keulen', 30] };
const SPIEL = { 1: 'Fußball', 2: 'Handball', 3: 'Basketball', 4: 'Volleyball' };

// Gerätturnen-Übungen (Burschen): Punkte je Übung, beim Sprung zählt der höchste
const TUR = {
  B: { n: 'Barren', ex: ['Durchstützen', 'Sprung in den Stütz und Vorschwung', '4 Schwünge (2x vor & zurück)', 'Grätschsitz', 'Abgang: Kehre/Wende', 'Außenquersitz', 'Winkelstütz / Grätschwinkelstütz (2 sek)', 'Rolle vw.', 'Oberarmstand (2 sek)', 'Kippe in den Stütz', 'Schwungstemme vw. oder rw.', 'Kreishocke'] },
  O: { n: 'Boden', ex: ['Rolle vw.', 'Rolle rw.', 'Kopfstand (2 sek)', 'Sprung mit 360° Drehung', 'Wechselschritt und Schersprung', 'Standwaage (2 sek)', 'Handstand', 'Rad', 'Radwende / Rondat', 'Handstütz-Überschlag vw.', 'Salto'] },
  R: { n: 'Reck', ex: ['Hüftaufschwung', 'Sprung in den Stütz', 'Spreizumschwung (Mühle)', 'Sitzumschwung', 'Hüftumschwung vl. vw.', 'Hüftabschwung vl. vw.', 'Kippe', 'Rückschwung aus dem Stütz', 'Hüftumschwung vl. rw.', 'Unterschwung', 'Hocke'] },
  S: { n: 'Sprung', ex: ['Aufknien + Mutsprung', 'Aufhocken + Strecksprung', 'Hockwende', 'Grätsche', 'Hocke', 'Grätsche Längskasten', 'Bücke', 'Hocke Längskasten', 'Radwende', 'Überschlag', 'Radwende Längskasten', 'Überschlag Längskasten'], pts: [1, 2, 3, 4, 5, 6, 6, 7, 7, 8, 9, 10] }
};

// Schwimmen
const SW = {
  fahrt: { n: 'Fahrtenschwimmer (ab 9 J.)', ex: ['15 Min. Dauerschwimmen', '10 m Streckentauchen', 'Tieftauchen (ca. 2 m, 2,5 kg)', '50 m Rückenschwimmen ohne Armtätigkeit', 'Kopfsprung (1 m) oder Sprung (3 m)', '10 Baderegeln'] },
  helfer: { n: 'Helferschein (ab 13 J.)', ex: ['100 m Schwimmen in Alltagskleidung', '15 m Streckentauchen', 'Tieftauchen: 2× ca. 2,5 kg heraufholen (insgesamt 5 min)', '3 Teller/Ringe bei einem Tauchversuch heraufholen', 'Paketsprung aus 2–3 m Höhe', 'Retten: je 25 m Kopf-, Achsel- und Fesselgriff (gleich schwere Person)', '50 m Ziehen einer gleich schweren Person', 'Befreiungs- und Bergegriffe', 'Kenntnis der Rettungsgeräte und der Selbstrettung', 'Erste Hilfe bei Wasserunfällen, Wiederbelebung', 'Kenntnisse zum Wasserrettungswesen'] },
  all: { th: 6, n: 'Allroundschwimmer (ab 11 J.)', ex: ['200 m in zwei Lagen (100 m Brust, 100 m Rücken)', '100 m in beliebigem Stil in 2:30', '10 m Streckentauchen', 'Tieftauchen (ca. 2 m)', '25 m Transportieren einer gleich schweren Person', 'Selbstrettung', '10 Baderegeln'] }
};

// GEO-Leistungsarten: Gewichtung (änderbar), Standard-Bewertungsart
const GEO_TYPES = [
  { id: 'sa', n: 'Schularbeit', w: 5, mode: 'pts' },
  { id: 'test', n: 'Test', w: 3, mode: 'pts' },
  { id: 'mp', n: 'Mündliche Prüfung', w: 3, mode: 'grade' },
  { id: 'chk', n: 'Check-up', w: 2, mode: 'pts' },
  { id: 'mwh', n: 'Mündliche Wiederholung', w: 1, mode: 'r4' },
  { id: 'swh', n: 'Schriftliche Wiederholung', w: 1, mode: 'pts' },
  { id: 'vwh', n: 'Vokabelwiederholung', w: 3, mode: 'pts', only: 'it' },
  { id: 'dik', n: 'Diktat', w: 3, mode: 'pts', only: 'it' },
  { id: 'plus', n: 'Plusaufgabe', w: 0, mode: 'check' }
];
const typesFor = k => GEO_TYPES.filter(t => !t.only || t.only === k);

const STATUS = {
  sport: [['ok', 'anwesend'], ['fehlt', 'fehlt'], ['bef', 'befreit'], ['vk', 'verletzt / krank'], ['kg', 'kein Turngewand']],
  geo: [['ok', 'da'], ['fehlt', 'nicht da']]
};
STATUS.gpb = STATUS.geo; STATUS.it = STATUS.geo;

// Eingabearten (Strecke oder Runden)
const MODES = {
  kf_lauf: [{ l: 'Strecke (m)' }, { l: 'Runden,Hütchen', get hint() { const L = LAP(); return `z. B. 27,3 = 27 Runden + 3 Hütchen (Runde ${L.kf} m, Hütchen ${L.hut} m)`; }, conv: s => { const L = LAP(), p = s.split(','); const R = +p[0], H = p[1] ? +p[1] : 0; if (isNaN(R) || isNaN(H) || H * L.hut >= L.kf) return null; return R * L.kf + H * L.hut; } }],
  la_cooper: [{ l: 'Strecke (m)' }, { get l() { return `Runden (à ${LAP().coop} m)`; }, hint: 'auch Viertelrunden: ¼ ½ ¾', conv: s => { const v = num(s); return v == null ? null : v * LAP().coop; }, extra: [['¼', ',25'], ['½', ',5'], ['¾', ',75']] }]
};
const PIZZA = { 1: 12, 2: 12, 3: 12.5, 4: 12.5, 5: 13, 6: 13, 7: 13, 8: 13 }; // Runden à 230 m
const LAPD = { coop: 230, kf: 60, hut: 10 };
const LAP = () => { let o = {}; try { o = db.cfg.lap || {}; } catch (e) { } return { coop: +o.coop > 0 ? +o.coop : LAPD.coop, kf: LAPD.kf, hut: LAPD.hut }; }; // 8-Min-Lauf ist standardisiert: 60 m Runde, 10 m Hütchen
const QT = ['', ' + ¼', ' + ½', ' + ¾'];
const lapsTxt = (qn) => Math.floor(qn / 4) + ' R.' + QT[qn % 4];
const rTxt = n => String(Math.round(n * 100) / 100).replace('.', ',');
// erreicht (abgerundet) bzw. nötig (aufgerundet) – Cooper in Viertelrunden, 8-Min-Lauf in Runden + Hütchen
function extraInfo(d, raw) {
  const m = num(raw); if (m == null) return '';
  const L = LAP();
  if (d.id === 'kf_lauf') { const Ht = Math.round(L.kf / L.hut), tot = Math.floor(m / L.hut + 1e-9), R = Math.floor(tot / Ht), H = tot % Ht; return ` (${R} R. + ${H} H.)`; }
  if (d.id === 'la_cooper') return ` (${lapsTxt(Math.floor(m / L.coop * 4 + 1e-9))})`;
  return '';
}
function needInfo(d, raw) {
  const m = num(raw); if (m == null) return '';
  const L = LAP();
  if (d.id === 'kf_lauf') { const Ht = Math.round(L.kf / L.hut), tot = Math.ceil(m / L.hut - 1e-9), R = Math.floor(tot / Ht), H = tot % Ht; return `${R} R.${H ? ' + ' + H + ' H.' : ''}`; }
  if (d.id === 'la_cooper') return lapsTxt(Math.ceil(m / L.coop * 4 - 1e-9));
  return '';
}
const pizzaTxt = jg => `Pizza ab ${rTxt(PIZZA[jg])} Runden (${Math.round(PIZZA[jg] * LAP().coop)}m)`;
// BMI-Referenz (Kromeyer-Hauschild/AGA): [P10, P90, P97, P99,5] je Alter am Geburtstag
const BMI_REF = {
  M: { 10: [14.6, 20.6, 23.4, 28.4], 11: [15.0, 21.5, 24.5, 30.1], 12: [15.4, 22.3, 25.5, 31.4], 13: [15.9, 23.0, 26.2, 32.1], 14: [16.5, 23.7, 26.9, 32.6], 15: [17.0, 24.4, 27.5, 33.0], 16: [17.6, 24.9, 28.0, 33.1], 17: [18.1, 25.5, 28.4, 33.2] },
  W: { 10: [14.5, 20.8, 23.5, 28.2], 11: [14.9, 21.6, 24.5, 29.4], 12: [15.4, 22.5, 25.5, 30.5], 13: [16.1, 23.3, 26.4, 31.3], 14: [16.7, 24.1, 27.0, 31.7], 15: [17.3, 24.6, 27.5, 31.9], 16: [17.8, 25.1, 28.0, 32.5], 17: [18.3, 25.8, 28.8, 33.6] }
};

// Pastellfarben: [Hintergrund, Rahmen/Auswahl]
const GK = ['geo', 'gpb', 'it'], ALLS = ['geo', 'gpb', 'it', 'sport'];
const SN = { geo: 'GEO', gpb: 'GPB', it: 'IT', sport: 'Sport' };
const SFULL = { geo: 'Geographie und Wirtschaftskunde (GEO)', gpb: 'Geschichte und politische Bildung (GPB)', it: 'Italienisch (IT)', sport: 'Sport' };
const isG = k => GK.includes(k);
const PAL = { gpb: ['#f3e2cf', '#9a5b1e'], it: ['#fbdcdc', '#b03a3a'], kf: ['#d4efe9', '#2a8a7a'], la: ['#fdf0b8', '#b08900'], ge: ['#e3d9f6', '#7a58c0'], sw: ['#c8defa', '#2f6fb8'], ko: ['#fad7d7', '#c0504d'], koo: ['#fbe0c3', '#c27a2a'], sp: ['#d9f0d0', '#4c9a3a'], sem: ['#dfe3f3', '#5b6fb0'], jahr: ['#f2dff0', '#a24f9c'], geo: ['#dff1e3', '#2f8a4d'], sport: ['#d6def2', '#3f63ad'] };
