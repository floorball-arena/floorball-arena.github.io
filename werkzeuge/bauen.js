'use strict';
/* Baut das Spiel für ein Ziel zusammen:
     node werkzeuge/bauen.js app      → www/        (Android und iPhone/iPad)
     node werkzeuge/bauen.js pc       → pc/spiel/   (Windows)
     node werkzeuge/bauen.js website  → website/    (Startseite, Download, Spiel im Browser unter /spielen/)
   Quelle ist immer spiel/. Dort wird entwickelt, hier nichts von Hand ändern. */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), P = (...a) => path.join(R, ...a), A = JSON.parse(fs.readFileSync(P('angaben.json'), 'utf8')), V = JSON.parse(fs.readFileSync(P('package.json'), 'utf8')).version, recht = require('./recht');
const ziel = process.argv[2]; if (!['app', 'pc', 'website'].includes(ziel)) { console.error('Ziel fehlt: app, pc oder website'); process.exit(1); }
const SRV = A.server ? 'wss://' + String(A.server).trim().replace(/^\w+:\/\//, '').replace(/\/+$/, '') : ''; if (SRV && !/^wss:\/\/[a-z0-9.-]+$/i.test(SRV)) throw Error('Die Adresse bei server in angaben.json stimmt nicht: ' + A.server); // Online-Server
const offen = Object.keys(A).filter(k => k[0] !== '_' && /BITTE EINTRAGEN/.test(A[k]));
if (offen.length) { console.warn('\nACHTUNG: In angaben.json fehlen noch: ' + offen.join(', ')); if (process.env.VEROEFFENTLICHEN === '1') { console.error('So darf nichts veröffentlicht werden. Bitte zuerst angaben.json ausfüllen.'); process.exit(1); } }
const neu = d => { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }, kopie = (a, b) => fs.cpSync(a, b, { recursive: true });
const tausch = (s, a, b) => { if (!s.includes(a)) throw Error('Nicht gefunden in index.html: ' + a.slice(0, 70)); return s.replace(a, () => b); };

function spiel(d, art) {
  neu(d); kopie(P('spiel'), d); kopie(P('lib'), path.join(d, 'lib')); if (art !== 'app') fs.rmSync(path.join(d, 'lib', 'geraet.css'));
  let h = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
  h = h.replace(/<meta name="claude:search"[^>]*>\n?/, '').replace(/<link rel="preconnect"[^>]*>\n?/g, '');
  h = h.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="lib/schrift.css">').replace(/<script src="https:\/\/cdn\.jsdelivr\.net[^>]*><\/script>\n?/, '<script src="lib/three.min.js"></script>\n').replace(/<script>window\.THREE\|\|.*<\/script>\n?/, '');
  h = h.replace('user-scalable=no">', art === 'app' ? 'user-scalable=no,viewport-fit=cover">' : 'user-scalable=no">');
  h = tausch(h, '<script src="platform.js"></script>', '<script src="recht.js"></script>\n<script src="platform.js"></script>'); if (art === 'app') h = tausch(h, '</head>', '<link rel="stylesheet" href="lib/geraet.css">\n</head>');
  if (art === 'web') h = tausch(h, '</head>', '<script>window.FBWEB = 1;</script>\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">\n<meta name="theme-color" content="#0b1d44">\n</head>');
  const m = h.match(/https?:\/\/[^"'\s<>]+/g) || []; const fremd = m.filter(u => !/w3\.org/.test(u)); if (fremd.length) throw Error('Fremde Adressen in index.html: ' + fremd.join(', '));
  fs.writeFileSync(path.join(d, 'index.html'), h); fs.writeFileSync(path.join(d, 'recht.js'), `'use strict';\n${SRV ? `window.FBSRV = ${JSON.stringify(SRV)};\n` : ''}window.FBREC = ${JSON.stringify(recht.datenschutz(A, art === 'web') + recht.impressum(A) + recht.lizenzen() + `<p>Version ${V}</p>`)};\n`);
}
if (ziel === 'app') spiel(P('www'), 'app');
if (ziel === 'pc') spiel(P('pc', 'spiel'), 'pc');
if (ziel === 'website') {
  const W = P('website'); neu(W); kopie(P('web'), W); spiel(path.join(W, 'spielen'), 'web'); for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) fs.copyFileSync(P('web', 'bilder', f), path.join(W, 'spielen', f));
  fs.writeFileSync(path.join(W, 'spielen', 'manifest.webmanifest'), JSON.stringify({ name: 'Floorball Arena', short_name: 'Floorball', lang: 'de', start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#050f26', theme_color: '#0b1d44', categories: ['games', 'sports'], icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2));
  const alle = []; (function lauf(d, p) { for (const f of fs.readdirSync(d)) { const q = path.join(d, f); fs.statSync(q).isDirectory() ? lauf(q, p + f + '/') : alle.push(p + f); } })(path.join(W, 'spielen'), ''); const kern = alle.filter(f => !/LIZENZ|musik-/.test(f));
  const sig = require('crypto').createHash('sha256'); for (const f of alle) sig.update(fs.readFileSync(path.join(W, 'spielen', f)));
  fs.writeFileSync(path.join(W, 'spielen', 'sw.js'), `'use strict';\n/* Macht das Spiel offline spielbar. Neue Fassung = neuer Name, die alte wird dann gelöscht */\nconst N = 'floorball-${sig.digest('hex').slice(0, 12)}', K = ${JSON.stringify(['./', ...kern])};\nself.addEventListener('install', e => e.waitUntil(caches.open(N).then(c => c.addAll(K)).then(() => self.skipWaiting())));\nself.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('floorball-') && x !== N).map(x => caches.delete(x)))).then(() => self.clients.claim())));\nself.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(caches.open(N).then(async c => { const h = await c.match(e.request, { ignoreSearch: true }); if (h) return h; const r = await fetch(e.request); if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; })); });\n`);
  { const [o, r] = (process.env.GITHUB_REPOSITORY || '').toLowerCase().split('/'); if (!A.website && o) A.website = `https://${o}.github.io/` + (r === o + '.github.io' ? '' : r + '/'); } // Adresse der Seite, wenn keine eigene eingetragen ist
  const L = A.website && !A.website.endsWith('/') ? A.website + '/' : A.website, win = A.windows || process.env.WINDOWS || '', ersetze = s => s.replace(/<!--WENN (\w+)-->([\s\S]*?)<!--SONST-->([\s\S]*?)<!--ENDE-->/g, (_, k, a, b) => ({ windows: win, googlePlay: A.googlePlay, appStore: A.appStore, server: SRV })[k] ? a : b).replace(/\{\{(\w+)\}\}/g, (_, k) => ({ windows: win, googlePlay: A.googlePlay, appStore: A.appStore, website: L, version: V, jahr: new Date().getFullYear(), impressum: recht.impressum(A), datenschutz: recht.datenschutz(A, true), lizenzen: recht.lizenzen() })[k] ?? '');
  for (const f of fs.readdirSync(W).filter(f => f.endsWith('.html'))) fs.writeFileSync(path.join(W, f), ersetze(fs.readFileSync(path.join(W, f), 'utf8')));
}
console.log(`Fertig: ${ziel}, Version ${V}`);
