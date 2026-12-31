'use strict';
/* Floorball Arena: Szenen in der Drittelpause und nach dem Spiel. Abgang zur Bank, Kabinenkreis hinter der Statistik, Siegerjubel und der Blick vom eigenen Tor zum neuen Drittel */
{
const A = window.FBApp, { $, HOOK } = A, { A: P, clamp } = FB, F = Math.PI / 2, lerp = (a, b, t) => a + (b - a) * t, ez = t => t * t * (3 - 2 * t), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const film = () => !!A.S.cine && !still, side = (h, t) => (t === 0 ? h.d0 : -h.d0) > 0 ? -1 : 1; // auf welcher Seite die Bank steht
let bk = null;
const wipe = f => { if (still) return f(); bk.w = { t: .27, f }; const e = $('gsw'); e.className = ''; void e.offsetWidth; e.className = 'on'; A.sfx('swish'); };
const lab = () => { $('gsl').textContent = 'Überspringen'; $('gsg').innerHTML = window.GP.use ? window.GP.glyph(0) : ''; };
function board(h, over) { // Bauchbinde mit Spielstand
  const G = A.G, T = G.teams.map(A.tm), s = h.so && over ? h.sc : h.sc; $('brk').innerHTML = '<small></small><div><i></i><b></b><b></b><i></i></div>'; const e = $('brk'), [l, r] = e.querySelectorAll('i'), [x, y] = e.querySelectorAll('b'); e.querySelector('small').textContent = over ? T[h.w].n + ' gewinnt!' : h.per < 3 ? 'Ende ' + h.per + '. Drittel' : 'Unentschieden, es gibt Verlängerung';
  [[l, T[0]], [r, T[1]]].forEach(([q, t]) => { q.textContent = t.n; q.style.background = t.shirt; q.style.color = t.num && t.num !== t.shirt ? t.num : A.inkOn(t.shirt); }); x.textContent = s[0]; y.textContent = s[1]; e.hidden = false;
}
const C = HOOK.cut = {
  start(h, panel) { const G = A.G, over = h.st === 'over'; bk = G.bk = { t: 0, T: 0, ph: 0, over, team: over ? h.w : G.my, side: side(h, over ? h.w : G.my), d0: h.d0, panel }; document.body.classList.toggle('bk', film()); },
  /* Phasen: 0 letzter Blick aufs Feld, 1 Szene mit Bauchbinde, 2 Statistik, 3 Blick zum neuen Drittel */
  step(dt, h) {
    const G = A.G; bk = G.bk; if (!bk) return; bk.t += dt; bk.T += dt; if (bk.w && (bk.w.t -= dt) <= 0) { const f = bk.w.f; bk.w = null; f(); if (!G.bk) return; }
    if (bk.ph === 0 && !bk.w && bk.t > (bk.over ? 1.5 : 1.1)) { if (!film()) return this.stats(); $('gs').hidden = false; $('gsx').hidden = true; $('gsk').hidden = true; wipe(() => { bk.ph = 1; bk.t = 0; bk.sn = 1; board(A.G.h, bk.over); $('gsk').hidden = false; lab(); if (bk.over && A.view) { A.view.joyT = bk.team; A.roar(.8, .2); } }); }
    if (bk.ph === 1 && !bk.w && bk.t > (bk.over ? 4.8 : 3.7)) this.skip(); if (bk.ph === 1 && bk.gp !== window.GP.use) { bk.gp = window.GP.use; lab(); }
    if (bk.ph === 1 && bk.over && A.view && !bk.cf && bk.t > .15) { bk.cf = 1; A.view.confetti(A.tm(G.teams[bk.team]).shirt); }
    if (bk.ph === 3 && !bk.w && (bk.t > 2.35 || h.st !== 'setup')) this.reset();
  },
  skip() { if (!bk || bk.ph !== 1 || bk.w || bk.t < .5) return; $('gsk').hidden = true; if (bk.over) { this.stats(); return; } wipe(() => { bk.sn = 1; this.stats(); }); },
  stats() { bk.ph = 2; bk.t = 0; $('brk').hidden = true; $('gsk').hidden = true; const G = A.G; if (!A.cur || A.cur === 'end') bk.panel(G && G.h); },
  live() { return !!(A.G && A.G.bk && (A.G.bk.ph === 1 || A.G.bk.w && A.G.bk.ph === 0)); },
  end(h) { // Anpfiff zum nächsten Drittel
    if (!bk) return; if (!film() || bk.over || h.st !== 'setup') return this.reset(); bk.ph = 3; bk.t = 0; bk.sn = 1; $('gs').hidden = false; $('gsx').hidden = true; $('gsk').hidden = true; $('brk').hidden = true; const e = $('gsw'); e.className = ''; void e.offsetWidth; e.className = 'on'; A.sfx('swish');
  },
  reset() { const was = bk; bk = null; if (A.G) A.G.bk = null; $('brk').hidden = true; document.body.classList.remove('bk'); if (was) { $('gs').hidden = true; if (A.view) A.view.snap = true; } },
  /* Liefert Kamera und gestellte Figuren für die Szene, sonst null */
  view(b, h) {
    const G = A.G, q = G.bk; if (!q || q.ph === 0) return null; const t = q.t, T = q.T, w = innerWidth, asp = w / innerHeight, tall = asp < .9, my = q.team, op = 1 - my, cx = q.side * 5, sn = q.sn; q.sn = 0;
    if (q.ph === 3) { const d = my === 0 ? h.d0 : -h.d0, u = ez(clamp(t / 2.3, 0, 1)); return { snap: sn, c: [-d * lerp(19, 18.3, u), lerp(1.15, 2.5, u), lerp(2.2, .7, u), -d * lerp(13, 6, u), lerp(.8, .5, u), 0, tall ? 62 : 44] }; }
    if (q.ph === 2 && !film() && !q.over) return null;
    const p = b.p.map(x => [30, 30, 0, 0, 0, 8, x[6], 1]), put = (i, x, y, dir, act = 0, pr = 0) => { p[i] = [x, y, dir, act, pr, i % 6 ? 0 : 1, b.p[i][6], 1]; }; let c, sh = w > 700 && A.cur === 'end' ? $('end').offsetWidth / 2 / w : 0;
    if (q.over) { // Sieger feiern vor ihren Fans, die anderen lassen die Köpfe hängen
      const O = [[.05, .35, P.JOY], [-1.0, .1, P.FIST], [1.05, .05, P.FIST], [-2.05, -.3, P.JOY], [2.1, -.35, P.RUN], [-.5, -1.25, P.FIST]], k = [3, 4, 5, 1, 2, 0]; k.forEach((n, i) => { const [x, y, a] = O[i]; put(my * 6 + n, x, -2 + y, F + x * -.09, a, T * (a === P.JOY ? .22 : .3) + i * .37); });
      for (let n = 1; n < 6; n++) { const i = op * 6 + n; put(i, -5.2 + n * 1.7 + Math.min(T, 9) * .25, -7.4 + (n % 2) * .7, .2 + n * .5, P.SAD); }
      const s = Math.sin(T * .22) * 1.5; c = [s, 1.0 + .1 * Math.sin(T * .3), tall ? 6.4 : 3.6, 0, 1.12, -2, tall ? 50 : 40]; }
    else if (q.ph === 1) { // Abgang zur Bank
      const O = [[0, 0], [-1.2, .75], [1.25, .6], [-2.35, 1.5], [2.4, 1.35], [.45, 1.9]], k = [3, 4, 5, 1, 2, 0], y = -.4 - 1.35 * t; k.forEach((n, i) => put(my * 6 + n, cx + O[i][0], y + O[i][1] * 1.05, -F - O[i][0] * .035, P.WALK)); for (let n = 1; n < 6; n++) put(op * 6 + n, -cx + (n - 3) * 1.25, 1.6 + (n % 2) * .9 - 1.2 * t, -F, P.WALK);
      const u = ez(clamp(t / 3.8, 0, 1)); c = [cx + lerp(-1.9, 1.25, u), lerp(.75, 1.35, u), lerp(-7.3, -9.2, u), cx, lerp(.95, 1.1, u), y + .3, tall ? 58 : 40]; }
    else { // Besprechung im Kreis
      const y0 = -4.6; for (let n = 0; n < 6; n++) { const a = n * Math.PI / 3 + .35; put(my * 6 + n, cx + Math.cos(a) * .86, y0 + Math.sin(a) * .86, a + Math.PI, P.HUDDLE, T); } const a = F - .75 + .5 * Math.sin(T * .11), r = tall ? 6.2 : 4.7; c = [cx + Math.cos(a) * r, 1.3 + .15 * Math.sin(T * .17), y0 + Math.sin(a) * r, cx, .98, y0, tall ? 52 : 38]; }
    if (sh) { const fx = c[3] - c[0], fz = c[5] - c[2], l = Math.hypot(fx, fz), o = Math.min(.34, sh) * 2 * l * Math.tan(c[6] * Math.PI / 360) * asp; c[3] += fz / l * o; c[5] -= fx / l * o; }
    const f = { t: b.t, b: [0, 0, .04], o: -1, r: [cx - q.side * 4.5, 2.5, 0], p }; return { f, c, snap: sn, ref: !q.over };
  }
};
}
