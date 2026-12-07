#!/usr/bin/env python3
"""Prépare les illustrations du jeu : art/src (images brutes) -> img/ (WebP détourés, à la bonne taille).

Usage : python3 tools/art.py   (puis node tools/stamp.mjs)
- nettoie le voile presque transparent autour des objets et rend les zones peintes pleinement opaques ;
- recadre au plus près, découpe les planches (poses d'animation, minerais, morceaux du serpent) ;
- écrit src/artlist.js : chemin versionné, taille et repères de chaque image (chargée par src/art.js).
"""
import hashlib, json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'art', 'src'), os.path.join(ROOT, 'img')
Q = 84


def load(name):
    im = Image.open(os.path.join(SRC, name)).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 0 if v < 10 else 255 if v > 232 else int((v - 10) * 255 / 222))
    im.putalpha(a)
    return im


def bbox(im, thr=24):
    """Boîte du plus grand bloc d'image (les débris d'une case voisine sont écartés)."""
    m = im.getchannel('A').point(lambda v: 255 if v > thr else 0)
    b = m.getbbox()
    if not b: return (0, 0, im.width, im.height)
    W, H = m.size; px = m.load()
    rows = [any(px[x, y] for x in range(b[0], b[2], 2)) for y in range(H)]
    run, best, start = 0, (b[1], b[3]), None
    for y, v in enumerate(rows + [False]):
        if v and start is None: start = y
        if not v and start is not None:
            if y - start > run: run, best = y - start, (start, y)
            start = None
    return m.crop((0, best[0], W, best[1])).getbbox() and (lambda bb: (bb[0], best[0], bb[2], best[1]))(m.crop((0, best[0], W, best[1])).getbbox())


def fit(im, w=None, h=None):
    W, H = im.size
    s = min(w / W if w else 9, h / H if h else 9, 1)
    return im.resize((max(1, round(W * s)), max(1, round(H * s))), Image.LANCZOS) if s < 1 else im


def edge_h(im, x):
    """Épaisseur (en pixels) de la colonne x : sert à raccorder tête, corps et queue à la même échelle."""
    a = im.getchannel('A'); col = [a.getpixel((x, y)) > 128 for y in range(im.height)]
    return max(1, sum(col))


def chain(prefix, parts, T):
    """Morceaux d'un corps (tête, anneau, queue) : ramenés à la même épaisseur T au niveau de la coupe."""
    for key, im in parts:
        im = im.crop(bbox(im))
        if key == 'corps':  # bords de coupe souvent soulignés : on les retire pour un raccord invisible
            m = max(2, im.width // 40); im = im.crop((m, 0, im.width - m, im.height))
        tl, tr = edge_h(im, 3), edge_h(im, im.width - 4)
        th, x = (tl, 3) if tl >= tr else (tr, im.width - 4)
        a = im.getchannel('A'); ys = [y for y in range(im.height) if a.getpixel((x, y)) > 128]
        if key != 'corps':  # tête et queue : fondu sur le bord de coupe, qui se pose sur le corps
            F = max(4, im.width // 9); px = a.load()
            for i in range(F):
                xx = i if tl >= tr else im.width - 1 - i
                for y in range(im.height): px[xx, y] = int(px[xx, y] * i / F)
            im.putalpha(a)
        s = T / th
        save(prefix + key, im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS),
             cut=round(th * s), side='l' if tl >= tr else 'r', cy=round(sum(ys) / len(ys) / im.height, 3))


def cells(im, n, rows=1):
    W, H = im.size
    return [im.crop((W * i // n, H * r // rows, W * (i + 1) // n, H * (r + 1) // rows)) for r in range(rows) for i in range(n)]


ART = {}


def save(key, im, **meta):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, key + '.webp')
    im.save(p, 'WEBP', quality=Q, method=6)
    h = hashlib.sha1(open(p, 'rb').read()).hexdigest()[:8]
    ART[key] = dict(f=f'img/{key}.webp?v={h}', w=im.width, h=im.height, **meta)


def strip(key, src, n, w=None, h=None, keep=False):
    """Planche de n poses sur une ligne : chaque case recadrée sur la même boîte (le mouvement relatif est gardé)."""
    cs = cells(load(src), n)
    if keep:
        b = [bbox(c) for c in cs]
        box = (min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b))
        cs = [c.crop(box) for c in cs]
    else:
        cs = [c.crop(bbox(c)) for c in cs]
    cs = [fit(c, w, h) for c in cs]
    if keep:
        fw, fh = cs[0].size
        sheet = Image.new('RGBA', (fw * n, fh))
        for i, c in enumerate(cs): sheet.paste(c, (i * fw, 0))
        save(key, sheet, n=n, fw=fw)
    else:
        for i, c in enumerate(cs): save(f'{key}{i}', c)


def main():
    # Ciel : bandes blanches sur les côtés à retirer.
    sky = load('ciel.webp').convert('RGB'); W, H = sky.size
    save('ciel', sky.crop((14, 0, W - 14, H)))
    m = load('montagnes.webp'); m = m.crop(bbox(m)); save('montagnes', fit(m, w=1600))
    g = load('herbe.webp'); b = bbox(g); g = g.crop((0, b[1], g.width, b[3])); save('herbe', fit(g, w=1024))
    for k, f, w in [('dome', 'dome.webp', 1024), ('raffinerie', 'raffinerie.png', 640), ('fourmiliere', 'fourmiliere.webp', 320),
                    ('piece', 'piece.webp', 96), ('escargot', 'escargot.webp', 320), ('escargot_corps', 'escargot-corps.png', 320),
                    ('escargot_coquille', 'escargot-coquille.webp', 240)]:
        im = load(f); save(k, fit(im.crop(bbox(im)), w=w))
    # Labo souterrain : trois salles empilées sous le dôme ; gisements de cristaux (cavités).
    for k in ['generateur', 'controle', 'evolution']:
        im = load(f'salle-{k}.png'); save(f'salle_{k}', fit(im.crop(bbox(im)), w=960))
    for k in ['cyan', 'violet', 'or']:
        im = load(f'gisement-{k}.png'); save(f'gisement_{k}', fit(im.crop(bbox(im)), w=320))
    # Ver : tête, anneau répétable, queue (à la même épaisseur).
    chain('ver_', [(k, load(f'ver-{k}.webp')) for k in ['tete', 'corps', 'queue']], 72)
    strip('taupe', 'taupe-anim.webp', 4, h=160, keep=True)
    strip('fourmi', 'fourmi-anim.webp', 4, h=96, keep=True)
    strip('minerai', 'minerais.webp', 7, w=112)
    # Fourmilière : reine (planche 2 x 2 de ponte, repos = pose 1, même boîte pour garder l'ancre au sol), couvain, décor des chambres.
    cs = cells(load('reine-ponte.png'), 2, 2); b = [bbox(c) for c in cs]
    box = (min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b))
    cs = [fit(c.crop(box), h=150) for c in cs]; fw, fh = cs[0].size; sheet = Image.new('RGBA', (fw * 4, fh))
    for i, c in enumerate(cs): sheet.paste(c, (i * fw, 0))
    save('reine', sheet, n=4, fw=fw)
    for k, w in [('oeuf', 48), ('larve', 80), ('cocon', 80)]:
        im = load(f'couvain-{k}.png'); save(f'couvain_{k}', fit(im.crop(bbox(im)), w=w))
    ch = Image.open(os.path.join(SRC, 'chambres-fourmiliere.png')).convert('RGB')
    save('chambre_g', fit(ch.crop((40, 300, 860, 760)), w=520)); save('chambre_d', fit(ch.crop((830, 300, 1650, 760)), w=520))
    # Serpent : planche 2 x 2 (tête fermée, tête ouverte, corps, queue).
    for skin in ['emeraude']:
        f = f'serpent-{skin}.webp'
        if not os.path.exists(os.path.join(SRC, f)): continue
        chain(f'serpent_{skin}_', list(zip(['tete', 'gueule', 'corps', 'queue'], cells(load(f), 2, 2))), 96)
    # Pack « Ambiance néon » (art/src/ambiance) : néons calés sur les bâtiments, ciel, sous-sol, effets.
    A = lambda f: Image.open(os.path.join(SRC, 'ambiance', f)).convert('RGBA')
    for k, f, base, w in [('neon_raffinerie', 'neon-raffinerie.png', 'raffinerie.png', 640), ('neon_dome', 'neon-dome.png', 'dome.webp', 1024)]:
        b = load(base); bb = bbox(b); n = A(f).crop(bb); save(k, fit(n, w=w))  # même recadrage que l'illustration
    # Nuages : la lune peinte est retirée (le ciel a déjà la sienne), remplacée par le nuage voisin en fondu.
    cl = A('nuages-nuit-1.png'); src = cl.crop((1037 + 360 - 80, 0, 1037 + 360 + 80, 384)); m = Image.new('L', (160, 384), 0)
    from PIL import ImageDraw, ImageFilter
    ImageDraw.Draw(m).ellipse((80 - 52, 124 - 76, 80 + 52, 124 + 76), fill=255); m = m.filter(ImageFilter.GaussianBlur(14))
    cl.paste(src, (1037 - 80, 0), m); save('nuages', fit(cl, w=1024))
    save('aurore', fit(A('aurore.png'), w=1024))
    save('etoile_filante', fit(A('etoile-filante.png'), w=256))
    def sheet(key, f, cols, rows, fw, crop=False):
        cs = cells(A(f), cols, rows)
        if crop:  # même boîte pour toutes les poses (l'ancre reste fixe)
            b = [bbox(c, 8) for c in cs]; box = (min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b)); cs = [c.crop(box) for c in cs]
        cs = [fit(c, w=fw) for c in cs]; W2, H2 = cs[0].size; sh = Image.new('RGBA', (W2 * len(cs), H2))
        for i, c in enumerate(cs): sh.paste(c, (i * W2, 0))
        save(key, sh, n=len(cs), fw=W2)
    sheet('lucioles', 'lucioles.png', 8, 1, 40)
    sheet('champignons', 'champignons-lumineux.png', 3, 1, 128, True)
    sheet('cristal', 'cristal-pousse.png', 4, 1, 96, True)
    sheet('lanterne', 'lanterne-mine.png', 6, 1, 56, True)
    sheet('fossiles', 'fossiles.png', 6, 1, 56)
    sheet('eclat', 'eclat-recolte.png', 4, 2, 96)
    sheet('pluie_pieces', 'pluie-pieces.png', 4, 2, 128)
    sheet('etincelles', 'etincelles-forge.png', 3, 2, 112)
    sheet('onde', 'onde-noyau.png', 4, 2, 192)
    sheet('poussiere', 'poussiere-creusage.png', 6, 1, 64)
    for k, f, w in [('etai', 'etai-bois.png', 112), ('composteur', 'composteur.png', 160), ('flaque', 'flaque-luminescente.png', 128)]:
        im = A(f); save(k, fit(im.crop(bbox(im, 8)), w=w))
    save('echelle', A('echelle.png').resize((24, 192), Image.LANCZOS))  # raccord vertical : pas de recadrage
    save('racines', A('racines-lumineuses.png').resize((1024, 128), Image.LANCZOS))
    # Intérieur du labo 3D : chargé seulement à l'entrée du labo (liste à part, pas au démarrage).
    main_keys = set(ART)
    for k, w in [('cuves', 1536), ('fusion', 1024), ('sequenceur', 1024), ('raffinerie', 1024), ('vitrine', 1536), ('comptoir', 1024)]:
        im = load(f'poste-{k}.png'); save(f'lab_{k}', fit(im, w=w))  # pas de recadrage : les repères sont en fractions de l'image entière
    save('lab_panorama', load('salle-panorama.png').convert('RGB').resize((3072, 768), Image.LANCZOS))
    for k in ['sol', 'plafond']: save(f'lab_{k}', load(f'salle-{k}.png').convert('RGB'))
    LAB = {k: ART.pop(k) for k in list(ART) if k not in main_keys}
    js = '// Généré par tools/art.py : ne pas modifier à la main.\nexport const ARTLIST = ' + json.dumps(ART, separators=(',', ':')) + ';\n'
    js += 'export const LABART = ' + json.dumps(LAB, separators=(',', ':')) + ';\n'
    open(os.path.join(ROOT, 'src', 'artlist.js'), 'w').write(js)
    print(len(ART), 'images,', sum(os.path.getsize(os.path.join(OUT, k + '.webp')) for k in ART) // 1024, 'Ko ; labo :', len(LAB), 'images,', sum(os.path.getsize(os.path.join(OUT, k + '.webp')) for k in LAB) // 1024, 'Ko')


main()
