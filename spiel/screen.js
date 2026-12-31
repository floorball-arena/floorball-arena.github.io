'use strict';
/* Floorball Arena: Bildschirm. Zwei Dinge, unabhängig vom Rest:
   1. Vollbild: startet beim ersten Tippen (geht nur nach einer Berührung und nicht in jedem Browser).
   2. Quer am Handy: Hält man das Handy hochkant, zeichnet das Spiel sich um 90 Grad gedreht und füllt so den ganzen Bildschirm quer.
      Dreht das Handy die Seite selbst, fällt die Drehung weg. Damit der übrige Code nichts davon merkt, werden Fenstergröße,
      Berührpunkte, Elementgrenzen und Größenabfragen im Stil auf die gedrehte Fläche umgerechnet. */
(function (W) {
const D = document, R = D.documentElement, get = (k, d) => { try { const s = JSON.parse(localStorage.getItem('fba.set') || '{}'); return s[k] === undefined ? d : s[k]; } catch (e) { return d; } };
const app = !!(W.FBP && W.FBP.native) /* in der App regeln Android und iOS Vollbild und Querformat selbst */, phone = !app && (navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches), own = (k, alt) => { const d = Object.getOwnPropertyDescriptor(W, k); return d && d.get ? () => d.get.call(W) : alt; }, rw = own('innerWidth', () => R.clientWidth), rh = own('innerHeight', () => R.clientHeight);
let rot = false, w = 0, h = 0, sheets = null, quer = get('quer', 'auto');
/* ---------- Größenabfragen der Stylesheets ---------- */
function rules() {
  if (sheets) return sheets; const m = [], t = []; const walk = l => { for (const r of l) { if (r.media && r.cssRules) { if (/width|height|orientation/.test(r.media.mediaText)) m.push([r, r.media.mediaText]); walk(r.cssRules); } else if (r.style && /pan-y/.test(r.style.touchAction)) t.push([r, r.style.touchAction]); } };
  try { for (const s of D.styleSheets) if (!s.href || s.href.startsWith(location.origin)) walk(s.cssRules); } catch (e) { return null; } return sheets = { m, t };
}
const test = q => q.split(',').some(p => p.trim().split(/\s+and\s+/).every(f => { const x = /\(\s*(min|max)-(width|height)\s*:\s*([\d.]+)px\s*\)/.exec(f), o = /orientation\s*:\s*(\w+)/.exec(f); if (x) { const v = x[2] === 'width' ? h : w; return x[1] === 'min' ? v >= +x[3] : v <= +x[3]; } if (o) return o[1] === (h >= w ? 'landscape' : 'portrait'); return matchMedia(f).matches; }));
/* ---------- Drehung an und aus ---------- */
function layout() {
  const a = D.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName) && rot) return; // die Tastatur verkleinert das Fenster, das ist keine Drehung
  w = rw(); h = rh(); const want = phone && quer !== 'off' && w < h * .9 && w < 600 && !!rules(), s = D.body.style, was = rot; rot = want; if (rot || was !== rot) {
    R.classList.toggle('quer', rot); const S = rules(); for (const [r, q] of S.m) r.media.mediaText = rot ? (test(q) ? 'all' : 'not all') : q; for (const [r, q] of S.t) r.style.touchAction = rot ? 'pan-x pan-y' : q;
    if (rot) { s.inset = 'auto'; s.left = s.top = '0'; s.width = h + 'px'; s.height = w + 'px'; s.transformOrigin = '0 0'; s.transform = `translateX(${w}px) rotate(90deg)`; R.style.setProperty('--vw', h / 100 + 'px'); R.style.setProperty('--vh', w / 100 + 'px'); } else { for (const k of ['inset', 'left', 'top', 'width', 'height', 'transformOrigin', 'transform']) s[k] = ''; R.style.removeProperty('--vw'); R.style.removeProperty('--vh'); }
  }
}
try { Object.defineProperty(W, 'innerWidth', { configurable: true, get: () => rot ? h : rw() }); Object.defineProperty(W, 'innerHeight', { configurable: true, get: () => rot ? w : rh() }); } catch (e) { quer = 'off'; }
{ const X = Object.getOwnPropertyDescriptor(MouseEvent.prototype, 'clientX'), Y = Object.getOwnPropertyDescriptor(MouseEvent.prototype, 'clientY'); if (X && Y && X.get) { Object.defineProperty(MouseEvent.prototype, 'clientX', { configurable: true, enumerable: true, get() { return rot ? Y.get.call(this) : X.get.call(this); } }); Object.defineProperty(MouseEvent.prototype, 'clientY', { configurable: true, enumerable: true, get() { return rot ? w - X.get.call(this) : Y.get.call(this); } }); } else quer = 'off'; }
{ const b = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { const r = b.call(this); return rot ? new DOMRect(r.top, w - r.right, r.height, r.width) : r; }; }
W.addEventListener('resize', layout); W.addEventListener('orientationchange', () => setTimeout(layout, 60)); D.addEventListener('focusout', () => setTimeout(() => { layout(); W.dispatchEvent(new Event('resize')); }, 250)); layout();

/* ---------- Vollbild ---------- */
const req = app ? null : R.requestFullscreen || R.webkitRequestFullscreen, on = () => !!(D.fullscreenElement || D.webkitFullscreenElement), ipad = /iPad/.test(navigator.userAgent) || /Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1;
let no = !req || (D.fullscreenEnabled === undefined ? D.webkitFullscreenEnabled : D.fullscreenEnabled) === false, tried = false, bad = 0; const subs = [], tell = () => { for (const f of subs) f(); };
function enter() { if (no || on()) return Promise.resolve(on()); tried = true; let p; try { p = req.call(R, { navigationUI: 'hide' }); } catch (e) { no = true; tell(); return Promise.resolve(false); } return Promise.resolve(p).then(() => { if (phone && quer !== 'off' && screen.orientation && screen.orientation.lock) Promise.resolve().then(() => screen.orientation.lock('landscape')).catch(() => { }); return true; }).catch(() => { if (++bad > 1) no = true; else tried = false; tell(); return false; }); } // ein zweiter Versuch beim Klick, danach gilt es als nicht erlaubt
const exit = () => { try { return Promise.resolve((D.exitFullscreen || D.webkitExitFullscreen).call(D)).catch(() => { }); } catch (e) { } };
for (const k of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(k, () => { setTimeout(layout, 50); tell(); });
/* Erstes Tippen: am Handy und am PC geht es ins Vollbild. Am iPad nicht von selbst, dort beendet ein Wisch nach unten das Vollbild mitten im Spiel */
const first = e => { if (tried || on() || no || e.target && e.target.closest && e.target.closest('[data-fs],[data-hoch],input,select')) return; if (get('fs', ipad ? 0 : 1)) enter(); else tried = true; };
D.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') first(e); }, true); D.addEventListener('click', first, true);
W.FBS = { get rot() { return rot; }, get can() { return !no; }, get on() { return on(); }, enter, exit, toggle: () => on() ? exit() : enter(), sub: f => subs.push(f), phone, ipad, quer: v => { quer = v; layout(); W.dispatchEvent(new Event('resize')); }, def: ipad ? 0 : 1 };
})(window);
