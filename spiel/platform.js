'use strict';
/* Floorball Arena: auf welchem Gerät läuft das Spiel, und was kann es dort?
   claude  = Seite auf claude.ai          web = eigene Website (installierbar)
   android / ios = App aus dem Store      pc  = Programm für Windows */
{
const C = window.Capacitor, nat = !!(C && C.isNativePlatform && C.isNativePlatform()), kind = nat ? C.getPlatform() : window.FBPC ? 'pc' : window.FBWEB ? 'web' : 'claude', plug = n => nat && C.Plugins ? C.Plugins[n] : null;
const P = window.FBP = { kind, native: nat, app: nat || kind === 'pc', online: kind === 'claude' || !!window.FBSRV, plug, ready: null };
document.documentElement.dataset.p = kind;

/* ---------- Spielstand: in der App zusätzlich im Speicher des Geräts, falls das System den Browser-Speicher leert ---------- */
const keys = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('fba.')) o[k] = localStorage.getItem(k); } } catch (e) { } return o; };
const Pref = plug('Preferences'); let last = '';
P.backup = () => { if (!Pref) return Promise.resolve(); const j = JSON.stringify(keys()); if (j === last || j === '{}') return Promise.resolve(); last = j; return Pref.set({ key: 'spielstand', value: j }).catch(() => { }); };
P.restore = async () => { if (!Pref || localStorage.getItem('fba.ut') || localStorage.getItem('fba.car')) return false; try { const { value } = await Pref.get({ key: 'spielstand' }); if (!value) return false; const o = JSON.parse(value); for (const k in o) if (k.startsWith('fba.')) localStorage.setItem(k, o[k]); return !!(o['fba.ut'] || o['fba.car']); } catch (e) { return false; } };

/* ---------- Gerät ---------- */
P.haptic = ms => { const H = plug('Haptics'); if (H) H.impact({ style: ms > 300 ? 'HEAVY' : ms > 80 ? 'MEDIUM' : 'LIGHT' }).catch(() => { }); };
P.awake = on => { const W = plug('KeepAwake'); if (W) (on ? W.keepAwake() : W.allowSleep()).catch(() => { }); };
P.link = u => { if (kind === 'pc' && window.FBPC.link) window.FBPC.link(u); else window.open(u, '_blank', 'noopener'); };
let probe = null; P.edge = s => { // Abstand zu Notch, Kamera-Loch und Wischleiste in Pixeln
  if (!nat) return 0; if (!probe) { probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--safe-area-inset-top,env(safe-area-inset-top,0px)) var(--safe-area-inset-right,env(safe-area-inset-right,0px)) var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)) var(--safe-area-inset-left,env(safe-area-inset-left,0px))'; document.body.appendChild(probe); } return parseFloat(getComputedStyle(probe)[{ t: 'paddingTop', r: 'paddingRight', b: 'paddingBottom', l: 'paddingLeft' }[s]]) || 0; };
P.level = (() => { const m = navigator.deviceMemory || 0, c = navigator.hardwareConcurrency || 8; return kind !== 'android' ? 0 : m && m <= 3 || c <= 4 ? 4 : m && m <= 4 ? 2 : 0; })(); // schwächere Android-Geräte starten gleich mit einfacherer Grafik
P.quit = () => { if (kind === 'pc') window.FBPC.quit(); else { const A = plug('App'); if (A && kind === 'android') A.minimizeApp().catch(() => { }); } };

/* ---------- Start der App: Rücktaste, Hintergrund, Startbild ---------- */
P.boot = back => { if (nat) { const A = plug('App'); if (A) { A.addListener('backButton', () => { if (!back()) P.quit(); }); A.addListener('appStateChange', s => { if (!s.isActive) P.backup(); }); } const S = plug('SplashScreen'); if (S) S.hide({ fadeOutDuration: 250 }).catch(() => { }); setInterval(P.backup, 15000); }
  if (kind === 'web' && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { }); };
}
