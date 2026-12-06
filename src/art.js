// Illustrations peintes (img/, préparées par tools/art.py). Chargées en arrière-plan : tant qu'une image
// n'est pas prête, le dessin en code d'origine reste affiché, donc rien ne casse si le réseau est lent.
import { ARTLIST } from './artlist.js';

const IM = {}, CB = [];
export const art = (k) => { const e = IM[k]; return e && e.ok ? e : null; };
export const onArt = (f) => CB.push(f);
export function loadArt() {
  for (const k in ARTLIST) {
    if (IM[k]) continue;
    const im = new Image(), e = (IM[k] = { ...ARTLIST[k], im, ok: false });
    im.decoding = 'async';
    im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { e.ok = true; SC.clear(); for (const f of CB) f(k, e); });
    im.src = e.f;
  }
}

// Version réduite à la taille d'affichage (réductions successives de moitié, lissage haute qualité) :
// une grande image réduite d'un coup à chaque image scintille et coûte cher ; celle-ci est nette et légère.
const SC = new Map();
export function scaled(k, wpx, fr = 0) {
  const e = art(k); if (!e) return null;
  const fw = e.fw || e.w, b = Math.min(fw, Math.max(8, Math.round(Math.pow(1.18, Math.ceil(Math.log(Math.max(8, wpx)) / Math.log(1.18)))))), key = k + '|' + b + '|' + fr;
  let cv = SC.get(key);
  if (!cv) {
    let src = e.im, sx = fr * fw, sw = fw, sh = e.h;
    while (sw / 2 >= b) {
      const t = document.createElement('canvas'); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
      const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, sx, 0, sw, sh, 0, 0, t.width, t.height);
      src = t; sx = 0; sw = t.width; sh = t.height;
    }
    cv = document.createElement('canvas'); cv.width = b; cv.height = Math.max(1, Math.round((e.h * b) / fw));
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, sx, 0, sw, sh, 0, 0, cv.width, cv.height);
    if (SC.size > 400) SC.clear();
    SC.set(key, cv);
  }
  return cv;
}
// Dessine l'image k (pose fr) en largeur w (unités du monde), point d'ancrage (ax, ay) en fractions de l'image.
export function put(c, k, x, y, w, K, ax = 0.5, ay = 1, fr = 0) {
  const e = art(k); if (!e) return false;
  const cv = scaled(k, w * K, fr), h = (w * e.h) / (e.fw || e.w);
  c.drawImage(cv, x - w * ax, y - h * ay, w, h);
  return true;
}
// Variante recolorée d'une image (robes du serpent) : la luminosité de chaque pixel est projetée sur le
// dégradé sombre -> couleur -> clair de la robe, en gardant un peu des reflets d'origine. Calculée une seule fois.
export function recolor(k, nk, dark, mid, light, keep = 0.22) {
  if (IM[nk]) return art(nk);
  const e = art(k); if (!e) return null;
  const cv = document.createElement('canvas'); cv.width = e.w; cv.height = e.h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(e.im, 0, 0);
  const d = g.getImageData(0, 0, e.w, e.h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i], gg = p[i + 1], b = p[i + 2], L = Math.min(1, (r * 0.3 + gg * 0.55 + b * 0.15) / 205);
    const [c0, c1, t] = L < 0.5 ? [dark, mid, L * 2] : [mid, light, (L - 0.5) * 2];
    for (let j = 0; j < 3; j++) p[i + j] = (c0[j] + (c1[j] - c0[j]) * t) * (1 - keep) + p[i + j] * keep * (0.6 + L * 0.4);
  }
  g.putImageData(d, 0, 0);
  IM[nk] = { ...e, im: cv, ok: true };
  return IM[nk];
}
