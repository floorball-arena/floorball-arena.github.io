'use strict';
/* Floorball Arena: Klangdateien. FBK.bank = Geräusche im Spiel (toene.mp3), FBK.Mus = Musik im Menü (musik-1…4.mp3)
   Herkunft: Anschläge, Bande, Polster, Pfosten aus freien CC0-Aufnahmen von Kenney; Publikum von StarNinjas und Applaus von OpenGameArt (beide CC0);
   Pfeife, Hupe, Ball und Raunen sowie die vier Lieder sind eigens für dieses Spiel erzeugt. */
{
// Stelle in toene.mp3: [Anfang, Länge] in Sekunden, mehrere Fassungen je Geräusch
const MAP = { shot: [[0.1, 1.5637], [1.7237, 1.3978], [3.1815, 1.4366]],
  pass: [[4.6781, 0.9888], [5.7269, 1.0276], [6.8145, 1.1566], [8.0311, 1.0424]],
  steal: [[9.1335, 0.7105], [9.904, 0.7186], [10.6826, 0.6936]],
  board: [[11.4362, 1.479], [12.9752, 1.479], [14.5142, 1.479]],
  bounce: [[16.0531, 0.5611], [16.6742, 0.5351], [17.2693, 0.5374]],
  post: [[17.8667, 2.1], [20.0267, 2.1]],
  save: [[22.1867, 1.2587], [23.5054, 1.0928], [24.6582, 1.1414]],
  tackle: [[25.8596, 0.9553], [26.8749, 1.0429]],
  swing: [[27.9778, 0.2], [28.2378, 0.24], [28.5378, 0.17]],
  whistle: [[28.7678, 1.72]],
  go: [[30.5478, 1.0]],
  final: [[31.6078, 2.91]],
  horn: [[34.5778, 3.1]],
  bed: [[37.7378, 11.6]],
  cheer: [[49.3978, 7.1]],
  clap: [[56.5578, 5.5]],
  ooh: [[62.1178, 2.7]] };
const load = async (c, url, ch) => { // mit 32 kHz entpacken, das spart auf dem iPad ein Drittel Speicher
  const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status); return r.arrayBuffer();
}, dec = async (c, bytes, ch) => {
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; let d = c; try { d = new O(ch, 1, 32000); } catch (e) { }
  const go = x => new Promise((ok, no) => { const p = x.decodeAudioData(bytes.slice(0), ok, no); if (p && p.then) p.then(ok, no); }); return go(d).catch(() => go(c));
};
const bank = { c: null, b: null, off: 0, last: {},
  async init(c, out, crowd) { this.c = c; this.out = out; try {
    const b = await dec(c, await load(c, 'toene.mp3'), 1), x = b.getChannelData(0), n = Math.min(x.length, b.sampleRate * .092 | 0); let m = 0, p = 0; for (let i = 0; i < n; i++) if (Math.abs(x[i]) > m) { m = Math.abs(x[i]); p = i; }
    this.off = p / b.sampleRate - .03; // Knack am Anfang der Datei: gleicht den Vorlauf der Entpacker aus
    this.b = b; const s = c.createBufferSource(), [a, d] = MAP.bed[0]; s.buffer = b; s.loop = true; s.loopStart = a + this.off; s.loopEnd = a + d + this.off; s.connect(crowd); s.start(0, a + this.off + Math.random() * 5);
  } catch (e) { this.err = String(e); } },
  play(k, g = 1, o = {}) { if (!this.b || g <= 0) return false; const L = MAP[k], c = this.c; let i = Math.random() * L.length | 0; if (L.length > 1 && i === this.last[k]) i = (i + 1) % L.length; this.last[k] = i;
    const s = c.createBufferSource(), v = c.createGain(), t = c.currentTime + (o.d || 0); s.buffer = this.b; s.playbackRate.value = (o.r || 1) * (o.x ? 1 : .965 + Math.random() * .07); v.gain.value = g; s.connect(v); v.connect(this.out); s.start(t, L[i][0] + this.off, L[i][1]); return true; } };

const TITLE = ['Feierabend', 'Tribünenbar', 'Flutlicht', 'Nordlicht'];
const Mus = { c: null, on: false, i: Math.random() * TITLE.length | 0, pos: 0, id: 0, by: null, byI: -1, fail: 0, sub: null,
  init(c, out) { this.c = c; this.d = c.createGain(); this.v = c.createGain(); this.v.gain.value = this.vol = .62; this.d.connect(this.v); this.v.connect(out); },
  volume(v) { this.vol = v; if (this.c) this.v.gain.setTargetAtTime(v, this.c.currentTime, .15); },
  get title() { return TITLE[this.i]; },
  // jede viertel Sekunde: soll gerade Musik laufen?
  want(w) { if (!this.c || w === this.on) return; this.on = w; w ? this.start() : this.stop(); },
  async start(fade = 1.6) { const id = ++this.id, i = this.i; try {
    if (this.byI !== i) { this.by = null; const b = await load(this.c, 'musik-' + (i + 1) + '.mp3'); if (this.i !== i) return; this.by = b; this.byI = i; }
    if (id !== this.id) return; const b = await dec(this.c, this.by, 2); if (id !== this.id || !this.on) return;
    const c = this.c, s = this.s = c.createBufferSource(), g = this.g = c.createGain(), t = c.currentTime + .02; if (this.pos > b.duration - 4) this.pos = 0; s.buffer = b; s.connect(g); g.connect(this.d);
    const f = this.pos > 0 || fade > 1 ? fade : .05; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + f); s.start(t, this.pos); this.t0 = t - this.pos; this.fail = 0; s.onended = () => { if (id === this.id) this.next(.05); }; if (this.sub) this.sub();
  } catch (e) { this.err = String(e); if (id === this.id && ++this.fail < TITLE.length) this.next(.05); } },
  stop(fade = .5) { this.id++; const s = this.s, c = this.c; if (!s) return; const t = c.currentTime; this.pos = Math.max(0, t - this.t0); this.g.gain.cancelScheduledValues(t); this.g.gain.setTargetAtTime(0, t, fade / 3); s.onended = null; s.stop(t + fade * 1.6); this.s = null; }, // der entpackte Klang wird im Spiel nicht gebraucht und freigegeben
  next(fade = .4) { if (this.s) this.stop(.3); else this.id++; this.i = (this.i + 1) % TITLE.length; this.pos = 0; if (this.on) this.start(fade); if (this.sub) this.sub(); },
  duck(d = 2.2, to = .3) { if (!this.c) return; const g = this.d.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .08); g.setTargetAtTime(1, t + d, .7); } };
window.FBK = { bank, Mus, TITLE, MAP };
}
