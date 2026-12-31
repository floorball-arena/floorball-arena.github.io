'use strict';
/* Floorball Arena: Sonderkarten, wechselnde Events und Packs (ohne Oberfläche).
   Eine Event-Karte heißt wie ihre Grundkarte plus Kürzel, z. B. "se3-7#w". Welche Spieler in welchem Event stecken und
   welche Werte sie haben, ist fest berechnet. So ist die Karte auf jedem Gerät gleich und lässt sich online nicht fälschen. */
(function (root) {
const W = root.FW, { LEAGUES, CARDS, ALL, TIER, FK, clamp, pick, raise, rng } = W, hash = (c, k) => rng(c.id + '/' + k)();
const E = {}; // Kürzel -> { n: Name, sp: Aussehen, t: Beschreibung, vm: Wertfaktor, g: Gesamtwert der Karte oder null, e: Werte, die besonders steigen }
const best = {}; for (const L of LEAGUES) { const l = L.clubs.flatMap(c => c.p).sort((a, b) => b.ovr - a.ovr), take = (p, n) => l.filter(c => c.pos === p).slice(0, n); best[L.id] = { l, team: [...take('TW', 1), ...take('V', 2), ...take('C', 1), ...take('F', 2)] }; }
const TOP99 = LEAGUES.flatMap(L => best[L.id].l.slice(0, L.lv > 79 ? 3 : L.lv > 73 ? 2 : 1)).sort((a, b) => b.ovr - a.ovr); // 13 Spieler, die es als 99er gibt
E.w = { n: 'Winterzauber', sp: 'wi', t: 'Karten mit Frost am Schläger. Technik und Pass steigen am stärksten.', vm: 1.8, g: c => c.ovr >= 66 && hash(c, 'w') < .2 ? clamp(Math.round(c.ovr + 6 + hash(c, 'w2') * 5), 80, 97) : null, e: { tec: 3, pas: 2, ref: 2 } };
E.n = { n: 'WM-Helden', sp: 'na', t: 'Fünf Stars pro Nation, mit ihrer Flagge auf der Karte.', vm: 1.9, g: c => { const l = best[c.L.id].l.slice(0, 13).sort((a, b) => hash(a, 'n') - hash(b, 'n')).slice(0, 5); return l.includes(c) ? Math.round(clamp(c.ovr + 5 + hash(c, 'n2') * 4, 86, 98)) : null; }, e: { phy: 2, ruh: 2 } };
E.f = { n: 'Feuer', sp: 'fe', t: 'Angreifer in Topform. Schuss und Tempo steigen am stärksten.', vm: 1.8, g: c => (c.pos === 'F' || c.pos === 'C') && c.ovr >= 72 && hash(c, 'f') < .24 ? Math.min(98, Math.round(c.ovr + 7 + hash(c, 'f2') * 4)) : null, e: { sch: 4, tem: 4 } };
E.e = { n: 'Eis', sp: 'ei', t: 'Verteidiger und Torhüter, an denen keiner vorbeikommt.', vm: 1.8, g: c => (c.pos === 'V' || c.pos === 'TW') && c.ovr >= 72 && hash(c, 'e') < .24 ? Math.min(98, Math.round(c.ovr + 7 + hash(c, 'e2') * 4)) : null, e: { abw: 4, phy: 3, ref: 3, rei: 3 } };
E.z = { n: 'Zukunftsstars', sp: 'zu', t: 'Talente, so stark wie sie einmal werden könnten.', vm: 1.8, g: c => c.ovr >= 56 && c.ovr <= 73 && hash(c, 'z') < .13 ? Math.round(84 + hash(c, 'z2') * 9) : null, e: { tem: 2, tec: 2 } };
E.s = { n: 'Team der Saison', sp: 'ts', t: 'Die sechs Besten jeder Liga.', vm: 2, g: c => best[c.L.id].team.includes(c) ? clamp(c.ovr + 7, 87, 99) : null, e: {} };
E.x = { n: '99er', sp: 'nn', t: 'Das Maximum: Gesamtwert 99.', vm: 3, g: c => TOP99.includes(c) ? 99 : null, e: {} };

/* Legenden: erfundene Stars von früher, passen mit voller Chemie in jedes Team */
const LEG = [['at', 'V', 'Toni Gamsegger', 91, 0, 6, 0], ['at', 'C', 'Xaver Brennhuber', 92, 5, 1, 2], ['at', 'TW', 'Poldi Zwirnstein', 90, 0, 6, 3], ['no', 'F', 'Torbjørn Kveldsnes', 93, 5, 5, 4], ['no', 'V', 'Sigurd Bråtveit', 92, 0, 6, 1], ['no', 'C', 'Arne Fossmyr', 91, 1, 0, 0], ['de', 'F', 'Kalle Dreyerhoff', 93, 0, 2, 0], ['de', 'TW', 'Uwe Sandkuhl', 92, 5, 6, 0], ['de', 'V', 'Bernd Hagelstein', 91, 1, 1, 3],
  ['ch', 'C', 'Ueli Grindelbach', 95, 0, 6, 2], ['ch', 'F', 'Köbi Matterhalden', 94, 1, 4, 0], ['ch', 'V', 'Res Chriesimatt', 92, 2, 3, 0], ['cz', 'F', 'Zdeněk Vlkovický', 95, 0, 3, 4], ['cz', 'C', 'Bohumil Javůrek', 94, 5, 6, 0], ['cz', 'TW', 'Oldřich Zvonař', 96, 1, 0, 0], ['fi', 'C', 'Urho Tähtiranta', 98, 5, 5, 1], ['fi', 'V', 'Kalevi Rautasalo', 96, 0, 6, 0], ['fi', 'F', 'Väinö Halkoaho', 96, 0, 2, 2], ['se', 'F', 'Gunnar Stjärnfeldt', 99, 5, 6, 0], ['se', 'V', 'Sixten Lodvall', 97, 1, 1, 0], ['se', 'TW', 'Hjalmar Skogsvik', 98, 0, 5, 0]];
const NUM = [4, 10, 1, 9, 5, 14, 7, 1, 3, 10, 11, 6, 8, 19, 1, 10, 2, 17, 9, 4, 1], LEGS = {};
LEG.forEach(([l, pos, full, o, s, c, h], i) => { const L = LEAGUES.find(x => x.id === l), id = 'lg-' + i, st = W.makeStats(pos, o - 4, rng(id)), b = { id, name: full.split(' ')[0][0] + '. ' + full.split(' ').slice(1).join(' '), full, num: NUM[i], pos, club: null, L, look: { s, c, h }, leg: true, sp: 'lg', vm: 2.2, kitn: (i * 5 + 2) % 14 }; b.s = raise(pos, st, o, {}); b.ovr = W.ovr(pos, b.s); LEGS[id] = b; });

const memo = {}, bump = (b, up) => { const s = {}; for (const k in b.s) s[k] = clamp(b.s[k] + up, 1, 99); return Object.assign({}, b, { s, ovr: W.ovr(b.pos, s), up }); };
W.EXT.card = (id, up) => { // liefert Event-Karten und Legenden, null bei erfundenen Kennungen
  let b = LEGS[id] || memo[id]; if (!b && id.includes('#')) { const [q, k] = id.split('#'), c = CARDS[q], ev = Object.prototype.hasOwnProperty.call(E, k) ? E[k] : null, g = c && ev && ev.g(c); if (!g) return null; const s = raise(c.pos, c.s, g, ev.e); b = memo[id] = Object.assign({}, c, { id, s, ovr: W.ovr(c.pos, s), sp: ev.sp, vm: ev.vm, ev: k, up: 0 }); } return b ? (up ? bump(b, up) : b) : null;
};
const LIST = {}; for (const k in E) LIST[k] = ALL.filter(c => E[k].g(c)).map(c => W.card(c.id + '#' + k)).sort((a, b) => b.ovr - a.ovr); LIST.l = Object.values(LEGS).sort((a, b) => b.ovr - a.ovr);
const SPECIAL = [].concat(...Object.values(LIST)), KIND = { he: ['Matchheld', '+5 auf alle Werte'], cp: ['Champion', '+8 auf alle Werte, nur aus Champions und Meistertausch'], lg: ['Legende', 'Volle Chemie in jedem Team'] }; for (const k in E) KIND[E[k].sp] = [E[k].n, E[k].t];

/* Events: jede Woche eines, montags wechselt es. Im Winter läuft zusätzlich Winterzauber. Alles kommt regelmäßig wieder */
const EV = { n: { k: ['n'], n: 'WM-Helden', t: E.n.t }, f: { k: ['f', 'e'], n: 'Feuer und Eis', t: 'Heiße Angreifer, eiskalte Verteidiger und Torhüter.' }, z: { k: ['z'], n: 'Zukunftsstars', t: E.z.t }, l: { k: ['l'], n: 'Legendenwoche', t: 'Erfundene Stars von früher mit voller Chemie in jedem Team.' }, s: { k: ['s'], n: 'Team der Saison', t: E.s.t }, w: { k: ['w'], n: 'Winterzauber', t: E.w.t } }, ORDER = ['n', 'f', 'z', 'l', 's'];
const day = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), week = d => Math.floor((day(d) + 3) / 7), fromDay = n => { const u = new Date(n * 864e5); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); };
function events(d = new Date()) { // laufende Events mit Schlüssel für den Fortschritt und letztem Tag
  const w = week(d), id = ORDER[(w - 2973 + 5000) % 5], o = [Object.assign({ id, key: id + w, end: fromDay(w * 7 + 3) }, EV[id])], m = d.getMonth(), y = d.getFullYear(); if (m === 11 || m === 0 && d.getDate() <= 10) { const Y = m === 11 ? y + 1 : y; o.unshift(Object.assign({ id: 'w', key: 'w' + Y, end: new Date(Y, 0, 10) }, EV.w)); } return o;
}
const upcoming = (d = new Date()) => [1, 2, 3, 4].map(i => { const w = week(d) + i, id = ORDER[(w - 2973 + 5000) % 5]; return Object.assign({ id, start: fromDay(w * 7 - 3) }, EV[id]); });
const evCards = id => [].concat(...EV[id].k.map(k => LIST[k])).sort((a, b) => b.ovr - a.ovr);
const TRACK = [[3, { p: ['s'] }], [9, { c: 2000, p: ['sp'] }], [18, { p: ['g', 'g'] }], [27, { p: ['ev'] }], [39, { x: ['e'] }]]; // Punkte: Sieg 3, Niederlage 1

/* Packs. s: Plätze [Anzahl, Regel]. Regeln: w = Chancen für Bronze, Silber, Gold, Platin, Spezial in Prozent; sp = sichere Sonderkarte */
const N = ['Bronze', 'Silber', 'Gold', 'Platin', 'Spezialkarte'], att = c => c.pos === 'F' || c.pos === 'C', def = c => c.pos === 'V' || c.pos === 'TW';
const PACKS = [
  { id: 'mi', g: 0, n: 'Mini-Pack', p: 150, col: '#7c8aa0', s: [[2, { w: [70, 26, 3.5, 0, .5] }]] }, { id: 'b', g: 0, n: 'Bronze-Pack', p: 400, col: '#b0713c', s: [[5, { w: [74, 23, 2.5, 0, .5] }]] }, { id: 's', g: 0, n: 'Silber-Pack', p: 1000, col: '#9fabb8', s: [[5, { w: [14, 66, 17.5, 1.5, 1] }]] }, { id: 'g', g: 0, n: 'Gold-Pack', p: 2500, col: '#e9b824', s: [[5, { w: [0, 33, 57, 8, 2] }]] }, { id: 'p', g: 0, n: 'Platin-Pack', p: 7000, col: '#1c70cf', s: [[4, { w: [0, 0, 56, 38, 6] }]] },
  { id: 'l', g: 1, n: 'Liga-Pack', p: 1800, pl: [900, 1000, 1200, 1800, 2000, 3000, 3600], col: '#e02b22', s: [[5, { lg: 1 }]] }, { id: 'tw', g: 1, n: 'Torhüter-Pack', p: 1500, col: '#30343c', t: 'Nur Torhüter.', s: [[3, { w: [0, 45, 44, 9, 2], f: c => c.pos === 'TW' }]] }, { id: 'ab', g: 1, n: 'Abwehr-Pack', p: 2200, col: '#12305f', t: 'Nur Verteidiger und Torhüter.', s: [[5, { w: [0, 48, 45, 5.5, 1.5], f: def }]] }, { id: 'an', g: 1, n: 'Angriffs-Pack', p: 2200, col: '#ff7a1a', t: 'Nur Center und Flügel.', s: [[5, { w: [0, 48, 45, 5.5, 1.5], f: att }]] },
  { id: 'jg', g: 2, n: 'Jumbo-Gold', p: 5500, col: '#d99a00', s: [[10, { w: [0, 0, 87, 11, 2] }]] }, { id: 'el', g: 2, n: 'Elite-Pack', p: 11000, col: '#0d2a5c', t: 'Alle Karten ab 84.', s: [[4, { w: [0, 0, 0, 84, 16] }]] },
  { id: 'sp', g: 3, n: 'Spezial-Pack', p: 4500, col: '#1f9150', t: 'Eine Spezialkarte sicher: Matchheld 45 %, Event-Karten 51,5 %, Legende 3 %, 99er 0,5 %.', s: [[2, { w: [0, 40, 52, 8, 0] }], [1, { sp: 'any' }]] }, { id: 'ev', g: 3, n: 'Event-Pack', p: 6500, col: '#6fc7dd', t: 'Eine Karte aus einem laufenden Event sicher.', s: [[3, { w: [0, 0, 80, 18, 2] }], [1, { sp: 'ev' }]] }, { id: 'le', g: 3, n: 'Legenden-Pack', p: 16000, col: '#b48a2c', t: 'Eine Legende sicher.', s: [[2, { w: [0, 0, 50, 42, 8] }], [1, { sp: 'l' }]] }, { id: 'ul', g: 3, n: 'Traum-Pack', p: 30000, col: '#17181d', t: 'Eine Spezialkarte ab 95 sicher, zu 15 % ein 99er.', s: [[2, { w: [0, 0, 0, 80, 20] }], [1, { sp: 'top' }]] }];
/* Exklusive Packs: gibt es nur für Aufgaben, nie im Shop (x). p: feste Auswahl, sq: Spezialkarte ab diesem Wert, dn: lauter verschiedene Nationen */
PACKS.push(
  { id: 'xt', x: 1, g: 9, n: 'Torjäger-Pack', col: '#e2561b', t: 'Nur Center und Flügel. Eine Karte mit Schuss ab 88 ist sicher.', s: [[3, { w: [0, 0, 72, 24, 4], f: att }], [1, { p: c => att(c) && c.s.sch >= 88 }]] },
  { id: 'xk', x: 1, g: 9, n: 'Trickser-Pack', col: '#7d3bd0', t: 'Nur Feldspieler mit Technik ab 82, einer davon ab 90.', s: [[3, { p: c => c.pos !== 'TW' && c.s.tec >= 82 }], [1, { p: c => c.pos !== 'TW' && c.s.tec >= 90 }]] },
  { id: 'xm', x: 1, g: 9, n: 'Mauer-Pack', col: '#1a7d62', t: 'Ein Torhüter ab 80 und ein Verteidiger ab 86 sind sicher, dazu zwei weitere für hinten.', s: [[2, { w: [0, 0, 70, 26, 4], f: def }], [1, { p: c => c.pos === 'TW' && c.ovr >= 80 }], [1, { p: c => c.pos === 'V' && c.ovr >= 86 }]] },
  { id: 'xw', x: 1, g: 9, dn: 1, n: 'Welt-Pack', col: '#1d86c9', t: 'Fünf Spieler aus fünf verschiedenen Ländern außerhalb der sieben Ligen, zwei davon ab 80.', s: [[3, { p: c => c.nat }], [2, { p: c => c.nat && c.ovr >= 80 }]] },
  { id: 'xs', x: 1, g: 9, n: 'Sieger-Pack', col: '#c21f3e', t: 'Drei Karten ab 84 und eine Spezialkarte ab 88.', s: [[3, { w: [0, 0, 0, 92, 8] }], [1, { sq: 88 }]] },
  { id: 'xl', x: 1, g: 9, n: 'Meister-Pack', col: '#a9791a', t: 'Zwei Karten ab 84 und eine Spezialkarte ab 93.', s: [[2, { w: [0, 0, 0, 90, 10] }], [1, { sq: 93 }]] },
  { id: 'xr', x: 1, g: 9, n: 'Arena-Krone', col: '#16233f', t: 'Eine Karte mit 97, 98 oder 99 ist sicher, dazu zwei Spezialkarten ab 88.', s: [[2, { sq: 88 }], [1, { sq: 97 }]] });
const poolOf = r => r.p ? ALL.filter(r.p) : SPECIAL.filter(c => c.ovr >= r.sq);
/* Chancen in Worten, aus den echten Kartenlisten gerechnet */
const exText = P => P.s.map(([n, r]) => { const q = n > 1 ? n + ' Karten: ' : 'Eine Karte: '; if (r.w) return q + N.map((x, i) => r.w[i] ? x + ' ' + String(r.w[i]).replace('.', ',') + ' %' : '').filter(Boolean).join(', '); const l = poolOf(r), pc = f => Math.round(l.filter(f).length / l.length * 1000) / 10, T = r.sq ? [['ein 99er', c => c.ovr === 99], ['ab 95', c => c.ovr >= 95 && c.ovr < 99], [r.sq + ' bis 94', c => c.ovr < 95]] : [['Platin', c => TIER(c.ovr) === 3], ['Gold', c => TIER(c.ovr) === 2], ['Silber', c => TIER(c.ovr) === 1], ['Bronze', c => TIER(c.ovr) === 0]]; return q + T.map(([t, f]) => pc(f) ? t + ' ' + String(pc(f)).replace('.', ',') + ' %' : '').filter(Boolean).join(', ') + (r.sq ? ' (nur Spezialkarten)' : ''); });
const GROUPS = ['Klassiker', 'Nach Position und Liga', 'Groß und stark', 'Spezial'];
const oddsText = P => { if (P.x) return P.t + ' ' + exText(P).join('. ') + '.'; const n = P.s.reduce((a, x) => a + x[0], 0), w = P.s[0][1].w; return n + ' Karten. ' + (P.t ? P.t + ' ' : '') + (P.id === 'l' ? 'Alle aus einer Liga deiner Wahl, jede Karte gleich wahrscheinlich, Spezialkarte 1,5 %.' : (P.s.length > 1 ? 'Übrige Karten: ' : '') + N.map((x, i) => w[i] ? x + ' ' + String(w[i]).replace('.', ',') + ' %' : '').filter(Boolean).join(', ') + '.'); };
const pickW = w => { let x = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return i; return w.length - 1; };
const evIds = f => { const l = [].concat(...events().map(e => evCards(e.id))).filter(f || (() => true)); return l; };
function special(kind, f) { // zieht eine Sonderkarte
  f = f || (() => true); const from = l => { const q = l.filter(f); return q.length ? pick(q).id : null; }; let id = null;
  if (kind === 'ev') id = from(evIds()); else if (kind === 'l') id = from(LIST.l); else if (kind === 'top') id = Math.random() < .15 ? from(LIST.x) : from(SPECIAL.filter(c => c.ovr >= 95 && c.ovr < 99));
  else if (kind === 'any') { const r = Math.random() * 100; id = r < 45 ? null : r < 96.5 ? from(LIST[pick(['w', 'n', 'f', 'e', 'z', 's'])]) : r < 99.5 ? from(LIST.l) : from(LIST.x); } else if (Math.random() < .35) id = from(evIds()); // kleine Chance in normalen Packs: Matchheld oder laufendes Event
  return id || pick(ALL.filter(c => c.ovr >= 72 && f(c))).id + '*';
}
function openPack(pid, league) {
  const P = PACKS.find(p => p.id === pid), out = []; for (const [n, r] of P.s) for (let i = 0; i < n; i++) { let id = null, t = 0; do { if (r.p || r.sq) id = pick(poolOf(r)).id; else if (r.sp) id = special(r.sp); else if (r.lg) id = Math.random() < .015 ? special('', c => c.L.i === league) : pick(ALL.filter(c => c.L.i === league)).id; else { const q = pickW(r.w); id = q === 4 ? special('', r.f) : pick(ALL.filter(c => TIER(c.ovr) === q && (!r.f || r.f(c)))).id; } } while ((out.includes(id) || P.dn && out.some(o => W.card(o).nat === W.card(id).nat)) && t++ < 40); out.push(id); }
  return out.sort((a, b) => (W.card(a).ovr + (W.card(a).sp ? 40 : 0)) - (W.card(b).ovr + (W.card(b).sp ? 40 : 0)));
}
const price = (P, lg) => P.pl ? P.pl[lg] : P.p; // Liga-Packs aus starken Ligen kosten mehr
const oldMarket = W.market; W.market = () => { const o = oldMarket(); if (Math.random() < .55) { const c = pick(Math.random() < .7 ? evIds() : SPECIAL.filter(c => c.ovr < 97)); o[o.length - 1] = [c.id, Math.round(W.value(c) * (1.2 + Math.random() * .4) / 10) * 10]; } return o.sort((a, b) => a[1] - b[1]); };
Object.assign(W, { E, EV, LIST, SPECIAL, KIND, events, upcoming, evCards, TRACK, PACKS, GROUPS, price, oddsText, exText, openPack, special, LEGS });
})(typeof window !== 'undefined' ? window : globalThis);
