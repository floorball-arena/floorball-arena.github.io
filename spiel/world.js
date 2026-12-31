'use strict';
/* Floorball Arena: Spielwelt für Traumteam und Karriere (ohne Oberfläche, läuft auch in Node).
   Die Ligen tragen ihre echten Namen. Vereine und Spieler sind frei erfunden und werden aus festen Startwerten erzeugt,
   dadurch sind sie auf jedem Gerät gleich. Gespeichert wird nur die Kennung, z. B. "se3-7" (Liga, Verein, Spieler). */
(function (root) {
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rng(seed) { let h = 1779033703; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = h << 13 | h >>> 19; return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a, r = Math.random) => a[r() * a.length | 0];
const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

/* Trikots: bewusst kein Blau, weil der Boden blau ist */
const KITS = [
  ['#e02b22', '#1b2233', '#ffffff'], ['#f6f7f9', '#c2202a', '#c2202a'], ['#ffd21f', '#1d2b4a', '#1d2b4a'], ['#1f9150', '#10251a', '#ffffff'], ['#262932', '#262932', '#ff8a1f'], ['#f2559c', '#3a1740', '#ffffff'], ['#ff7a1a', '#22252d', '#ffffff'],
  ['#6d3fa8', '#2a1745', '#ffffff'], ['#7d1d2f', '#7d1d2f', '#ffd9a0'], ['#b7e04a', '#1b3320', '#1b3320'], ['#f6f7f9', '#1f9150', '#1f9150'], ['#a9b1bb', '#c2202a', '#1b2233'], ['#17b8a2', '#0d3b38', '#ffffff'], ['#f4e3bf', '#3b2a1a', '#3b2a1a']];
const GKK = ['#ff8a1f', '#30343c', '#12305f', '#b7e04a', '#e9e2d0', '#3a1740'];
const lum = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }, dist = (a, b) => { const p = lum(a), q = lum(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/* Trikots aus dem Laden: Muster (pat) mit zweiter und dritter Farbe. Nummern ab 100, damit die freien Trikots ihre Nummern behalten */
const PREM = [
  { id: 'k1', n: 'Rot-Weiß', t: 'Breite Längsstreifen, der Klassiker aus der Kurve.', c: 2500, k: ['#d8202a', '#1b2233', '#ffffff', 'streif', '#f6f7f9'] },
  { id: 'k2', n: 'Ringelhemd', t: 'Querstreifen wie in den ersten Jahren des Sports.', c: 2500, k: ['#12305f', '#12305f', '#ffffff', 'ringe', '#f3e6c8'] },
  { id: 'k3', n: 'Karo', t: 'Schachbrett in Grün und Weiß.', c: 3000, k: ['#0f7a48', '#0b3a26', '#ffffff', 'karo', '#eef6f0'] },
  { id: 'k4', n: 'Schärpe', t: 'Schwarz mit neongrüner Schärpe.', c: 3000, k: ['#15181f', '#15181f', '#ffffff', 'schaerpe', '#a6ff2e'] },
  { id: 'k5', n: 'Halb und halb', t: 'Eine Hälfte Blau, eine Hälfte Gelb.', c: 3000, k: ['#1553b4', '#0d2a5c', '#ffffff', 'halb', '#ffd21f'] },
  { id: 'k6', n: 'Nadelstreif', t: 'Weinrot mit feinen goldenen Linien.', c: 3500, k: ['#5d1022', '#2b0710', '#ffd9a0', 'nadel', '#d9a441'] },
  { id: 'k7', n: 'Nordlicht', t: 'Violett läuft in leuchtendes Türkis über.', c: 4000, k: ['#3a1a78', '#1b0f45', '#ffffff', 'verlauf', '#1fd6bd'] },
  { id: 'k8', n: 'Gletscher', t: 'Eisblau, nach oben fast weiß.', c: 4000, k: ['#3aa7e8', '#0c3f73', '#0c3f73', 'verlauf', '#f1fbff'] },
  { id: 'k9', n: 'Tarnhemd', t: 'Waldtöne in drei Farben.', c: 4500, k: ['#4c5a33', '#23291a', '#f4f1df', 'tarn', '#2a321f', '#8f8a5c'] },
  { id: 'k10', n: 'Blitz', t: 'Gelber Zickzack auf Nachtblau.', c: 4500, k: ['#101a44', '#101a44', '#ffffff', 'blitz', '#ffd21f'] },
  { id: 'k11', n: 'Flammen', t: 'Von unten brennt das Trikot.', c: 6000, k: ['#16161b', '#16161b', '#ffffff', 'flamme', '#ff5a1f', '#ffc21f'] },
  { id: 'k12', n: 'Champion-Gold', t: 'Glänzendes Gold mit schwarzer Hose.', c: 9000, k: ['#e2ab2c', '#17181d', '#17181d', 'schulter', '#17181d'], met: 1 }];
function kit(i, vs) { if (i >= 100 && PREM[i - 100]) { const P = PREM[i - 100], k = P.k; return { shirt: k[0], pants: k[1], num: k[2], trim: k[4], gk: '#ff8a1f', gkn: '#1b2233', blade: k[4], pat: k[3], c2: k[4], c3: k[5], met: P.met }; } let k = KITS[i % KITS.length]; if (vs && dist(k[0], vs) < 120) k = dist('#f6f7f9', vs) > 150 ? ['#f6f7f9', k[1] === '#f6f7f9' ? '#22252d' : k[1], k[0] === '#f6f7f9' ? k[2] : k[0]] : ['#262932', '#262932', '#ffffff']; let g = GKK[i % GKK.length]; if (dist(g, k[0]) < 110) g = GKK[(i + 1) % GKK.length]; return { shirt: k[0], pants: k[1], num: k[2], trim: k[2], gk: g, gkn: lum(g)[0] * .3 + lum(g)[1] * .6 > 130 ? '#1b2233' : '#ffffff', blade: k[0] === '#262932' ? k[2] : k[0] }; }

const LEAGUES = [
  { id: 'at', n: 'Herren-Bundesleague', land: 'Österreich', s: 'AUT', c: '#d8232a', lv: 62, clubs: 'Tauernkar Gletscherwölfe:TGW,Wienerau Adler:WAD,Murtal Steinböcke:MUR,Floorball Seeblick:SEE,UHC Bergkristall:BEK,Traunfalken:TRF,Rebland Floorball:REB,Karawanken Luchse:KLU',
    f: 'Lukas,Felix,Jakob,David,Paul,Simon,Tobias,Florian,Elias,Moritz,Sebastian,Fabian,Maximilian,Jonas,Raphael,Matthias', l: 'Hochleitner,Brandauer,Gstöttner,Almhofer,Zirbner,Kreuzwieser,Lahnsteiner,Edtbauer,Hasenöhrl,Weidinger,Rainprecht,Stockhammer,Tiefgraber,Ortbauer,Gruberling,Waldschütz,Kaltenegg,Sonnleitner,Feichtinger,Moosbrugg,Schwarzecker,Dornhofer' },
  { id: 'no', n: 'Eliteserie', land: 'Norwegen', s: 'NOR', c: '#b3202c', lv: 65, clubs: 'Fjordheim IBK:FJH,Nordlys Innebandy:NLY,Tindevik IL:TIN,Ulvedal IBK:ULV,Storfoss Innebandy:STF,Havørn IBK:HAV,Granlia IL:GRL,Isbre Innebandy:ISB',
    f: 'Henrik,Magnus,Sander,Ola,Eirik,Kristian,Sindre,Jonas,Mathias,Even,Håkon,Vegard,Tobias,Lars,Aksel,Trym', l: 'Fjellvang,Strandmo,Nordhaug,Solbergsen,Tveitnes,Ulveland,Granheim,Høydalen,Vikestrand,Brattli,Skogmo,Elvestad,Lundeby,Haugsnes,Moldvik,Sandbakk,Kvernberg,Rognstad,Isdahl,Stormoen,Bjerkvold,Aasmyr' },
  { id: 'de', n: '1. Floorball-Bundesleague', land: 'Deutschland', s: 'GER', c: '#22252d', lv: 68, clubs: 'Floorball Löwenstadt:LÖW,TSV Eichenhain:EIC,Nordlicht Dünenhafen:NLD,SV Kranichsee:KRA,Floorfüchse Rabental:RAB,Marschen Wölfe:MAW,UHC Kohlenberg:KOH,Blitz Weidenau:WEI',
    f: 'Leon,Finn,Niklas,Jan,Tim,Max,Philipp,Julian,Ole,Till,Hannes,Malte,Marvin,Erik,Bennet,Lasse', l: 'Brinkhoff,Sandvoss,Rabenau,Kettler,Wiesmann,Dornbusch,Harkenbeck,Lindemuth,Osterloh,Grünwaldt,Steinbrück,Mühlhoff,Petersmark,Vossberg,Haselbach,Klingebeil,Rothacker,Tannhoff,Weidemark,Ellerbruch,Kaltwasser,Schönfelder' },
  { id: 'ch', n: 'Unihockey Primo League', land: 'Schweiz', s: 'SUI', c: '#e02b22', lv: 74, clubs: 'UHC Silberhorn:SIL,Unihockey Seematt:SMT,Floorball Steinegg:STE,UHC Adlerberg:ADB,Unihockey Tannwil:TAN,Bergfalken Rothorn:ROT,UHC Moosbach:MOO,Floorball Wildsee:WIL',
    f: 'Luca,Nico,Jan,Reto,Urs,Marco,Silvan,Pascal,Andri,Flurin,Joel,Yannick,Dario,Gian,Remo,Cédric', l: 'Ammerain,Bürgisweil,Caflischer,Durrenmoos,Eggimatt,Flühberg,Gerbersau,Hinterstein,Imhofen,Jordibach,Kühnihof,Lauberegg,Matterli,Niederwil,Oberrieden,Pfammatten,Ruckstalden,Schürmatt,Tschannegg,Wyssenbach,Zurbergen,Zellwegen' },
  { id: 'cz', n: 'Live Superliga', land: 'Tschechien', s: 'CZE', c: '#1c4fa0', lv: 76, clubs: 'Florbal Javorná:JAV,SK Bystrovice:BYS,Kamenec Tygři:KAM,Florbal Lipovany:LIP,TJ Sokolí Hora:SOH,Vltavín Florbal:VLT,FBC Jelenov:JEL,Medvědi Horka:MED',
    f: 'Jakub,Tomáš,Ondřej,Matěj,Vojtěch,Filip,Marek,Adam,Lukáš,David,Radek,Daniel,Šimon,Patrik,Petr,Dominik', l: 'Bukovec,Dubňák,Havránek,Jelínkovský,Kamenický,Lipenský,Medvěd,Ostrolucký,Potůčník,Rybníček,Skalník,Strnadel,Topolský,Vlčnovský,Zálesník,Žďárek,Březina,Hradilek,Javorník,Kolářský,Sokolík,Vránek' },
  { id: 'fi', n: 'F-Liga', land: 'Finnland', s: 'FIN', c: '#0a4ea2', lv: 80, clubs: 'Kuusirannan Pallo:KUU,Hopeajärvi SB:HOP,Karhumäen Kiri:KAR,Revontuli Salibandy:REV,Jääkosken Isku:JÄÄ,Tuulilahden Pallo:TUU,Lumivaara SB:LUM,Saarenpään Nousu:SAA',
    f: 'Eetu,Aleksi,Joona,Ville,Lauri,Mikko,Santeri,Otto,Juho,Niko,Elias,Oskari,Rasmus,Veeti,Miika,Teemu', l: 'Hopeamäki,Kuusivaara,Lahdenranta,Mäkikoski,Niittyoja,Ojalehto,Pihlajasaari,Rantakivi,Saarikannas,Tuulenkylä,Uusipelto,Vaaranlahti,Yliharju,Koivusuo,Hallamaa,Jänismaa,Karhuniemi,Lumijoki,Metsäranta,Peltovuori,Salokangas,Talvikko' },
  { id: 'se', n: 'Svensk Superliga', land: 'Schweden', s: 'SWE', c: '#f5c400', lv: 82, clubs: 'Granfors IBK:GRA,Björknäs Innebandy:BJÖ,Kvarnviken IBF:KVA,Silverån IBK:SÅN,Norrhamra IF:NOH,Älgsund Innebandy:ÄLG,Stenbyvallen IBK:STB,Vintersjö IBF:VIN',
    f: 'Albin,Emil,Viktor,Oscar,Anton,Rasmus,Gustav,Hampus,Linus,Axel,Elias,Ludvig,Melker,Filip,Isak,Kasper', l: 'Granstrand,Björkvall,Kvarnlund,Silfverås,Norrhage,Älgmark,Stenbro,Vinterqvist,Ekebacka,Furulind,Hedmyr,Isgren,Klippvik,Ljungsjö,Myrstedt,Nyhammar,Rosenlöv,Sjöhage,Tallroth,Ulvskog,Västermo,Åkerlind' }];
LEAGUES.forEach((L, i) => { L.i = i; const r = rng('liga' + L.id), ks = shuffle(KITS.map((_, k) => k), r); L.clubs = L.clubs.split(',').map((c, j) => { const [n, s] = c.split(':'); return { id: L.id + j, i: j, n, s, kit: ks[j], str: 0, L }; }); L.f = L.f.split(','); L.l = L.l.split(','); });

/* Spielerwerte */
const FK = ['tem', 'sch', 'pas', 'tec', 'abw', 'phy'], GKK6 = ['ref', 'ste', 'rei', 'ruh', 'wur', 'phy'];
const SN = { tem: 'Tempo', sch: 'Schuss', pas: 'Pass', tec: 'Technik', abw: 'Abwehr', phy: 'Physis', ref: 'Reflexe', ste: 'Stellung', rei: 'Reichweite', ruh: 'Ruhe', wur: 'Abwurf' };
const WT = { V: { tem: .14, sch: .06, pas: .16, tec: .1, abw: .34, phy: .2 }, C: { tem: .16, sch: .14, pas: .26, tec: .22, abw: .12, phy: .1 }, F: { tem: .22, sch: .32, pas: .12, tec: .2, abw: .06, phy: .08 }, TW: { ref: .32, ste: .26, rei: .22, ruh: .1, wur: .04, phy: .06 } };
const OFF = { V: { tem: -2, sch: -7, pas: 1, tec: -4, abw: 9, phy: 6 }, C: { tem: 0, sch: -2, pas: 7, tec: 5, abw: -3, phy: -3 }, F: { tem: 5, sch: 7, pas: -3, tec: 3, abw: -14, phy: -4 }, TW: { ref: 2, ste: 1, rei: 1, ruh: -2, wur: -6, phy: -2 } };
const PN = { TW: 'Torhüter', V: 'Verteidiger', C: 'Center', F: 'Flügel' }, keysOf = pos => pos === 'TW' ? GKK6 : FK;
const ovr = (pos, s) => Math.round(keysOf(pos).reduce((a, k) => a + s[k] * WT[pos][k], 0));
const POS11 = ['TW', 'V', 'V', 'C', 'F', 'F', 'V', 'V', 'C', 'F', 'F'], SLOT = ['V', 'V', 'C', 'F', 'F'];
function makeStats(pos, target, r) { const s = {}, g = () => (r() + r() + r() - 1.5) * 9; for (const k of keysOf(pos)) s[k] = target + OFF[pos][k] + g(); for (let i = 0; i < 4; i++) { const d = target - keysOf(pos).reduce((a, k) => a + s[k] * WT[pos][k], 0); for (const k of keysOf(pos)) s[k] = clamp(s[k] + d, 28, 99); } for (const k in s) s[k] = Math.round(s[k]); return s; }

const CARDS = {}, ALL = [];
for (const L of LEAGUES) { const used = new Set(); for (const C of L.clubs) {
  const r = rng(C.id + 'kader'), cs = (r() - .5) * 7 + (C.i === 0 ? 2.5 : 0), nums = shuffle([...Array(88).keys()].map(i => i + 2), r); C.p = POS11.map((pos, k) => {
    const target = clamp(L.lv + cs + (r() + r() + r() - 1.5) * 9 + (k > 5 ? -2.5 : 1.5), 45, 95), s = makeStats(pos, target, r); let ln, t = 0; let fn; do { ln = pick(L.l, r); fn = pick(L.f, r); } while ((used.has(fn[0] + ln) || used.has(C.i + ln)) && t++ < 60); used.add(fn[0] + ln).add(C.i + ln);
    const c = { id: C.id + '-' + k, name: fn[0] + '. ' + ln, full: fn + ' ' + ln, num: pos === 'TW' ? 1 : nums[k], pos, s, ovr: ovr(pos, s), club: C, L, look: { s: pickW([.34, .28, .16, .08, .06, .08], r), c: r() * 6 | 0, h: pickW([.42, .13, .17, .1, .18], r) } }; CARDS[c.id] = c; ALL.push(c); return c; });
  C.str = Math.round(C.p.reduce((a, c) => a + c.ovr, 0) / 11); } }
function pickW(w, r = Math.random) { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return i; return w.length - 1; }
const TIER = o => o >= 84 ? 3 : o >= 75 ? 2 : o >= 65 ? 1 : 0, TN = ['Bronze', 'Silber', 'Gold', 'Platin'];
/* Werte anheben, bis der Gesamtwert genau stimmt. e: Werte, die zusätzlich steigen. Kein Wert geht über 99 */
function raise(pos, s0, target, e = {}) { const s = Object.assign({}, s0), ks = keysOf(pos); for (const k of ks) if (e[k]) s[k] = Math.min(99, s[k] + e[k]); let n = 0; while (ovr(pos, s) < target && n++ < 90) for (const k of ks) if (ovr(pos, s) < target && s[k] < 99) s[k]++; while (ovr(pos, s) > target && n++ < 180) for (const k of ks) if (ovr(pos, s) > target && !e[k]) s[k]--; return s; }
const EXT = { card: null }; // Event-Karten und Legenden kommen aus events.js
const HERO = 5, CHAMP = 8, cap = v => clamp(Math.round(v), 1, 99);
/* Karte aus Kennung und Aufwertung: "se3-7", "se3-7*" (Matchheld, +5 auf alles) oder "se3-7!" (Champion, +8) */
function card(id, up = 0, me) {
  if (id === 'me') return me || null; id = String(id); if (EXT.card && (id.includes('#') || id.startsWith('lg-'))) return EXT.card(id, up); const hero = id.endsWith('*'), champ = id.endsWith('!'), b = CARDS[hero || champ ? id.slice(0, -1) : id]; if (!b) return null; if (!hero && !champ && !up) return b; const s = {}, add = up + (hero ? HERO : champ ? CHAMP : 0); for (const k in b.s) s[k] = cap(b.s[k] + add); if (hero || champ) Object.assign(s, raise(b.pos, s, Math.min(99, b.ovr + add))); return Object.assign({}, b, { id, s, ovr: ovr(b.pos, s), up, hero, champ, sp: hero ? 'he' : champ ? 'cp' : undefined });
}
const value = c => Math.round(40 * Math.pow(1.105, c.ovr - 50) * (c.vm || (c.champ ? 2 : c.hero ? 1.6 : 1)) / 10) * 10, sellFor = c => Math.max(10, Math.round(value(c) * .3 / 10) * 10);

/* Packs: Wahrscheinlichkeit je Karte für Bronze, Silber, Gold, Platin, Matchheld (in Prozent) */
const PACKS = [
  { id: 'b', n: 'Bronze-Pack', p: 400, c: 5, w: [74, 23, 2.5, 0, .5], col: '#b0713c' }, { id: 's', n: 'Silber-Pack', p: 1000, c: 5, w: [14, 66, 17.5, 1.5, 1], col: '#9fabb8' },
  { id: 'g', n: 'Gold-Pack', p: 2500, c: 5, w: [0, 33, 57, 8, 2], col: '#e9b824' }, { id: 'p', n: 'Platin-Pack', p: 7000, c: 4, w: [0, 0, 56, 38, 6], col: '#1c70cf' }, { id: 'l', n: 'Liga-Pack', p: 1800, c: 5, w: null, col: '#e02b22' }];
function openPack(pid, league) {
  const P = PACKS.find(p => p.id === pid), out = []; for (let i = 0; i < P.c; i++) { let t = P.w ? pickW(P.w) : Math.random() < .015 ? 4 : -1, pool = ALL.filter(c => (t < 0 || t === 4 ? (t < 0 || c.ovr >= 72) : TIER(c.ovr) === t) && (pid !== 'l' || c.L.i === league) && !out.includes(c.id)); if (!pool.length) { t = -1; pool = ALL.filter(c => pid !== 'l' || c.L.i === league); } out.push(pick(pool).id + (t === 4 ? '*' : '')); } return out.sort((a, b) => card(a).ovr - card(b).ovr);
}

/* Aufstellung: gk + zwei Reihen zu fünf (V V C F F). Chemie 0-3 je Spieler, jeder Punkt gibt +1 auf alle Werte. Gleiche Nation zählt wie gleiche Liga */
const nt = c => c.nat || c.L && c.L.id, kin = (a, b) => a.L === b.L || nt(a) === nt(b);
function chem(sq, get) {
  const L = [sq.l[0], sq.l[1]].map(l => l.map(get)), g = get(sq.gk), out = { l: [[], []], gk: 0, tot: 0 }; L.forEach((l, i) => l.forEach((c, k) => { let v = 0; if (c && c.pos === SLOT[k]) { const o = l.filter((x, j) => x && j !== k); v = Math.min(2, o.filter(x => kin(x, c)).length) + (o.some(x => x.club && x.club === c.club) ? 1 : 0); if (c.me || c.leg) v = 3; } out.l[i].push(Math.min(3, v)); }));
  if (g) { const n = L.flat().filter(x => x && kin(x, g)).length; out.gk = g.leg || n >= 6 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0; } out.tot = out.gk + out.l.flat().reduce((a, b) => a + b, 0); return out;
}
function boosted(c, v, slot) { const off = slot && c.pos !== slot ? -9 : 0, s = {}; if (c.pos === 'TW' || slot === 'TW') { for (const k of GKK6) s[k] = cap((c.s[k] ?? 25) + v + (slot === 'TW' ? off : 0)); if (slot && slot !== 'TW') for (const k of FK) s[k] = 25; } else for (const k of FK) s[k] = cap(c.s[k] + v + off); return s; }
const simCard = (c, s) => ({ id: c.id, num: c.num, name: c.name, full: c.full || c.name, s, look: c.look, keep: !!c.keep });
function utSquad(sq, get) { // Rückennummern im Team eindeutig machen
  const q = utSquad0(sq, get), used = new Set(); for (const c of [q.gk, ...q.lines.flat()]) { let n = c.num; while (used.has(n)) n = n % 98 + 1; c.num = n; used.add(n); } return q;
}
function utSquad0(sq, get) { const ch = chem(sq, get); return { gk: simCard(get(sq.gk), boosted(get(sq.gk), ch.gk, 'TW')), lines: sq.l.map((l, i) => l.map((id, k) => simCard(get(id), boosted(get(id), ch.l[i][k], SLOT[k])))) }; }
function rating(sq, get) { const a = [sq.gk, ...sq.l.flat()].map(get), sl = ['TW', ...SLOT, ...SLOT]; return Math.round(a.reduce((s, c, i) => s + (c ? c.ovr - (c.pos !== sl[i] ? 9 : 0) : 0), 0) / 11); }
function clubSquad(C) { return { gk: simCard(C.p[0], C.p[0].s), lines: [C.p.slice(1, 6), C.p.slice(6, 11)].map(l => l.map(c => simCard(c, c.s))) }; }
const baseId = id => String(id).replace(/[#*!].*/, ''); // derselbe Spieler, egal in welcher Kartenart
function autoSquad(ids, get) { const seen = new Set(), cs = ids.map(get).filter(Boolean).sort((a, b) => b.ovr - a.ovr).filter(c => !seen.has(baseId(c.id)) && seen.add(baseId(c.id))), take = pos => { let i = cs.findIndex(c => c.pos === pos); if (i < 0) i = cs.findIndex(c => (c.pos === 'TW') === (pos === 'TW')); if (i < 0) i = 0; const c = cs.splice(i, 1)[0]; return c ? c.id : null; }, gk = take('TW'), l = [[], []]; for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) l[i][k] = take(SLOT[k]); return { gk, l }; }

/* Ligabetrieb: 8 Teams, jeder gegen jeden */
const ROUNDS = (() => { const a = [0, 1, 2, 3, 4, 5, 6, 7], o = []; for (let r = 0; r < 7; r++) { o.push([[a[0], a[7]], [a[1], a[6]], [a[2], a[5]], [a[3], a[4]]].map(p => r & 1 ? [p[1], p[0]] : p)); a.splice(1, 0, a.pop()); } return o; })();
const pois = m => { let l = Math.exp(-m), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > l); return k - 1; };
function simScore(a, b) { const d = (a - b) / 11; let x = pois(clamp(3.6 * Math.exp(d * .55), .5, 11)), y = pois(clamp(3.6 * Math.exp(-d * .55), .5, 11)), ot = false; if (x === y) { ot = true; Math.random() < .5 + d * .12 ? x++ : y++; } return [x, y, ot]; }
const newTable = () => Array.from({ length: 8 }, () => [0, 0, 0, 0, 0, 0]); // Spiele, Siege, Niederlagen, Tore, Gegentore, Punkte
function addResult(tab, a, b, x, y, ot) { const A = tab[a], B = tab[b]; A[0]++; B[0]++; A[3] += x; A[4] += y; B[3] += y; B[4] += x; if (x > y) { A[1]++; B[2]++; A[5] += ot ? 2 : 3; B[5] += ot ? 1 : 0; } else { B[1]++; A[2]++; B[5] += ot ? 2 : 3; A[5] += ot ? 1 : 0; } }
const ranking = tab => tab.map((r, i) => i).sort((a, b) => tab[b][5] - tab[a][5] || (tab[b][3] - tab[b][4]) - (tab[a][3] - tab[a][4]) || tab[b][3] - tab[a][3] || a - b);
function playRound(tab, day, str, me, mine) { const res = []; for (const [a, b] of ROUNDS[day]) { let r; if (a === me || b === me) { r = a === me ? mine : [mine[1], mine[0], mine[2]]; } else r = simScore(str[a], str[b]); addResult(tab, a, b, r[0], r[1], r[2]); res.push([a, b, r[0], r[1], r[2] ? 1 : 0]); } return res; }
const oppOf = (day, me) => { for (const [a, b] of ROUNDS[day]) { if (a === me) return b; if (b === me) return a; } };

/* ---------- Traumteam: neuer Verein ---------- */
function newUT(lg) {
  const L = LEAGUES[lg], low = ALL.filter(c => c.L === L).sort((a, b) => a.ovr - b.ovr), need = { TW: 1, V: 4, C: 2, F: 4 }, col = {}, ids = []; const lim = Math.max(62, low[9].ovr); // etwa die Hälfte aus der Wunschliga, der Rest gemischt
  const pools = { TW: [], V: [], C: [], F: [] }; const cnt = { TW: 1, V: 2, C: 1, F: 2 }; for (const c of shuffle(ALL.filter(c => c.L === L && c.ovr <= lim))) if (cnt[c.pos]-- > 0) pools[c.pos].push(c); for (const c of shuffle(ALL.filter(c => c.L !== L && c.ovr < 63 && c.ovr > 54))) pools[c.pos].push(c);
  for (const pos in need) for (const c of pools[pos]) { if (!need[pos]) break; if (ids.includes(c.id)) continue; ids.push(c.id); need[pos]--; } for (const i of ids) col[i] = [1, 0];
  return { name: 'Traumteam', kit: 0, coins: 6000, col, sq: autoSquad(ids, i => card(i)), packs: { s: 1, g: 1 }, un: 0, season: null, mk: market(), tot: { w: 0, l: 0, g: 0, ga: 0, op: 0, ti: 0, up: 0, so: 0, cs: 0, tr: 0 }, done: [] };
}
function market() { const o = [], w = [18, 34, 34, 14]; while (o.length < 8) { const t = pickW(w), pool = ALL.filter(c => TIER(c.ovr) === t && !o.some(x => x[0] === c.id)), hero = Math.random() < .04 && t > 1; const c = card(pick(pool).id + (hero ? '*' : '')); o.push([c.id, Math.round(value(c) * rnd(1.15, 1.6) / 10) * 10]); } return o.sort((a, b) => a[1] - b[1]); }
function newUTSeason(lg) { const drop = Math.random() * 8 | 0; return { lg, cl: LEAGUES[lg].clubs.map(c => c.i).filter(i => i !== drop), day: 0, tab: newTable(), last: null }; } // Platz 7 im Spielplan ist das eigene Team
const PRIZE = [[6000, 'g'], [4000, 'g'], [3000, 's'], [2000, 's'], [1500, 'b'], [1200, 'b'], [1000, null], [800, null]];
const utPrize = (lg, place) => [Math.round(PRIZE[place][0] * (1 + lg * .35) / 50) * 50, place === 0 && lg > 3 ? 'p' : PRIZE[place][1]];
const MILES = [
  ['w1', 'Gewinne dein erstes Spiel', t => t.w, 1, 's'], ['g10', 'Schieße 10 Tore', t => t.g, 10, 1000], ['op3', 'Öffne 3 Packs', t => t.op, 3, 1000], ['c25', 'Sammle 25 verschiedene Karten', (t, u) => Object.keys(u.col).length, 25, 's'], ['ch20', 'Erreiche 20 Chemie', (t, u, x) => x.chem, 20, 1500],
  ['w5', 'Gewinne 5 Spiele', t => t.w, 5, 'g'], ['cs1', 'Gewinne ohne Gegentor', t => t.cs, 1, 2000], ['g50', 'Schieße 50 Tore', t => t.g, 50, 4000], ['r75', 'Kader mit Gesamtwert 75', (t, u, x) => x.rat, 75, 'g'], ['ti1', 'Werde Meister', t => t.ti, 1, 'g'], ['up3', 'Werte 3 Karten auf', t => t.up, 3, 2000], ['c60', 'Sammle 60 verschiedene Karten', (t, u) => Object.keys(u.col).length, 60, 'g'],
  ['tr10', 'Spiele 10 Gegner mit Tricks aus', t => t.tr || 0, 10, 1500], ['tr50', 'Spiele 50 Gegner mit Tricks aus', t => t.tr || 0, 50, 'g'], ['tr200', 'Spiele 200 Gegner mit Tricks aus', t => t.tr || 0, 200, 'p'],
  ['ch30', 'Erreiche 30 Chemie', (t, u, x) => x.chem, 30, 'g'], ['w25', 'Gewinne 25 Spiele', t => t.w, 25, 'p'], ['r84', 'Kader mit Gesamtwert 84', (t, u, x) => x.rat, 84, 'p'], ['ti7', 'Werde in 7 Saisons Meister', t => t.ti, 7, 'p'], ['c150', 'Sammle 150 verschiedene Karten', (t, u) => Object.keys(u.col).length, 150, 'p']];

/* ---------- Karriere ---------- */
const STYLE = { sniper: ['Knipser', 'Harter, genauer Schuss', { sch: 7, tem: 2, pas: -3, abw: -4, phy: -1, tec: 0 }], play: ['Spielmacher', 'Pässe, die ankommen', { pas: 7, tec: 3, sch: -3, phy: -4, tem: 0, abw: -1 }], speed: ['Sprinter', 'Schneller als alle anderen', { tem: 8, tec: 2, phy: -3, sch: -2, abw: -3, pas: 0 }], wall: ['Abräumer', 'Gewinnt Bälle und Zweikämpfe', { abw: 7, phy: 6, tec: -4, sch: -4, tem: -1, pas: -1 }] };
function newCareer(o) { const s = {}; for (const k of FK) s[k] = clamp(Math.round(54 + OFF[o.pos][k] * .7 + STYLE[o.style][2][k]), 30, 75); return { name: o.name, num: o.num, pos: o.pos, style: o.style, hand: o.hand, nat: o.nat || 'at', look: o.look, age: 17, s, sp: 3, year: 1, club: null, season: null, tot: { gp: 0, g: 0, a: 0, ti: 0, mvp: 0 }, hist: [], tr: 0, off: offers({ ovr: 54, age: 17, first: true }) }; }
const cOvr = c => ovr(c.pos, c.s), spCost = v => v >= 90 ? 5 : v >= 80 ? 3 : v >= 70 ? 2 : 1;
function meCard(c) { const C = c.club ? CLUB(c.club) : null; return { id: 'me', me: true, name: c.name, full: c.name, num: c.num, pos: c.pos, s: Object.assign({}, c.s), ovr: cOvr(c), club: C, L: C ? C.L : LEAGUES[0], nat: c.nat || (C ? C.L.id : 'at'), look: c.look }; }
const CLUB = id => { const L = LEAGUES.find(l => l.id === id.slice(0, 2)); return L && L.clubs[+id.slice(2)]; };
function offers(o) { // Vereine, die zum Können passen
  const all = LEAGUES.flatMap(L => L.clubs); if (o.first) return shuffle(all.filter(c => c.L.i < 3)).slice(0, 12).reduce((a, c) => (a.filter(x => x.L === c.L).length < 1 ? a.concat(c) : a), []).map(c => c.id);
  const w = o.ovr + (o.rat - 6.8) * 2.2 + 3; const ok = all.filter(c => c.id !== o.club && c.str <= w && c.str >= w - 14); return shuffle(ok).sort((a, b) => b.str - a.str + rnd(-4, 4)).slice(0, 3).map(c => c.id);
}
function newCareerSeason(c) { return { day: 0, tab: newTable(), last: null, st: { gp: 0, g: 0, a: 0, r: 0 }, po: null, sc: scorers(CLUB(c.club).L, c.club) }; }
const scorers = L => L.clubs.flatMap(C => C.p.filter(p => p.pos === 'F' || p.pos === 'C').map(p => [p.id, 0])).sort(() => Math.random() - .5).slice(0, 14);
function simScorers(sc, played) { for (const e of sc) { const c = CARDS[e[0]]; e[1] += pois(clamp((c.s.sch + c.s.tec - 2 * c.L.lv + 12) / 20 + .75, .15, 2.4)); } return sc; }
// Auftrag: Kennung, Text, Prüfung, Anzahl bei 2 Minuten pro Drittel, Positionen. Anzahl und Note passen sich der Spiellänge an.
const LEN = { 60: .55, 120: 1, 180: 1.4, 300: 2.2, 1200: 5 }, taskN = (t, per) => Math.max(1, Math.round(t[3] * (LEN[per] || 1)));
const TASKS = [['g1', () => 'Schieße ein Tor', s => s.g >= 1, 1, 'CF'], ['a1', () => 'Gib eine Vorlage', s => s.a >= 1, 1, 'VCF'], ['st3', n => 'Erobere ' + (n > 1 ? n + ' Bälle' : 'einen Ball'), (s, n) => s.st >= n, 3, 'VCF'], ['p8', n => 'Spiele ' + n + ' Pässe, die ankommen', (s, n) => s.pk >= n, 7, 'VCF'], ['sh4', n => 'Schieße ' + n + '-mal aufs Tor', (s, n) => s.sh >= n, 4, 'CF'], ['bl1', () => 'Blocke einen Schuss', s => s.bl >= 1, 1, 'V'], ['f0', () => 'Bleib ohne Foul', s => s.f === 0, 1, 'V'], ['tr3', n => 'Spiele ' + (n > 1 ? n + ' Gegner' : 'einen Gegner') + ' mit einem Trick aus', (s, n) => (s.tr || 0) >= n, 3, 'CF'], ['p2', () => 'Sammle 2 Scorerpunkte', s => s.g + s.a >= 2, 2, 'CF']];
function matchRating(s0, pos, win, ga, per = 120) { const f = LEN[per] || 1, s = {}; for (const k in s0) s[k] = s0[k] / (k === 'g' || k === 'a' ? Math.sqrt(f) : f); let r = 6 + s.g * (pos === 'V' ? 1.25 : 1.05) + s.a * .8 + Math.min(1.5, s.st * .11) + Math.min(1, s.bl * .13) + Math.min(1, s.pk * .055) + Math.min(.7, s.sh * .1) + Math.min(.8, (s.tr || 0) * .08) - Math.min(1.8, s.f * .28) - Math.min(.8, s.pf * .04) + (win ? .4 : -.2); if (pos === 'V') r += clamp(.9 - ga * .16, -.6, .9); return Math.round(clamp(r, 1, 10) * 10) / 10; }
function simMe(c, win, gf) { const o = cOvr(c), L = CLUB(c.club).L.lv, k = clamp((o - L + 14) / 14, .25, 2.2), w = { V: [.25, .5], C: [.6, .95], F: [1.05, .55] }[c.pos]; const g = Math.min(gf, pois(w[0] * k)), a = Math.min(gf - g, pois(w[1] * k)); return { g, a, sh: g + pois(2 * k), pk: 4 + pois(5 * k), pf: pois(2), st: pois((c.pos === 'V' ? 3 : 1.6) * k), bl: c.pos === 'V' ? pois(.8) : 0, f: pois(.4), tr: pois(1.5 * k) }; }
const spFor = r => r >= 9 ? 5 : r >= 8 ? 4 : r >= 7 ? 3 : r >= 6 ? 2 : 1;
const trainSp = (k, v) => ({ target: [300, 700, 1200], pass: [150, 350, 550], pen: [2, 3, 5], slalom: [26, 20, 16.5], show: [600, 1500, 3000], school: [3, 6, 9] }[k].filter(x => k === 'slalom' ? v <= x : v >= x).length);
root.FW = { PREM, EXT, baseId, raise, rng, makeStats, LEN, taskN, LEAGUES, CARDS, ALL, KITS, kit, card, CLUB, value, sellFor, TIER, TN, PACKS, openPack, chem, utSquad, rating, clubSquad, autoSquad, SLOT, SN, PN, FK, keysOf, ovr, ROUNDS, simScore, newTable, addResult, ranking, playRound, oppOf, newUT, newUTSeason, market, utPrize, MILES, STYLE, newCareer, cOvr, spCost, meCard, offers, newCareerSeason, simScorers, TASKS, matchRating, simMe, spFor, trainSp, simCard, pick, clamp, shuffle };
})(typeof window !== 'undefined' ? window : globalThis);
