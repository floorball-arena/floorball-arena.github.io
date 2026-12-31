'use strict';
/* Floorball Arena: Spiel-Logik (ohne Grafik, läuft auch in Node).
   Koordinaten in Metern: x längs (-20..20), y quer (-10..10), z Höhe.
   Blick nach +x: rechts ist +y. */
(function (root) {
const TAU = Math.PI * 2, hyp = Math.hypot;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.2;
const angd = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/* Spielfeld nach IFF 2026: 40x20, Torraum 4x5 (2,85 m von der Bande), Schutzraum 1x2,5, Tor 1,6 m breit */
const R = {
  HX: 20, HY: 10, CR: 3, BH: .5, GX: 16.5, GW: .8, GH: 1.15, GD: .65, BR: .04,
  CX0: 13.15, CX1: 17.15, CY: 2.5, KX0: 15.5, KY: 1.25,
  DOTS: [[0, -8.5], [0, 8.5], [16.5, -8.5], [16.5, 8.5], [-16.5, -8.5], [-16.5, 8.5]]
};
const A = { NONE: 0, WIND: 1, SHOT: 2, PASS: 3, TACKLE: 4, BLOCK: 5, SPIN: 6, JOY: 7, SIT: 8, SAVE_L: 9, SAVE_R: 10, HOLD: 11, STUN: 12, BULLY: 13, SAD: 14, RUN: 22, KNEE: 23, FLY: 24, FIST: 25, GUIT: 26, FLIP: 27 }; // ab 22: Torjubel

const FOUL = {
  stick: ['Stockschlag', 'Nur den Ball spielen, nicht den Stock des Gegners.'],
  push: ['Stoßen', 'Körperkontakt ist nur Schulter an Schulter erlaubt.'],
  hook: ['Haken', 'Den Gegner mit dem Stock festhalten ist verboten.'],
  hold: ['Halten', 'Der Gegner darf nicht festgehalten werden.'],
  high: ['Hoher Stock', 'Beim Ausholen darf die Schaufel nicht über Hüfthöhe.'],
  knee: ['Ball zu hoch gespielt', 'Über Kniehöhe darf der Ball nicht gespielt werden.'],
  waist: ['Ball über Hüfthöhe gespielt', 'Das gibt zwei Minuten auf der Strafbank.'],
  area: ['Schutzraum betreten', 'Der Raum direkt vor dem Tor gehört nur dem Torhüter.'],
  back: ['Rückpass zum Torhüter', 'Der Torhüter darf keinen Pass vom eigenen Team aufnehmen.'],
  passive: ['Passives Spiel', 'Zu lange in der eigenen Hälfte gehalten.'],
  bully: ['Falsches Bully', 'Vor dem Pfiff darf der Ball nicht berührt werden.']
};

const DIFF = [ // Leicht, Mittel, Schwer, Mitspieler, Profi
  { n: 'Leicht', spd: .84, pass: .085, shot: 1.8, steal: .4, dec: .46, icp: .32, foul: .5, bully: [.5, .85], gk: { react: .3, arm: 2.0, spd: 2.3 } },
  { n: 'Mittel', spd: .92, pass: .055, shot: 1.45, steal: .75, dec: .34, icp: .52, foul: .8, bully: [.34, .58], gk: { react: .24, arm: 2.5, spd: 2.8 } },
  { n: 'Schwer', spd: .97, pass: .035, shot: 1.2, steal: 1.05, dec: .22, icp: .7, foul: .7, bully: [.23, .38], gk: { react: .19, arm: 3.0, spd: 3.3 } },
  { n: 'Team', spd: 1, pass: .04, shot: 1.2, steal: 1.0, dec: .26, icp: .46, foul: .5, bully: [.25, .4], gk: { react: .21, arm: 2.8, spd: 3.1 } },
  { n: 'Profi', spd: 1.02, pass: .025, shot: 1.0, steal: 1.35, dec: .18, icp: .8, foul: .55, bully: [.19, .32], gk: { react: .165, arm: 3.3, spd: 3.6 } }
];

const NAMES = 'Berger,Huber,Novak,Lindner,Winter,Moser,Keller,Falk,Steiner,Koch,Eder,Brandt,Vogel,Lang,Haas,Reiter,Wolf,Horn,Auer,Pichler,Roth,Kern,Busch,Frey,Zeller,Stark,Jansen,Graf,Ott,Lorenz,Maier,Sommer,Beck,Hahn,Fuchs,Egger'.split(','), FIRST = 'Lukas,Jonas,Felix,Paul,Elias,Noah,Emil,Tobias,Simon,David,Jakob,Moritz,Niklas,Matteo,Leon,Fabian,Julian,Samuel,Oskar,Anton,Luca,Valentin,Max,Florian'.split(',');

const IDLE = [[1.9, 4], [1.2, 2.8], [.8, 2.1], [.9, 2.2], [.6, 1.6]]; // je Stufe: ab wann ein stehender Ballführender gestellt wird und ab wann der Zweite hilft, in Sekunden
function rink(x, y, inset) { // liegt der Punkt außerhalb? -> Normale nach innen + Tiefe
  const hx = R.HX - inset, hy = R.HY - inset, cr = R.CR - inset, ax = Math.abs(x), ay = Math.abs(y), sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1;
  if (ax > hx - cr && ay > hy - cr) {
    const dx = ax - (hx - cr), dy = ay - (hy - cr), l = hyp(dx, dy);
    return l > cr ? { nx: -sx * dx / l, ny: -sy * dy / l, d: l - cr } : null;
  }
  if (ax > hx) return { nx: -sx, ny: 0, d: ax - hx };
  if (ay > hy) return { nx: 0, ny: -sy, d: ay - hy };
  return null;
}
function segDist(px, py, ax, ay, bx, by) { // Abstand Punkt-Strecke + Anteil
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-6, t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return [hyp(px - ax - dx * t, py - ay - dy * t), t];
}
/* Tor als Kasten: Schneidet die Strecke das Tor (mit Rand m)? Und wenn ja: über welche Ecke geht es am kürzesten vorbei? */
function boxHit(x0, y0, x1, y1, m, s) { // s: welches Tor (-1 links, 1 rechts)
  const a = R.GX - .08, z = R.CX1 + .06, w = R.GW + .06; x0 *= s; x1 *= s; const inn = (x, y) => x > a - m && x < z + m && Math.abs(y) < w + m; if (inn(x0, y0) || inn(x1, y1)) m = 0;
  let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[x0, x1 - x0, a - m, z + m], [y0, y1 - y0, -w - m, w + m]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; } let q = (lo - p) / d, r = (hi - p) / d; if (q > r) [q, r] = [r, q]; t0 = Math.max(t0, q); t1 = Math.min(t1, r); if (t0 > t1) return false; } return true;
}
function around(x, y, tx, ty) {
  const s = [x < 0 ? -1 : 1, tx < 0 ? -1 : 1].find(s => boxHit(x, y, tx, ty, .2, s)); if (!s) return null; const C = [[R.GX - .5, 1.28], [R.GX - .5, -1.28], [R.CX1 + .5, 1.28], [R.CX1 + .5, -1.28]].map(c => [c[0] * s, c[1]]), hit = (a, b, c, d) => boxHit(a, b, c, d, .16, s); let best = null, bl = 1e9;
  for (const c of C) { if (hit(x, y, c[0], c[1])) continue; const l = hyp(c[0] - x, c[1] - y); if (l < .3) continue; if (!hit(c[0], c[1], tx, ty)) { const q = l + hyp(tx - c[0], ty - c[1]); if (q < bl) { bl = q; best = c; } } else for (const e of C) if (e !== c && !hit(c[0], c[1], e[0], e[1]) && !hit(e[0], e[1], tx, ty)) { const q = l + hyp(e[0] - c[0], e[1] - c[1]) + hyp(tx - e[0], ty - e[1]); if (q < bl) { bl = q; best = c; } } }
  return best;
}
/* Läufer müssen um Tor und Schutzraum herum. Liegt beides im Weg, kommt die nächste Ecke zurück, sonst nichts */
function detour(x, y, tx, ty) {
  const s = (Math.abs(tx) > Math.abs(x) ? tx : x) < 0 ? -1 : 1, X = x * s, TX = tx * s; if (Math.max(X, TX) < 14.6) return null; const a = 15.12, z = R.CX1 + .34, w = 1.6, inn = (p, q) => p > a && p < z && Math.abs(q) < w; if (inn(TX, ty)) { if (X < z) return null; }
  const cut = (x0, y0, x1, y1) => { let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[x0, x1 - x0, a, z], [y0, y1 - y0, -w, w]]) { if (Math.abs(d) < 1e-6) { if (p <= lo || p >= hi) return false; continue; } let q = (lo - p) / d, r = (hi - p) / d; if (q > r) [q, r] = [r, q]; t0 = Math.max(t0, q); t1 = Math.min(t1, r); if (t0 >= t1 - .02) return false; } return true; };
  if (!cut(X, y, TX, ty)) return null; const C = [[a - .2, w + .25], [a - .2, -w - .25], [z + .3, w + .2], [z + .3, -w - .2]]; let best = null, bl = 1e9; const free = (p, q) => inn(X, y) || !cut(X, y, p, q);
  for (const c of C) { const l = hyp(c[0] - X, c[1] - y); if (l < .28 || !free(c[0], c[1])) continue; if (!cut(c[0], c[1], TX, ty)) { const q = l + hyp(TX - c[0], ty - c[1]); if (q < bl) { bl = q; best = c; } } else for (const e of C) if (e !== c && !cut(c[0], c[1], e[0], e[1]) && !cut(e[0], e[1], TX, ty)) { const q = l + hyp(e[0] - c[0], e[1] - c[1]) + hyp(TX - e[0], ty - e[1]); if (q < bl) { bl = q; best = c; } } }
  return best && [best[0] * s, best[1]];
}
const DRAG = .012, ROLL = .8, G = 9.81;
/* Schuss eines Menschen: eine Rechnung für Zielhilfe und Schuss, damit der Ball dorthin fliegt, wo die Zielhilfe steht.
   Seite: Daumen (ay), sonst Joystick (my), sonst die freie Ecke. Höhe und Tempo: Schusskraft c (über 1 = überzogen). az verschiebt die Höhe. null = Befreiungsschlag */
const TUNE = { base: .5, spr: .45, wob: .8, side: .66, near: .18, e: 1, r0: .35, r1: .1, mst: .27, mdv: .74 }; // Torhüter: Reichweite, Streuung, Schwanken, kurze Ecke, Abstand zur Linie; Schütze: Ecke, Genauigkeit
const shotH = c => .1 + .84 * Math.pow(clamp((c - .12) / .88, 0, 1), 1.15) + Math.max(0, c - 1) * 2.2;
function aimAt(o) {
  const c = clamp(o.c, 0, 1.3), gx = o.d * R.GX, dx = (gx - o.x) * o.d, dist = hyp(dx, o.y), im = hyp(o.mx || 0, o.my || 0); let s;
  if (dx < .25 || dist > 15 && im > .4 && o.mx * o.d < -.3) return null;
  if (o.ay !== undefined && o.ay !== null && Math.abs(o.ay) > .2) s = clamp(o.ay, -1, 1) * .7;
  else if (im > .4 && Math.abs(o.my) > .35) s = Math.sign(o.my) * TUNE.side;
  else if (o.g) { const t = clamp((o.g[0] - o.x) / (gx - o.x), 0, 1), off = o.g[1] - o.y * (1 - t); s = (Math.abs(off) < .05 && o.side ? o.side : off > 0 ? -1 : 1) * TUNE.side; } // die Seite, auf der neben dem Torhüter mehr Platz ist
  else s = 0;
  const z = Math.max(.06, c > 1 ? shotH(c) : Math.min(1, shotH(c) + (o.az || 0) * .45));
  let e = .04 + dist * .0135 + (o.spd > 5.8 ? .07 : 0) + (o.nd < 1.1 ? .1 : 0) + .05 * c + (c > 1 ? .12 : 0); e *= TUNE.e * .8 * (1 - .38 * (o.ss || 0)) * (o.k || 1);
  return { x: gx, y: s, z, e, c, v: (18.5 + 12.5 * Math.min(1, c)) * (1 + .1 * (o.ss || 0)) };
}

class Match {
  constructor(o = {}) {
    this.o = Object.assign({ mode: 'match', per: 180, diff: 1, own: 3, humans: [{ id: 0, t: 0 }], gk: true, def: 0, mates: 2, drill: 'free' }, o);
    this.T = 0; this.sT = 0; this.st = 'init'; this.ev = []; this.evN = 0; this.msg = null; this.msgN = 0;
    this.per = 1; this.clock = 0; this.ot = false; this.so = null; this.delayed = null; this.adv = null; this.pas = { t: -1, s: 0, w: false };
    this.teams = [0, 1].map(t => {
      const names = NAMES.slice().sort(() => Math.random() - .5), nums = [...Array(88).keys()].map(i => i + 2).sort(() => Math.random() - .5);
      const fst = FIRST.slice().sort(() => Math.random() - .5), nm = () => { const name = names.pop(); return { name, full: fst[names.length % fst.length] + ' ' + name }; }, card = () => Object.assign(nm(), { num: nums.pop(), stam: 1, goals: 0 });
      const Q = this.o.squads && this.o.squads[t], cp = c => Object.assign({}, c, { stam: 1, goals: 0, st: { g: 0, a: 0, sh: 0, pk: 0, pf: 0, st: 0, bl: 0, f: 0, sv: 0, tr: 0 } }); if (Q) return { sc: 0, shots: 0, saves: 0, poss: 0, tr: 0, bw: 0, pim: 0, line: 0, pens: [], pull: false, gkCard: cp(Q.gk), extra: cp(Q.lines[1][2]), lines: Q.lines.map(l => l.map(cp)), goals: [] };
      return { sc: 0, shots: 0, saves: 0, poss: 0, tr: 0, bw: 0, pim: 0, line: 0, pens: [], pull: false, gkCard: Object.assign(nm(), { num: t ? 31 : 1, stam: 1, goals: 0 }), extra: card(), lines: [0, 1, 2].map(() => [0, 1, 2, 3, 4].map(card)), goals: [] };
    });
    this.P = [];
    for (let t = 0; t < 2; t++) for (let k = 0; k < 6; k++) this.P.push({
      id: t * 6 + k, t, k, x: 0, y: 0, vx: 0, vy: 0, dir: 0, hand: (k + t) % 3 ? 1 : -1, goalie: k === 0, out: false, hid: false,
      card: k ? this.teams[t].lines[0][k - 1] : this.teams[t].gkCard, act: 0, aT: 0, aD: 1, cool: 0, stun: 0, inv: 0, trick: 0, mx: 0, my: 0, sp: false,
      wo: [0, 0, 0], ai: { t: 0, hx: 0, hy: 0 }, wind: null, oneT: null, ka: 0, tx: 0, ty: 0, hum: -1, sub: false, fix: null, mark: null
    });
    this.b = { x: 0, y: 0, z: R.BR, vx: 0, vy: 0, vz: 0, own: null, last: null, passTo: null, hitT: 9, hid: 0, type: '', no: null, since: 0, tried: new Set(), saved: false, from: [0, 0] };
    this.H = this.o.humans.map(h => ({ id: h.id, t: h.t, lock: h.lock || 0, pi: h.t * 6 + (h.lock || 3), in: { mx: 0, my: 0, sp: false, h: 0 }, fo: null }));
    this.ref = { x: 0, y: 8.8, sig: 0, st: 0 };
    this.syncHum();
    if (this.o.mode === 'train') this.drillStart(); else { for (const p of this.P) { p.x = (p.t ? 1 : -1) * (6 + p.k); p.y = -9 + p.k; } if (this.o.so) { this.so = { res: [[], []], first: Math.random() < .5 ? 0 : 1, win: -1 }; this.soNext(); } else { this.bully(0, 0, true); this.say('Anspiel', 'Das Spiel beginnt mit einem Bully in der Mitte.', 'info', 2.4); } }
  }
  /* ---------- Helfer ---------- */
  /* Spielerwerte: 70 ist neutral, 99 gibt etwa +0,85, 40 etwa -0,9. Ohne Werte (normales Match) bleibt alles neutral. */
  sk(p, k) { const s = p.card.s; return s && s[k] !== undefined ? clamp((s[k] - 70) / 34, -1.1, .95) : 0; }
  gkD(g, D) { if (!g.card.s) return D; const c = g.card; if (c.gd && c.gdD === D) return c.gd; const a = k => this.sk(g, k); c.gdD = D; return c.gd = Object.assign({}, D, { gk: { react: D.gk.react * (1 - .3 * a('ref')), arm: D.gk.arm * (1 + .25 * a('rei')), spd: D.gk.spd * (1 + .2 * a('ste')), base: .035 * a('ste') + .02 * a('rei'), pen: .07 * a('ruh') } }); }
  stat(p, k, n = 1) { const s = p && p.card.st; if (s) s[k] += n; }
  dir(t) { if (this.o.mode === 'train') return t === 0 ? 1 : -1; return (t === 0 ? 1 : -1) * ((Math.min(this.per, 3) % 2) ? 1 : -1); }
  E(k, v = 0) { this.ev.push([++this.evN, k, Math.round(v * 100) / 100]); if (this.ev.length > 8) this.ev.shift(); }
  say(title, text = '', tone = 'info', dur = 2.6) { this.msg = { id: ++this.msgN, title, text, tone, t: dur }; }
  D(t) { return t === 1 || !this.o.humans.some(h => h.t === 0) ? DIFF[this.o.humans.some(h => h.t === 1) ? this.o.own : this.o.diff] : DIFF[this.o.own]; }
  act(p, a, d) { p.act = a; p.aT = 0; p.aD = d; }
  field(t) { return this.P.filter(p => p.t === t && !p.out && !p.goalie); }
  gk(t) { const p = this.P[t * 6]; return p.goalie && !p.out ? p : null; }
  isLive() { return this.st === 'play' || this.st === 'train' || (this.st === 'pen' && this.pen.live); }
  syncHum() { for (const p of this.P) p.hum = -1; for (const h of this.H) if (h.pi >= 0) this.P[h.pi].hum = h.id; }
  humOf(p) { return this.H.find(h => h.pi === p.id); }
  nearest(list, x, y) { let b = null, bd = 1e9; for (const p of list) { const d = hyp(p.x - x, p.y - y); if (d < bd) { bd = d; b = p; } } return [b, bd]; }
  addHuman(id, t) { if (this.H.some(h => h.id === id)) return; this.H.push({ id, t, pi: -1, in: { mx: 0, my: 0, sp: false, h: 0 }, fo: null }); this.assign(this.H[this.H.length - 1]); if (!this.o.humans.some(h => h.id === id)) this.o.humans.push({ id, t }); }
  dropHuman(id) { this.H = this.H.filter(h => h.id !== id); this.o.humans = this.o.humans.filter(h => h.id !== id); this.syncHum(); }
  assign(h, p) { // Mensch h übernimmt Spieler p (oder den nächsten am Ball)
    if (h.lock) { const q = this.P[h.t * 6 + h.lock]; h.pi = q.out ? -1 : q.id; return this.syncHum(); }
    if (!p) { const free = this.field(h.t).filter(q => (q.hum < 0 || q.hum === h.id) && !q.sub); p = this.nearest(free, this.b.x, this.b.y)[0]; }
    if (!p || (p.hum >= 0 && p.hum !== h.id)) return;
    const o = h.pi >= 0 ? this.P[h.pi] : null; if (o && o !== p) { o.wind = null; o.oneT = null; if (o.act === A.WIND) o.act = 0; }
    h.pi = p.id; this.syncHum();
  }
  humTo(p) { // Ballbesitzer wird automatisch gesteuert
    if (p.goalie || p.hum >= 0 || this.o.mode === 'train' && this.o.drill !== 'free') return; let best = null, bd = 1e9;
    for (const h of this.H) if (h.t === p.t && !h.lock) { const q = h.pi >= 0 ? this.P[h.pi] : null, d = q ? hyp(q.x - p.x, q.y - p.y) : 0; if (d < bd && !(q && this.b.own === q)) { bd = d; best = h; } }
    if (best) this.assign(best, p);
  }
  blade(p, f = .74, s = .3) { const c = Math.cos(p.dir), n = Math.sin(p.dir), r = s * p.hand; return [p.x + c * f - n * r, p.y + n * f + c * r]; }

  /* ---------- Eingaben ---------- */
  input(hid, i) { const h = this.H.find(h => h.id === hid); if (h) Object.assign(h.in, i); }
  press(hid, k, v = {}) {
    const h = this.H.find(h => h.id === hid); if (!h) return; if (k === 'skip') { if (this.st === 'goal') h.gs = true; return; }
    if (this.st === 'bully') { if (h.lock && this.fo['p' + h.t].hum !== hid) return; if (h.fo === null && this.H.indexOf(h) >= 0) { h.fo = v.ms != null ? v.ms / 1000 : this.fo.on ? this.sT - this.fo.at : -1; if (!this.fo.on && v.ms == null) h.fo = -1; } return; }
    const b = this.b;
    if (this.st === 'set' && this.sp.t === h.t) { const p = this.sp.p; if (p.hum !== hid) { if (h.lock && k === 'pass' && h.pi >= 0) this.P[h.pi].call = this.T + 3; return; } if (k === 'shoot') this.setHit(p, 'shoot', v, h); else if (k === 'pass') this.setHit(p, 'pass', v, h); return; }
    if (this.st === 'pen' && this.pen.live && this.pen.p.t === h.t && (!h.lock || this.pen.p.hum === hid)) { const p = this.pen.p; if (b.own !== p || p.sw) return; if (k === 'shoot') { if (this.busy(p)) { p.buf = [hid, k, v]; return; } this.swing(p, v, h); } else if (k === 'trick') this.tryTrick(p, v, h); return; }
    if (this.st === 'pen') { if (this.pen.live && this.pen.p.t !== h.t && !h.lock && ['down', 'shoot', 'pass', 'trick'].includes(k)) this.dive(this.pen.g, h.in); return; }
    if (!this.isLive() || h.pi < 0) return;
    const p = this.P[h.pi]; if (p.out || p.stun > 0) return;
    const g = this.gk(h.t);
    if (g && b.own === g && !h.lock) { if (k === 'pass' || k === 'shoot') this.gkThrow(g, h.in); return; }
    if (b.own === p) {
      if (p.sw) return; if ((k === 'shoot' || k === 'pass') && this.busy(p)) { p.buf = [hid, k, v]; return; } // während des Tricks gedrückt: gleich danach ausführen
      if (k === 'shoot') { if (this.tooHigh(p, v.c)) { p.act = 0; return this.foul('high', p, null, { x: p.x, y: p.y }); } this.swing(p, v, h); }
      else if (k === 'pass') this.passBy(p, h.in, v.k);
      else if (k === 'trick') this.tryTrick(p, v, h);
      return;
    }
    if (k === 'shoot') {
      if (b.passTo === p) { p.oneT = { c: Math.max(.3, Math.min(v.c || .4, 1)), ay: v.ay, az: v.az, t: .9 }; return; }
      if (!b.own && b.z > .5 && b.hitT > .1 && hyp(b.x - p.x, b.y - p.y) < 1.15 && this.o.mode === 'match') { this.act(p, A.SHOT, .4); this.foul(b.z > 1 ? 'waist' : 'knee', p, null, { x: p.x, y: p.y, min: b.z > 1 ? 2 : 0 }); }
    }
    else if (k === 'down') { if (b.passTo !== p) this.tackle(p, true); }
    else if (k === 'pass' && h.lock) { p.call = this.T + 2.5; this.E('call'); }
    else if (k === 'pass') { const free = this.field(h.t).filter(q => q.hum < 0 && !q.sub), d = this.dir(h.t); let best = null, bs = 1e9; for (const q of free) { const s = hyp(q.x - b.x, q.y - b.y) + ((b.x - q.x) * d < 0 ? 1.5 : 0); if (s < bs) { bs = s; best = q; } } if (best) this.assign(h, best); }
    else if (k === 'trick' && b.passTo === p) p.pre = [hid, k, v, this.T + .7]; // Trick mit dem ersten Kontakt
    else if (k === 'trick') { if (p.cool <= 0 && p.act !== A.BLOCK) { this.act(p, A.BLOCK, .75); p.cool = .9; } }
  }
  pull(t, on) { if (this.st !== 'pen' && this.o.mode === 'match') this.teams[t].pull = on; }

  /* ---------- Aktionen ---------- */
  free(p, vx, vy, vz, type) {
    const b = this.b; b.own = null; b.vx = vx; b.vy = vy; b.vz = vz; b.last = p; b.type = type; b.hitT = 0; b.hid++; b.passTo = b.bank = b.via = b.thru = null; b.lob = b.soft = false; b.tried.clear(); b.saved = false; for (const q of this.P) q.run = null; b.no = null; b.rx = rnd(.65, 1.45) + (Math.random() < .13 ? 1.1 : 0) + this.screen(p) * .3; b.from = [b.x, b.y]; b.tip = false; b.ts = 0;
    if (this.st === 'play' || this.st === 'train') b.keep = p;
  }
  screen(p) { const g = this.gk(1 - p.t); if (!g) return 0; let n = 0; for (const q of this.P) if (q !== p && q !== g && !q.out && !q.hid) { const [d, t] = segDist(q.x, q.y, p.x, p.y, g.x, g.y); if (d < .45 && t > .1 && t < .97) n++; } return Math.min(n, 2); } // verdeckte Sicht
  tooHigh(p, c) { return c > 1 && this.o.diff > 1 && this.o.mode === 'match' && this.nearest(this.field(1 - p.t), p.x, p.y)[1] < 1.7; } // hoch ausholen ist nur ein Foul, wenn jemand in der Nähe steht (507.3)
  swing(p, v, h) { const c = clamp(v.c || .1, .05, 1.3); this.act(p, A.SHOT, .5); p.sw = { t: c < .35 ? .035 : .075, c, ay: v.ay, az: v.az, h }; } // der Ball geht erst weg, wenn die Kelle ihn trifft
  aimFor(p, c, v, inp) { // Zielhilfe und Schuss fragen beide hier nach
    const b = this.b, on = b.own === p || this.st === 'set', g = this.gk(1 - p.t), [, nd] = this.nearest(this.field(1 - p.t), p.x, p.y);
    const a = aimAt({ x: on ? b.x : p.x, y: on ? b.y : p.y, d: this.dir(p.t), c, ay: v.ay, az: v.az, mx: inp ? inp.mx : 0, my: inp ? inp.my : 0, g: g && !g.hid ? [g.x, g.y] : null, side: p.as, spd: hyp(p.vx, p.vy), nd, ss: this.sk(p, 'sch'), k: (this.o.mode === 'train' ? .7 : 1) * (p.tsh > this.T ? .72 : 1) }); if (a) p.as = Math.sign(a.y); return a;
  }
  shoot(p, c, ay, az, inp) {
    const b = this.b, d = this.dir(p.t), gx = d * R.GX, D = this.D(p.t), human = p.hum >= 0; b.z = Math.max(b.z, .05);
    const im = inp ? hyp(inp.mx, inp.my) : 0, togo = Math.atan2(-b.y, gx - b.x), dx = gx - b.x;
    const ss = this.sk(p, 'sch'), hA = human ? this.aimFor(p, c, { ay, az }, inp) : null, v = hA ? hA.v : (15 + clamp(c, 0, 1) * 17) * (1 + .1 * ss); let ty, tz, tx = gx; p.sw = null;
    if (human && !hA || dx * d < .25) { // Befreiungsschlag
      const a = im > .3 ? Math.atan2(inp.my, inp.mx) : p.dir, s = 12 + c * 12; this.act(p, A.SHOT, .45); this.free(p, Math.cos(a) * s, Math.sin(a) * s, c > .5 ? 2.2 : .6, 'clear'); this.E('shot', c); return;
    }
    const dist = hyp(dx, b.y), g = this.gk(1 - p.t);
    if (hA) { ty = hA.y; tz = hA.z; } else if (ay == null) { const gy = g ? g.y - segY(b.x, b.y, gx, g.x) : rnd(-1, 1); ty = (gy > 0 ? -1 : 1) * rnd(.38, .7); if (human && im > .4) { const la = inp.my; if (Math.abs(la) > .35) ty = Math.sign(la) * .58; } tz = pick([.12, .2, .55, .85, .95]) * (c < .25 ? .5 : 1); }
    else { ty = clamp(ay, -1, 1) * .74; tz = .06 + clamp(az, 0, 1) * 1.0; }
    const spd = hyp(p.vx, p.vy), [, nd] = this.nearest(this.field(1 - p.t), p.x, p.y);
    let e = .05 + dist * .017 + (spd > 5.5 ? .1 : 0) + (nd < 1.1 ? .12 : 0) + (c > .92 ? .08 : 0); e *= D.shot * (1 - .38 * ss); if (this.o.mode === 'train') e *= .7; const ts = p.tsh > this.T; if (ts) e *= .72; if (hA) e = hA.e;
    ty += gauss() * e; tz = Math.max(.04, tz + gauss() * e * .7);
    const ddx = tx - b.x, ddy = ty - b.y, L = hyp(ddx, ddy), tm = (Math.exp(DRAG * L) - 1) / (DRAG * v);
    const vz = clamp((tz - b.z + .5 * G * tm * tm) / tm, -2, 7.5);
    p.dir = Math.atan2(ddy, ddx); this.act(p, A.SHOT, .5); p.aT = .08; p.wind = null; p.as = 0; p.cool = .35;
    this.free(p, ddx / L * v, ddy / L * v, vz, 'shot'); this.E('shot', c); if (ts) this.trickShot(p);
    if (dist < 16) { this.teams[p.t].shots++; b.isShot = true; this.stat(p, 'sh'); }
    if (this.pen && this.st === 'pen') this.pen.shot = this.sT;
  }
  passTarget(p, inp) {
    const im = inp ? hyp(inp.mx, inp.my) : 0, a = im > .3 ? Math.atan2(inp.my, inp.mx) : p.dir; let best = null, bs = -1e9;
    for (const q of this.field(p.t)) if (q !== p && !q.sub) { const dx = q.x - p.x, dy = q.y - p.y, l = hyp(dx, dy); if (l < 1.2) continue; const da = Math.abs(angd(Math.atan2(dy, dx), a)); let s = -da * 1.5 - l * .035 - this.laneRisk(p, q) * .35; if (da > 1.3) s -= 2; if (q.call > this.T && p.hum < 0) s += 2; if (s > bs) { bs = s; best = q; } }
    return best;
  }
  laneRisk(p, q) { let r = 0; const l = hyp(q.x - p.x, q.y - p.y); for (const o of this.field(1 - p.t)) { const [d, t] = segDist(o.x, o.y, p.x, p.y, q.x, q.y); if (t < .08) continue; r = Math.max(r, clamp(1.25 - (d - t * l * .09) / .95, 0, 1)); } return r; }
  /* Pass-Ziel für Menschen: [Mitspieler, hinten herum]. Zeigt der Pfeil hinter das eigene Tor, geht der Ball auf die andere Seite */
  passPick(p, inp) { const im = inp ? hyp(inp.mx, inp.my) : 0, q = im > .3 ? this.behind(p, Math.atan2(inp.my, inp.mx)) : null; return q ? [q, true] : [this.passTarget(p, inp), false]; }
  /* Passarten: 0 normal, 1 Laufpass in den freien Raum, 2 hoher Pass über die Gegner */
  passBy(p, inp, k) {
    if (k === 1) { const r = this.thruPick(p, inp); if (r) { this.pass(p, r[0], true, false, { k: 1, z: r[1] }); return true; } }
    const [q, beh] = this.passPick(p, inp); if (!q) return false; this.pass(p, q, false, beh, k === 2 && hyp(q.x - p.x, q.y - p.y) > 3 ? { k: 2 } : null); return true;
  }
  /* Laufpass: Wer kann wohin starten? Der Pfeil zählt am meisten, dann freier Raum, Vorwärtsgang und ein sicherer Weg für den Ball */
  thruPick(p, inp) {
    const b = this.b, d = this.dir(p.t), im = inp ? hyp(inp.mx, inp.my) : 0, a = im > .3 ? Math.atan2(inp.my, inp.mx) : d > 0 ? 0 : Math.PI, opp = this.field(1 - p.t), g = this.gk(1 - p.t); let best = null, bs = -1e9;
    for (const q of this.field(p.t)) { if (q === p || q.sub || q.stun > .2) continue; const run = hyp(q.vx, q.vy), l0 = hyp(q.x - b.x, q.y - b.y); if (l0 < 1.4) continue; const base = im > .3 && Math.cos(a) * d < .2 ? a : d > 0 ? 0 : Math.PI;
      for (const o of [-.75, -.4, 0, .4, .75]) for (const L of [3, 4.4, 5.8, 7.2]) { const w = base + o, x = q.x + Math.cos(w) * L, y = q.y + Math.sin(w) * L; if (rink(x, y, .9) || d * x > R.GX - 1.2 && Math.abs(y) < 2.2 || boxHit(b.x, b.y, x, y, .25, 1) || boxHit(b.x, b.y, x, y, .25, -1)) continue; const l = hyp(x - b.x, y - b.y); if (l < 2.5 || l > 22) continue;
        const nd = this.nearest(opp, x, y)[1], da = Math.abs(angd(Math.atan2(y - b.y, x - b.x), a)), gd = g ? hyp(g.x - x, g.y - y) : 9; let s = -da * 1.7 + Math.min(nd - L * .4, 3) * .34 + d * (x - b.x) * .03 - this.laneRisk(p, { x, y }) * 1.9 - Math.abs(L - 4.6) * .05 - Math.max(0, 3 - gd) * .5 - l * .015; if (run > 1.5) s += .3 * Math.cos(angd(w, Math.atan2(q.vy, q.vx))); if (da > 1.2) s -= 2; if (s > bs) { bs = s; best = [q, [x, y]]; } } }
    return best;
  }
  behind(p, a) {
    const b = this.b, s = -this.dir(p.t), u = s * p.x, y = p.y; if (u < 11 || this.st === 'pen' || this.o.mode === 'train' && this.o.drill !== 'free') return null;
    const c = Math.cos(a) * s, n = Math.sin(a), e = Math.abs(y) < .9 ? (n > 0 ? -1 : 1) : Math.sign(y), k = -n * e; if (k < .1) return null; // e: eigene Seite, k: Anteil zur anderen Seite
    if (u + c / k * Math.abs(y) < 15.7 || u < 19 && c > 0 && e * y - k / c * (R.HX - u) > 2.6 || u < R.CX1 + .1 && c < .1) return null; // geht der Pfeil vor dem Tor vorbei oder in die eigene Ecke?
    let best = null, bs = -1e9; for (const q of this.field(p.t)) { if (q === p || q.sub) continue; const qu = s * q.x, l = hyp(q.x - b.x, q.y - b.y), da = Math.abs(angd(Math.atan2(q.y - b.y, q.x - b.x), a));
      if (da < .3 && l > 1.2 && l < 9 && qu > 13 && !boxHit(b.x, b.y, q.x, q.y, .25, s)) return null; // da steht jemand direkt im Pfeil: normaler Pass
      if (q.y * e > -.6 || qu < -2) continue; const [, nd] = this.nearest(this.field(1 - p.t), q.x, q.y), v = Math.min(nd, 4) * .22 - Math.abs(qu - 14.5) * .09 - Math.abs(Math.abs(q.y) - 4) * .05 + (q.call > this.T ? 1 : 0); if (v > bs) { bs = v; best = q; } }
    return best;
  }
  /* Punkt an der hinteren Bande, über den der Ball am Tor vorbei zum Mitspieler springt */
  bankAt(x0, y0, x1, y1) {
    const s = x0 < 0 ? -1 : 1, u0 = R.HX - s * x0, u1 = Math.max(.5, R.HX - s * x1), m = y0 + (y1 - y0) * u0 / (u0 + u1), X = s * (R.HX - R.BR);
    for (let i = 0; i < 25; i++) { const y = m + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .3; if (Math.abs(y) < 6.8 && !boxHit(x0, y0, X, y, .22, s) && !boxHit(X, y, x1, y1, .22, s)) return [X, y]; } return null;
  }
  pass(p, q, flat, beh, art = null) { // art: { k: 1, z: [x, y] } Laufpass, { k: 2 } hoher Pass
    if (art && this.passX(p, q, art)) return;
    const b = this.b, D = this.D(p.t), sk = this.sk(p, 'pas'), h = this.humOf(p), own = -this.dir(p.t); let l0 = hyp(q.x - b.x, q.y - b.y), v = clamp(7.5 + l0 * .72, 8.5, 18) * (1 + .06 * sk), tm = l0 / (v * .9), wx = q.vx * .8, wy = q.vy * .8;
    if (h && !h.lock && q.hum < 0 && this.o.mode === 'match') { const m = hyp(h.in.mx, h.in.my), k = 4.4 / Math.max(1, m); if (m > .25) { wx = h.in.mx * k; wy = h.in.my * k; } } // gleich steuert der Mensch den Empfänger: er läuft dorthin, wohin der Joystick zeigt
    let tx = q.x + wx * tm, ty = q.y + wy * tm; const o = rink(tx, ty, .7); if (o) { tx += o.nx * o.d; ty += o.ny * o.d; }
    let bank = null, via = null; const u = own * b.x, e = Math.sign(b.y) || 1, hit = boxHit(b.x, b.y, q.x, q.y, .2, own); if (!beh && u > 12.5 && own * q.x > 9 && this.st !== 'pen') { const uc = own * (b.x + (q.x - b.x) * clamp(-b.y / (q.y - b.y || 1e-6), 0, 1)); beh = hit || p.hum < 0 && b.y * q.y < 0 && uc > 13.2 && uc < R.CX1; } // die KI spielt nicht quer vor dem eigenen Tor
    if (beh && !(own * q.x > R.CX1 + .3 && u > R.CX1 + .3)) { bank = this.bankAt(b.x, b.y, q.x, q.y); if (!bank) via = [[own * 18, e * 1.45], [own * 18, -e * 1.45]].filter((w, i) => i || u < 17.6); const w = bank || around(b.x, b.y, ...via[0]) || via[0]; l0 = hyp(w[0] - b.x, w[1] - b.y) + hyp(q.x - w[0], q.y - w[1]); v = clamp(8 + l0 * .55, 10, 16.5) * (1 + .06 * sk); [tx, ty] = w; flat = true; } else { const w = around(b.x, b.y, tx, ty); if (w) { [tx, ty] = w; v = Math.min(v, 12); flat = true; } }
    const a = Math.atan2(ty - b.y, tx - b.x) + gauss() * (p.hum >= 0 ? (p.card.s ? .03 : .018) : D.pass * .7) * (1 - .55 * sk) * (bank || via ? .3 : 1), l = hyp(tx - b.x, ty - b.y);
    let vz = 0; if (!flat && l > 4.5 && this.laneRisk(p, q) > .6 && Math.random() < .55) vz = clamp(.5 * G * (l * .55 / v), .8, 3.4);
    p.dir = a; this.act(p, A.PASS, .35); p.wind = null; p.cool = .25; this.free(p, Math.cos(a) * v, Math.sin(a) * v, vz, 'pass'); b.passTo = q; b.bank = bank; b.via = via; this.E('pass', v / 18);
    if (q.hum < 0 && this.o.drill !== 'pass') this.humTo(q);
  }
  passX(p, q, o) {
    const b = this.b, sk = this.sk(p, 'pas'), D = this.D(p.t), err = gauss() * (p.hum >= 0 ? (p.card.s ? .035 : .022) : D.pass * .8) * (1 - .55 * sk); let v, vz = 0, a;
    if (o.k === 1) { const [x, y] = o.z, l = hyp(x - b.x, y - b.y), tr = hyp(x - q.x, y - q.y) / 6.7 + .1; v = clamp(l / tr * 1.2, 11, 19) * (1 + .04 * sk); a = Math.atan2(y - b.y, x - b.x) + err; }
    else { const l0 = hyp(q.x - b.x, q.y - b.y), t = clamp(.6 + l0 * .055, .78, 1.5), x = q.x + q.vx * t * .8, y = q.y + q.vy * t * .8; if (boxHit(b.x, b.y, x, y, .1, 1) || boxHit(b.x, b.y, x, y, .1, -1)) return false; v = clamp(hyp(x - b.x, y - b.y) / t, 3.5, 15); vz = .5 * G * t; a = Math.atan2(y - b.y, x - b.x) + err; }
    p.dir = a; this.act(p, A.PASS, .4); p.wind = null; p.cool = .25; if (o.k === 2) b.z = Math.max(b.z, .12); this.free(p, Math.cos(a) * v, Math.sin(a) * v, vz, 'pass'); b.passTo = q; this.E('pass', o.k === 2 ? .75 : v / 18); if (o.k === 1) { b.thru = [o.z[0], o.z[1]]; q.run = { a: Math.atan2(o.z[1] - q.y, o.z[0] - q.x) }; } else b.lob = true;
    if (q.hum < 0 && this.o.drill !== 'pass') this.humTo(q); return true;
  }
  /* Der Ball läuft mit dem Empfänger mit: Er lenkt sanft nach, bleibt schneller als der Läufer und weicht dem Tor aus. Abfangen geht weiterhin */
  guide(h) {
    const b = this.b, q = b.passTo; if (!q || b.own || !this.isLive()) return; if (q.out || q.sub || b.hitT > 4.5) { b.passTo = b.bank = b.via = null; return; }
    if (b.lob) { // in der Luft: so nachlenken, dass der Ball genau vor dem Empfänger landet
      if (b.z <= R.BR + .002 && b.hitT > .12) { b.lob = false; b.vz = 0; } else { const t = Math.max(.05, (b.vz + Math.sqrt(b.vz * b.vz + 2 * G * Math.max(0, b.z - R.BR))) / G), f = hyp(q.vx, q.vy) > 1 ? .45 : .2; let tx = q.x + q.vx * t * .95 + Math.cos(q.dir) * f, ty = q.y + q.vy * t * .95 + Math.sin(q.dir) * f; const o = rink(tx, ty, .5); if (o) { tx += o.nx * o.d; ty += o.ny * o.d; } const wx = (tx - b.x) / t, wy = (ty - b.y) / t, wl = Math.max(1, hyp(wx, wy) / 16), ax = wx / wl - b.vx, ay = wy / wl - b.vy, al = hyp(ax, ay) || .01, k = Math.min(1, 17 * h / al); b.vx += ax * k; b.vy += ay * k; return; } }
    if (b.thru) { // Laufpass: erst in den Raum, dann zum Mitspieler
      const [x, y] = b.thru, dz = hyp(x - b.x, y - b.y), dq = hyp(x - q.x, y - q.y), nb = hyp(q.x - b.x, q.y - b.y), al = (x - b.x) * b.vx + (y - b.y) * b.vy; if (dz < .7 || al < 0 || nb < 1.5 || !q.run && q.hum >= 0) { b.thru = null; b.soft = true; } else { const s = hyp(b.vx, b.vy) || .01, c = Math.atan2(b.vy, b.vx), a = c + clamp(angd(Math.atan2(y - b.y, x - b.x), c), -5 * h, 5 * h), w = clamp(dz / Math.max(.12, dq / 6.9), 5.5, 18), v = s + clamp(w - s, -16 * h, 9 * h); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; return; } }
    if (b.bank) { if (b.hitT < 2) return; b.bank = null; } const s = hyp(b.vx, b.vy) || .01, dx0 = q.x - b.x, dy0 = q.y - b.y, d0 = hyp(dx0, dy0) || .01;
    const t = Math.min(1.4, d0 / Math.max(s * .92, 5)); let tx = q.x + q.vx * t * .9, ty = q.y + q.vy * t * .9, turn = 2.6 + 15 / Math.max(d0, .9), way = null; const o = rink(tx, ty, .45); if (o) { tx += o.nx * o.d; ty += o.ny * o.d; }
    if (b.via) { if (hyp(b.via[0][0] - b.x, b.via[0][1] - b.y) < .75) b.via.shift(); if (b.via.length) way = b.via[0]; else b.via = null; } if (Math.abs(b.x) > 11 || Math.abs(tx) > 13) way = around(b.x, b.y, ...(way || [tx, ty])) || way;
    if (way) { [tx, ty] = way; turn = 15; } const c = Math.atan2(b.vy, b.vx), da = angd(Math.atan2(ty - b.y, tx - b.x), c), a = c + clamp(da, -turn * h, turn * h);
    const run = (q.vx * dx0 + q.vy * dy0) / d0, wait = q.stun > .15 && d0 < 1.4, lo = b.soft ? clamp(run + 2.5, 3.5, 12) : clamp(run + 5.5, 7.5, 13.5), v = wait ? Math.max(.5, s - 30 * h) : s < lo ? Math.min(lo, s + 26 * h) : s; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v;
    if (b.z > .36 && (d0 < 2.4 || rink(b.x + b.vx * .1, b.y + b.vy * .1, .1))) b.vz = Math.min(b.vz, -1.6); // hohe Pässe kommen rechtzeitig herunter
  }
  tackle(p, human) {
    if (p.cool > 0 || p.stun > 0 || p.act === A.BLOCK) return; const b = this.b, o = b.own; p.cool = human ? .55 : .8; this.act(p, A.TACKLE, .32);
    const a = Math.atan2(b.y - p.y, b.x - p.x), db = hyp(b.x - p.x, b.y - p.y); if (db < 2.6) { p.dir = a; p.vx += Math.cos(a) * 1.6; p.vy += Math.sin(a) * 1.6; }
    this.E('swing');
    if (!o) { if (db < 1.35 && b.z < .5 && hyp(b.vx, b.vy) < 15 && b.no !== p) this.take(p); return; }
    if (o.t === p.t || db > 1.45) return;
    if (o.goalie) { if (human && hyp(o.x - p.x, o.y - p.y) < 1.2) this.foul('stick', p, o, { x: o.x, y: o.y }); return; }
    const D = this.D(p.t), rx = p.x - o.x, ry = p.y - o.y, rl = hyp(rx, ry) || 1, f = (rx * Math.cos(o.dir) + ry * Math.sin(o.dir)) / rl;
    const behind = f < -.3, run = hyp(p.vx, p.vy) > 5.6; let s = f > .35 ? .66 : behind ? .2 : .5; if (hyp(o.vx, o.vy) > 5.5) s += .08; if (human) s += .1; else s *= .72 + D.steal * .16; if (o.hum >= 0 && this.o.diff === 0) s *= .6; s *= (1 + .4 * this.sk(p, 'abw')) * (1 - .38 * this.sk(o, 'tec')); if (o.inv > 0) s = 0;
    if (Math.random() < s) { this.E('steal'); if (Math.random() < .55) { b.own = null; this.take(p); o.stun = .3; } else { const aa = a + Math.PI + rnd(-1.2, 1.2), v = rnd(3, 6); this.free(p, Math.cos(aa) * v, Math.sin(aa) * v, 0, 'loose'); b.no = null; b.hitT = 0; o.stun = .25; } this.teams[p.t].bw++; this.stat(p, 'st'); return; }
    let fc = f > .35 ? .07 : behind ? .45 : .14; if (o.inv > 0) fc *= .6; if (human) fc *= ([.35, .6, .8][this.o.diff] || .9); else fc *= D.foul; fc *= 1 - .4 * this.sk(p, 'abw'); if (this.o.mode === 'train') fc = 0;
    p.stun = Math.max(p.stun, .28 - .08 * this.sk(p, 'phy'));
    if (Math.random() < fc) { const heavy = behind && Math.random() < (run ? .5 : .15), kind = behind ? pick(['stick', 'stick', 'hook', 'push']) : pick(['stick', 'stick', 'hold']); o.stun = .2; this.foul(kind, p, o, { x: o.x, y: o.y, min: heavy ? (kind === 'hook' ? 4 : 2) : 0 }); }
  }
  take(p) {
    const b = this.b, was = b.last; if (this.delayed && this.delayed.t === p.t) { b.own = p; b.last = p; return this.callDelayed(); }
    if (this.adv && this.adv.t === p.t) { b.own = p; return this.callAdv(); }
    p.ast = null; if (was && was !== p && was.t === p.t && b.type === 'pass') { p.ast = { p: was, c: was.card, T: this.T }; this.stat(was, 'pk'); } else if (was && was.t !== p.t) { if (b.type === 'pass') { this.stat(was, 'pf'); this.stat(p, 'st'); } }
    b.own = p; b.passTo = b.bank = b.via = null; b.since = this.T; b.vx = b.vy = b.vz = 0; b.no = null; b.isShot = false;
    if (was && was.t !== p.t) { this.E('steal'); }
    b.last = p; p.ai.t = rnd(.12, .3); p.wind = null; this.humTo(p); if (p.act === A.BLOCK) p.act = 0; if (p.pre) { if (p.pre[3] > this.T) p.buf = p.pre.slice(0, 3); p.pre = null; }
    if (p.oneT && p.oneT.t > 0) { const o = p.oneT; p.oneT = null; const h = this.humOf(p); this.shoot(p, o.c, o.ay, o.az, h && h.in); } p.oneT = null;
  }

  /* ---------- Regeln ---------- */
  foul(kind, p, vic, o) {
    this.stat(p, 'f');
    const [n, tx] = FOUL[kind], g = 1 - p.t, b = this.b, min = o.min || 0, d = this.dir(g);
    if (this.o.mode === 'train') { this.say(n, tx, 'warn'); if (kind === 'high') { b.own = p; } return; }
    if (this.st !== 'play') return;
    // Penalty: klare Torchance durch Foul verhindert
    if (vic && b.own === vic || vic && kind !== 'area' && hyp(vic.x - b.x, vic.y - b.y) < 1.3) {
      const dist = hyp(d * R.GX - vic.x, vic.y), ahead = this.field(p.t).filter(q => q !== p && (q.x - vic.x) * d > .3 && Math.abs(q.y - vic.y) < 4).length;
      if (dist < 10 && dist > 1.5 && ahead === 0 && Math.abs(vic.y) < 6 && Math.random() < .75) { if (min) this.addPen(p, min); return this.stop('Penalty!', n + ' bei klarer Torchance.', 'pen', () => this.penStart(g, vic, false)); }
    }
    const spot = { x: o.x, y: o.y };
    if (b.own && b.own.t === g && !b.own.goalie) {
      if (min && !this.delayed) { this.delayed = { t: p.t, p, kind, min, spot, s: 0 }; this.ref.sig = 2; this.say('Angezeigte Strafe', n + ': Das Spiel läuft weiter, bis der Gegner den Ball hat.', 'warn', 3); return; }
      const [, nd] = this.nearest(this.field(p.t).filter(q => q !== p), b.own.x, b.own.y);
      if (!min && !this.adv && !this.delayed && d * b.own.x > 0 && nd > 2) { this.adv = { t: p.t, kind, spot, s: 1.6 }; this.ref.sig = 1; this.say('Vorteil', n + ', aber das Team am Ball darf weiterspielen.', 'info', 1.8); return; }
    }
    this.callFoul(p.t, kind, spot, min, p);
  }
  callFoul(t, kind, spot, min, p) {
    const [n, tx] = FOUL[kind], g = 1 - t; this.adv = null; this.delayed = null; if (min) this.addPen(p, min);
    this.stop((min ? (min === 4 ? '2+2 Minuten: ' : '2 Minuten: ') : 'Freischlag: ') + n, tx, min ? 'pen' : 'warn', () => this.setPiece('free', g, spot.x, spot.y));
  }
  callAdv() { const a = this.adv; this.callFoul(a.t, a.kind, a.spot, 0); }
  callDelayed() { const a = this.delayed; this.callFoul(a.t, a.kind, a.spot, a.min, a.p); }
  stop(title, text, tone, next, dur = 1.7) {
    this.st = 'dead'; this.sT = 0; this.next = next; this.deadD = dur; this.E('whistle'); this.say(title, text, tone, dur + 1.2); this.ref.sig = tone === 'pen' ? 2 : 1; this.adv = null; this.pas = { t: -1, s: 0, w: false };
    for (const p of this.P) { p.wind = null; p.oneT = null; if (p.act === A.WIND || p.act === A.HOLD) p.act = 0; } const b = this.b; if (b.own) { const o = b.own; b.own = null; b.vx = o.vx * .4; b.vy = o.vy * .4; } b.passTo = null;
  }
  addPen(p, min) {
    if (p.k === 0) { // sechster Feldspieler: Strafe auf einen normalen Platz legen, damit der Torhüter zurückkehren kann
      const q = this.field(p.t).find(q => q !== p && q.k && !q.card.keep); if (q) { for (const k of ['card', 'x', 'y', 'vx', 'vy', 'dir']) { const v = p[k]; p[k] = q[k]; q[k] = v; } p = q; } }
    const T = this.teams[p.t], act = T.pens.filter(e => !e.wait).length; if (p.card.keep && act >= 2) return; T.pim += min; const e = { k: p.k, card: p.card, left: min * 60, dbl: min === 4, wait: act >= 2 }; T.pens.push(e);
    if (e.wait) { p.card = this.spare(p.t, clamp(p.k - 1, 0, 4)); return; }
    p.out = true; p.sub = false; p.vx = p.vy = 0; this.sitPen(p); const h = this.humOf(p); if (h) { h.pi = -1; this.assign(h); }
  }
  sitPen(p) { const own = -this.dir(p.t); p.x = own * (1.7 + (p.k % 2) * .8); p.y = 10.75; p.dir = -Math.PI / 2; p.act = A.SIT; p.aT = 0; p.aD = 1; }
  endPen(t, e) {
    const T = this.teams[t]; T.pens.splice(T.pens.indexOf(e), 1); const w = T.pens.find(x => x.wait), p = this.P[t * 6 + e.k];
    if (w && !e.card.keep) { w.wait = false; w.k = e.k; return; }
    if (w) { const q = this.field(t).find(x => x.k && !x.card.keep); if (q) { w.wait = false; w.k = q.k; q.out = true; q.sub = false; q.vx = q.vy = 0; this.sitPen(q); } }
    p.out = false; p.act = 0; p.card = e.card; p.y = 9.4; this.say('Wieder komplett', '#' + e.card.num + ' ' + e.card.name + ' ist zurück auf dem Feld.', 'info', 2); for (const h of this.H) if (h.t === t && h.pi < 0) this.assign(h);
  }
  spotFix(x, y) { // Ausführungsort: nie hinter der Torlinie, 1,5 m Bande, 3,5 m Schutzraum
    x = clamp(x, -R.GX, R.GX); y = clamp(y, -8.5, 8.5); const s = x < 0 ? -1 : 1, lx = Math.abs(x), nx = clamp(lx, R.KX0, R.GX), ny = clamp(y, -R.KY, R.KY); let dx = lx - nx, dy = y - ny, l = hyp(dx, dy);
    if (l < 3.5) { if (l < .05) { dx = -1; dy = 0; l = 1; } x = s * clamp(nx + dx / l * 3.5, 0, R.GX); y = clamp(ny + dy / l * 3.5, -8.5, 8.5); } return [x, y];
  }
  goalScored(t, y, z) { // Tor für Team t
    const T = this.teams[t], b = this.b; let p = b.last; if (p && p.t !== t) p = null; T.sc++;
    const D = this.teams[1 - t], act = e => e.filter(x => !x.wait).length; let note = '';
    if (this.delayed && this.delayed.t === 1 - t && this.delayed.min === 2) { note = 'Die angezeigte Strafe entfällt.'; this.delayed = null; }
    else if (act(D.pens) > act(T.pens)) { const e = D.pens.find(x => !x.wait); if (e.dbl && e.left > 120) e.left = 120; else this.endPen(1 - t, e); note = 'Die Strafe ist damit beendet.'; }
    if (p) p.card.goals++; let by = p ? '#' + p.card.num + ' ' + p.card.name : 'Eigentor'; if (p) { this.stat(p, 'g'); if (p.ast && this.T - p.ast.T < 7 && p.ast.c !== p.card && this.st !== 'pen') { if (p.ast.c.st) p.ast.c.st.a++; note = 'Vorlage: ' + p.ast.c.name + (note ? '. ' + note : ''); } } T.goals.push([this.per, Math.floor(this.clock / 60) + 1, by]);
    this.st = 'goal'; this.sT = 0; this.gT = t; this.E('goal', t); this.say('Tor!', by + (note ? '. ' + note : ''), 'goal', 3.6); this.adv = null; this.ref.sig = 3;
    for (const q of this.P) { q.wind = null; q.oneT = null; if (!q.out) this.act(q, q.t === t ? A.JOY : A.SAD, 3.4); }
    const as = p && p.ast && this.T - p.ast.T < 7 && p.ast.c !== p.card ? p.ast.c : null; this.gi = { t, og: p ? 0 : 1, nm: p ? p.card.full || p.card.name : '', no: p ? p.card.num : 0, n: p ? p.card.goals : 0, as: as ? as.full || as.name : '' }; for (const h of this.H) h.gs = false; this.celebrate(t, p);
  }
  /* ---------- Torjubel ---------- */
  celebrate(t, p) { // Der Schütze läuft Richtung Ecke, das Team hinterher. Bei Eigentoren jubelt, wer am nächsten steht
    const s = this.scorer = p || this.nearest(this.field(t), this.b.x, this.b.y)[0]; this.cel = null; if (!s || s.out) return; const sx = Math.sign(s.x) || 1, sy = Math.abs(s.y) < 1 ? (Math.random() < .5 ? -1 : 1) : Math.sign(s.y);
    const x = sx * clamp(Math.abs(s.x) - 5, 3, 11.5), y = sy * clamp(Math.abs(s.y) + 3, 4, 5.4); this.cel = { x, y, sx, sy, k: pick([A.KNEE, A.FLY, A.FIST, A.GUIT, A.FLIP]), ph: 0, t: 0, a: s.dir, v: 0 };
  }
  cele(p, dt) {
    const c = this.cel, dx = c.x - p.x, dy = c.y - p.y, l = hyp(dx, dy);
    if (p === this.scorer) { c.t += dt; if (c.ph === 1 && l > .6) c.a += clamp(angd(Math.atan2(dy, dx), c.a), -7 * dt, 7 * dt); let v = 0;
      if (c.ph === 0) { if (c.t > .5) { c.ph = 1; c.t = 0; this.act(p, c.k === A.FLY ? A.FLY : A.RUN, 9); } }
      else if (c.ph === 1) { v = 1.15; if (l < (c.k === A.KNEE ? 3 : 1) || c.t > 1.7) { c.ph = 2; c.t = 0; c.v = c.k === A.KNEE ? 1.25 : .9; this.act(p, c.k === A.FLY ? A.FIST : c.k, { [A.KNEE]: 5, [A.GUIT]: 3.4, [A.FLIP]: 1.1 }[c.k] || 3.1); } }
      else { c.v = Math.max(0, c.v - dt * (c.k === A.KNEE ? 1.25 : 4)); v = c.v; if (!p.act) this.act(p, c.k === A.KNEE ? A.KNEE : c.k === A.GUIT ? A.GUIT : A.FIST, c.k === A.KNEE ? 5 : c.k === A.GUIT ? 3.4 : 3.1); }
      p.mx = Math.cos(c.a) * v; p.my = Math.sin(c.a) * v; p.sp = false; return; }
    if (p.t === this.gT) { if (this.sT < .45) return; const w = c.a + Math.PI + (p.k - 2.6) * .52, r = p.k % 2 ? 1.75 : 1.3, x = (c.ph === 2 ? this.scorer.x : c.x) + Math.cos(w) * r, y = (c.ph === 2 ? this.scorer.y : c.y) + Math.sin(w) * r, d = hyp(x - p.x, y - p.y); this.go(p, x, y, d > 2, 1); const k = d > 1 ? A.RUN : A.JOY; if (p.act !== k) this.act(p, k, k === A.JOY ? 3.4 : 9); return; }
    if (this.sT > .4) { const near = hyp(p.x - c.x, p.y - c.y) < 5, w = Math.atan2(p.y - c.y, p.x - c.x); near ? this.go(p, p.x + Math.cos(w) * 3 - c.sx, p.y + Math.sin(w) * 3 - c.sy * 2, false, 2) : this.go(p, p.x - c.sx * 3, p.y - c.sy * 2, false, 9); } p.act = A.SAD; p.aT = 0; p.aD = 9;
  }
  goalEnd() { this.inNet = false; this.cel = null; if (this.ot || this.per > 3) this.finish(); else if (this.clock >= 1200) this.periodEnd(); else this.bully(0, 0, true); }
  out() { const b = this.b, t = b.last ? 1 - b.last.t : 0, x = b.x, y = b.y;
    if (Math.abs(x) > R.GX) { const s = Math.sign(x), yy = y < 0 ? -8.5 : 8.5; this.stop('Einschlag', 'Hinter der Torlinie im Aus: Ausführung am Bullypunkt.', 'warn', () => this.setPiece('in', t, s * R.GX, yy)); }
    else this.stop('Einschlag', 'Der Ball war über der Bande. 1,5 m Abstand zur Bande.', 'warn', () => this.setPiece('in', t, x, clamp(y, -8.5, 8.5)), 1.4); this.E('out'); }

  /* ---------- Standardsituationen ---------- */
  lineChange() { for (const T of this.teams) { const t = this.teams.indexOf(T), on = this.P.filter(p => p.t === t && p.k && !p.out), avg = on.reduce((s, p) => s + p.card.stam, 0) / (on.length || 1); if (avg < .62) { T.line = (T.line + 1) % T.lines.length; for (const p of on) { const c = T.lines[T.line][p.k - 1]; if (!p.card.keep && !c.keep && !T.pens.some(e => e.card === c) && !this.P.some(q => q !== p && q.card === c)) p.card = c; } } for (const p of on) if (p.card.keep) p.card.stam = Math.min(1, p.card.stam + .22); } }
  clean(l, x, y, r = 3.15) { for (const p of l) { for (let i = 0; i < 3; i++) { p.tx = clamp(p.tx, -18.9, 18.9); p.ty = clamp(p.ty, -9.2, 9.2); const o = rink(p.tx, p.ty, .6); if (o) { p.tx += o.nx * o.d; p.ty += o.ny * o.d; } let dx = p.tx - x, dy = p.ty - y, L = hyp(dx, dy); if (L < r) { if (i) { dx += -x * .4; dy += -y * .6; } if (hyp(dx, dy) < .1) dx = 1; L = hyp(dx, dy); p.tx = x + dx / L * r; p.ty = y + dy / L * r; } if (Math.abs(p.tx) > R.KX0 - .35 && Math.abs(p.tx) < 17.4 && Math.abs(p.ty) < 1.6) p.tx = Math.sign(p.tx) * (R.KX0 - .5); } } }
  gkHome(p) { const s = -this.dir(p.t); p.tx = s * 15.4; p.ty = 0; }
  bully(x, y, center) {
    this.calm = false;
    this.st = 'setup'; this.sT = 0; this.after = 'bully'; this.b.own = null; this.b.passTo = null; this.fo = { x, y, on: false, at: 0, ai: [0, 0], center }; this.lineChange(); this.ref.sig = 0;
    for (let t = 0; t < 2; t++) {
      const d = this.dir(t), f = this.field(t); const tk = f.find(p => p.k === 3) || f[f.length - 1]; this.fo['p' + t] = tk;
      for (const p of f) { p.sub = false; let o;
        if (p === tk) { p.tx = x - d * .62; p.ty = y; continue; }
        if (Math.abs(x) < 1) o = { 0: [-7, 0], 1: [-5.2, -2.6], 2: [-5.2, 2.6], 4: [-1, -4], 5: [-1, 4] }[p.k].map(v => v * d);
        else { const s = Math.sign(x), a = d === s, sy = Math.sign(y); const q = (a ? { 0: [6, -2], 1: [8, 5], 2: [8.4, -1.5], 4: [12.6, 3.2], 5: [13, -3.4] } : { 0: [12, 0], 1: [14.3, 2.6], 2: [13.9, -2.6], 4: [11, 5.4], 5: [11, .3] })[p.k]; p.tx = s * q[0]; p.ty = sy * q[1]; continue; }
        p.tx = x + o[0]; p.ty = y + o[1]; }
      this.clean(f.filter(p => p !== tk), x, y); const g = this.gk(t); if (g) this.gkHome(g);
      for (const h of this.H) if (h.t === t && tk && !this.H.some(k => k !== h && k.pi === tk.id)) { this.assign(h, tk); break; }
    }
    this.b.vx = this.b.vy = this.b.vz = 0; this.b.x = x; this.b.y = y; this.b.z = R.BR;
  }
  setPiece(kind, t, x, y) {
    if (kind === 'free') [x, y] = this.spotFix(x, y); this.st = 'setup'; this.sT = 0; this.after = 'set'; this.ref.sig = 0; this.lineChange(); const b = this.b; b.own = null; b.x = x; b.y = y; b.z = R.BR; b.vx = b.vy = b.vz = 0; b.passTo = null;
    const d = this.dir(t), f = this.field(t), o = this.field(1 - t); const p = this.nearest(f, x, y)[0]; this.sp = { kind, t, x, y, p, auto: rnd(.7, 1.5) };
    const togo = Math.atan2(-y, d * R.GX - x); p.tx = x - Math.cos(togo) * .75; p.ty = y - Math.sin(togo) * .75; p.sub = false;
    for (const q of f) if (q !== p) { q.sub = false; const [u, v] = this.attPos(q, d * x, d * y); q.tx = d * u; q.ty = d * v; } this.clean(f.filter(q => q !== p), x, y, 2);
    const marks = f.filter(q => q !== p).sort((a, c) => d * c.tx - d * a.tx), L = o.slice(), close = hyp(d * R.GX - x, y) < 12;
    if (close) for (const s of [-.45, .45]) { const w = this.nearest(L, x, y)[0]; if (!w || L.length < 2) break; L.splice(L.indexOf(w), 1); w.tx = x + Math.cos(togo) * 3.15 - Math.sin(togo) * s; w.ty = y + Math.sin(togo) * 3.15 + Math.cos(togo) * s; w.sub = false; }
    for (const m of marks) { const w = this.nearest(L, m.tx, m.ty)[0]; if (!w) break; L.splice(L.indexOf(w), 1); w.sub = false; w.tx = m.tx + (d * R.GX - m.tx) * .2; w.ty = m.ty * .82; }
    for (const w of L) { w.tx = d * 11; w.ty = 0; } this.clean(o, x, y);
    for (let i = 0; i < 2; i++) { const g = this.gk(i); if (g) this.gkHome(g); }
    const h = this.H.filter(h => h.t === t).sort((a, c) => (this.P[a.pi] ? hyp(this.P[a.pi].x - x, this.P[a.pi].y - y) : 0) - (this.P[c.pi] ? hyp(this.P[c.pi].x - x, this.P[c.pi].y - y) : 0))[0]; if (h && p.hum < 0) this.assign(h, p);
  }
  setHit(p, k, v, h) {
    const kind = this.sp.kind; this.st = 'play'; this.sT = 0; this.ref.sig = 0; this.b.own = p; this.b.since = this.T;
    if (k === 'shoot') this.shoot(p, Math.min(v.c || .4, 1.3), v.ay, v.az, h && h.in); else if (v.k && this.passBy(p, h && h.in, v.k)) return; else { const [q0, beh] = this.passPick(p, h && h.in), q = q0 || this.nearest(this.field(p.t).filter(q => q !== p), p.x, p.y)[0]; if (q) this.pass(p, q, true, beh); else this.shoot(p, .5); }
    this.b.no = p; // darf erst wieder spielen, wenn jemand anders dran war
  }
  penStart(t, p, so) {
    const T = this.teams, d = this.dir(t); for (let i = 0; i < 2; i++) { T[i].pull = false; const g = this.P[i * 6]; if (!g.goalie) { g.goalie = true; g.card = T[i].gkCard; g.out = false; } }
    const lk = !so && this.H.find(h => h.t === t && h.lock && h.pi >= 0); if (lk) p = this.P[lk.pi];
    if (!p || p.out || p.goalie) p = this.field(t)[0]; this.st = 'pen'; this.sT = 0; this.b.own = null; this.b.passTo = null; const g = this.gk(1 - t); if (g) { g.dvT = undefined; g.dv = 0; } this.pen = { t, p, g, live: false, res: null, so, shot: 0, back: 0, startAt: 0, plan: { y: rnd(-1, 1) < 0 ? -1 : 1, dist: rnd(3.2, 6.2), wob: rnd(.5, 1.6) } };
    for (const q of this.P) if (!q.out) { q.act = 0; q.sub = false; const own = -this.dir(q.t); q.tx = own * (6 + q.k * 1.3); q.ty = -9.1; } p.tx = d * PEN_X - d * .8; p.ty = 0; if (g) { g.tx = d * 16; g.ty = 0; }
    const b = this.b; b.x = d * PEN_X; b.y = 0; b.z = R.BR; b.vx = b.vy = b.vz = 0; const h = this.H.find(h => h.t === t); if (h) this.assign(h, p); this.say(so ? 'Penaltyschießen' : 'Penalty', '#' + p.card.num + ' ' + p.card.name + ' läuft an.', 'pen', 2.6);
  }
  penEnd(ok) { const q = this.pen; if (q.res !== null) return; q.res = ok; q.live = false; q.endAt = this.sT; if (this.o.mode === 'train') this.E(ok ? 'goal' : 'whistle', 0); else if (!ok) this.E('whistle');
    if (ok) { this.act(q.p, A.JOY, 1.8); q.p.card.goals++; } if (!q.so && this.o.mode === 'match' && ok) { this.b.last = q.p; q.live = false; return this.goalScored(q.t); }
    this.say(ok ? 'Tor!' : 'Kein Tor', ok ? '#' + q.p.card.num + ' ' + q.p.card.name + ' trifft.' : (q.why || 'Der Torhüter bleibt Sieger.'), ok ? 'goal' : 'info', 2); if (ok && this.o.mode === 'match') this.E('goal', q.t); }
  soNext() {
    const s = this.so, a = s.res[0], b = s.res[1], n0 = a.filter(Boolean).length, n1 = b.filter(Boolean).length; let win = -1;
    const N = this.o.so || 5; if (a.length <= N && b.length <= N) { const l0 = N - a.length, l1 = N - b.length; if (n0 > n1 + l1) win = 0; if (n1 > n0 + l0) win = 1; } if (a.length >= N && a.length === b.length && n0 !== n1) win = n0 > n1 ? 0 : 1;
    if (win >= 0) { this.teams[win].sc++; s.win = win; return this.finish(); }
    const t = a.length === b.length ? s.first : (a.length < b.length ? 0 : 1), pool = this.field(t).sort((a, b) => (b.card.keep ? 1 : 0) - (a.card.keep ? 1 : 0)); this.penStart(t, pool[s.res[t].length % pool.length], true);
  }
  finish() { this.st = 'over'; this.sT = 0; this.E('horn'); const [a, b] = this.teams; this.win = a.sc > b.sc ? 0 : 1; for (const p of this.P) if (!p.out) this.act(p, p.t === this.win ? A.JOY : A.SAD, 6); }
  periodEnd() {
    this.E('horn'); this.delayed = null; this.adv = null; const [a, b] = this.teams;
    if (this.per < 3) { this.st = 'break'; this.sT = 0; this.say('Drittelende', '', 'info', 2); }
    else if (a.sc !== b.sc) this.finish();
    else if (!this.ot && this.o.mode === 'match') { this.st = 'break'; this.sT = 0; this.say('Unentschieden', 'Es geht in die Verlängerung.', 'info', 2.5); }
    else { this.so = { res: [[], []], first: Math.random() < .5 ? 0 : 1, win: -1 }; for (const T of this.teams) { for (const e of T.pens.slice()) { e.wait = false; this.endPen(this.teams.indexOf(T), e); } } this.soNext(); }
  }
  cont() { // weiter nach der Pause
    if (this.st !== 'break') return; this.per++; if (this.per > 3) this.ot = true; this.clock = 0; for (const T of this.teams) { T.pull = false; for (const L of T.lines) for (const c of L) c.stam = 1; }
    for (let t = 0; t < 2; t++) { const g = this.P[t * 6]; if (!g.goalie) { g.goalie = true; g.card = this.teams[t].gkCard; } } for (const p of this.P) if (p.out && !p.hid) this.sitPen(p);
    this.bully(0, 0, true); for (const p of this.P) if (!p.out && !p.hid) { const s = -this.dir(p.t), k = p.goalie ? .9 : 4.6; p.x = p.tx + s * k; p.y = p.ty * (p.goalie ? 1 : 1.12); const o = rink(p.x, p.y, .5); if (o) { p.x += o.nx * o.d; p.y += o.ny * o.d; } p.vx = p.vy = 0; p.dir = s > 0 ? Math.PI : 0; p.act = 0; } this.calm = true; // die Teams stehen schon auf der neuen Seite, der Wechsel passiert in der Pause
    this.say(this.ot ? 'Verlängerung' : this.per + '. Drittel', this.ot ? 'Das nächste Tor entscheidet.' : 'Die Teams haben die Seiten gewechselt.', 'info', 2.6);
  }

  /* ---------- KI ---------- */
  attPos(p, bu, bv) {
    let u, v; const k = p.k;
    if (bu > 4) { if (k === 1) { u = 6.4; v = clamp(bv * .3 - 3.8, -7.5, 0); } else if (k === 2) { u = 6.4; v = clamp(bv * .3 + 3.8, 0, 7.5); } else if (k === 3) { u = 11.4; v = bv > 0 ? -1.7 : 1.7; } else if (k === 4) { u = 13; v = -6.2; } else if (k === 5) { u = 13; v = 6.2; } else { u = 9; v = 0; } }
    else { if (k === 1) { u = bu - 4.2; v = -4.2; } else if (k === 2) { u = bu - 4.2; v = 4.2; } else if (k === 3) { u = bu + 4.5; v = bv * .3; } else if (k === 4) { u = bu + 7; v = -6.8; } else if (k === 5) { u = bu + 7; v = 6.8; } else { u = bu + 2; v = -bv * .4; } }
    return [clamp(u, -13.5, 14.2) + p.wo[0], clamp(v, -8.6, 8.6) + p.wo[1]];
  }
  go(p, x, y, sp = false, arr = .8) { const w = p.goalie ? null : detour(p.x, p.y, x, y); if (w) { [x, y] = w; arr = .3; } const dx = x - p.x, dy = y - p.y, l = hyp(dx, dy); if (l < .12) { p.mx = p.my = 0; p.sp = false; return; } const m = Math.min(1, l / arr); p.mx = dx / l * m; p.my = dy / l * m; p.sp = sp && l > 2 && p.card.stam > .15; }
  intercept(p) { const b = this.b; let x = b.x, y = b.y, vx = b.vx, vy = b.vy; for (let t = 0; t < 2.2; t += .08) { if (hyp(x - p.x, y - p.y) < 5.6 * t + .7) return [x, y, t]; const s = hyp(vx, vy); if (s > .05) { const n = Math.max(0, s - (ROLL + DRAG * s * s) * .08) / s; vx *= n; vy *= n; } x += vx * .08; y += vy * .08; const o = rink(x, y, .1); if (o) { x += o.nx * o.d; y += o.ny * o.d; const vn = vx * o.nx + vy * o.ny; if (vn < 0) { vx -= 1.55 * vn * o.nx; vy -= 1.55 * vn * o.ny; } } } return [x, y, 2.5]; }
  think(dt) {
    const b = this.b, own = b.own, ballT = own ? own.t : b.passTo ? b.passTo.t : -1;
    for (const p of this.P) { p.wo[2] -= dt; if (p.wo[2] <= 0) p.wo = [rnd(-1.4, 1.4), rnd(-1.3, 1.3), rnd(1.2, 2.8)]; }
    if (this.st === 'pen') return this.thinkPen(dt);
    /* Wer mit dem Ball kaum vom Fleck kommt, wird gestellt: own.idl zählt die Zeit seit dem letzten echten Ortswechsel */
    if (own && !own.goalie && this.st === 'play') { if (own.anS !== b.since) { own.anS = b.since; own.an = [own.x, own.y]; own.idl = 0; } else if (hyp(own.x - own.an[0], own.y - own.an[1]) > 1.9) { own.an = [own.x, own.y]; own.idl = Math.max(0, own.idl - 1.2); } else own.idl += dt; }
    for (let t = 0; t < 2; t++) {
      const d = this.dir(t), all = this.field(t), F = all.filter(p => !p.sub), bu = d * b.x, bv = d * b.y, D = this.D(t), T = this.teams[t]; let chaser = null;
      this.thinkPull(t, d, bu, ballT);
      if (ballT !== t) { let bt = 1e9; for (const p of F) { if (p.stun > .1) continue; let s; if (!own) { const i = p === b.no ? [0, 0, 9] : this.intercept(p); s = i[2]; p.ai.ix = i[0]; p.ai.iy = i[1]; } else { s = hyp(p.x - own.x, p.y - own.y) + ((own.x - p.x) * d < -.3 ? 2.2 : 0); } if (p.hum >= 0 && own) s += 1.2; if (s < bt) { bt = s; chaser = p; } } }
      if (own && own.goalie && own.t !== t) chaser = null;
      // Manndeckung verteilen
      const marks = new Map(); if (ballT === 1 - t) { const L = F.filter(p => p !== chaser && p.hum < 0), opp = this.field(1 - t).filter(o => o !== own).sort((a, c) => d * a.x - d * c.x); for (const o of opp) { const w = this.nearest(L, o.x - d * 1.5, o.y * .9)[0]; if (!w) break; L.splice(L.indexOf(w), 1); marks.set(w, o); } }
      let help = null; if (own && chaser && ballT === 1 - t && this.o.mode !== 'train' && own.idl > IDLE[this.o.diff][1]) { let hd = 9; for (const p of F) if (p !== chaser && p.hum < 0 && !(p.stun > .1)) { const q = hyp(p.x - own.x, p.y - own.y); if (q < hd) { hd = q; help = p; } } } // der Zweite hilft, wenn der Ballführende stehen bleibt
      for (const p of all) {
        if (p.sub) { this.go(p, -d * 9, -9.35, true); if (hyp(p.x + d * 9, p.y + 9.35) < 1) { p.sub = false; const n = (T.line + 1) % T.lines.length, L = T.lines[n][p.k - 1]; if (L && !L.keep && !p.card.keep && !this.P.some(q => q.card === L) && !T.pens.some(e => e.card === L)) { T.lines[n][p.k - 1] = p.card; T.lines[T.line][p.k - 1] = L; p.card = L; } else p.card.stam = Math.max(p.card.stam, .8); } continue; }
        if (p.hum >= 0) { const h = this.humOf(p), i = h.in, m = hyp(i.mx, i.my), s = m > 1 ? 1 / m : 1; p.mx = i.mx * s; p.my = i.my * s; p.sp = i.sp && p.card.stam > .03; if (i.h > 0 && (own === p || b.passTo === p)) { p.act = A.WIND; p.aD = 1; p.aT = Math.min(1, i.h); p.mx *= .6; p.my *= .6; p.sp = false; } else if (p.act === A.WIND) p.act = 0;
          if (p.run && !(i.h > 0)) { if (b.passTo !== p || own || m > .4 && Math.abs(angd(Math.atan2(i.my, i.mx), p.run.a)) > 1.9) p.run = null; else { this.runOn(p); continue; } } if (b.passTo === p && m < .25 && !b.bank && !b.via) { if (b.lob) { p.mx = p.my = 0; } else { const [ix, iy] = this.intercept(p); this.go(p, ix, iy); } } continue; }
        if (p.dum) { this.dummy(p); continue; }
        if (p.fix) { this.go(p, p.fix[0], p.fix[1]); if (own === p) { p.ai.t -= dt; if (p.ai.t <= 0) { const h = this.H[0]; if (h) this.pass(p, this.P[h.pi], true); } } continue; }
        if (own === p) { this.carrier(p, dt, d, D); continue; }
        if (b.passTo === p) { if (p.run) { this.runOn(p); continue; } if (b.lob) { p.mx *= .92; p.my *= .92; continue; } if (b.bank || b.via) { p.mx *= .8; p.my *= .8; p.sp = false; continue; } const [ix, iy] = this.intercept(p); this.go(p, ix, iy, true, .4); continue; }
        if (ballT === t) { // Angriff ohne Ball
          let [u, v] = this.attPos(p, bu, bv); if (own && hyp(d * u - own.x, d * v - own.y) < 2.6) v += v > bv ? 1.8 : -1.8; this.go(p, d * u, d * v, d * (d * u - p.x) > 4 && bu > -6);
          if (p.card.stam < .3 && this.o.mode === 'match' && bu > 5 && p.k && p.k < 3 && !p.card.keep && !all.some(q => q.sub)) p.sub = true; continue; }
        if (p === chaser || p === help) { this.press_(p, dt, d, D, own, p === help); continue; }
        if (!own && ballT < 0) { const [u, v] = this.attPos(p, Math.min(bu - 2, 5), bv); this.go(p, d * u, d * v, false); continue; }
        const o = marks.get(p); if (o) { const gx = -d * R.GX; let x = o.x + (gx - o.x) * .2 + (b.x - o.x) * .1, y = o.y + (0 - o.y) * .2 + (b.y - o.y) * .1; if (d * x > 5) x = d * 5; this.go(p, x, y, hyp(x - p.x, y - p.y) > 4.5);
          if (own && own.act === A.WIND && p.cool <= 0 && hyp(p.x - own.x, p.y - own.y) < 6 && segDist(p.x, p.y, own.x, own.y, gx, 0)[0] < 1 && Math.random() < dt * 2.2) { this.act(p, A.BLOCK, .7); p.cool = 1.4; } }
        else this.go(p, -d * 11.5, clamp(b.y * .4, -3, 3));
      }
      const g = this.gk(t); if (g) this.keeper(g, dt, d, this.H.some(h => h.t === t) ? DIFF[this.o.own] : D);
    }
  }
  runOn(p) { const b = this.b, z = b.thru || this.intercept(p); this.go(p, z[0], z[1], true, .4); p.sp = p.card.stam > .03; p.run.a = Math.atan2(z[1] - p.y, z[0] - p.x); if (hyp(z[0] - p.x, z[1] - p.y) < .9 && b.thru) { p.mx *= .5; p.my *= .5; } }
  spare(t, k) { // freie Karte von der Bank, die weder auf dem Feld noch auf der Strafbank ist
    const T = this.teams[t], ok = c => c && !c.keep && !this.P.some(q => q.card === c) && !T.pens.some(e => e.card === c), all = T.lines.filter((_, i) => i !== T.line).flat(); return ok(all[k]) ? all[k] : all.find(ok) || T.extra;
  }
  thinkPull(t, d, bu, ballT) {
    if (this.o.mode !== 'match' || this.st !== 'play') return; const T = this.teams[t], o = this.teams[1 - t], p = this.P[t * 6];
    if (!this.H.some(h => h.t === t && !h.lock)) { const down = o.sc - T.sc; if (this.per === 3 && this.clock > 1040 && down > 0 && down < 3) { if (ballT === t && bu > 0) T.pull = true; } else T.pull = false; }
    if (T.pull === !p.goalie || p.out) return; const bx = -d * 9, by = -9.35; if (this.b.own === p) return;
    p.mx = bx - p.x; p.my = by - p.y; const l = hyp(p.mx, p.my); p.mx /= l; p.my /= l; p.sp = true; if (l < 1) { p.goalie = !T.pull; p.card = T.pull ? (this.o.squads ? this.spare(t, 2) : T.extra) : T.gkCard; p.act = 0; this.E('trick'); }
  }
  press_(p, dt, d, D, own, second = false) {
    if (!own) { this.go(p, p.ai.ix ?? this.b.x, p.ai.iy ?? this.b.y, true, .4); return; }
    const gx = -d * R.GX, l = hyp(gx - own.x, own.y) || 1, tx = own.x + own.vx * .22 + (gx - own.x) / l * .75, ty = own.y + own.vy * .22 - own.y / l * .75, dist = hyp(own.x - p.x, own.y - p.y);
    const net = Math.abs(own.x) > R.GX - .2 && Math.abs(own.y) < 2.6, idl = this.o.mode === 'train' ? 0 : own.idl || 0, I = IDLE[this.o.diff], hot = idl > I[0];
    if (d * own.x > 9 && this.o.diff === 0 && !hot) this.go(p, d * 6, own.y * .5);
    else if (hot && (!second && dist < 3.4 || net)) { // um ihn herum an den Ball statt im Rücken zu warten
      const a = Math.atan2(p.y - own.y, p.x - own.x), r = angd(a, own.dir), at = s => { const q = own.dir + s * Math.max(.85, Math.abs(r) - .95); return [own.x + Math.cos(q) * 1.12, own.y + Math.sin(q) * 1.12]; }, no = q => rink(q[0], q[1], .3) || Math.abs(Math.abs(q[0]) - R.GX - .4) < .75 && Math.abs(q[1]) < 1.15;
      if (!p.ai.sd || p.ai.so !== own || Math.abs(r) < 2.4) { p.ai.sd = r < 0 ? -1 : 1; p.ai.so = own; } if (second && Math.abs(r) > .9) p.ai.sd = own.pr && own.pr !== p ? -own.pr.ai.sd || 1 : p.ai.sd; if (!second) own.pr = p; let q = at(p.ai.sd); if (no(q)) { if (!no(at(-p.ai.sd))) { p.ai.sd *= -1; q = at(p.ai.sd); } else for (const k of [1.3, 1.65, 2.1]) { const e = [1, -1].map(s => { const w = own.dir + s * p.ai.sd * k; return [own.x + Math.cos(w) * 1.05, own.y + Math.sin(w) * 1.05]; }).find(e => !no(e)); if (e) { q = e; break; } } } this.go(p, q[0], q[1], dist > 2.4, .3);
    } else if (net) this.go(p, own.x, own.y, dist > 3.2 || hyp(own.vx, own.vy) > 5, .5); else this.go(p, tx, ty, dist > 3.2 || hyp(own.vx, own.vy) > 5, .5);
    if (dist < 1.5 && p.cool <= 0) { const f = ((p.x - own.x) * Math.cos(own.dir) + (p.y - own.y) * Math.sin(own.dir)) / (dist || 1), beh = f < -.3; if (Math.random() < dt * D.steal * (beh ? .14 * D.foul : 1 + Math.min(1.2, Math.max(0, idl - I[0]) * .4)) * 1.5) this.tackle(p, false); }
  }
  carrier(p, dt, d, D) {
    const b = this.b, gx = d * R.GX, dx = gx - p.x, dist = hyp(dx, p.y), opp = this.field(1 - p.t), [no, nd] = this.nearest(opp, p.x, p.y), held = this.T - b.since; if (p.tk) return;
    if (p.wind) { p.wind.t += dt; p.act = A.WIND; p.aD = 1; p.aT = Math.min(1, p.wind.t / p.wind.d) * p.wind.c; p.mx *= .7; p.my *= .7; if (p.wind.t >= p.wind.d) { const c = p.wind.c; p.wind = null; this.shoot(p, c); } return; }
    p.ai.t -= dt;
    if (p.ai.t <= 0) {
      p.ai.t = D.dec * rnd(.7, 1.3); let lane = 0; for (const o of opp) { const [q, t] = segDist(o.x, o.y, p.x, p.y, gx, 0); if (t > .05 && q < .7) lane++; }
      const ca = clamp(dx * d / (dist || 1), 0, 1), g = this.gk(1 - p.t); let sv = 0; if (dist < 14 && dx * d > 1.3) { sv = (1 - dist / 16) * Math.pow(ca, .7) - lane * .2; if (g) sv += Math.min(.45, Math.abs(g.y - segY(p.x, p.y, gx, g.x)) * .4); else sv += .6; } else if (!g && d * p.x > -4 && lane === 0) sv = .5;
      let bp = null, pv = -1; for (const q of this.field(p.t)) if (q !== p && !q.sub && q.stun <= 0) { const l = hyp(q.x - p.x, q.y - p.y); if (l < 2.2 || l > 19) continue; const [, qd] = this.nearest(opp, q.x, q.y), qg = hyp(gx - q.x, q.y), qa = (gx - q.x) * d / (qg || 1); let v = Math.min(qd, 4) / 4 * .42 + clamp((q.x - p.x) * d / 18, -.4, .45) - this.laneRisk(p, q) * .75 - l * .008; if (qg < 9 && qa > .55) v += .32; if (q.call > this.T) { v += .7; if (v > .25 && held > .25) v += .6; } if (v > pv) { pv = v; bp = q; } }
      const press = nd < 1.7; const need = rnd(.48, .78);
      if (sv > need || dist < 5 && sv > .3 && Math.random() < .6) { if (this.aiFake(p, nd)) return; const c = clamp(rnd(.25, .9) * (press ? .6 : 1), .15, .9); p.wind = { t: 0, d: .12 + c * .3, c }; return; }
      if (bp && ((press && pv > .12) || pv > rnd(.42, .85) && held > .45 || held > 3.2 && pv > .1)) { const lr = this.laneRisk(p, bp), bl = hyp(bp.x - p.x, bp.y - p.y); if (this.o.mode === 'match' && lr > .55 && bl > 4.5 && Math.random() < .3 + .15 * this.o.diff) { this.pass(p, bp, false, false, { k: 2 }); return; } if (this.o.mode === 'match' && d * p.x > -10 && Math.random() < .1 + .05 * this.o.diff) { const r = this.thruPick(p, null); if (r && r[0] === bp && this.nearest(opp, ...r[1])[1] > 2.6 && this.laneRisk(p, { x: r[1][0], y: r[1][1] }) < .3) { this.pass(p, bp, true, false, { k: 1, z: r[1] }); return; } } this.pass(p, bp); return; }
      if (this.aiTrick(p, no, nd, D)) return;
      if (d * p.x < -9 && press && pv < .05 && Math.random() < .4) { const a = Math.atan2(rnd(-1, 1) * 6 - p.y, d * 6 - p.x); this.act(p, A.SHOT, .4); this.free(p, Math.cos(a) * 14, Math.sin(a) * 14, 1.6, 'clear'); return; }
      // Laufweg wählen
      const beh = d * p.x > R.GX - .6; const tgx = beh ? d * 12 : d * 11.5, tgy = beh ? (p.y >= 0 ? 6 : -6) : p.y * .35, ta = Math.atan2(tgy - p.y, tgx - p.x); let ba = ta, bs = -1e9;
      for (let i = -5; i <= 5; i++) { const a = ta + i * .38, x = p.x + Math.cos(a) * 2, y = p.y + Math.sin(a) * 2; let s = Math.cos(a - ta) * 1.1 + rnd(.2); for (const o of opp) { const q = hyp(o.x - x, o.y - y); if (q < 2.6) s -= (2.6 - q) * .55; } if (rink(x, y, .8)) s -= 1.2; if (Math.abs(x) > 14.8 && Math.abs(x) < 17.6 && Math.abs(y) < 1.9) s -= 2; if (s > bs) { bs = s; ba = a; } }
      p.ai.hx = Math.cos(ba); p.ai.hy = Math.sin(ba); p.ai.sp = nd > 2.4 && p.card.stam > .35 && d * p.x < 8;
    }
    const m = dist < 8.5 ? .72 : .95; p.mx = p.ai.hx * m; p.my = p.ai.hy * m; p.sp = !!p.ai.sp;
  }
  keeper(g, dt, d, D) {
    D = this.gkD(g, D);
    const b = this.b, s = -d, gx = s * R.GX; if (this.teams[g.t].pull && this.st === 'play' && b.own !== g) return;
    if (b.own === g) { g.hold -= dt; g.act = A.HOLD; g.aT = 0; g.aD = 1; g.mx = g.my = 0; const h = this.H.find(h => h.t === g.t && !h.lock); if (g.hold <= (h ? 0 : .9)) this.gkThrow(g, null); return; }
    let tx, ty, fast = 1; const lx = s * b.x, bd = hyp(b.x - gx, b.y);
    if (lx > R.GX - .15) { tx = s * (R.GX - .45); ty = clamp(b.y, -.62, .62); }
    else { const r = clamp(TUNE.r0 + bd * TUNE.r1, .55, 1.45), l = bd || 1; tx = gx + (b.x - gx) / l * r; ty = b.y / l * r + ([.17, .13, .09, .1, .06][this.o.diff] || .1) * TUNE.wob * Math.sin(this.T * 1.7 + g.t * 2 + b.x * .15) + clamp(b.y / l, -.8, .8) * TUNE.near; if (s * tx > R.GX - .4) tx = s * (R.GX - .4); }
    // Schuss: auf die Flugbahn schieben
    if (!b.own && b.vx * s > 6 && b.hitT > D.gk.react) { const t = (tx - b.x) / b.vx; if (t > 0 && t < 1) { ty = clamp(b.y + b.vy * t, -1, 1); fast = .55; } }
    if (g.fk > this.T) { ty += g.fs * .5; fast = .7; } // auf die Täuschung hereingefallen
    ty = clamp(ty, -1.1, 1.1); const dx = tx - g.x, dy = ty - g.y, l = hyp(dx, dy), v = Math.min(D.gk.spd * fast, l * 9); g.vx = l > .01 ? dx / l * v : 0; g.vy = l > .01 ? dy / l * v : 0; g.x += g.vx * dt; g.y += g.vy * dt; g.dir += clamp(angd(Math.atan2(b.y - g.y, b.x - g.x), g.dir), -7 * dt, 7 * dt); if (Math.abs(b.x) > R.GX && s * b.x > 0) g.dir = s > 0 ? Math.PI : 0;
    // Herausgreifen bei losem Ball oder Dribbling direkt vor dem Tor
    const near = hyp(b.x - g.x, b.y - g.y), bs = hyp(b.vx, b.vy); if (!this.isLive()) return;
    if (b.own && b.own.t !== g.t && near < 1.05 && b.own.inv <= 0 && Math.random() < dt * 3.2) { b.own.stun = .3; this.gkCatch(g); }
    else if (!b.own && !(b.passTo && b.passTo.t === g.t) && near < 1.15 && bs < 6.5 && b.z < 1.2 && b.hitT > .15 && b.no !== g && lx < R.GX) { const c = this.nearest(this.field(1 - g.t), b.x, b.y)[1]; if (c > .75 || Math.random() < dt * 4) this.gkCatch(g); }
  }
  /* Penalty mit Mensch im Tor: Er schiebt den Torhüter und wirft ihn auf Knopfdruck in eine Ecke. Danach muss er sich erst sammeln */
  gkMan(h) { return this.st === 'pen' && this.pen ? this.H.find(q => q.t !== this.pen.t && !q.lock) : null; }
  dive(g, i) {
    if (!g || g.dvT > this.T - 1) return; const b = this.b, my = i ? i.my : 0; g.dv = Math.abs(my) > .25 ? Math.sign(my) : Math.sign(b.y - g.y) || 1; g.dvT = this.T; g.dv0 = clamp(g.y, -.55, .55); const s = -this.dir(g.t); this.act(g, g.dv * -s > 0 ? A.SAVE_R : A.SAVE_L, .62); this.E('trick');
  }
  gkHand(g, h, dt, d, D) {
    const b = this.b, s = -d, gx = s * R.GX, bd = hyp(b.x - gx, b.y), l = bd || 1, dv = this.T - (g.dvT === undefined ? -9 : g.dvT), air = dv < .62, back = dv >= .62 && dv < 1.1, i = h.in, r = clamp(.75 + bd * .07 - i.mx * s * .7, .5, 1.9);
    let tx = gx + (b.x - gx) / l * r, ty = clamp(b.y / l * r * .7, -.45, .45) + clamp(i.my, -1, 1) * .8; if (s * tx > R.GX - .4) tx = s * (R.GX - .4); let sp = back ? 1.1 : 3; if (air) { ty = g.dv0 + g.dv * .5; tx = g.x; sp = 3.4; } ty = clamp(ty, -1.05, 1.05);
    const dx = tx - g.x, dy = ty - g.y, q = hyp(dx, dy), v = Math.min(sp, q * 9); g.vx = q > .01 ? dx / q * v : 0; g.vy = q > .01 ? dy / q * v : 0; g.x += g.vx * dt; g.y += g.vy * dt; g.dir += clamp(angd(Math.atan2(b.y - g.y, b.x - g.x), g.dir), -7 * dt, 7 * dt);
    if (!this.isLive()) return; const near = hyp(b.x - g.x, b.y - g.y); if (b.own && b.own.t !== g.t && b.own.inv <= 0 && (near < .72 || air && near < 1.25 && (b.y - g.y) * g.dv > -.1)) this.gkCatch(g); else if (!b.own && near < .8 && hyp(b.vx, b.vy) < 6.5 && b.z < 1.2 && b.hitT > .15) this.gkCatch(g);
  }
  gkCatch(g) {
    const b = this.b, l = b.last, back = l && l.t === g.t && l !== g && b.type === 'pass' && !b.tip; if (this.st === 'pen') { this.pen.why = 'Der Torhüter hält.'; b.own = null; b.vx = b.vy = 0; return this.penEnd(false); }
    if (this.o.mode === 'train') { this.E('save'); this.teams[1].saves++; if (this.o.drill === 'free' || this.o.drill === 'show') this.dr.wait = .7; b.own = g; g.hold = 9; b.last = g; b.passTo = null; return; }
    if (back && this.o.mode === 'match') { b.last = g; return this.foul('back', l, null, { x: g.x, y: g.y }); }
    if (this.delayed && this.delayed.t === g.t) { b.own = g; b.last = g; return this.callDelayed(); }
    b.own = g; b.last = g; b.passTo = null; b.vx = b.vy = b.vz = 0; b.isShot = false; b.no = null; g.hold = 2.7; this.act(g, A.HOLD, 1); this.pas = { t: -1, s: 0, w: false }; if (this.adv && this.adv.t === g.t) this.callAdv();
  }
  gkThrow(g, inp) {
    const d = this.dir(g.t), b = this.b; let best = null, bs = -1e9; const im = inp ? hyp(inp.mx, inp.my) : 0; for (const q of this.field(g.t)) { const l = hyp(q.x - g.x, q.y - g.y); if (d * q.x > 1.5) continue; const [, nd] = this.nearest(this.field(1 - g.t), q.x, q.y); let s = Math.min(nd, 4) * .5 - this.laneRisk(g, q) * 1.6 - Math.abs(l - 7) * .06; if (im > .3) s -= Math.abs(angd(Math.atan2(q.y - g.y, q.x - g.x), Math.atan2(inp.my, inp.mx))) * 1.6; if (s > bs) { bs = s; best = q; } }
    const x = best ? best.x : d * -8, y = best ? best.y : rnd(-5, 5), l = hyp(x - g.x, y - g.y), v = clamp(6.5 + l * .6, 8, 14), a = Math.atan2(y - g.y, x - g.x); b.x = g.x + Math.cos(a) * .6; b.y = g.y + Math.sin(a) * .6; b.z = .55; g.dir = a; this.act(g, A.PASS, .4); this.free(g, Math.cos(a) * v, Math.sin(a) * v, 1.1, 'throw'); b.passTo = best; b.no = g; this.E('pass', .5); if (best) this.humTo(best);
  }
  thinkPen(dt) {
    const q = this.pen, d = this.dir(q.t), p = q.p, b = this.b; if (!q.live) { for (const r of this.P) if (!r.out && !r.hid) { if (r === q.p && q.res !== null) { r.mx = r.my = 0; } else this.go(r, r.tx, r.ty, true); } return; }
    if (q.g) { const m = this.gkMan(); m ? this.gkHand(q.g, m, dt, this.dir(q.g.t), this.D(q.g.t)) : this.keeper(q.g, dt, this.dir(q.g.t), this.D(q.g.t)); } for (const r of this.P) if (r !== p && r !== q.g) r.mx = r.my = 0;
    const h = this.humOf(p); if (h) { const m = hyp(h.in.mx, h.in.my), s = m > 1 ? 1 / m : 1; p.mx = h.in.mx * s; p.my = h.in.my * s; p.sp = h.in.sp; if (h.in.h > 0 && b.own === p && !p.tk) { p.act = A.WIND; p.aD = 1; p.aT = Math.min(1, h.in.h); p.mx *= .8; p.my *= .8; } else if (p.act === A.WIND) p.act = 0; }
    else if (b.own === p) { const dist = R.GX - d * p.x; p.mx = d * .85; p.my = clamp((Math.sin(this.sT * 3.1) * q.plan.wob * q.plan.y - p.y) * .5, -.6, .6); if (p.wind) { p.wind.t += dt; p.act = A.WIND; p.aD = 1; p.aT = p.wind.t / p.wind.d * p.wind.c; if (p.wind.t > p.wind.d) { p.wind = null; const gy = q.g ? q.g.y - segY(b.x, b.y, d * R.GX, q.g.x) : 0; this.shoot(p, rnd(.3, .7), (gy > 0 ? -1 : 1) * rnd(.76, 1), pick([.05, .1, .75, .85])); } } else if (dist < q.plan.dist) p.wind = { t: 0, d: rnd(.12, .3), c: .6 }; }
    else p.mx = p.my = 0;
  }

  /* ---------- Bewegung ---------- */
  move(dt) {
    const b0 = this.b;
    for (const p of this.P) if (p.sw) { const q = p.sw; if (!this.isLive() || b0.own !== p || p.stun > 0) p.sw = null; else if ((q.t -= dt) <= 0) this.shoot(p, q.c, q.ay, q.az, q.h && q.h.in); }
    if (this.isLive()) for (const p of this.P) if (p.buf && !this.busy(p)) { const q = p.buf; p.buf = null; if (this.b.own === p) this.press(...q); }
    const setup = this.st === 'setup' || (this.st === 'pen' && !this.pen.live && this.pen.res === null), b = this.b;
    for (const p of this.P) {
      if (p.hid) continue; p.aT += p.act === A.WIND ? 0 : dt; if (p.aT > p.aD && p.act !== A.WIND && p.act !== A.HOLD && p.act !== A.SIT) p.act = 0;
      p.cool -= dt; p.stun = Math.max(0, p.stun - dt); p.inv -= dt; p.trick -= dt; if (p.oneT) { p.oneT.t -= dt; if (p.oneT.t <= 0) p.oneT = null; } if (p.out) continue;
      if (setup) this.go(p, p.tx, p.ty, true, .5); else if (!this.isLive() && this.st !== 'set' && !(this.st === 'pen')) { p.mx *= .92; p.my *= .92; if (this.st === 'goal' && this.cel && !p.goalie) this.cele(p, dt); else if (this.st !== 'goal') { p.mx = p.my = 0; } }
      if (this.st === 'bully' && (p === this.fo.p0 || p === this.fo.p1)) { p.mx = p.my = 0; p.act = A.BULLY; p.aT = 0; p.aD = 9; }
      if (this.st === 'set' && p === this.sp.p) { p.mx = p.my = 0; const h = this.humOf(p); p.dir += clamp(angd(h && hyp(h.in.mx, h.in.my) > .3 ? Math.atan2(h.in.my, h.in.mx) : Math.atan2(-b.y, this.dir(p.t) * R.GX - b.x), p.dir), -8 * dt, 8 * dt); p.x += (b.x - Math.cos(p.dir) * .72 - p.x) * Math.min(1, dt * 10); p.y += (b.y - Math.sin(p.dir) * .72 - p.y) * Math.min(1, dt * 10); if (h && h.in.h > 0) { p.act = A.WIND; p.aD = 1; p.aT = Math.min(1, h.in.h); } p.vx = p.vy = 0; continue; }
      if (p.goalie && !setup && !(this.teams[p.t].pull && this.st === 'play')) { if (this.st === 'goal' || this.st === 'dead') { p.vx = p.vy = 0; } continue; }
      const hum = p.hum >= 0, spd = hum || this.H.some(h => h.t === p.t) ? 1 : this.D(p.t).spd; const c = p.card; const tm = this.sk(p, 'tem'); let v = setup ? this.calm ? 2.9 : 7.6 : (p.sp ? 7.1 : 5.2) * spd * (1 + .085 * tm); if (b.own === p) v *= .94 + .035 * this.sk(p, 'tec'); if (p.stun > 0) v *= .25; if (p.act === A.BLOCK) v = 0; if (p.act === A.SPIN) v *= 1.12; v *= .86 + .14 * Math.min(1, c.stam * 2.5);
      const K = p.tk ? this.tkMove(p, v) : null, dx = (K ? K[0] : p.mx * v) - p.vx, dy = (K ? K[1] : p.my * v) - p.vy, dl = hyp(dx, dy), a = (K ? 70 : p.act === A.SPIN ? 34 : 21 * (1 + .16 * tm)) * dt; if (dl > a) { p.vx += dx / dl * a; p.vy += dy / dl * a; } else { p.vx += dx; p.vy += dy; }
      if (this.isLive() && p.sp && hyp(p.vx, p.vy) > 5) c.stam = Math.max(0, c.stam - .1 * (1 - .38 * this.sk(p, 'phy')) * dt); else c.stam = Math.min(1, c.stam + .045 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; const s = hyp(p.vx, p.vy); let ta;
      if (p.tk && (p.tk.k < 5 || p.tk.k === 6) && !(p.tk.k === 3 && this.T - p.tk.t0 > .25)) ta = p.tk.a; else if (p.act === A.WIND || p.sw) ta = Math.atan2(-p.y, this.dir(p.t) * R.GX - p.x); else if (b.own !== p && !b.own && b.passTo === p) ta = Math.atan2(b.y - p.y, b.x - p.x); else if (s > .7 && (b.own === p || hum || hyp(b.x - p.x, b.y - p.y) > 5)) ta = Math.atan2(p.vy, p.vx); else if (b.own === p) ta = p.dir; else ta = Math.atan2(b.y - p.y, b.x - p.x); if (this.st === 'bully' || (setup && s < 1.2)) ta = Math.atan2(b.y - p.y, b.x - p.x + 1e-3);
      if (this.st === 'bully' && (p === this.fo.p0 || p === this.fo.p1)) ta = this.dir(p.t) > 0 ? 0 : Math.PI; if (this.st === 'goal' && this.cel && !p.goalie && p.t === this.gT) ta = p === this.scorer || s < 1 ? this.cel.a : Math.atan2(p.vy, p.vx); p.dir += clamp(angd(ta, p.dir), -10 * dt, 10 * dt);
      this.wall(p);
    }
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const p = this.P[i], q = this.P[j]; if (p.out || q.out || p.hid || q.hid) continue; const dx = q.x - p.x, dy = q.y - p.y, l = hyp(dx, dy); if (l >= .66 || this.st === 'bully' || p.thru === q && p.thT > this.T || q.thru === p && q.thT > this.T) continue; const n = l || .01, o = (.66 - n) / 2, fx = p.goalie ? 0 : q.goalie ? 2 : 1, fy = q.goalie ? 0 : p.goalie ? 2 : 1; p.x -= dx / n * o * fx; p.y -= dy / n * o * fx; q.x += dx / n * o * fy; q.y += dy / n * o * fy;
      if (p.t !== q.t && this.st === 'play' && !p.goalie && !q.goalie) this.bump(p, q, dx / n, dy / n); }
    for (const c of this.cones || []) for (const p of this.P) if (!p.hid && !p.out) { const dx = p.x - c[0], dy = p.y - c[1], l = hyp(dx, dy); if (l < .45) { p.x = c[0] + dx / (l || 1) * .45; p.y = c[1] + dy / (l || 1) * .45; if (!c[3]) { c[3] = 1; this.E('cone'); if (this.dr) { this.dr.pen += 1; this.say('+1 Sekunde', 'Hütchen berührt', 'warn', 1); } } } }
  }
  bump(p, q, nx, ny) { // Auflaufen von hinten
    const rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; for (const [a, v, s] of [[p, q, 1], [q, p, -1]]) { const into = (a.vx * nx + a.vy * ny) * s; if (rel < 4.7 || into < 5.6 || a.pushT > this.T) continue; const f = (Math.cos(v.dir) * nx + Math.sin(v.dir) * ny) * s; if (f < .7) continue; a.pushT = this.T + 2; if (a.hum >= 0 && Math.random() > (this.o.diff ? .5 : .3)) continue; if (a.hum < 0 && Math.random() > .09) continue; v.stun = .35; if (this.b.own === v && Math.random() < .4) this.free(v, v.vx, v.vy, 0, 'loose'); return this.foul('push', a, v, { x: v.x, y: v.y, min: rel > 6.7 ? 2 : 0 }); } }
  wall(p) {
    const o = rink(p.x, p.y, .38); if (o) { p.x += o.nx * o.d; p.y += o.ny * o.d; const vn = p.vx * o.nx + p.vy * o.ny; if (vn < 0) { p.vx -= vn * o.nx; p.vy -= vn * o.ny; } }
    const s = p.x < 0 ? -1 : 1, lx = p.x * s; if (lx > R.GX - .25 && lx < R.CX1 + .3 && Math.abs(p.y) < R.GW + .3) { const a = lx - (R.GX - .25), c = R.CX1 + .3 - lx, e = R.GW + .3 - Math.abs(p.y), m = Math.min(a, c, e); if (m === a) p.x = s * (R.GX - .25); else if (m === c) p.x = s * (R.CX1 + .3); else p.y = Math.sign(p.y || 1) * (R.GW + .3); }
    if (!p.goalie && p.hum < 0 && this.st !== 'pen' && lx > R.KX0 - .3 && lx < R.GX + .1 && Math.abs(p.y) < R.KY + .3) { const a = lx - (R.KX0 - .3), e = R.KY + .3 - Math.abs(p.y); if (a < e) p.x = s * (R.KX0 - .3); else p.y = Math.sign(p.y || 1) * (R.KY + .3); }
  }

  /* ---------- Ball ---------- */
  ball(dt) {
    const b = this.b, live = this.isLive(); b.hitT += dt;
    if (b.own) { const p = b.own; let x, y; if (p.goalie) { [x, y] = this.blade(p, .35, 0); b.z += (.6 - b.z) * Math.min(1, dt * 10); } else if (p.tk) [x, y, b.z] = this.tkBall(p); else { let f = .76, s = .3; const v = hyp(p.vx, p.vy); if (p.act === A.SPIN) { const a = p.aT / p.aD * TAU; f = .6 * Math.cos(a) + .1; s = .6 * Math.sin(a) + .3; } else if (p.act === A.WIND) { f = .5; s = .42; } else s += Math.sin(this.T * 8.5) * .13 * Math.min(1, v / 4) * p.hand; [x, y] = this.blade(p, f, s); b.z = R.BR; }
      const k = p.tk ? 1 : Math.min(1, dt * 20); b.x += (x - b.x) * k; b.y += (y - b.y) * k; const o = rink(b.x, b.y, .06); if (o) { b.x += o.nx * o.d; b.y += o.ny * o.d; } const s = b.x < 0 ? -1 : 1; if (!p.goalie && s * b.x > R.GX - .1 && s * b.x < R.CX1 + .08 && Math.abs(b.y) < R.GW + .08) { if (s * p.x < R.GX) b.x = s * (R.GX - .1); else if (Math.abs(p.y) > R.GW) b.y = Math.sign(p.y) * (R.GW + .08); else b.x = s * (R.CX1 + .08); } b.vx = p.vx; b.vy = p.vy; b.vz = 0; return; }
    if (this.st === 'set' || this.st === 'setup' || this.st === 'bully' || this.st === 'pen' && !this.pen.live && this.pen.res === null) return;
    const n = Math.max(1, Math.ceil(hyp(b.vx, b.vy) * dt / .12)), h = dt / n;
    for (let i = 0; i < n; i++) {
      if (b.passTo) this.guide(h); const px = b.x, py = b.y, pz = b.z; const s = hyp(b.vx, b.vy); if (s > 0) { const de = (DRAG * s * s + (b.z < .06 && b.vz === 0 ? ROLL : 0)) * h, k = Math.max(0, s - de) / s; b.vx *= k; b.vy *= k; }
      if (b.z > R.BR + .001 || b.vz !== 0) b.vz -= G * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
      if (b.z < R.BR) { b.z = R.BR; if (b.vz < -1.1) { this.E('bounce', Math.min(1, -b.vz / 6)); b.vz *= -.5; b.vx *= .95; b.vy *= .95; } else b.vz = 0; }
      if (this.cage(px, py, pz)) return;
      const o = rink(b.x, b.y, R.BR); if (o) { if (b.z > R.BH + .02 && live) { if (this.st === 'pen') return this.penEnd(false); if (this.o.mode === 'train') { this.dr.wait = .5; this.E('out'); b.vx = b.vy = 0; return; } return this.out(); } b.x += o.nx * o.d; b.y += o.ny * o.d; const vn = b.vx * o.nx + b.vy * o.ny; if (vn < 0) { b.bank = null; this.E('board', Math.min(1, -vn / 15)); b.vx = (b.vx - 1.55 * vn * o.nx) * .93; b.vy = (b.vy - 1.55 * vn * o.ny) * .93; if (this.st === 'pen' && this.pen.live && this.pen.shot) return this.penEnd(false); } }
      if (live && this.touch(h)) return;
    }
  }
  cage(px, py, pz) {
    const b = this.b, s = b.x < 0 ? -1 : 1, lx = s * b.x, lp = s * px, r = R.BR; if (lx < R.GX - .02 || lx > R.CX1 + .02 && lp > R.CX1) return false;
    if (this.st === 'goal' || this.inNet) { if (lx > R.GX && Math.abs(b.y) < R.GW + .1) { b.x = s * Math.min(lx, R.CX1 - .12); b.y = clamp(b.y, -.7, .7); b.vx *= .7; b.vy *= .7; } return false; }
    if (lp < R.GX && lx >= R.GX) {
      const f = (R.GX - lp) / (lx - lp || 1), y = py + (b.y - py) * f, z = pz + (b.z - pz) * f;
      if (Math.abs(y) < R.GW - r && z < R.GH - r) { if (!this.isLive()) return false; return this.lineCross(s, y, z); }
      if (Math.abs(y) < R.GW + r + .03 && z < R.GH + r + .03) { b.x = s * (R.GX - r - .02); b.vx *= -.55; b.vy += rnd(-3, 3); b.vz = Math.abs(b.vz) * .4; this.E('post', 1); b.tip = true; if (this.st === 'pen' && this.pen.live) { this.pen.why = 'Pfosten!'; this.penEnd(false); } return false; }
      return false;
    }
    if (lx > R.GX && lx < R.CX1 && Math.abs(b.y) < R.GW && b.z < R.GH) { if (lp >= R.CX1) { b.x = s * (R.CX1 + r); b.vx *= -.4; } else if (Math.abs(py) >= R.GW - .02) { b.y = Math.sign(py) * (R.GW + r); b.vy *= -.4; } else if (pz >= R.GH) { b.z = R.GH + r; b.vz = Math.abs(b.vz) * .4; } this.E('post', .3); }
    return false;
  }
  lineCross(s, y, z) {
    const t = this.dir(0) === s ? 0 : 1; if (this.st === 'pen') { if (t === this.pen.t) { this.inNet = true; this.penEnd(true); } return true; }
    if (this.o.mode === 'train') { this.inNet = true; this.dr.wait = .8; this.drillGoal(y, z); return true; }
    this.goalScored(t, y, z); return true;
  }
  touch(h) { // Kontakt Ball mit Spielern
    const b = this.b, sp = hyp(b.vx, b.vy);
    for (const g of this.P) if (g.goalie && !g.out && !g.hid && b.last !== g && !(b.passTo && b.passTo.t === g.t)) {
      const s = -this.dir(g.t); if (b.vx * s < 3 || sp < 6.5) continue; const dx = g.x - b.x; if (dx * s > .12 || dx * s < -.3 || b.saved === b.hid + g.id * 1000) continue; b.saved = b.hid + g.id * 1000;
      const D = this.gkD(g, this.H.some(q => q.t === g.t) && this.st !== 'pen' ? DIFF[this.o.own] : this.D(g.t)), lat = b.y - g.y; let reach = (TUNE.base + (D.gk.base || 0) + clamp((b.hitT - D.gk.react * b.rx - (b.ts ? .035 : 0) - (g.fk > this.T ? .07 : 0)) * D.gk.arm, 0, .46)) * (.97 + (Math.random() + Math.random() - 1) * TUNE.spr) * (this.st === 'pen' ? .88 + (D.gk.pen || 0) : 1) - (b.z > .9 ? .14 : 0) - (b.z < .18 && Math.abs(lat) > .5 ? .08 : 0);
      const man = this.gkMan(); if (man) { const t = this.T - (g.dvT === undefined ? -9 : g.dvT); reach = (t < .62 ? (lat * g.dv > 0 ? TUNE.mdv : .36) : t < 1.1 ? .22 : TUNE.mst) * (.96 + Math.random() * .08) - (b.z > .9 ? .1 : 0); }
      if (Math.abs(lat) > reach || b.z > 1.35) { if (Math.abs(lat) < 1.4) { const side = lat * -s > 0; this.act(g, side ? A.SAVE_R : A.SAVE_L, .5); } continue; }
      const goalward = Math.abs(b.y + b.vy * ((s * R.GX - b.x) / b.vx)) < .85; if (goalward && b.isShot) { this.teams[g.t].saves++; this.stat(g, 'sv'); } b.isShot = false; this.E('save', Math.min(1, sp / 28)); const side = lat * -s > 0; if (Math.abs(lat) > .28) this.act(g, side ? A.SAVE_R : A.SAVE_L, .5);
      if (this.st === 'pen') { this.pen.why = 'Der Torhüter hält.'; b.vx *= -.25; b.vy = rnd(-3, 3); b.vz = 1; this.penEnd(false); return true; }
      if (sp < 17 && Math.random() < .5 || Math.random() < .28) { this.gkCatch(g); return true; }
      const o = sp * rnd(.2, .36); b.vx = -s * o * rnd(.5, 1); b.vy = (lat >= 0 ? 1 : -1) * o * rnd(.6, 1.1); b.vz = rnd(0, 2.2); b.x = g.x - s * .3; b.last = g; b.type = 'reb'; b.hid++; b.hitT = 0; b.passTo = null; b.tried.clear(); return true;
    }
    let best = null, bd = 1e9;
    for (const p of this.P) {
      if (p.out || p.hid || p.goalie || p.sub || p.stun > .15 || b.no === p || (b.last === p && b.hitT < .3)) continue; if (this.st === 'pen' || b.passTo && b.passTo !== p && b.passTo.t === p.t) continue; const dx = b.x - p.x, dy = b.y - p.y, l = hyp(dx, dy); if (l > 1.25) continue; const geg = b.passTo && b.passTo.t !== p.t; if (geg && b.lob && b.hitT < .35) continue; // über die Kellen gehoben
      const rel = hyp(b.vx - p.vx, b.vy - p.vy), same = b.last && b.last.t === p.t, f = (dx * Math.cos(p.dir) + dy * Math.sin(p.dir)) / (l || 1);
      if (rel > 15 && b.passTo !== p) { // Schuss blocken
        const w = p.act === A.BLOCK ? .74 : .33; if (b.tried.has(p.id)) continue; const vl = sp || 1, perp = Math.abs(dx * b.vy - dy * b.vx) / vl, al = (dx * b.vx + dy * b.vy) / vl; if (al < -.15) continue; if (l < .9 && Math.abs(al) < .25) { b.tried.add(p.id); if (perp < w && b.z < (p.act === A.BLOCK ? .95 : 1.5)) { const a = Math.atan2(b.vy, b.vx) + Math.PI + rnd(-1.1, 1.1), v = sp * rnd(.15, .35); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = rnd(0, 1.6); b.tip = true; b.passTo = null; if (!same) b.last = p; b.hitT = 0; b.hid++; b.isShot = false; this.E('save', .5); if (!same) this.stat(p, 'bl'); return true; } } continue; }
      if (b.z > .5 || (f < -.35 && l > .6)) continue; const rr = b.passTo === p ? 1.15 : l < .55 || f > .3 ? 1 : .8; if (l > rr) continue;
      if (geg && b.hitT < .16) { if (b.tried.has(p.id)) continue; b.tried.add(p.id); const vl = sp || 1, seit = Math.abs((p.x - b.x) * b.vy - (p.y - b.y) * b.vx) / vl, vor = ((p.x - b.x) * b.vx + (p.y - b.y) * b.vy) / vl; if (vor < .1 || seit > .5 || Math.random() > .45 * (1 + .5 * this.sk(p, 'abw')) - .15 * this.sk(b.last, 'pas')) continue; } // direkt an der Kelle abgefangen wird nur, wer dem Gegner genau in den Schläger spielt
      else if (b.passTo !== p) { if (!same && rel > 7) { if (b.tried.has(p.id)) continue; b.tried.add(p.id); const D = this.D(p.t); if (Math.random() > (p.hum >= 0 ? .62 : D.icp) * (1 + .35 * this.sk(p, 'abw')) * (rel > 12 ? .7 : 1)) continue; } else if (rel > 13) continue; }
      { const w = l + (geg ? b.lob ? .22 : .15 : 0); if (w < bd) { bd = w; best = p; } }
    }
    if (best) { this.take(best); if (this.o.drill === 'pass' && this.dr) this.drillPass(best); return true; } return false;
  }

  /* ---------- Takt ---------- */
  step(dt) {
    this.T += dt; this.sT += dt; if (this.msg && (this.msg.t -= dt) <= 0) this.msg = null; const b = this.b;
    if (this.isLive() || this.st === 'pen') this.think(dt); else if (this.st === 'set') { this.think(dt); const o = this.field(1 - this.sp.t); for (const p of this.P) if (p !== this.sp.p && !p.goalie) { p.mx *= .55; p.my *= .55; if (p.hum < 0) this.go(p, p.tx, p.ty); } }
    this.move(dt); if (this.st === 'set') for (const p of this.field(1 - this.sp.t)) { const dx = p.x - b.x, dy = p.y - b.y, l = hyp(dx, dy); if (l < 3) { p.x = b.x + dx / (l || 1) * 3; p.y = b.y + dy / (l || 1) * 3; } }
    this.ball(dt); this.refStep(dt); const st = this.st;
    if (st === 'play') this.playStep(dt);
    else if (st === 'dead') { if (this.sT > this.deadD) { const n = this.next; this.next = null; n(); } }
    else if (st === 'setup') { let far = 0; for (const p of this.P) if (!p.out && !p.hid) far = Math.max(far, hyp(p.x - p.tx, p.y - p.ty)); if (this.sT > (this.calm ? 2.5 : .7) && far < .35 || this.sT > (this.calm ? 3.6 : 2.6)) { for (const p of this.P) if (!p.out && !p.hid) { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; p.dir = Math.atan2(b.y - p.y, b.x - p.x); } this.st = this.after; this.sT = 0; if (this.st === 'bully') { this.fo.at = rnd(.9, 1.9); this.fo.on = false; for (let t = 0; t < 2; t++) { const D = this.D(t).bully; this.fo.ai[t] = rnd(D[0], D[1]); } for (const h of this.H) h.fo = null; } } }
    else if (st === 'break') { if (this.o.auto && this.sT > this.o.auto) this.cont(); }
    else if (st === 'bully') this.bullyStep();
    else if (st === 'set') { const p = this.sp.p, h = p.hum >= 0; if (h ? this.sT > 7 : this.sT > this.sp.auto) { const d = this.dir(p.t), dist = hyp(d * R.GX - p.x, p.y); if (!h && dist < 10 && Math.random() < .45) this.setHit(p, 'shoot', { c: rnd(.5, .9) }); else this.setHit(p, 'pass', {}, h ? this.humOf(p) : null); } }
    else if (st === 'goal') { const H = this.H, r = this.o.rep; if (r ? this.sT > .4 && H.length && H.every(h => h.gs) || this.sT > 5 + r : this.sT > 3.6) this.goalEnd(); } // o.rep: so lange darf die Wiederholung dauern. Alle fertig oder übersprungen: weiter
    else if (st === 'pen') this.penStep(dt);
    else if (st === 'train') this.drillStep(dt);
  }
  playStep(dt) {
    const b = this.b, o = this.o, k = 1200 / o.per, len = this.ot ? 600 : 1200; this.clock += dt * k; if (b.own) this.teams[b.own.t].poss += dt;
    for (let t = 0; t < 2; t++) for (const e of this.teams[t].pens.slice()) if (!e.wait) { e.left -= dt * k; if (e.left <= 0) this.endPen(t, e); }
    for (const T of this.teams) for (let i = 0; i < T.lines.length; i++) if (i !== T.line) for (const c of T.lines[i]) if (!c.keep) c.stam = Math.min(1, c.stam + .05 * dt);
    if (this.clock >= len) { this.clock = len; if (this.delayed) { const x = this.delayed; this.delayed = null; this.addPen(x.p, x.min); } this.b.own = null; return this.periodEnd(); }
    if (this.adv) { this.adv.s -= dt; if (this.adv.s <= 0) { this.adv = null; if (!this.delayed) this.ref.sig = 0; } }
    if (this.delayed) { this.ref.sig = 2; this.delayed.s += dt; if (b.own && b.own.t === this.delayed.t) return this.callDelayed(); if (this.delayed.s > 14) return this.callDelayed(); }
    // Schutzraum
    for (const p of this.P) { if (p.out || p.goalie) continue; const lx = Math.abs(p.x); if (lx > R.KX0 && lx < R.GX && Math.abs(p.y) < R.KY) { p.ka += dt; if (p.ka > .55) { p.ka = 0; return this.foul('area', p, null, { x: p.x, y: p.y }); } } else p.ka = 0; }
    // Passives Spiel
    const T = b.own ? b.own.t : this.pas.t; if (b.own && b.own.goalie) this.pas.s = 0; else if (T >= 0) { if (T !== this.pas.t || this.dir(T) * b.x > 0) this.pas = { t: T, s: 0, w: false }; else this.pas.s += dt; if (this.pas.s > 11 && !this.pas.w) { this.pas.w = true; this.say('Passives Spiel?', 'Jetzt nach vorne spielen, sonst gibt es Freischlag.', 'warn', 2.4); } if (this.pas.s > 16) { const p = b.own || b.last; this.pas = { t: -1, s: 0, w: false }; if (p) this.callFoul(p.t, 'passive', { x: p.x, y: p.y }, 0); } }
    if (!b.own && b.hitT > 6) this.stop('Bully', 'Der Ball ist nicht spielbar.', 'info', () => { const q = R.DOTS.reduce((a, c) => hyp(c[0] - b.x, c[1] - b.y) < hyp(a[0] - b.x, a[1] - b.y) ? c : a); this.bully(q[0], q[1]); });
  }
  bullyStep() {
    const f = this.fo; if (!f.on && this.sT >= f.at) { f.on = true; f.at = this.sT; this.E('go'); }
    for (const h of this.H) if (h.fo !== null && h.fo < 0) { const p = f['p' + h.t]; h.fo = null; this.st = 'play'; return this.foul('bully', p, null, { x: f.x, y: f.y }); }
    if (!f.on) return; const el = this.sT - f.at, tm = [0, 1].map(t => { const h = this.H.filter(h => h.t === t && (!h.lock || f['p' + t].hum === h.id)); if (!h.length) return f.ai[t]; let m = 9; for (const q of h) if (q.fo !== null) m = Math.min(m, q.fo); return m; });
    const allIn = [0, 1].every(t => tm[t] < 9), min = Math.min(tm[0], tm[1]); if (!(allIn && el >= Math.max(...tm) || el >= min + (this.o.net ? .28 : 0) && !allIn || el > 1.6)) return;
    let w = tm[0] === tm[1] ? (Math.random() < .5 ? 0 : 1) : tm[0] < tm[1] ? 0 : 1; const p = f['p' + w], q = f['p' + (1 - w)], d = this.dir(w); this.st = 'play'; this.sT = 0; q.stun = .35; p.act = q.act = 0; this.act(p, A.PASS, .35); this.act(q, A.TACKLE, .3); this.b.last = p;
    const h = this.humOf(p); let tgt = h && hyp(h.in.mx, h.in.my) > .4 ? this.passTarget(p, h.in) : pick(this.field(w).filter(x => x !== p && x.k < 3)) || this.field(w).find(x => x !== p); if (tgt) { this.b.own = p; this.pass(p, tgt, true); this.b.type = 'bully'; } else this.take(p); this.b.no = null;
  }
  penStep(dt) {
    const q = this.pen, b = this.b, p = q.p, d = this.dir(q.t);
    if (!q.live && q.res === null) { if (this.sT > 1.2 && hyp(p.x - p.tx, p.y - p.ty) < .4 && (!q.g || hyp(q.g.x - q.g.tx, q.g.y) < .6) || this.sT > 5) { if (this.sT > 5) for (const r of this.P) if (!r.out && !r.hid) { r.x = r.tx; r.y = r.ty; } q.live = true; q.t0 = this.sT; b.own = p; b.last = p; b.since = this.T; b.hitT = 9; this.E('whistle'); p.dir = d > 0 ? 0 : Math.PI; } return; }
    if (q.live) { if (b.own === p) { if (d * p.vx < -.6) { q.back += dt; if (q.back > .3) { q.why = 'Der Ball muss immer Richtung Tor laufen.'; return this.penEnd(false); } } if (d * p.x > R.GX) { q.why = 'Am Tor vorbei gelaufen.'; return this.penEnd(false); } if (this.sT - q.t0 > 12) { q.why = 'Zu lange gewartet.'; return this.penEnd(false); } } else if (!q.shot) q.shot = this.sT; else if (this.sT - q.shot > 1.6) return this.penEnd(false); return; }
    if (q.res !== null && this.sT - q.endAt > 1.9) { this.inNet = false; this.pen = null; if (this.o.mode === 'train') return this.drillPen(q.res); if (q.so) { this.so.res[q.t].push(q.res); return this.soNext(); } const s = Math.sign(b.x || 1); this.bully(s * R.GX, b.y < 0 ? -8.5 : 8.5); }
  }
  refStep(dt) { const r = this.ref, tx = clamp(this.b.x - Math.sign(this.b.x || 1) * 2.5, -15, 15), ty = this.b.y > 5.5 ? -8.9 : 8.9; r.ty = r.ty === undefined ? ty : this.b.y > 6.5 ? -8.9 : this.b.y < 0 ? 8.9 : r.ty; const dx = tx - r.x, dy = r.ty - r.y, l = hyp(dx, dy); const v = Math.min(4.6, l * 2); if (l > .3) { r.x += dx / l * v * dt; r.y += dy / l * v * dt; } if (this.st === 'play' && !this.adv && !this.delayed) r.sig = 0; }

  /* ---------- Trainingsarena ---------- */
  drillStart() {
    const o = this.o, k = o.drill; this.st = 'train'; this.cones = []; this.targets = null; this.inNet = false; this.dr = { k, t: 0, left: 60, pts: 0, pen: 0, i: 0, wait: 0, n: 0, res: [], done: false, lit: 0, hint: '', streak: 0 };
    for (const p of this.P) { p.hid = true; p.out = true; p.fix = null; p.dum = false; p.tk = p.buf = null; p.act = 0; p.vx = p.vy = 0; p.goalie = p.k === 0; p.card.stam = 1; } const me = this.P[3], show = (p, x, y) => { p.hid = p.out = false; p.x = x; p.y = y; p.dir = p.t ? Math.PI : 0; return p; };
    show(me, 3, 0); this.H[0].pi = 3; this.syncHum(); this.b.own = null; this.b.passTo = null; const keeper = () => show(this.P[6], 15.4, 0);
    if (k === 'free') { if (o.gk) keeper(); for (let i = 0; i < o.def; i++) show(this.P[7 + i], 10 + i, i ? -2 : 2); for (let i = 0; i < o.mates; i++) show(this.P[4 + i], 8, i ? 5 : -5); }
    if (k === 'target') { me.x = 8; this.targets = [[-.56, .2], [.56, .2], [-.56, .93], [.56, .93], [0, .93]].map(a => [...a, .2]); this.dr.lit = Math.random() * 5 | 0; }
    if (k === 'slalom') { me.x = -12.2; me.y = 0; for (let i = 0; i < 8; i++) this.cones.push([-9.6 + i * 2.6, i % 2 ? .9 : -.9, i % 2 ? 1 : -1, 0]); this.dr.left = 0; }
    if (k === 'pass') { me.x = 0; const q = [[-5, -5], [5, -5], [-5, 5], [5, 5]], ids = [1, 4, 2, 5]; ids.forEach((id, i) => { const p = show(this.P[id], q[i][0], q[i][1]); p.fix = q[i]; }); this.dr.ids = ids; this.dr.lit = ids[0]; }
    if (k === 'school' || k === 'show') this.trickDrill(k, me, show);
    if (k === 'pen') { keeper(); this.dr.left = 0; this.H[0].pi = 3; this.syncHum(); this.penStart(0, me, false); return; }
    this.giveBall();
  }
  giveBall() { const b = this.b, p = this.P[3]; this.inNet = false; b.own = p; b.last = p; b.passTo = null; b.no = null; b.since = this.T; b.vx = b.vy = b.vz = 0; b.hitT = 9;[b.x, b.y] = this.blade(p); b.z = R.BR; b.saved = false; const g = this.P[6]; if (!g.hid && g.act === A.HOLD) g.act = 0; if (!g.hid && this.b.own !== g) { } this.H[0].pi = 3; this.syncHum(); }
  drillStep(dt) {
    const r = this.dr, b = this.b, me = this.P[this.H[0].pi]; if (r.done) return; r.t += dt;
    if (r.k === 'school') { this.trickStep(r, dt); if (r.done) return; me.card.stam = 1; }
    if (r.k === 'target' || r.k === 'pass' || r.k === 'show') { r.left -= dt; if (r.left <= 0) { r.left = 0; return this.drillEnd(); } }
    if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) { this.giveBall(); } return; }
    if (!b.own && b.hitT > (r.k === 'free' ? 4 : 2.2) || !b.own && b.hitT > .8 && hyp(b.vx, b.vy) < .5 && r.k !== 'free') { if (r.k !== 'slalom' || hyp(b.x - me.x, b.y - me.y) > 9 || b.x > 15) r.wait = .15; }
    if (r.k === 'target' && me.x > 11.2) { me.x = 11.2; if (!r.hinted) { r.hinted = 1; this.say('Von hier aus schießen', 'Weiter weg gibt mehr Punkte.', 'info', 2); } }
    if (r.k === 'slalom') { const c = this.cones[r.i]; if (c && me.x > c[0]) { const ok = (me.y - c[1]) * c[2] > 0; if (!ok) { r.pen += 2; this.say('+2 Sekunden', 'Falsche Seite vom Hütchen', 'warn', 1.2); } else this.E('ding', r.i / 8); c[4] = ok ? 1 : 2; r.i++; } }
    if ((r.k === 'free' || r.k === 'show' || r.k === 'school') && b.own && b.own.t === 1 && !b.own.goalie) { r.wait = r.k === 'free' ? .8 : .5; r.last = -1; this.say('Ball verloren', 'Ein Trick oder ein Pass hilft gegen Druck.', 'info', 1.4); }
  }
  drillGoal(y, z) {
    const r = this.dr; if (r.k === 'free') { this.E('goal', 0); r.pts++; this.say('Tor!', '', 'goal', 1.2); }
    if (r.k === 'show') { r.pts += 50; r.wait = .6; this.E('goal', 0); this.say('Tor! +50', '', 'goal', 1.2); } if (r.k === 'school') { r.wait = .5; this.E('ding', 1); }
    if (r.k === 'target') { const i = this.targets.findIndex(t => hyp(t[0] - y, t[1] - z) < t[2] + .08), f = this.b.from, m = clamp(hyp(R.GX - f[0], f[1]) / 6, .8, 2.2); if (i >= 0) { const lit = i === r.lit, p = Math.round((lit ? 100 : 40) * m / 5) * 5; r.pts += p; r.n++; this.E('ding', lit ? 1 : .4); this.say('+' + p, lit ? 'Volltreffer' : 'Zielscheibe getroffen', 'goal', 1.1); if (lit) { let n; do n = Math.random() * 5 | 0; while (n === r.lit); r.lit = n; } } else { r.pts += 10; this.E('ding', .1); this.say('+10', 'Drin, aber keine Scheibe', 'info', 1); } }
    if (r.k === 'slalom') { if (r.i >= 8) { this.E('goal', 0); this.drillEnd(); } else { this.say('Erst alle Hütchen', 'Danach zählt der Schuss ins Tor.', 'warn', 1.6); } }
  }
  drillPass(p) { const r = this.dr; if (p.t === 0 && p.fix) { p.ai.t = .28; if (p.id === r.lit) { r.streak++; r.pts += 10 + Math.min(r.streak, 10); r.n++; this.E('ding', Math.min(1, r.streak / 10)); let n; do n = pick(r.ids); while (n === r.lit); r.lit = n; if (r.n === 6) { const q = this.P[7]; q.hid = q.out = false; q.x = 0; q.y = -8; this.say('Verteidiger kommt', 'Jetzt mit Druck passen.', 'warn', 1.8); } } else { r.streak = 0; this.E('board', .4); this.say('Falscher Mitspieler', 'Der leuchtende will den Ball.', 'warn', 1.2); } } else if (p.t === 1) { r.streak = 0; r.wait = .5; this.say('Abgefangen', '', 'warn', 1); } }
  drillPen(ok) { const r = this.dr; r.res.push(ok); if (ok) r.pts++; if (r.res.length >= 5) { this.st = 'train'; return this.drillEnd(); } const me = this.P[3]; this.penStart(0, me, false); }
  drillEnd() { const r = this.dr; r.done = true; this.E('horn'); this.st = 'over'; this.sT = 0; r.score = r.k === 'slalom' ? Math.round((r.t + r.pen) * 10) / 10 : r.pts; }

  /* ---------- Ausgabe für Grafik und Netz ---------- */
  ctx(h) { const b = this.b, p = h.pi >= 0 ? this.P[h.pi] : null; if (h.lock) return this.ctxLock(h, p); if (this.st === 'bully' || this.st === 'setup' && this.after === 'bully') return 'fo'; if (this.st === 'pen') return this.pen.t === h.t ? 'ball' : 'gk'; if (this.st === 'set') return this.sp.p === p ? 'set' : 'def'; if (!this.isLive()) return 'def'; const g = this.gk(h.t); if (g && b.own === g) return 'throw'; if (p && (b.own === p || b.passTo === p)) return 'ball'; if (b.own && b.own.t === h.t || b.passTo && b.passTo.t === h.t) return 'off'; return 'def'; }
  ctxLock(h, p) { const b = this.b; if (!p) return 'sit'; if (this.st === 'bully' || this.st === 'setup' && this.after === 'bully') return this.fo['p' + h.t] === p ? 'fo' : 'wait'; if (this.st === 'pen') return this.pen.p === p ? 'ball' : 'wait'; if (this.st === 'set') return this.sp.p === p ? 'set' : 'call'; if (!this.isLive()) return 'wait'; if (b.own === p || b.passTo === p) return 'ball'; if (b.own && b.own.t === h.t || b.passTo && b.passTo.t === h.t) return 'call'; return 'lone'; }
  frame() {
    const q = v => Math.round(v * 100) / 100, b = this.b;
    return { t: q(this.T), b: [q(b.x), q(b.y), q(b.z)], o: b.own ? b.own.id : -1, r: [q(this.ref.x), q(this.ref.y), this.ref.sig],
      p: this.P.map(p => [q(p.x), q(p.y), q(p.dir), p.act, q(p.act ? clamp(p.aT / p.aD, 0, 1) : 0), (p.goalie ? 1 : 0) | (p.out ? 2 : 0) | (p.hid ? 8 : 0), p.card.num, q(p.card.stam)]) };
  }
  aimP(h) { // Wer bekäme jetzt den Pass? [Nummer] oder hinten herum [Nummer, x, y]
    const b = this.b, p = h.pi >= 0 ? this.P[h.pi] : null; if (!p || this.st === 'pen' || !(b.own === p && this.isLive() || this.st === 'set' && this.sp.p === p)) return []; const [q, beh] = this.passPick(p, h.in); if (!q) return []; if (!beh) return [q.id];
    const w = this.bankAt(b.x, b.y, q.x, q.y) || [-this.dir(p.t) * 18.6, 0]; return [q.id, Math.round(w[0] * 10) / 10, Math.round(w[1] * 10) / 10];
  }
  hud() {
    const T = this.teams, r = this.dr; return { st: this.st, per: this.per, ot: this.ot ? 1 : 0, ck: Math.floor(this.clock), sc: [T[0].sc, T[1].sc], pen: T.map(x => x.pens.filter(e => !e.wait).map(e => [Math.ceil(e.left), e.card.num])), pull: T.map(x => x.pull ? 1 : 0),
      m: this.msg ? [this.msg.id, this.msg.title, this.msg.text, this.msg.tone] : null, ev: this.ev.slice(-6), h: this.H.map(h => [h.id, h.pi, this.ctx(h), ...this.aimP(h)]), gt: this.st === 'goal' ? Math.round(this.sT * 100) / 100 : 0, gi: this.st === 'goal' ? this.gi : null, d0: this.dir(0), fo: this.st === 'bully' ? (this.fo.on ? 2 : 1) : 0, dl: this.delayed ? this.delayed.t : -1, av: this.adv ? 1 : 0,
      ps: this.b.passTo ? this.b.passTo.id : -1, sk: this.st === 'goal' && this.scorer ? this.scorer.id : -1, pt: this.st === 'pen' && this.pen ? this.pen.t : -1, w: this.st === 'over' && this.win !== undefined ? this.win : -1, so: this.so ? this.so.res : null, stat: this.st === 'break' || this.st === 'over' ? T.map(x => [x.shots, x.saves, Math.round(x.poss), x.bw, x.pim, x.goals.slice(-8), x.tr]) : null,
      dr: r ? { k: r.k, t: Math.round(r.t * 10) / 10, left: Math.ceil(r.left), pts: r.pts, pen: r.pen, i: r.i, lit: r.lit, res: r.res, done: r.done, score: r.score, n: r.n } : null };
  }
}
function segY(bx, by, gx, x) { const f = (x - bx) / ((gx - bx) || 1e-6); return by + (0 - by) * f; }
const PEN_X = 5;
root.FB = { Match, aimAt, R, A, DIFF, FOUL, rink, clamp, hyp, angd };
})(typeof window !== 'undefined' ? window : globalThis);
