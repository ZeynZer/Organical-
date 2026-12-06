// Corps peints articulés (ver, serpent) : tête, anneaux répétés et queue posés le long du trajet de l'animal.
// Chaque tronçon entre deux points du trajet reçoit une tranche de la texture du corps, tournée dans son axe ;
// la texture défile avec la distance parcourue, donc l'animal ondule et se plie sans jamais se déchirer.
import { art, scaled } from './art.js';

const S = [];
// Q : points [x, y] de la tête vers la queue ; th : épaisseur (unités du monde) ; P : { h, b, t } clés des images.
export function drawChain(c, Q, th, P, K, ph = 0, o = {}) {
  const H = art(P.h), B = art(P.b), Tl = art(P.t); if (!H || !B || !Tl) return false;
  const n = Q.length; S[0] = 0;
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]);
  const L = S[n - 1] || 1, px = K * 1.6;
  const hl = Math.min(L * (o.hmax || 0.4), (H.w * th) / H.cut), tl = Math.min(L * (o.tmax || 0.3), (Tl.w * th) / Tl.cut);
  const at = (s) => { let i = 1; while (i < n - 1 && S[i] < s) i++; const f = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * f, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * f]; };
  // Tête vers la gauche : on retourne verticalement pour garder le dos en haut.
  const ph0 = at(hl), flip = Q[0][0] - ph0[0] < 0 ? -1 : 1;
  // Corps : tranches fines (≈ 1 unité) pour épouser les courbes sans marches ; l'épaisseur respire en continu.
  const bt = (B.w * th) / B.cut, bh = (B.h * th) / B.cut, bc = scaled(P.b, bt * px), cw = bc.width, s0 = hl * 0.86, s1 = L - tl * 0.86, sh = o.scroll || 0;
  const ds = Math.max(0.6, Math.min(1.3, th * 0.18)), ov = 0.15 + th * 0.05, M = c.getTransform(), wv = o.wave ?? 0.07, kk = 0.8 / ((S[n - 1] / (n - 1)) || 1);
  let pa = at(s0);
  for (let a0 = s0; a0 < s1 - 0.01; a0 += ds) {
    const a1 = Math.min(s1, a0 + ds), pb = at(a1), dx = pa[0] - pb[0], dy = pa[1] - pb[1], l = Math.hypot(dx, dy) || 1, co = dx / l, si = dy / l;
    const pu = flip * (1 + wv * Math.sin(ph - a1 * kk)), len = a1 - a0;
    // Matrice : M · translate(pb) · rotate(ang) · scale(1, pu)
    c.setTransform(M.a * co + M.c * si, M.b * co + M.d * si, (-M.a * si + M.c * co) * pu, (-M.b * si + M.d * co) * pu, M.a * pb[0] + M.c * pb[1] + M.e, M.b * pb[0] + M.d * pb[1] + M.f);
    let u = ((((L - a1 + sh) % bt) + bt) % bt), x = 0, rem = len;
    while (rem > 0.01) { const w = Math.min(rem, bt - u), sw = Math.max(1, (w / bt) * cw), sx = Math.min((u / bt) * cw, cw - sw); c.drawImage(bc, sx, 0, sw, bc.height, x - ov, -bh * B.cy, w + ov * 2, bh); x += w; rem -= w; u = 0; }
    pa = pb;
  }
  c.setTransform(M);
  // Queue puis tête (la tête passe au-dessus).
  part(c, Tl, P.t, at(L - tl), Q[n - 1], tl, th, px, flip);
  part(c, o.head && art(o.head) ? art(o.head) : H, o.head && art(o.head) ? o.head : P.h, ph0, Q[0], hl, th, px, flip);
  return true;
}
// Image posée entre le point de coupe p (raccord avec le corps) et l'extrémité e.
function part(c, E, k, p, e, len, th, px, flip) {
  const cv = scaled(k, len * px); if (!cv) return;
  const h = (E.h * th) / E.cut, w = len, v = Math.abs(e[0] - p[0]) > 0.5 ? Math.sign(e[0] - p[0]) : flip;
  c.save(); c.translate(p[0], p[1]); c.rotate(Math.atan2(e[1] - p[1], e[0] - p[0])); c.scale(E.side === 'l' ? 1 : -1, v);
  if (E.side === 'l') c.drawImage(cv, -0.4, -h * E.cy, w + 0.4, h); else c.drawImage(cv, -w, -h * E.cy, w + 0.4, h);
  c.restore();
}
