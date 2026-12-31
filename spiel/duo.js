'use strict';
/* Floorball Arena: zu zweit am gleichen Gerät. Seitenwahl wie auf der Konsole, je Mensch ein eigenes Steuergerät (Controller, halbe Tastatur oder Touch) */
{
const A = window.FBApp, { $, S, HOOK, TEAMS, Match, mkPad, ctlOf, Pad, LBL } = A, GP = window.GP, solo = Pad.w, COL = ['#ffd21f', '#35d0ff', '#ff8ad8', '#9bf07a'];
const SVG = d => `<svg viewBox="0 0 64 44" aria-hidden="true">${d}</svg>`;
const ICO = {
  pad: SVG('<path d="M18 6c4-2 24-2 28 0 7 1 11 12 13 24 1 9-8 12-12 5l-4-6H21l-4 6c-4 7-13 4-12-5C7 18 11 7 18 6z" fill="currentColor"/><g fill="#0b1d44"><path d="M17 14h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/><circle cx="45" cy="14.500" r="2.300"/><circle cx="45" cy="25.500" r="2.300"/><circle cx="39.500" cy="20" r="2.300"/><circle cx="50.500" cy="20" r="2.300"/></g>'),
  key: SVG('<rect x="3" y="8" width="58" height="29" rx="5" fill="currentColor"/><path fill="#0b1d44" d="M9 14h6v5H9zM18 14h6v5h-6zM27 14h6v5h-6zM36 14h6v5h-6zM45 14h10v5H45zM9 22h9v5H9zM21 22h6v5h-6zM30 22h6v5h-6zM39 22h6v5h-6zM48 22h7v5h-7zM18 30h28v3.500H18z"/>'),
  tap: SVG('<path fill="currentColor" d="M27 3a4 4 0 0 1 8 0v16l12 3c4 1 5 3 4 7l-3 13H28L17 29c-2-3 1-6 4-4l6 4z"/>')
};
const KL = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', ShiftLeft: 's' }, AL = { KeyF: 'shoot', KeyG: 'pass', KeyH: 'trick', KeyR: 'thru', KeyT: 'lob' }, KR = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', ShiftRight: 's', Numpad0: 's' }, AR = { Comma: 'shoot', Period: 'pass', Slash: 'trick', KeyL: 'thru', Semicolon: 'lob', Numpad4: 'thru', Numpad5: 'lob', Numpad1: 'shoot', Numpad2: 'pass', Numpad3: 'trick' }, AX = { Space: 'shoot', KeyE: 'pass', KeyQ: 'trick', KeyF: 'lob' };
const D = { at: {}, ok: {}, pads: [], kb: matchMedia('(any-hover:hover) and (any-pointer:fine)').matches, sig: '', H: null };
if (!['so', 'five'].includes(S.dk)) S.dk = 'five'; if (![3, 5, 10].includes(S.son)) S.son = 5;
const PNAME = { xb: 'Xbox-Controller', ps: 'PlayStation-Controller', nt: 'Nintendo-Controller' };
function devs() {
  const L = D.pads.map((p, i) => ({ id: 'p' + p.i, k: 'pad', idx: p.i, type: p.type, n: 'Controller ' + (i + 1), t: PNAME[p.type] + ': Stick nach links oder rechts' }));
  if (D.kb) L.push({ id: 'kl', k: 'key', n: 'Tastatur links', t: 'WASD laufen, F Schuss, G Pass, R Laufpass, T hoher Pass, H Trick, Umschalt sprinten' }, { id: 'kr', k: 'key', n: 'Tastatur rechts', t: 'Pfeile laufen, Komma Schuss, Punkt Pass, L Laufpass, Ö hoher Pass, Minus Trick, Umschalt sprinten' });
  if (navigator.maxTouchPoints > 0) L.push({ id: 't1', k: 'tap', n: 'Touch 1', t: 'Joystick und Buttons auf dem Bildschirm' }, { id: 't2', k: 'tap', n: 'Touch 2', t: 'Dann teilt ihr euch den Bildschirm' });
  return L;
}
const side = d => D.at[d.id], onSide = t => devs().filter(d => side(d) === t), max = () => S.dk === 'so' ? 1 : 2;
function move(d, dir) { // dir -1 links, 1 rechts
  if (!d) return; const o = side(d), n = o === undefined ? (dir < 0 ? 0 : 1) : o === 0 ? (dir > 0 ? undefined : 0) : dir < 0 ? undefined : 1; if (n === o) return; if (n !== undefined && onSide(n).length >= max()) return A.toast(max() > 1 ? 'Pro Team können höchstens zwei Leute spielen.' : 'Hier spielt schon jemand. Nimm die andere Seite.');
  n === undefined ? delete D.at[d.id] : D.at[d.id] = n; delete D.ok[d.id]; A.sfx('tick'); draw();
}
function ready(d) { if (!d) return; if (side(d) === undefined) return A.toast('Such dir zuerst eine Seite aus.'); D.ok[d.id] = !D.ok[d.id]; A.sfx('ok'); draw(); const L = devs().filter(x => side(x) !== undefined); if (L.every(x => D.ok[x.id] || x.k === 'tap')) start(); }
function team(t, dir) { const k = t ? 'tb' : 'ta', o = t ? 'ta' : 'tb'; do S[k] = (S[k] + dir + TEAMS.length) % TEAMS.length; while (S[k] === S[o]); A.save(); A.drawTeams(); A.lobby(); A.sfx('tick'); draw(); }
function draw() {
  if (A.cur !== 'sides') return; const L = devs(), so = S.dk === 'so', emp = [0, 1].map(t => !onSide(t).length); D.sig = L.map(d => d.id).join();
  $('sdt').innerHTML = [0, 1].map(t => { const T = TEAMS[t ? S.tb : S.ta]; return `<div class="sdn s${t}" style="--c:${T.shirt};--ci:${T.num}">${A.jersey(T)}<div><b>${T.n}</b><span>${emp[t] ? 'Hier spielt die KI' : onSide(t).map(d => d.n).join(' und ')}</span></div><div class="sdb"><button data-tm="${t}:-1" aria-label="Vorheriges Team">‹</button><button data-tm="${t}:1" aria-label="Nächstes Team">›</button></div></div>`; }).join('');
  const box = $('sdl'), keep = new Set(); L.forEach(d => { let e = box.querySelector(`[data-d="${d.id}"]`); if (!e) { e = document.createElement('div'); e.className = 'sdr'; e.dataset.d = d.id; e.innerHTML = `<button class="l" data-mv="${d.id}:-1" aria-label="${d.n} nach links"></button><button class="r" data-mv="${d.id}:1" aria-label="${d.n} nach rechts"></button><div class="chip">${ICO[d.k]}<b></b><em></em></div><p></p>`; box.append(e); }
    keep.add(e); e.style.order = L.indexOf(d); const s = side(d); e.className = 'sdr ' + (s === undefined ? 'mid' : s ? 'rt' : 'lt') + (D.ok[d.id] ? ' ok' : ''); e.querySelector('b').textContent = d.n; e.querySelector('em').textContent = D.ok[d.id] ? 'Bereit' : ''; e.querySelector('p').textContent = d.t; });
  [...box.children].forEach(e => { if (!keep.has(e)) e.remove(); }); $('sde').hidden = L.length > 1;
  $('sdhint').innerHTML = D.pads.length ? `<span>${GP.stick('L')} Seite wählen</span><span>${GP.glyph(0)} Bereit</span><span>${GP.glyph(9)} Anpfiff</span>` : ''; $('sdki').hidden = !(emp[0] !== emp[1]); $('sdlen').hidden = so; $('sdson').hidden = !so;
  const n = L.filter(d => side(d) !== undefined).length, go = $('sdgo'); go.disabled = !n; go.textContent = !n ? 'Wählt zuerst eine Seite' : so ? 'Penaltyschießen starten' : 'Anpfiff'; redraws.forEach(f => f());
}
const put = k => v => { S[k] = v; A.save(); }; const redraws = [A.seg('sdk', () => [['five', '5 gegen 5'], ['so', 'Penaltyschießen']], () => S.dk, v => { put('dk')(v); for (const t of [0, 1]) onSide(t).slice(max()).forEach(d => { delete D.at[d.id]; }); D.ok = {}; setTimeout(draw, 0); }), A.seg('sdlens', A.LEN, () => S.per, put('per')), A.seg('sdsons', () => [[3, '3'], [5, '5'], [10, '10']], () => S.son, put('son')), A.seg('sdkis', A.D3, () => S.diff, put('diff'))];
$('sides').addEventListener('click', e => { const b = e.target.closest('[data-mv],[data-tm]'); if (!b) return; if (b.dataset.mv) { const [id, v] = b.dataset.mv.split(':'); move(devs().find(d => d.id === id), +v); } else { const [t, v] = b.dataset.tm.split(':'); team(+t, +v); } }); $('sdgo').onclick = () => start();
HOOK.sides = () => { D.pads = GP.known(); D.ok = {}; for (const k in D.at) if (!devs().some(d => d.id === k)) delete D.at[k]; draw(); };
HOOK.sidePads = L => { // Controller in der Seitenwahl
  const k = L.map(p => p.i + p.type).join(); if (k !== D.pk) { D.pk = k; D.pads = L.map(p => ({ i: p.i, type: p.type })); for (const x in D.at) if (x[0] === 'p' && !L.some(p => 'p' + p.i === x)) delete D.at[x]; if (L[0]) GP.type = L[0].type; draw(); }
  for (const p of L) { const d = devs().find(d => d.id === 'p' + p.i); if (!d) continue; const x = p.B[15] || p.lx > .55 ? 1 : p.B[14] || p.lx < -.55 ? -1 : 0, y = p.B[13] || p.ly > .7 ? 1 : p.B[12] || p.ly < -.7 ? -1 : 0, q = D['h' + p.i] || 0, n = x * 10 + y; if (n && n !== q) { if (x) move(d, x); else if (side(d) !== undefined) team(side(d), y); } D['h' + p.i] = n; if (p.hit(0)) return ready(d); if (p.hit(9)) return start(); if (p.hit(1)) { if (side(d) !== undefined) { delete D.at[d.id]; delete D.ok[d.id]; draw(); } else return A.show('menu'); } if (p.hit(4) || p.hit(5)) { const b = $('sdk').querySelector('[aria-pressed=false]'); if (b) b.click(); } }
};
HOOK.sideKey = e => { if (!D.kb) { D.kb = true; draw(); } if (e.repeat) return true; const c = e.code, L = devs(), l = L.find(d => d.id === 'kl'), r = L.find(d => d.id === 'kr'); if (c === 'KeyA' || c === 'KeyD') move(l, c === 'KeyA' ? -1 : 1); else if (c === 'ArrowLeft' || c === 'ArrowRight') move(r, c === 'ArrowLeft' ? -1 : 1); else if ((c === 'KeyW' || c === 'KeyS') && side(l) !== undefined) team(side(l), c === 'KeyW' ? -1 : 1); else if ((c === 'ArrowUp' || c === 'ArrowDown') && side(r) !== undefined) team(side(r), c === 'ArrowUp' ? -1 : 1); else if (c === 'KeyF') ready(l); else if (c === 'Comma' || c === 'Numpad1') ready(r); else if (c === 'Enter') start(); else return false; return true; };

/* ---------- Spiel ---------- */
const who = (H, t) => { const n = H.filter(h => h.t === t).map(h => h.id + 1); return n.length ? 'Spieler ' + n.join(' und ') : 'Die KI'; };
function start(again) {
  let H = again; if (!H) { const L = devs().filter(d => side(d) !== undefined); if (!L.length) return A.toast('Wählt zuerst eine Seite.'); H = []; for (const t of [0, 1]) for (const d of L) if (side(d) === t) H.push({ id: H.length, t, d }); }
  const tp = H.filter(h => h.d.k === 'tap'), main = tp.length === 1 ? tp[0] : null, so = S.dk === 'so'; if (tp.length > 2) return A.toast('Mehr als zwei Leute passen nicht auf den Touchscreen.'); halves.forEach(h => h.box.hidden = true);
  for (const h of H) { if (h === main) { h.C = Pad; Pad.w = ctlOf(h.id); } else if (h.d.k === 'tap') { const i = tp.indexOf(h); h.C = halves[i].use(h.id); } else h.C = mkPad(ctlOf(h.id), null); }
  const duo = { H, main: !!main, cols: COL, who: t => who(H, t) }, hum = H.map(h => ({ id: h.id, t: h.t }));
  if (tp.length > 1 && innerWidth < innerHeight) A.toast('Quer gehalten habt ihr mehr Platz.');
  A.begin({ duo, me: 0, my: H[0].t, m: new Match(Object.assign({ diff: S.diff, per: S.per, humans: hum }, so ? { so: S.son } : {})), teams: [S.ta, S.tb], again: () => start(H.map(h => ({ id: h.id, t: h.t, d: h.d }))) });
}
HOOK.duoOn = g => { D.H = g ? g.H : null; $('duo').hidden = !g; if (!g) { Pad.w = solo; halves.forEach(h => { h.box.hidden = true; }); return; } $('duo').innerHTML = [0, 1].map(t => `<div class="s${t}">${g.H.filter(h => h.t === t).map(h => `<div class="dc" data-h="${h.id}" style="--p:${COL[h.id]}">${ICO[h.d.k]}<b>Spieler ${h.id + 1}</b><em></em><u class="st"><i></i></u><u class="pw"><i></i></u></div>`).join('')}</div>`).join(''); g.H.forEach(h => { h.el = $('duo').querySelector(`[data-h="${h.id}"]`); h.C.reset(); }); };
const roleOf = c => c === 'gk' ? 'hält' : '';
HOOK.duoHud = h => { // Namensschilder: Rolle, Ausdauer, Schusskraft
  const G = A.G, P = G.b && G.b.p; for (const x of G.duo.H) { const q = h.h.find(e => e[0] === x.id); if (!q || !x.el) continue; const role = h.pt >= 0 ? q[2] === 'gk' ? 'hält' : 'schießt' : ''; if (x.r !== role) { x.r = role; x.el.children[2].textContent = role; } const c = x.C.ch ? x.C.charge() : 0; x.el.classList.toggle('ch', !!x.C.ch); x.el.classList.toggle('o', c > 1); x.el.children[4].firstElementChild.style.width = Math.min(100, c * 100) + '%'; if (P && q[1] >= 0) x.el.children[3].firstElementChild.style.width = P[q[1]][7] * 100 + '%'; if (x.C.lab) x.C.lab(h.pt >= 0 && q[2] === 'ball' ? 'penb' : q[2]); }
  const m = $('msg'); if (h.pt >= 0 && !m.hidden && m.firstElementChild.textContent === 'Penaltyschießen') { m.children[0].textContent = who(G.duo.H, h.pt) + ' schießt'; m.children[1].textContent = who(G.duo.H, 1 - h.pt) + ' hält. ' + h.m[2]; }
};
HOOK.duoEnd = (h, over) => { const G = A.G, w = G.duo.H, both = [0, 1].every(t => w.some(x => x.t === t)); return over && both ? who(w, h.w) + (w.filter(x => x.t === h.w).length > 1 ? ' gewinnen' : ' gewinnt') + ' gegen ' + who(w, 1 - h.w) : A.tm(G.teams[0]).n + ' gegen ' + A.tm(G.teams[1]).n; };
HOOK.duoPads = L => { const G = A.G; for (const h of G.duo.H) { if (h.d.k !== 'pad') continue; const p = L.find(p => p.i === h.d.idx); if (!p) { A.toast('Controller von Spieler ' + (h.id + 1) + ' getrennt'); h.C.reset(); return $('pause').click(); } if (p.hit(9)) return $('pause').click(); GP.play(h.C, p); } };
HOOK.duoIdx = () => A.G && A.G.duo ? A.G.duo.H.filter(h => h.d.k === 'pad').map(h => h.d.idx) : null;
HOOK.duoKey = (e, on) => { const c = e.code, K = D.H ? D.H.filter(h => h.d.k === 'key') : []; let hit = false; for (const h of K) { const l = h.d.id === 'kl', one = K.length === 1, m = one ? Object.assign({}, KL, KR) : l ? KL : KR, a = one ? Object.assign({}, AL, AR, AX) : l ? AL : AR; if (m[c]) { h.C.keys[m[c]] = on; hit = true; } else if (a[c]) { hit = true; if (!e.repeat) on ? h.C.down(a[c], 0, 0) : h.C.up(a[c]); } else if (one && on && !e.repeat && /^Digit[1-6]$/.test(c) && h.C.w.ctx() === 'ball') { const n = +c[5]; n === 6 && h.C.ch ? h.C.fake() : h.C.w.act('trick', { k: n === 6 ? 7 : n }); hit = true; } } return hit; };

/* ---------- Zwei Leute an einem Touchscreen: jeder bekommt eine Hälfte ---------- */
const halves = [0, 1].map(i => {
  const box = document.createElement('div'); box.className = 'hp h' + i; box.hidden = true; box.innerHTML = '<div class="hz"></div><div class="hjb"></div><div class="hjk"></div><button class="tb ht"><span>Trick</span></button><button class="tb hpa"><span>Pass</span></button><button class="tb hs"><span>Schuss</span></button>'; document.body.insertBefore(box, $('gs')); const [zone, base, knob, bt, bp, bs] = box.children, H = { box, C: null };
  zone.addEventListener('pointerdown', e => { const C = H.C; if (!C || C.jid !== null) return; C.jid = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch (x) { } const u = 62, q = zone.getBoundingClientRect(); C.ox = Math.max(q.left + u, Math.min(q.right - 10, e.clientX)); C.oy = Math.max(130, Math.min(innerHeight - u, e.clientY)); C.put(base, C.ox, C.oy); C.move(e); e.preventDefault(); });
  zone.addEventListener('pointermove', e => { if (H.C && e.pointerId === H.C.jid) H.C.move(e); }); const end = e => { const C = H.C; if (!C || e.pointerId !== C.jid) return; C.jid = null; C.jx = C.jy = 0; C.spj = false; C.home(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, end);
  for (const [b, k] of [[bs, 'shoot'], [bp, 'pass'], [bt, 'trick']]) { let pid = null; b.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch (x) { } b.classList.add('on'); H.C.down(k, e.clientX, e.clientY); }); b.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; if (k === 'shoot' && H.C.ch) { H.C.ch.dx = e.clientX - H.C.ch.x; H.C.ch.dy = e.clientY - H.C.ch.y; } if (k === 'trick') H.C.swipe(e.clientX, e.clientY); }); const up = e => { if (e.pointerId !== pid) return; pid = null; b.classList.remove('on'); H.C.up(k); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
  H.use = id => { box.hidden = false; box.style.setProperty('--p', COL[id]); const C = H.C = mkPad(ctlOf(id), { box, zone, base, knob, bs }, i); let lc = ''; C.lab = c => { if (c === lc) return; lc = c; const l = LBL[c] || LBL.def; [bs, bp, bt].forEach((b, j) => { b.firstElementChild.textContent = l[j]; b.classList.toggle('dim', !l[j]); }); }; return C; };
  return H;
});
HOOK.size = () => { if (D.H) D.H.forEach(h => h.C.dom && h.C !== Pad && h.C.home()); };
window.FBD = { D, devs, move, ready, start, halves, draw };
}
