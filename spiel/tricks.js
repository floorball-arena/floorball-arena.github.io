'use strict';
/* Floorball Arena: Tricks, Trickschule und Trick-Show. Erweitert die Spiel-Logik aus sim.js (ohne Grafik, läuft auch in Node).
   Regeln 2026: Der Ball darf mit dem Stock nur unter Kniehöhe gespielt werden, der Zorro ist im Penalty nur einmal erlaubt. */
(function (root) {
const { Match, R, A, clamp, hyp, angd } = root.FB, PI = Math.PI, rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, k) => a + (b - a) * k;
Object.assign(A, { ZIEH: 15, TUN: 16, BACK: 17, LUPF: 18, ZOR: 19, BAND: 20, FAKE: 21 }); // 14 + Nummer des Tricks

/* n Name, d Dauer in Sekunden, st Ausdauer, p Punkte in der Trick-Show, g Geste, w Wirkung, free: ab welchem Anteil schießen und passen wieder geht */
const TRICKS = [
  { n: 'Drehung', d: .42, st: .07, p: 10, free: 0, g: 'Tippe kurz auf den Trick-Button.', w: 'Schirmt den Ball ab und klappt immer.' },
  { n: 'Zieher', d: .42, st: .06, p: 20, free: .5, g: 'Wisch auf dem Trick-Button quer zur Laufrichtung.', w: 'Gut, wenn der Gegner auf dich zustürmt.' },
  { n: 'Tunnel', d: .54, st: .07, p: 30, free: .9, g: 'Wisch auf dem Trick-Button in Laufrichtung.', w: 'Durch die Beine. Gut, wenn der Gegner vor dir steht.' },
  { n: 'Stopp-Trick', d: .5, st: .06, p: 20, free: .6, g: 'Wisch auf dem Trick-Button gegen die Laufrichtung.', w: 'Gut, wenn der Gegner mit dir mitsprintet. Er läuft ins Leere.' },
  { n: 'Lupfer', d: .6, st: .08, p: 40, free: .9, g: 'Tippe zweimal schnell auf den Trick-Button.', w: 'Über den Schläger. Gut, wenn der Gegner gerade klaut oder blockt.' },
  { n: 'Zorro', d: 1, st: .1, p: 40, free: .45, g: 'Halte den Trick-Button gedrückt.', w: 'Der Ball klebt auf Kniehöhe an der Kelle. Keiner kommt dran.' },
  { n: 'Bandentrick', d: .7, st: .07, p: 40, free: .9, g: 'Lauf dicht an der Bande entlang und wisch in Laufrichtung.', w: 'Doppelpass mit der Bande, am Gegner vorbei.' },
  { n: 'Schusstäuschung', d: .38, st: .04, p: 20, free: .5, g: 'Halte Rot, zieh den Daumen vom Tor weg und lass los.', w: 'Gegner gehen in den Block, der Torhüter springt zu früh.' },
  { n: 'Trickschuss', d: 0, st: 0, p: 50, free: 0, g: 'Schieß gleich nach einem gelungenen Trick.', w: 'Genauer, und der Torhüter reagiert später.' }];
const LESSON = [0, 1, 3, 2, 4, 5, 7, 6, 8], NEED = 2;

const M = {
  spin(p) { return this.trick(p, 0); },
  busy(p) { const K = p.tk; return !!K && (this.T - K.t0) / K.d < TRICKS[K.k].free; },
  /* Geste in einen Trick übersetzen. v.k: Nummer (Tippen 0, doppelt 4, halten 5, täuschen 7), v.a: Wischrichtung auf dem Feld */
  tryTrick(p, v, h) {
    let k = clamp(v.k | 0, 0, 7), sg = 0; const ws = p.y < 0 ? -1 : 1, wall = R.HY - Math.abs(p.y) < 2.6 && Math.abs(p.x) < 15.5 && Math.abs(Math.cos(p.dir)) > .55;
    if (h && h.in.h > 0 || k === 7) { k = 7; if (h && this.st !== 'pen' && this.tooHigh(p, h.in.h)) { p.act = 0; return this.foul('high', p, null, { x: p.x, y: p.y }); } } // auch angetäuschte Schüsse dürfen nicht zu hoch ausgeholt werden
    else if (v.a !== undefined) {
      const r = angd(v.a, p.dir), c = Math.cos(r);
      sg = r > 0 ? 1 : -1; k = wall && (c > .6 || Math.sin(v.a) * ws > .6) ? 6 : c > .6 ? 2 : c < -.6 ? 3 : 1;
    } else if (k === 2 && wall) k = 6;
    this.trick(p, k, sg);
  },
  trick(p, k, sg = 0) {
    const b = this.b, T = this.T, pen = this.st === 'pen', conv = k === 4 && p.act === A.SPIN && p.aT < .38; if (b.own !== p || p.goalie || p.stun > 0 || p.sw || p.tk && !conv) return false;
    if (pen) { if (k === 3 || k === 6 || k === 5 && this.pen.zor) k = 1; if (k === 5) this.pen.zor = true; if (!sg) sg = Math.random() < .5 ? 1 : -1; }
    const X = TRICKS[k]; if (!conv && (p.trick > 0 || p.card.stam < .06)) return false;
    const c = Math.cos(p.dir), n = Math.sin(p.dir), tec = this.sk(p, 'tec'), hum = p.hum >= 0, dr = this.dr && this.o.mode === 'train' ? this.dr : null, same = p.lt === k && T - p.ltT < 4;
    let q = null, qd = k === 7 ? 3.6 : 2.5, qs = 1; for (const o of this.field(1 - p.t)) { if (o.stun > .2 || o.goalie) continue; const dx = o.x - p.x, dy = o.y - p.y, l = hyp(dx, dy), f = (dx * c + dy * n) / (l || 1); if (l < qd && (f > .1 || k === 3 || k === 5)) { qd = l; q = o; qs = -dx * n + dy * c > 0 ? 1 : -1; } }
    let s = 1; if (q) {
      const cl = ((p.x - q.x) * q.vx + (p.y - q.y) * q.vy) / (qd || 1), low = q.act === A.TACKLE || q.act === A.BLOCK, run = hyp(q.vx, q.vy) > 3.5;
      s = [1, .8 + (cl > 2.5 ? .12 : 0), .74 + (run ? 0 : .13) - (low ? .3 : 0), .78 + (run ? .14 : 0), .68 + (low ? .27 : 0), .84, .85, .76][k] + .15 * tec - .13 * this.sk(q, 'abw') - (same && k ? .22 : 0);
      if (hum) s += [.1, .05, .02, 0, 0][this.o.diff] || 0; else if (q.hum >= 0 || this.H.some(h => h.t !== p.t)) s -= .1; if (dr) s += .08;
    } else if (k === 5) s = .94 + .06 * tec;
    const ok = !k || dr && dr.k === 'school' || Math.random() < clamp(s, .15, .97);
    p.lt = k; p.ltT = T; p.trick = X.d + (k ? same ? .9 : .28 : .98) - .35 * Math.max(0, tec); if (!conv) p.card.stam = Math.max(0, p.card.stam - X.st); p.inv = ok ? X.d + .06 : .12; p.wind = null; p.buf = null;
    this.act(p, k ? 14 + k : A.SPIN, X.d); p.cb = ok ? p.cbT > T ? Math.min(9, p.cb + 1) : 1 : 0; p.cbT = T + X.d + 1.9; if (ok && hum) p.tsh = T + X.d + .85; // nur für Menschen, sonst wird die KI auf „Schwer“ zu stark
    if (k) p.tk = { k, a: p.dir, sg: sg || (q ? -qs : -p.hand), t0: T, d: X.d, v: hyp(p.vx, p.vy), q, x: b.x, y: b.y, f: !ok, w: 0 };
    let beat = false;
    if (ok && q && k && k !== 5 && k !== 7) { q.stun = Math.max(q.stun, q.hum >= 0 ? .2 : .42); p.thru = q; p.thT = T + X.d + .35; beat = true; }
    if (ok && k === 7) { // wer nah dran ist, geht runter, der Torhüter verlagert sein Gewicht
      if (q) { if (q.hum >= 0) q.stun = .22; else { this.act(q, A.BLOCK, .7); q.cool = .8; } beat = true; } const g = this.gk(1 - p.t);
      if (g && hyp(g.x - p.x, g.y - p.y) < 13 && Math.random() < .62 + .2 * tec - .15 * this.sk(g, 'ruh')) { g.fk = T + .8; g.fs = Math.random() < .5 ? -1 : 1; this.act(g, g.fs * this.dir(p.t) > 0 ? A.SAVE_L : A.SAVE_R, .5); }
    }
    if (beat) { this.teams[p.t].tr++; this.stat(p, 'tr'); }
    this.E('tk', p.cb * 10000 + p.id * 100 + (hum ? 50 : 0) + (ok ? 20 : 0) + k); if (dr && ok && p.t === 0) this.drillTrick(p, k, beat, p.cb); return true;
  },
  tkMove(p, v) { // Laufweg während des Tricks: [vx, vy] oder null, wenn er vorbei ist
    const K = p.tk, u = (this.T - K.t0) / K.d, k = K.k;
    if (this.b.own !== p || u >= 1 || !this.isLive() || p.stun > 0) { p.tk = null; if (p.act > 14) p.act = 0; p.ai.t = 0; return null; }
    if (K.f && u > .3) { this.tkLose(p, K); return [0, 0]; }
    const c = Math.cos(K.a), n = Math.sin(K.a), sn = Math.sin(2 * PI * u); let fw = 0, sd = 0;
    if (k === 5) return [p.mx * v * .92, p.my * v * .92]; if (k === 7) return [p.mx * v * .5, p.my * v * .5]; if (k === 3) { if (u > .5) return [p.mx * v * 1.1, p.my * v * 1.1]; fw = -2.8; }
    if (k === 1) { fw = Math.max(K.v * .55, 2.2); sd = (this.st === 'pen' ? 4.2 : 6.2) * Math.sin(PI * Math.min(1, u * 1.15)); }
    if (k === 2 || k === 4) { fw = Math.max(K.v, 5); sd = u < .5 ? 3.9 * sn : 2 * sn; } if (k === 6) { fw = Math.max(K.v, 5.8); sd = -1.6 * sn * (p.y < 0 ? -1 : 1) * (c < 0 ? -1 : 1) * K.sg; }
    return [c * fw - n * sd * K.sg, n * fw + c * sd * K.sg];
  },
  tkLose(p, K) { const b = this.b, q = K.q; p.tk = null; p.act = 0; p.stun = .28; p.trick = .7; p.inv = 0; p.cb = 0; p.tsh = 0; if (q && !q.out && !q.hid && q.stun <= 0 && hyp(q.x - p.x, q.y - p.y) < 2 && Math.random() < .6) { b.own = null; this.take(q); this.teams[q.t].bw++; this.stat(q, 'st'); } else { const a = K.a + rnd(-1.3, 1.3), s = rnd(2.5, 4.5); this.free(p, Math.cos(a) * s, Math.sin(a) * s, 0, 'loose'); } },
  tkBall(p) { // Weg des Balls während des Tricks: [x, y, z]
    const K = p.tk, u = clamp((this.T - K.t0) / K.d, 0, 1), h = p.hand, S = Math.sin(PI * u), k = K.k, z0 = R.BR;
    if (k === 1) { const [x, y] = this.blade(p, .74 - .2 * S, .3 + (K.sg * h * .95 - .3) * S); return [x, y, z0]; }
    if (k === 3) { const f = u < .45 ? lerp(.76, .18, u / .45) : lerp(.18, .76, (u - .45) / .55), [x, y] = this.blade(p, f, .3); return [x, y, z0]; }
    if (k === 5) { const t = Math.cos(2 * PI * u), [x, y] = this.blade(p, .76 + .2 * (1 - t * t), .3 * (1 - S) + .9 * t * S); return [x, y, z0 + .36 * Math.min(1, S * 1.8)]; } // einmal hin und zurück, unter Kniehöhe
    if (k === 7) { const [x, y] = this.blade(p, .76 - .26 * S, .3 + .12 * S); return [x, y, z0]; }
    const [ex, ey] = this.blade(p), c = Math.cos(K.a), n = Math.sin(K.a);
    if (k === 6) { const wx = K.x + 2.3 * (c < 0 ? -1 : 1), wy = (p.y < 0 ? -1 : 1) * (R.HY - .06); if (u < .5) return [lerp(K.x, wx, u * 2), lerp(K.y, wy, u * 2), z0]; if (!K.w) { K.w = 1; this.E('board', .6); } return [lerp(wx, ex, u * 2 - 1), lerp(wy, ey, u * 2 - 1), z0]; }
    const q = K.q, qx = q && !K.f ? q.x : K.x + c * 1.5, qy = q && !K.f ? q.y : K.y + n * 1.5, mx = qx + c * .6, my = qy + n * .6, z = k === 4 ? z0 + .8 * S : z0; let x, y;
    if (u < .45) { x = lerp(K.x, qx, u / .45); y = lerp(K.y, qy, u / .45); } else if (u < .7) { x = lerp(qx, mx, (u - .45) / .25); y = lerp(qy, my, (u - .45) / .25); } else { x = lerp(mx, ex, (u - .7) / .3); y = lerp(my, ey, (u - .7) / .3); }
    if (Math.abs(x) > R.GX - .5 && Math.abs(p.x) < R.GX - .5 && Math.abs(y) < R.GW + .5) x = Math.sign(x) * (R.GX - .5); return [x, y, z];
  },
  aiTrick(p, q, nd, D) { // KI entscheidet, ob und welchen Trick sie versucht
    if (p.trick > 0 || p.tk || !q) return false; if (nd < 1.25 && Math.random() < .22 * D.spd) { this.trick(p, 0); return false; }
    const c = Math.cos(p.dir), n = Math.sin(p.dir), f = ((q.x - p.x) * c + (q.y - p.y) * n) / (nd || 1), lv = [.3, .6, .6, .8, .65][this.o.diff] || .8; if (nd > 2.3 || f < .1 || Math.random() > (.12 + .1 * this.sk(p, 'tec')) * lv) return false;
    const cl = ((p.x - q.x) * q.vx + (p.y - q.y) * q.vy) / (nd || 1), low = q.act === A.TACKLE || q.act === A.BLOCK, wall = R.HY - Math.abs(p.y) < 2.4 && Math.abs(p.x) < 14 && Math.abs(c) > .6;
    return this.trick(p, low ? 4 : wall ? 6 : cl > 2.5 ? 1 : Math.random() < .6 ? 2 : Math.random() < .7 ? 1 : 5);
  },
  aiFake(p, nd) { return p.trick <= 0 && !p.tk && nd < 3.4 && Math.random() < .14 * ([.3, .7, 1, 1, 1.2][this.o.diff] || 1) && this.trick(p, 7); },
  trickShot(p) { this.b.ts = 1; p.tsh = 0; this.E('tk', Math.max(1, p.cb) * 10000 + p.id * 100 + (p.hum >= 0 ? 50 : 0) + 20 + 8); if (this.dr && this.o.mode === 'train') this.drillTrick(p, 8, false, p.cb); },

  /* ---------- Trickschule und Trick-Show ---------- */
  dummy(p) { const me = this.P[3], d = hyp(me.vx, me.vy) > 1 ? Math.atan2(me.vy, me.vx) : me.dir; let x = me.x + Math.cos(d) * 3.2, y = me.y + Math.sin(d) * 3.2; const l = hyp(p.x - me.x, p.y - me.y), a = Math.abs(angd(Math.atan2(p.y - me.y, p.x - me.x), d)); x = clamp(x, -15, 15); y = clamp(y, -8.6, 8.6); if (l < 3.4 && a < 1) { p.mx = p.my = 0; p.sp = false; } else this.go(p, x, y, l > 5, .8); }, // Sparringspartner bleibt vor dir
  trickDrill(k, me, show) { const r = this.dr; r.combo = 0; me.x = k === 'school' ? -8 : -2; if (k === 'school') { r.lit = LESSON[0]; r.left = 0; const q = show(this.P[7], -4, 0); q.dum = true; } else { show(this.P[6], 15.4, 0); show(this.P[7], 6, 2.5); show(this.P[8], 9, -2.5); } },
  drillTrick(p, k, beat, cb) {
    const r = this.dr; if (!r || r.done) return;
    if (r.k === 'school') { if (k !== r.lit || r.nx) return; r.n++; this.E('ding', r.n / NEED); if (r.n < NEED) return; r.nx = 1.1; this.say(TRICKS[k].n + ' sitzt', '', 'goal', 1.1); }
    if (r.k === 'show') { const X = TRICKS[k], v = Math.round(X.p * (r.last === k ? .5 : 1) * (beat ? 1.5 : 1) * Math.min(5, Math.max(1, cb)) / 5) * 5; r.last = k; r.pts += v; r.n++; this.E('ding', Math.min(1, cb / 5)); this.say('+' + v, X.n + (cb > 1 ? ', Kombo ×' + Math.min(5, cb) : ''), 'goal', 1); }
  },
  trickStep(r, dt) { if (r.k === 'school' && r.nx) { r.nx -= dt; if (r.nx <= 0) { r.nx = 0; r.n = 0; r.i++; if (r.i >= LESSON.length) { r.pts = r.i; return this.drillEnd(); } r.lit = LESSON[r.i]; } } }
};
for (const k in M) Object.defineProperty(Match.prototype, k, { value: M[k], writable: true, configurable: true });
Object.assign(root.FB, { TRICKS, LESSON, NEED });
})(typeof window !== 'undefined' ? window : globalThis);
