'use strict';
/* Floorball Arena: Gegner-Kader, Ränge und Belohnungen für Kader-Duelle, Champions und Rivalen (ohne Oberfläche).
   Ein Kader "P" ist überall gleich aufgebaut, ob von der KI oder von einem echten Gegner online:
   { n: Name, k: Trikot, g: Torhüter, l: [[5], [5]], u: { Karte: Aufwertung }, m: Karrierespieler oder nichts } */
(function (root) {
const W = root.FW, { LEAGUES, ALL, KITS, SLOT, FK, TIER, clamp, pick, card, value } = W, rnd = (a, b) => a + Math.random() * (b - a);
const FANS = 'Lochball United,Bandenkönige,Die Abstauber,Kellerkinder 07,Slapshot Süd,Eiskalte Enten,Bully Boys,Turbo Tukane,Die Unhaltbaren,Schlenzer SV,Kobra Kickers,Nachtschicht,Pfostenliebe,Dritte Halbzeit,Hallenhelden,Rasende Rentiere,Die Querschläger,Wadenbeißer,Knallkörper,Blitzstart,Kreiselkompass,Sturmhöhe,Die Störenfriede,Lattenkracher,Abwehrbeton,Zauberstäbe,Volle Pulle,Konterkanonen'.split(',');
function aiTeam(t) { // KI-Kader mit ungefähr dem gewünschten Gesamtwert, meist aus ein bis zwei Ligen
  const pool0 = t > 80 ? ALL.concat(W.SPECIAL.filter(c => c.ovr < 99 || t > 95)) : ALL, near = LEAGUES.slice().sort((a, b) => Math.abs(a.lv - t) - Math.abs(b.lv - t)).slice(0, 3), A = pick(near), B = pick(near), used = new Set();
  const take = pos => { const pool = []; for (const c of pool0) { const base = c.id.split('#')[0]; if (c.pos !== pos || used.has(base)) continue; const d = Math.abs(c.ovr - t - rnd(-2.5, 2.5)); pool.push([d - (c.L === A ? 3.2 : c.L === B ? 1.8 : 0) + (c.sp ? 1.2 : 0), base, c.id.slice(base.length)]); } pool.sort((a, b) => a[0] - b[0]); const x = pool[Math.random() * 3 | 0]; used.add(x[1]); return x[1] + x[2]; };
  return { n: pick(FANS), k: Math.random() * KITS.length | 0, g: take('TW'), l: [SLOT.map(take), SLOT.map(take)], u: {} };
}
const getOf = P => id => id === 'me' ? P.m && Object.assign({ id: 'me', me: true, ovr: W.ovr(P.m.pos, P.m.s), club: null, L: null, full: P.m.name }, P.m) : card(id, (P.u && P.u[id]) || 0), sqOf = P => ({ gk: P.g, l: P.l });
const txt = (s, n) => String(s).replace(/[^\p{L}\p{N} .\-]/gu, '').trim().slice(0, n);
const nett = s => typeof FBN === 'undefined' ? s : FBN.sauber(s); // unhöfliche Namen ausblenden
function cleanP(p) { // Kader von einem fremden Gerät prüfen: nur echte Karten und erlaubte Werte
  try {
    const ids = [p.g, ...p.l[0], ...p.l[1]]; if (p.l.length !== 2 || p.l.some(l => l.length !== 5) || new Set(ids.map(i => String(i).replace(/[#*!].*/, ''))).size !== 11) return null; // derselbe Spieler darf nur einmal vorkommen
    const out = { n: nett(txt(p.n, 18)) || 'Gegner', k: W.PREM && W.PREM[(p.k | 0) - 100] ? p.k | 0 : clamp(p.k | 0, 0, KITS.length - 1), g: String(p.g), l: p.l.map(l => l.map(String)), u: {} };
    if (ids.includes('me')) { const m = p.m, s = {}; for (const k of FK) s[k] = clamp(m.s[k] | 0, 1, 99); out.m = { name: nett(txt(m.name, 13)) || 'Ich', num: clamp(m.num | 0, 1, 99), pos: ['V', 'C', 'F'].includes(m.pos) ? m.pos : 'F', s, look: { s: clamp(m.look.s | 0, 0, 5), c: clamp(m.look.c | 0, 0, 6), h: clamp(m.look.h | 0, 0, 4) }, nat: LEAGUES.some(L => L.id === m.nat) ? m.nat : 'at' }; }
    for (const id of ids) { if (!getOf(out)(id)) return null; const u = p.u && p.u[id]; if (u) out.u[id] = clamp(u | 0, 0, 3); }
    return out;
  } catch (e) { return null; }
}
const ratP = P => W.rating(sqOf(P), getOf(P)), chemP = P => W.chem(sqOf(P), getOf(P)).tot, squadP = P => W.utSquad(sqOf(P), getOf(P));

/* Belohnungen: c Münzen, p Packs, x Spielerauswahl, t Champions-Tickets */
/* Kader-Duelle: eine Runde hat 8 Spiele, die Punkte ergeben den Rang */
const DUEL = { n: 8, off: [-5, -1, 3, 7], base: { 0: 500, 1: 900, 2: 1400, 4: 2000 }, rank: [['Bronze', 0, { c: 1500, p: ['s'] }], ['Silber', 3500, { c: 3000, p: ['g'] }], ['Gold', 6500, { c: 5500, p: ['g', 'g'], t: 1 }], ['Platin', 9500, { c: 8000, p: ['p', 'g'], t: 1 }], ['Elite', 13000, { c: 12000, p: ['p', 'sp'], x: ['g'], t: 1 }]] };
const duelOpp = (rat, i) => aiTeam(clamp(rat + DUEL.off[i] + rnd(-1, 1), 54, 97)), newDuel = (rat, n = 1) => ({ n, opp: [0, 1, 2, 3].map(i => duelOpp(rat, i)), pl: 0, pts: 0, res: [] });
const duelPts = (r, df, me, op, lf) => Math.round(((r.win ? 1 : .35) * DUEL.base[df] + Math.min(8, r.gf) * 40 + (r.win && !r.ga ? 150 : 0)) * clamp(1 + (op - me) * .03, .7, 1.5) * clamp(lf, .7, 1.2) / 10) * 10;
const duelRank = p => { let i = 0; DUEL.rank.forEach((r, j) => { if (p >= r[1]) i = j; }); return i; };

/* Champions: 10 Spiele gegen immer stärkere KI-Kader, Belohnung nach Siegen (Index = Siege) */
const CHAMPS = { n: 10, off: [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6], df: [1, 1, 1, 2, 2, 2, 2, 4, 4, 4], rw: [{ c: 1500, p: ['s'] }, { c: 2500, p: ['s'] }, { c: 3500, p: ['g'] }, { c: 5000, p: ['g', 's'] }, { c: 6500, p: ['g', 'g'] }, { c: 8000, p: ['g', 'g'], x: ['g'] }, { c: 10000, p: ['p'], x: ['g'] }, { c: 13000, p: ['p', 'g'], x: ['g'] }, { c: 17000, p: ['p', 'p'], x: ['c'] }, { c: 22000, p: ['p', 'el'], x: ['c'] }, { c: 30000, p: ['el', 'le'], x: ['c', 'n'] }] };
const champOpp = (rat, n) => aiTeam(clamp(Math.max(rat, 62) + CHAMPS.off[n], 60, 98));

/* Rivalen: Division 10 bis 1, darüber Elite (0). Sterne führen in die nächste Division */
const RIV = { need: d => d >= 7 ? 3 : d >= 4 ? 4 : 5, name: d => d ? 'Division ' + d : 'Elite', rat: d => 60 + (10 - d) * 3.4, df: d => d >= 8 ? 0 : d >= 5 ? 1 : d >= 2 ? 2 : 4, up: d => ({ c: 1500 + (10 - d) * 600, p: [d >= 8 ? 's' : d >= 5 ? 'g' : d >= 3 ? 'p' : d ? 'el' : 'le'] }), win3: d => d >= 6 ? 's' : 'g' };
function rivResult(v, win, online) { // Sterne verbuchen, liefert die Belohnungen
  const out = []; v.n++; if (win) { v.w++; v.ser = online ? v.ser + 1 : v.ser; v.st += online && v.ser >= 3 ? 2 : 1; if (v.w % 3 === 0) out.push(['3 Siege', { p: [RIV.win3(v.div)] }]); if (v.w % 5 === 0) out.push(['5 Siege', { t: 1 }]); } else { v.l++; if (online) v.ser = 0; if (v.st > 0) v.st--; }
  if (v.div > 0 && v.st >= RIV.need(v.div)) { v.st = 0; v.div--; const neu = v.div < v.best; v.best = Math.min(v.best, v.div); out.push(['Aufstieg: ' + RIV.name(v.div), neu ? RIV.up(v.div) : { c: 1000 }]); } return out;
}

/* Spielerauswahl: eine von drei Karten behalten. g = ab 80, c = Champion, x = Champion der Spitzenklasse, l = Legenden, n = 99er, e = laufendes Event, e:w = bestimmtes Event */
const PICKN = { g: 'Gold-Auswahl', c: 'Champion-Auswahl', x: 'Elite-Auswahl', l: 'Legenden-Auswahl', n: '99er-Auswahl', e: 'Event-Auswahl' };
function makePick(k) { if (k[0] === 'e' || k === 'l' || k === 'n') { const l = k === 'l' ? W.LIST.l : k === 'n' ? W.LIST.x : W.evCards(k[2] || W.events().slice(-1)[0].id), o = []; while (o.length < 3) { const c = pick(l); if (!o.includes(c.id)) o.push(c.id); } return { k: k[0], c: o }; }
  const pool = ALL.filter(c => k === 'g' ? c.ovr >= 80 : k === 'c' ? c.ovr >= 78 : c.ovr >= 87), o = []; while (o.length < 3) { const c = pick(pool); if (!o.some(x => x.startsWith(c.id))) o.push(c.id + (k === 'g' ? '' : '!')); } return { k, c: o }; }

/* Tauschaufgaben: Karten abgeben, Belohnung bekommen. f sucht aus den nach Wert sortierten freien Karten passende heraus */
const tierN = (t, n) => l => l.filter(c => TIER(c.ovr) === t && !c.sp).slice(0, n), sum = l => l.reduce((a, c) => a + value(c), 0);
const SWAPS = [ // f bekommt nur normale Karten, außer bei sp: 1
  { id: 'b', n: 'Bronze-Tausch', t: '5 Bronze-Karten', k: 5, f: tierN(0, 5), r: { p: ['s'] } }, { id: 's', n: 'Silber-Tausch', t: '6 Silber-Karten', k: 6, f: tierN(1, 6), r: { p: ['g'] } },
  { id: 'l', n: 'Ligatreue', t: '5 Karten aus derselben Liga, mindestens Silber', k: 5, f: l => { let b = []; for (const L of LEAGUES) { const x = l.filter(c => c.L === L && TIER(c.ovr) > 0).slice(0, 5); if (x.length > b.length || x.length === 5 && sum(x) < sum(b)) b = x; } return b; }, r: { p: ['l'], c: 300 } },
  { id: 'n', n: 'Weltreise', t: 'Je eine Karte aus allen 7 Ligen, mindestens Silber', k: 7, f: l => LEAGUES.map(L => l.find(c => c.L === L && TIER(c.ovr) > 0)).filter(Boolean), r: { p: ['g'], c: 800 } },
  { id: 'g', n: 'Gold-Tausch', t: '8 Gold-Karten', k: 8, f: tierN(2, 8), r: { p: ['p'] } }, { id: 'p', n: 'Meistertausch', t: '4 Platin-Karten', k: 4, f: tierN(3, 4), r: { x: ['c'] } },
  { id: 'x', sp: 1, n: 'Spezial-Tausch', t: '3 Spezialkarten', k: 3, f: l => l.filter(c => c.sp).slice(0, 3), r: { p: ['ev'], c: 1000 } }, { id: 'q', sp: 1, n: 'Legenden-Tausch', t: '6 Spezialkarten ab 88', k: 6, f: l => l.filter(c => c.sp && c.ovr > 87).slice(0, 6), r: { x: ['l'] } }];
W.MILES.push(['sp1', 'Hole deine erste Spezialkarte', (t, u) => Object.keys(u.col).some(i => /[#*!]|^lg/.test(i)) ? 1 : 0, 1, 's'], ['sp10', 'Sammle 10 Spezialkarten', (t, u) => Object.keys(u.col).filter(i => /[#*!]|^lg/.test(i)).length, 10, 'ev'], ['lg1', 'Hole eine Legende', (t, u) => Object.keys(u.col).some(i => i.startsWith('lg')) ? 1 : 0, 1, 'sp'], ['n99', 'Besitze eine Karte mit 99', (t, u) => Object.keys(u.col).some(i => { const c = card(i, u.col[i][1]); return c && c.ovr === 99; }) ? 1 : 0, 1, 'el'], ['r92', 'Kader mit Gesamtwert 92', (t, u, x) => x.rat, 92, 'le'], ['du3', 'Spiele 3 Kader-Duelle', t => t.du || 0, 3, 's'], ['du8', 'Schließe eine Runde Kader-Duelle ab', t => t.dr || 0, 1, 'g'], ['ri3', 'Gewinne 3 Spiele in Rivalen', t => t.ri || 0, 3, 's'], ['rd7', 'Erreiche Division 7 in Rivalen', (t, u) => 10 - (u.rv ? u.rv.best : 10), 3, 'g'], ['c4', 'Hole 4 Siege in einem Champions-Durchgang', (t, u) => u.chb || 0, 4, 'g'], ['c8', 'Hole 8 Siege in einem Champions-Durchgang', (t, u) => u.chb || 0, 8, 'p'], ['sw3', 'Erledige 3 Tauschaufgaben', t => t.sw || 0, 3, 's']);
/* Münzen: Beträge für 2 Minuten pro Drittel auf Mittel. Außerhalb des Traumteams gibt es etwas weniger */
const PAY = { win: 1000, loss: 400, goal: 60, zero: 300, trick: 20, star: 500, drill: 100, gift: { c: 2500, p: ['g'] } };
/* Aufträge: drei sind immer offen, ohne Zeitlimit. Ist einer geschafft, kommt sofort ein neuer */
const JOBS = { w: [n => `Gewinne ${n} Spiele`, [2, 3], 700, x => x.win], g: [n => `Schieße ${n} Tore`, [6, 10], 180, x => x.gf], t: [n => `Spiele ${n} Gegner mit Tricks aus`, [8, 14], 110, x => x.tr], c: [() => 'Gewinne ein Spiel ohne Gegentor', [1, 1], 1300, x => x.win && !x.ga], p: [n => `Bestreite ${n} Spiele`, [3, 5], 350, () => 1], h: [() => 'Gewinne mit mindestens 3 Toren Vorsprung', [1, 1], 1400, x => x.win && x.gf - x.ga > 2] };
const newJob = have => { const k = pick(Object.keys(JOBS).filter(k => !have.includes(k))), [a, b] = JOBS[k][1], n = a + (Math.random() * (b - a + 1) | 0); return { k, n, v: 0, c: Math.round(JOBS[k][2] * n / 50) * 50 }; }, jobText = j => JOBS[j.k][0](j.n);
const fillJobs = l => { while (l.length < 3) l.push(newJob(l.map(j => j.k))); return l; };
function stepJobs(l, x) { const done = []; l.forEach((j, i) => { j.v = Math.min(j.n, j.v + (+JOBS[j.k][3](x) || 0)); if (j.v >= j.n) { done.push(j); l[i] = null; } }); for (let i = 0; i < 3; i++) if (!l[i]) l[i] = newJob(l.filter(Boolean).concat(done).map(j => j.k)); return done; }
const dayNr = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5), giftN = (last, d) => clamp(dayNr(d) - last, 0, 7); // Tagesgeschenke, nicht abgeholte bleiben eine Woche liegen
Object.assign(W, { PAY, JOBS, jobText, fillJobs, stepJobs, dayNr, giftN, FANS, aiTeam, getOf, sqOf, cleanP, ratP, chemP, squadP, DUEL, duelOpp, newDuel, duelPts, duelRank, CHAMPS, champOpp, RIV, rivResult, PICKN, makePick, SWAPS });
})(typeof window !== 'undefined' ? window : globalThis);
