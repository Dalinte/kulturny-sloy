#!/usr/bin/env python3
"""Режет исходники из art/images и кладёт готовые webp в public/ui.
   python3 art/images/cut.py            всё, что уже нарисовано
   python3 art/images/cut.py tray wheel только названное
"""
import os, sys
import numpy as np
from PIL import Image

SRC, OUT = os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'ui')
Image.MAX_IMAGE_PIXELS = None

def load(name): return Image.open(f'{SRC}/{name}.png').convert('RGBA')
def cut_out(name):
    im = load(name)
    return unkey(im, holes=0 if name == 'props' else 90) if solid(im) else im
def clean(im, low=10):
    """Убирает еле видимую грязь вокруг предмета и доводит плотные пиксели до непрозрачных."""
    a = np.array(im); al = a[..., 3].astype(int)
    al[al < low] = 0; al[al > 246] = 255
    a[..., 3] = al; a[al == 0] = 0
    return Image.fromarray(a.astype('uint8'), 'RGBA')
def solid(im): return np.array(im)[..., 3].min() > 200
def unkey(im, white=242, holes=0):
    """Фон запечён почти белой шашечкой: убираем его заливкой от краёв и смягчаем кромку."""
    from collections import deque
    a = np.array(im); rgb = a[..., :3].astype(int); back = (rgb.min(2) >= white) & (rgb.max(2) - rgb.min(2) < 9)
    hgt, w = back.shape; seen = np.zeros_like(back); q = deque()
    for x in range(w): q.extend(((0, x), (hgt - 1, x)))
    for y in range(hgt): q.extend(((y, 0), (y, w - 1)))
    while q:
        y, x = q.popleft()
        if 0 <= y < hgt and 0 <= x < w and back[y, x] and not seen[y, x]: seen[y, x] = True; q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    # Просветы внутри предмета: рама, песочные часы. holes это наименьшая площадь просвета.
    for y0, x0 in (zip(*np.where(back & ~seen)) if holes else ()):
        if seen[y0, x0] or not back[y0, x0]: continue
        part, q = [], deque([(y0, x0)])
        while q:
            y, x = q.popleft()
            if 0 <= y < hgt and 0 <= x < w and back[y, x]: back[y, x] = False; part.append((y, x)); q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
        if len(part) >= holes: seen[tuple(zip(*part))] = True
    keep = (~seen).astype('float32')
    grow = lambda m: np.minimum.reduce([m] + [np.roll(m, d, axis) for axis in (0, 1) for d in (1, -1)])
    hard = grow(grow(keep)); soft = sum(np.roll(np.roll(hard, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
    a[..., 3] = np.clip(np.minimum(soft * 1.15, keep) * 255, 0, 255); return Image.fromarray(a, 'RGBA')
def bbox(im, low=24):
    a = np.array(im)[..., 3] > low
    ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
    return (int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1)
def trim(im, pad=2, low=24):
    x0, y0, x1, y1 = bbox(im, low)
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))
def scale(im, w=None, h=None):
    """Уменьшение с умноженной прозрачностью: по краям не остаётся цветной каймы."""
    k = w / im.width if w else h / im.height
    if k >= 1: return im
    size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
    a = np.array(im).astype('float32'); a[..., :3] *= a[..., 3:] / 255
    ch = [np.array(Image.fromarray(a[..., i], 'F').resize(size, Image.LANCZOS)) for i in range(4)]
    al = np.clip(ch[3], 0, 255); d = np.maximum(al, 1) / 255
    return Image.fromarray(np.dstack([np.clip(c / d, 0, 255) for c in ch[:3]] + [al]).astype('uint8'), 'RGBA')
def save(im, path, q=86):
    f = f'{OUT}/{path}.webp'; os.makedirs(os.path.dirname(f), exist_ok=True)
    if im.mode == 'RGBA' and np.array(im)[..., 3].min() == 255: im = im.convert('RGB')
    im.save(f, 'WEBP', quality=q, method=6, alpha_quality=92)

def split(im, cols, rows):
    """Делит лист на клетки. Линию реза ставит там, где между предметами пусто."""
    a = np.array(im)[..., 3] > 30
    def cuts(sums, n):
        size = len(sums); out = [0]
        for i in range(1, n):
            c, r = size * i // n, int(size / n * 0.17)
            part = sums[c - r:c + r]; best = np.where(part == part.min())[0]
            out.append(c - r + int(best[np.argmin(np.abs(best - r))]))
        return out + [size]
    xs, ys = cuts(a.sum(0), cols), cuts(a.sum(1), rows)
    return [im.crop((xs[c], ys[r], xs[c + 1], ys[r + 1])) for r in range(rows) for c in range(cols)]
def square(im, size, fill=0.94):
    """Предмет по центру квадрата: все значки одного роста."""
    t = trim(clean(im), 0); k = size * fill / max(t.size)
    t = scale(t, w=max(1, round(t.width * k))) if k < 1 else t
    box = Image.new('RGBA', (size, size)); box.paste(t, ((size - t.width) // 2, (size - t.height) // 2)); return box
def sheet(name, cols, rows, names, folder, size, fill=0.94):
    for n, cell in zip(names, split(cut_out(name), cols, rows)):
        if n: save(square(cell, size, fill), f'{folder}/{n}')

def core():
    save(trim(clean(load('core')), 0), 'desk/core')
def wheel():
    im = trim(clean(load('wheel')), 0); s = min(im.size); save(scale(im.resize((s, s), Image.LANCZOS), w=760), 'desk/wheel')
def plaque():
    save(trim(clean(load('plaque')).crop((0, 70, 1672, 941)), 0), 'desk/plaque')
    save(scale(load('plaque').crop((126, 302, 1546, 770)), w=1100).convert('RGB'), 'plates/wood', 80)
def case():
    im = clean(load('case')); x0, y0, x1, y1 = bbox(im.crop((0, 0, im.width, im.height // 2)))
    for part, a, b in (('left', x0, 83), ('cell', 588, 838), ('right', 1592, x1)): save(im.crop((a, y0, b, y1)), f'desk/case-{part}')
    belt = im.crop((0, im.height // 2, im.width, im.height)); bx0, by0, bx1, by1 = bbox(belt); belt = belt.crop((bx0, by0, bx1, by1))
    d = bx0
    save(belt.crop((0, 0, 210 - d, belt.height)), 'desk/belt-left'); save(belt.crop((1600 - d, 0, belt.width, belt.height)), 'desk/belt-right')
    pocket = belt.crop((386 - d, 0, 558 - d, belt.height)); save(pocket, 'desk/pocket')
    # Перёд кармана отдельно: инструмент стоит между задней и передней стенкой.
    a = np.array(pocket).astype(int); w, cx, top, depth = pocket.width, 472 - 386, 654 - 470 - by0 - 1, 15
    for x in range(w):
        t = (x - cx) / 74
        edge = top + depth * (1 - t * t) ** 0.5 if abs(t) < 1 else 10 ** 4
        a[:max(0, min(a.shape[0], int(edge))), x, 3] = 0
    save(Image.fromarray(a.astype('uint8'), 'RGBA'), 'desk/pocket-front')
    # Гладкий ремень: строчка сверху и снизу своя, вместо кармана ровная кожа.
    p, side = np.array(pocket).astype('float32'), np.array(belt.crop((1594 - d, 0, 1616 - d, belt.height))).astype('float32').mean(1)
    noise = np.array(Image.fromarray((np.random.default_rng(7).random((44, 44)) * 255).astype('uint8')).resize(pocket.size, Image.BICUBIC)).astype('float32') / 255 - 0.5
    y0, y1 = 24, belt.height - 26
    p[y0:y1, :, :3] = side[y0:y1, None, :3] + noise[y0:y1, :, None] * 16
    save(Image.fromarray(np.clip(p, 0, 255).astype('uint8'), 'RGBA'), 'desk/belt')
def tray(): save(trim(clean(load('tray')), 0), 'desk/tray')
def label():
    im = scale(trim(clean(load('label')), 0), w=1100); save(im, 'desk/label')
    # Та же бумага без люверса: левая половина это отражение правой.
    half = im.crop((im.width // 2, 0, im.width, im.height)); paper = Image.new('RGBA', (half.width * 2, half.height))
    paper.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (0, 0)); paper.paste(half, (half.width, 0)); save(scale(paper, w=760), 'desk/paper')
def desk():
    im = clean(load('desk')); save(im.crop((0, 0, im.width, 500)), 'desk/desk', 84)
def title(): save(load('title').convert('RGB'), 'screens/title', 84)
def plates():
    for n, cell in zip(('brass', 'sign', 'stone', 'walnut', 'strip', 'leather', 'enamel', 'copper'), split(load('plates'), 2, 4)):
        cell = trim(clean(cell), 0)
        if n == 'brass': a = np.array(cell).astype('float32'); a[..., :3] = np.clip(a[..., :3] * 1.32 + 8, 0, 255); cell = Image.fromarray(a.astype('uint8'), 'RGBA')
        save(cell, f'plates/{n}')
def icons_tools(): sheet('icons-tools', 4, 4, 'dig move refresh fortify wall station shaft capsule purse coin labor star ticket gift undo layers'.split(), 'icons', 160)
def icons_tags(): sheet('icons-tags', 4, 4, 'faith craft trade crown lore war food power wood clay stone metal bone gold glory growth'.split(), 'icons', 112)
def props(): sheet('props', 4, 3, 'era1 era2 era3 era4 era5 pointer seal lamp pedestal cover velvet medal'.split(), 'props', 300, 0.98)
def strata():
    im = load('strata').convert('RGB'); hgt = im.height / 5
    for i in range(5): save(scale(im.crop((0, round(i * hgt) + 6, im.width, round((i + 1) * hgt) - 6)).convert('RGBA'), h=170), f'strata/{5 - i}', 80)
FINDS = 'stoneVenus chalice goldenMask bellows masterRule bronzeHammer purse guildSeal scales ancestorSkull graveBoat blackShroud trowel emptyFrame mosaic amber cornucopia oldMechanism digLedger laborMedal smokingStone hourglass compass crackedMirror'.split()
def finds_1(): sheet('finds-1', 4, 3, FINDS[:12], 'finds', 280)
def finds_2(): sheet('finds-2', 4, 3, FINDS[12:], 'finds', 280)
def seals():
    names = 'holyPlace crossroads oldMine goldenGround necropolis eternalCity familyNest bedrock virginSoil starColumn spring vein cave cliff bog shore crater raid ash curse'.split()
    for i, (n, cell) in enumerate(zip(names, split(load('seals'), 5, 4))): save(square(cell, 180), f"{'seals' if i < 10 else 'icons'}/{n}")
def dooms():
    for n, cell in zip('fire eruption flood invasion quake plague meteor back'.split(), split(load('dooms'), 4, 2)): save(scale(trim(clean(cell), 0), h=440), f'dooms/{n}')
def banners():
    for n, cell in zip('priests smiths merchants undertakers'.split(), split(load('banners'), 4, 1)): save(scale(trim(clean(cell), 0), h=760), f'banners/{n}')
EXHIBITS = 'hillKnoll hillRiver hillOre hallMerchants hallUndertakers doomFlood doomQuake doomInvasion doomPlague doomMeteor fundRelics fundTools fundTreasury fundGraves fundNotes fundCurios restorer projects patron soothsayer magnifier storeroom timeCapsule porters'.split()
def exhibits_1(): sheet('exhibits-1', 4, 3, EXHIBITS[:12], 'exhibits', 340)
def exhibits_2(): sheet('exhibits-2', 4, 3, EXHIBITS[12:], 'exhibits', 340)
def keeper(): sheet('keeper', 2, 2, 'smile talk glad calm'.split(), 'keeper', 260, 0.98)
def crate(): save(trim(clean(load('crate')), 0), 'screens/crate')
def cover():
    shot = Image.open(f'{SRC}/../../.shots/cover.png').convert('RGB'); shot.crop((0, 22, 1200, 652)).save(f'{OUT}/cover.jpg', quality=88)
def victory(): save(clean(load('victory')), 'screens/victory')
def back(name): return lambda: save(load(name).convert('RGB'), f'screens/{name}', 82)

STEPS = {f.__name__.replace('_', '-'): f for f in (core, wheel, plaque, case, tray, label, desk, title, plates, icons_tools, icons_tags, props, strata, finds_1, finds_2, seals, dooms, banners, exhibits_1, exhibits_2, keeper, crate, victory)}
STEPS['cover'] = cover
STEPS.update({n: back(n) for n in ('omens', 'shop', 'museum', 'camp', 'catalog')})
for name in (sys.argv[1:] or [n for n in STEPS if os.path.exists(f'{SRC}/{n}.png')]):
    STEPS[name](); print('готово', name)
