/* Floorball Arena: Online-Server für Cloudflare Workers.
   Er rechnet kein Spiel. Er verbindet nur die Geräte in einem Raum und reicht weiter, was jedes Gerät von sich zeigt:
   Name, Aufstellung, Eingaben und beim Gastgeber das Spielbild. Nichts davon wird gespeichert.
   Räume: „lobby“ (Liste offener Spiele, Suche nach Gegnern) und „fb-xxxxx“ (ein einzelnes Spiel).

   Gerät → Server   {a:{…}} alles von mir   {p:{…}} nur Geändertes, null löscht   {x:1} ich gehe   „.“ Lebenszeichen
   Server → Gerät   {w:[[id,{…}],…]} wer da ist   {i:id,a:{…}}   {i:id,p:{…}}   {l:id} weg   {r:1} bitte alles noch einmal   {e:„grund“} */
import { DurableObject } from 'cloudflare:workers';

const RAUM = /^(lobby|fb-[a-z0-9]{5})$/, KENNUNG = /^[a-z0-9]{16}$/, SCHLUESSEL = /^[a-z0-9]{24}$/;
const VOLL = n => n === 'lobby' ? 400 : 6, GROSS = 6144, GNADE = 6000, STUMM = 70000;
const TAKT = n => n === 'lobby' ? [6, 24] : [55, 160]; // Nachrichten pro Sekunde und Vorrat für kurze Spitzen
const erlaubt = (o, env) => { // nur Seiten und Apps, die zum Spiel gehören
  if (!o) return false; if (['capacitor://localhost', 'https://localhost', 'spiel://arena'].includes(o)) return true;
  return String(env.SEITEN || '').split(/[\s,]+/).filter(Boolean).includes(o);
};
const kopf = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const antwort = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: kopf });

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = u.pathname.match(/^\/raum\/([a-z0-9-]{1,20})$/);
    if (!m) return u.pathname === '/' ? antwort({ spiel: 'Floorball Arena', online: true, v: 1 }) : antwort({ fehler: 'gibt es nicht' }, 404);
    if (req.headers.get('Upgrade') !== 'websocket') return antwort({ fehler: 'nur WebSocket' }, 426);
    if (!RAUM.test(m[1]) || !KENNUNG.test(u.searchParams.get('i') || '') || !SCHLUESSEL.test(u.searchParams.get('k') || '')) return antwort({ fehler: 'ungültig' }, 400);
    if (!erlaubt(req.headers.get('Origin'), env)) return antwort({ fehler: 'nicht erlaubt' }, 403);
    return env.RAUM.get(env.RAUM.idFromName(m[1]), { locationHint: 'weur' }).fetch(req);
  }
};

export class Raum extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.da = new Map(); this.eimer = new Map(); this.fort = new Map(); // da: Kennung → Zustand, fort: Kennung → Uhr bis zur Abmeldung
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('.', '.')); // Lebenszeichen, ohne den Raum aufzuwecken
    this.neu = ctx.getWebSockets().length > 0; // nach einer Ruhepause ist der Speicher leer: alle bitten, sich noch einmal zu zeigen
    if (this.neu) this.alle({ r: 1 });
  }
  wer(ws) { try { return ws.deserializeAttachment() || {}; } catch (e) { return {}; } }
  sende(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) { } }
  alle(o, ohne) { const s = JSON.stringify(o); for (const w of this.ctx.getWebSockets()) if (w !== ohne && w.readyState === 1 && !this.wer(w).alt) this.sende(w, s); }

  async fetch(req) {
    const u = new URL(req.url), raum = u.pathname.slice(6), id = u.searchParams.get('i'), k = u.searchParams.get('k'), [hier, dort] = Object.values(new WebSocketPair());
    this.putzen(); const offen = this.ctx.getWebSockets().filter(w => w.readyState === 1 && !this.wer(w).alt), vorher = offen.filter(w => this.wer(w).id === id);
    const nein = e => { dort.accept(); this.sende(dort, { e }); dort.close(4000, e); return new Response(null, { status: 101, webSocket: hier }); };
    if (vorher.some(w => this.wer(w).k !== k) || this.fort.has(id) && this.fort.get(id).k !== k) return nein('belegt');
    if (offen.length - vorher.length >= VOLL(raum)) return nein('voll');
    for (const w of vorher) { w.serializeAttachment({ id, k, raum, alt: 1 }); try { w.close(4001, 'neu verbunden'); } catch (e) { } } // gleiches Gerät, neue Leitung
    this.ctx.acceptWebSocket(dort); dort.serializeAttachment({ id, k, raum });
    this.sende(dort, { w: [...this.da].filter(([i]) => i !== id) });
    return new Response(null, { status: 101, webSocket: hier });
  }

  async webSocketMessage(ws, roh) {
    const { id, raum, alt } = this.wer(ws); if (!id || alt) return; if (typeof roh !== 'string' || roh.length > GROSS) return this.raus(ws, 'zu gross');
    const [rate, vorrat] = TAKT(raum), jetzt = Date.now(), e = this.eimer.get(id) || { n: vorrat, t: jetzt }; e.n = Math.min(vorrat, e.n + (jetzt - e.t) / 1000 * rate) - 1; e.t = jetzt; this.eimer.set(id, e); if (e.n < 0) { e.r = 1; return e.n < -vorrat ? this.raus(ws, 'zu schnell') : undefined; } if (e.r) { e.r = 0; this.sende(ws, { r: 1 }); } // etwas ausgelassen: danach alles noch einmal holen
    let m; try { m = JSON.parse(roh); } catch (x) { return this.raus(ws, 'ungueltig'); } if (!m || typeof m !== 'object') return this.raus(ws, 'ungueltig');
    const obj = o => o && typeof o === 'object' && !Array.isArray(o);
    if (m.x) { this.weg(id); try { ws.close(1000, 'tschuess'); } catch (x) { } return; }
    if (obj(m.a)) { this.bleibt(id); this.da.set(id, m.a); return this.alle({ i: id, a: m.a }, ws); }
    if (obj(m.p)) { const z = this.da.get(id); if (!z) return this.sende(ws, { r: 1 }); for (const s in m.p) if (m.p[s] === null) delete z[s]; else z[s] = m.p[s]; if (Object.keys(z).length > 16) return this.raus(ws, 'zu gross'); this.alle({ i: id, p: m.p }, ws); }
  }
  async webSocketClose(ws, code) { try { ws.close(code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code) ? code : 1000); } catch (e) { } this.zu(ws); }
  async webSocketError(ws) { this.zu(ws); }

  raus(ws, e) { const { id } = this.wer(ws); this.sende(ws, { e }); ws.serializeAttachment({ ...this.wer(ws), alt: 1 }); try { ws.close(4000, e); } catch (x) { } if (id) this.weg(id); }
  bleibt(id) { const f = this.fort.get(id); if (f) { clearTimeout(f.t); this.fort.delete(id); } }
  weg(id) { this.bleibt(id); this.eimer.delete(id); if (this.da.delete(id)) this.alle({ l: id }); }
  zu(ws) { // Leitung weg: kurz warten, vielleicht verbindet sich das Gerät gleich wieder
    const { id, k, alt } = this.wer(ws); if (!id || alt || !this.da.has(id) || this.fort.has(id)) return;
    if (this.ctx.getWebSockets().some(w => w !== ws && w.readyState === 1 && this.wer(w).id === id && !this.wer(w).alt)) return;
    this.fort.set(id, { k, t: setTimeout(() => { this.fort.delete(id); this.weg(id); }, GNADE) });
  }
  putzen() { // Geräte, die still verschwunden sind (Akku leer, Funkloch), melden kein Ende
    const jetzt = Date.now(); for (const w of this.ctx.getWebSockets()) { const a = this.wer(w), t = this.ctx.getWebSocketAutoResponseTimestamp(w); if (!a.alt && t && jetzt - t.getTime() > STUMM) this.raus(w, 'still'); }
  }
}
