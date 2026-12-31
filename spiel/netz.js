'use strict';
/* Floorball Arena: Online-Verbindung außerhalb von Claude (Website, PC, Apps). Der Server dazu liegt in server/.
   Nach außen sieht das genauso aus wie der Raum auf claude.ai: presence, onPeers, onConnection, join, leave. */
{
const Z = '0123456789abcdefghijklmnopqrstuvwxyz', zufall = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => Z[x % 36]).join(''), ich = zufall(16), schl = zufall(24);
const GRUND = { voll: 'Hier ist gerade kein Platz mehr.', belegt: 'Die Verbindung wurde abgelehnt.' };

class Raum {
  constructor(basis, name) { Object.assign(this, { name, u: `${basis}/raum/${name}?i=${ich}&k=${schl}`, P: new Map(), L: new Set(), K: new Set(), mein: {}, neu: null, zu: false, ok: false, ws: null, n: 0, zul: 0, uhr: 0 }); this.P.set(ich, this.p(ich, {})); this.auf(); this.takt = setInterval(() => this.puls(), 5000); this.los = () => { if (!document.hidden) this.wach(); }; document.addEventListener('visibilitychange', this.los); addEventListener('online', this.los); this.ade = e => { if (!e.persisted) this.leave(); }; addEventListener('pagehide', this.ade); }
  p(id, z) { return { peer: id, isMe: id === ich, sameTab: id === ich, presence: z }; }
  auf() { // Leitung öffnen, nach einem Abbruch immer wieder, mit wachsenden Pausen
    if (this.zu) return; clearTimeout(this.wt); let w; try { w = this.ws = new WebSocket(this.u); } catch (e) { return this.spaeter(); } this.lebt = performance.now();
    const T = setTimeout(() => { if (w.readyState === 0) w.close(); }, 8000);
    w.onopen = () => { clearTimeout(T); if (this.ws !== w) return w.close(); this.lebt = performance.now(); w.send(JSON.stringify({ a: this.mein })); this.neu = null; w.send('.'); };
    w.onmessage = e => { if (this.ws !== w) return; this.lebt = performance.now(); if (e.data === '.') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.rein(m); };
    w.onclose = () => { clearTimeout(T); if (this.ws !== w) return; this.ws = null; this.status(false); if (this.warum) return this.aus(this.warum); this.spaeter(); };
  }
  spaeter() { if (this.zu) return; this.n++; clearTimeout(this.wt); this.wt = setTimeout(() => this.auf(), Math.min(15000, 250 * 2 ** Math.min(this.n, 6)) * (.7 + Math.random() * .6)); }
  wach() { if (this.zu) return; if (!this.ws) { this.n = 0; this.auf(); } else this.puls(); } // nach dem Zurückkommen gleich nachsehen, ob die Leitung noch lebt
  puls() { const w = this.ws; if (!w || w.readyState === 0) return; if (w.readyState > 1 || performance.now() - this.lebt > 11500) { this.ws = null; w.onclose = null; try { w.close(); } catch (e) { } this.status(false); return this.spaeter(); } try { w.send('.'); } catch (e) { } }
  status(ok) { if (this.ok === ok) return; this.ok = ok; clearTimeout(this.tot); if (!ok && !this.zu && this.name !== 'lobby') this.tot = setTimeout(() => this.aus('weg'), 12000); // so lange darf ein Spiel ohne Leitung sein
    for (const f of [...this.K]) f(ok); }
  aus(e) { if (this.zu) return; this.fehler = e; this.leave(); for (const o of [...this.L]) if (o.dead) o.dead(Object.assign(Error(GRUND[e] || 'Die Verbindung ist beendet.'), { code: e })); if (this.nein) this.nein(Error(e)); }
  rein(m) {
    if (m.e) { this.warum = m.e; return; } if (m.r) { this.neu = null; return this.raus({ a: this.mein }); }
    const j = [], l = [], u = [];
    if (m.w) { this.n = 0; const da = new Set([ich]); for (const [id, z] of m.w) { da.add(id); (this.P.has(id) ? u : j).push(this.setz(id, z)); } for (const id of [...this.P.keys()]) if (!da.has(id)) { l.push(this.P.get(id)); this.P.delete(id); } this.status(true); if (this.ja) this.ja(this); }
    else if (m.l) { const p = this.P.get(m.l); if (!p) return; this.P.delete(m.l); l.push(p); }
    else if (m.i && m.a) (this.P.has(m.i) ? u : j).push(this.setz(m.i, m.a));
    else if (m.i && m.p) { const a = this.P.get(m.i), z = Object.assign({}, a && a.presence); for (const k in m.p) if (m.p[k] === null) delete z[k]; else z[k] = m.p[k]; (a ? u : j).push(this.setz(m.i, z)); } else return;
    this.sag(j, l, u);
  }
  setz(id, z) { const p = this.p(id, z); this.P.set(id, p); return p; }
  sag(joined, left, updated) { const c = { peers: [...this.P.values()], joined, left, updated }; for (const o of [...this.L]) o.f(c); }
  raus(o) { const w = this.ws; if (!w || w.readyState !== 1) return false; try { w.send(JSON.stringify(o)); this.zul = performance.now(); return true; } catch (e) { return false; } }
  spuel() { // höchstens 30-mal pro Sekunde, und bei verstopfter Leitung nur das Neueste
    this.uhr = 0; if (!this.neu) return; const w = this.ws; if (!w || w.readyState !== 1) return; if (w.bufferedAmount > 24000) { this.uhr = setTimeout(() => this.spuel(), 40); return; } const p = this.neu; this.neu = null; this.raus({ p });
  }
  async presence(p) {
    if (this.zu) return; const n = Object.assign({}, this.mein), d = {}; for (const k in p) { const v = p[k] === undefined ? null : JSON.parse(JSON.stringify(p[k])); d[k] = v; if (v === null) delete n[k]; else n[k] = v; } if (JSON.stringify(n).length > 5000) throw Error('zu gross');
    this.mein = n; this.setz(ich, n); this.neu = Object.assign(this.neu || {}, d); if (!this.uhr) { const r = 33 - (performance.now() - this.zul); if (r <= 0) this.spuel(); else this.uhr = setTimeout(() => this.spuel(), r); } queueMicrotask(() => { if (!this.zu) this.sag([], [], [this.P.get(ich)]); });
  }
  peers() { return [...this.P.values()]; } connected() { return this.ok; }
  onPeers(f, dead) { const o = { f, dead }; this.L.add(o); queueMicrotask(() => { if (this.L.has(o)) f({ peers: this.peers(), joined: this.peers(), left: [], updated: [] }); }); return () => this.L.delete(o); }
  onConnection(f) { this.K.add(f); queueMicrotask(() => { if (this.K.has(f)) f(this.ok); }); return () => this.K.delete(f); }
  bereit(ms) { return this.ok ? Promise.resolve(this) : new Promise((ja, nein) => { const t = setTimeout(() => { this.ja = this.nein = null; this.leave(); nein(Error('keine Antwort')); }, ms); this.ja = r => { clearTimeout(t); this.ja = this.nein = null; ja(r); }; this.nein = e => { clearTimeout(t); this.ja = this.nein = null; nein(e); }; }); }
  async leave() { if (this.zu) return; this.zu = true; clearInterval(this.takt); clearTimeout(this.tot); clearTimeout(this.wt); clearTimeout(this.uhr); document.removeEventListener('visibilitychange', this.los); removeEventListener('online', this.los); removeEventListener('pagehide', this.ade); const w = this.ws; this.ws = null; if (w) { w.onclose = null; try { if (w.readyState === 1) w.send('{"x":1}'); w.close(); } catch (e) { } } this.status(false); }
}

/* Unhöfliche Namen werden durch „Gast“ ersetzt, für einen selbst und bei allen anderen */
const PFUI = /(ficke|gefickt|fotze|hurens|schlampe|wichser|arschl|spasti|missgeb|nutte|penis|vagina|nigger|nigga|neger|kanake|schwuchtel|hitler|nazi(?![mrf])|heilh|fuck|shit|bitch|whore|rapist|vergewalt|porn|pussy|faggot|retard)/i, WORT = /(^|[^a-zäöüß])(fick|hure|huren|arsch|spast|cunt|rape|kys|dick|cock|slut|sex|88|1488)($|[^a-zäöüß])/i;
const glatt = s => s.toLowerCase().replace(/[013457@$!|]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i', '|': 'i' })[c]).replace(/[^a-zäöüß]/g, '').replace(/(.)\1{2,}/g, '$1');
window.FBN = { sauber: s => PFUI.test(s) || WORT.test(s) || PFUI.test(glatt(s)) ? '' : s, Raum,
  async lobby(basis) { const l = new Raum(basis, 'lobby'); l.join = async n => { if (!/^fb-[a-z0-9]{5}$/.test(n)) throw Error('ungültig'); return new Raum(basis, n).bereit(7000); }; return l.bereit(9000); } };
}
