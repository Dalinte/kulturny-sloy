#!/usr/bin/env python3
"""Режет исходники из art/images и кладёт готовые webp в public/ui.
   python3 art/images/cut.py            всё, что уже нарисовано
   python3 art/images/cut.py tray wheel только названное
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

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
# ───────────── Вторая волна ─────────────
WAVE2_FINDS = 'plumbLine goldenTrowel templeModel sickle seedPot harvestGoddess bronzeSword legionEagle warDrum inkwell astrolabe writtenStone'.split()
WAVE2_SEALS = 'battlefield breadLand treeOfLore ageThrone'.split()
WAVE2_EXHIBITS = 'hillPeat hillRidge hallBuilders hallFarmers hallWarriors hallSages fundBuilders fundFarmers fundWarriors fundSages'.split()
def wave2_finds():
    for i, (n, cell) in enumerate(zip(WAVE2_FINDS + WAVE2_SEALS, split(load('wave2-finds'), 4, 4))): save(square(cell, 280 if i < 12 else 180), f"{'finds' if i < 12 else 'seals'}/{n}")
def wave2_exhibits():
    cells = split(load('wave2-exhibits'), 4, 4)
    for n, cell in zip(WAVE2_EXHIBITS, cells): save(square(cell, 340), f'exhibits/{n}')
    save(trim(clean(cells[10]), 0), 'props/turntable'); save(trim(clean(cells[11]), 0), 'props/hook')

def blur(x, r):
    """Размытие дробных чисел: три прохода средним по окну почти неотличимы от гауссова."""
    k = max(1, round(r * 1.05)); x = x.astype('float64')
    for _ in range(3):
        for axis in (0, 1):
            pad = [(k + 1, k) if i == axis else (0, 0) for i in range(x.ndim)]; c = np.cumsum(np.pad(x, pad, 'edge'), axis)
            hi, lo = [slice(None)] * x.ndim, [slice(None)] * x.ndim; hi[axis], lo[axis] = slice(2 * k + 1, None), slice(None, -2 * k - 1); x = (c[tuple(hi)] - c[tuple(lo)]) / (2 * k + 1)
    return x.astype('float32')
def wave2_banners():
    """Ткань берём у купцов: она бирюзовая, и всё золото легко отличить по тону. Герб стираем, ткань красим, новый герб кладём сверху."""
    im = scale(trim(clean(split(load('banners'), 4, 1)[2]), 0), h=760); a = np.array(im).astype('float32'); rgb, al = a[..., :3], a[..., 3]
    hgt, w = al.shape; yy, xx = np.mgrid[0:hgt, 0:w]
    light = rgb @ np.array([.3, .59, .11], 'float32'); gold = (rgb[..., 0] > rgb[..., 2] * 1.12) & (al > 60)
    inside = (xx > w * .129) & (xx < w * .871) & (yy > hgt * .085) & (yy < hgt * .62)
    hole = inside & (blur((gold & inside).astype('float32'), 5) > .03)
    good = (~hole & ~gold & (al > 200)).astype('float32'); fill = light.copy(); left = hole.copy()
    for r in (6, 14, 30, 70):
        weight = blur(good, r); part = blur(light * good, r) / np.maximum(weight, 1e-4); take = left & (weight > .12); fill[take] = part[take]; left &= ~take
    # Переплетение нитей с чистого места ниже герба.
    y0, y1 = int(hgt * .64), int(hgt * .79); weave = (light - blur(light, 5))[y0:y1]; weave = np.vstack([weave, weave[::-1]] * 5)[:hgt]
    mix = np.clip(blur(hole.astype('float32'), 2) * 1.3, 0, 1); light = light * (1 - mix) + (fill + weave) * mix
    cloth = np.where(hole, 1., (~gold).astype('float32')); cloth = np.clip(blur(cloth, .7), 0, 1)[..., None]; mean = light[(~gold) & (al > 200)].mean()
    for name, colour, cell in zip('builders farmers warriors sages'.split(), ((152, 84, 62), (62, 92, 36), (136, 20, 26), (28, 54, 108)), split(load('wave2-exhibits'), 4, 4)[12:]):
        k = (light / mean)[..., None]; dyed = np.array(colour, 'float32') * k ** 1.12 + np.maximum(k - 1.2, 0) * 18
        out = np.dstack([np.clip(dyed * cloth + rgb * (1 - cloth), 0, 255), al]).astype('uint8'); flag = Image.fromarray(out, 'RGBA')
        e = trim(clean(cell), 0); e = scale(e, w=round(w * .6)); e = scale(e, h=round(hgt * .34)) if e.height > hgt * .34 else e
        x, y = (w - e.width) // 2, round(hgt * .335 - e.height / 2); shade = Image.new('L', flag.size); shade.paste(e.getchannel('A'), (x + 3, y + 7)); shade = shade.filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * .55)
        dark = Image.new('RGBA', flag.size, (14, 6, 4, 0)); dark.putalpha(Image.fromarray(np.minimum(np.array(shade), al.astype('uint8')))); flag.alpha_composite(dark); flag.alpha_composite(e, (x, y))
        save(flag, f'banners/{name}')

# План музея на две волны. Залы те же, стены и полы взяты с первой картинки, размеры новые: столбец 153.6, ряд 151.5.
PLAN = dict(left=(50, 972), right=(1006, 1620), a=(48, 200), b=(240, 543), c=(583, 886))
COLUMNS = [127, 280, 434, 588, 741, 895]
def museum_grand():
    src = load('museum').convert('RGB'); img = np.array(src).astype('float32'); out = img.copy(); H, W = out.shape[:2]
    cut = lambda x0, y0, x1, y1: img[y0:y1, x0:x1].copy()
    def fit(piece, w, h): return np.array(Image.fromarray(np.clip(piece, 0, 255).astype('uint8')).resize((w, h), Image.LANCZOS)).astype('float32')
    def wide(piece, w):
        """Продолжает пол вбок его же отражением, шов прячет плавным переходом."""
        while piece.shape[1] < w:
            flip, n = piece[:, ::-1], 40; k = np.linspace(0, 1, n)[None, :, None]
            piece = np.hstack([piece[:, :-n], piece[:, -n:] * (1 - k) + flip[:, :n] * k, flip[:, n:]])
        return piece[:, :w]
    def put(piece, x, y):
        h, w = piece.shape[:2]; out[y:y + h, x:x + w] = piece
    (lx0, lx1), (rx0, rx1), (ay0, ay1), (by0, by1), (cy0, cy1) = (PLAN[k] for k in ('left', 'right', 'a', 'b', 'c'))
    # Полы. Под стенами пол продолжается, поэтому берём его с запасом до следующего зала.
    def even(piece):
        """Снимает затемнение у стен: иначе на стыке двух кусков пола видна полоса."""
        light = blur(np.repeat(piece.mean((0, 2))[None], 3, 0), 26)[0]; return piece * np.clip(light.mean() / light, .8, 1.9)[None, :, None]
    # Рисунок решётки повторяется через 606 точек, соседние куски перекрываются и переходят друг в друга.
    lattice, step, n = even(cut(52, 362, 676, 552)), 606, 18; k = np.linspace(0, 1, n)[None, :, None]; seam = lattice[:, step:step + n] * (1 - k) + lattice[:, :n] * k
    lattice = np.hstack([lattice[:, :step], seam, lattice[:, n:step], seam, lattice[:, n:step]])[:, :lx1 - lx0 + 34]
    put(fit(lattice, lattice.shape[1], ay1 - ay0 + 30), lx0, ay0)
    put(cut(60, 60, 60 + rx1 - rx0, 60 + ay1 - ay0 + 30), rx0, ay0)
    slate = wide(even(cut(52, 604, 676, 880)), 700); put(fit(slate, lx1 - lx0 + 34, by1 - by0 + 30), lx0, by0 - 10)
    put(cut(900, 60, 900 + rx1 - rx0, 60 + by1 - by0 + 30), rx0, by0 - 10)
    put(fit(cut(716, 470, 1600, 880), lx1 - lx0 + 34, cy1 - cy0 + 10), lx0, cy0 - 10)
    # Вестибюль: тот же камень, но песчаный, посередине мозаика с колесом эпох.
    stone = cut(716, 90, 716 + rx1 - rx0, 90 + cy1 - cy0 + 10); grey = stone @ np.array([.42, .46, .12], 'float32'); put(np.stack([grey * 1.75 + 14, grey * 1.38 + 10, grey * .92 + 6], 2), rx0, cy0 - 10)
    disc = trim(clean(load('wheel')), 0).resize((262, 250), Image.LANCZOS); d = np.array(disc).astype('float32'); x, y = (rx0 + rx1) // 2 - 131, (cy0 + cy1) // 2 - 119
    k = d[..., 3:] / 255 * .62; under = out[y:y + 250, x:x + 262]; out[y:y + 250, x:x + 262] = under * (1 - k) + d[..., :3] * np.array([.78, .66, .5], 'float32') * k
    # Полумрак у стен.
    def dusk(x0, y0, x1, y1):
        yy, xx = np.mgrid[y0:y1, x0:x1]; near = lambda v, r, deep: 1 - deep * np.clip(1 - v / r, 0, 1) ** 1.6
        out[y0:y1, x0:x1] *= (near(yy - y0, 46, .74) * near(y1 - yy, 26, .4) * near(xx - x0, 30, .5) * near(x1 - xx, 30, .5))[..., None]
    for xs in (PLAN['left'], PLAN['right']):
        for ys in (PLAN['a'], PLAN['b'], PLAN['c']): dusk(xs[0], ys[0], xs[1], ys[1])
    # Внешние стены: столбики старых перегородок закрываем соседним куском той же стены.
    k = np.linspace(0, 1, 40)
    for y0, y1 in ((0, 48), (884, H)): put(cut(636, y0, 676, y1) * (1 - k)[None, :, None] + cut(716, y0, 756, y1) * k[None, :, None], 676, y0)
    for x0, x1, ys in ((0, 50, (300, 540)), (1620, W, (390,))):
        for y in ys: put(cut(x0, y - 44, x1, y - 4) * (1 - k)[:, None, None] + cut(x0, y + 48, x1, y + 88) * k[:, None, None], x0, y + 2)
    beam, cap_r, cap_l = cut(60, 313, 290, 358), cut(293, 313, 318, 358), cut(415, 313, 436, 358)
    def hwall(x0, x1, y, left=True, right=True):
        put(fit(beam, x1 - x0, 45), x0, y)
        if left: put(cap_l, x0, y)
        if right: put(cap_r, x1 - 25, y)
    def sill(x0, x1, y): put(fit(cut(320, 334, 412, 347), x1 - x0, 13), x0, y + 21)
    def vwall(y0, y1, top=True, bottom=True):
        x = lx1 - 1; put(fit(cut(676, 342, 712, 402), 36, y1 - y0), x, y0)
        if top: put(cut(676, 234, 712, 268), x, y0)
        if bottom: put(cut(676, 438, 712, 476), x, y1 - 38)
    ab, bc, door = ay1 - 2, by1 - 2, 36
    # Между традициями и фондами колоннада: у каждой традиции своя дорожка вниз.
    edges = [lx0] + [e for c in COLUMNS for e in (c - door, c + door)] + [lx1]
    for i in range(0, len(edges), 2):
        if edges[i + 1] - edges[i] > 12: hwall(edges[i], edges[i + 1], ab, i > 0, i + 2 < len(edges))
    for c in COLUMNS: sill(c - door, c + door, ab)
    hwall(lx0, 312, bc, False, True); hwall(402, lx1, bc, True, False); sill(312, 402, bc)
    for y in (ab, bc): hwall(rx0, 1250, y, False, True); hwall(1376, rx1, y, True, False); sill(1250, 1376, y)
    for y0, y1, c in ((ay0 - 14, ay1 + 10, 128), (by0 - 6, by1 + 10, 372), (cy0 - 6, cy1 + 4, 722)): vwall(y0, c - 44, False, True); vwall(c + 44, y1, True, False)
    post = lambda x0, y0, x1, y1, x, y: put(cut(x0, y0, x1, y1), x, y)
    for y in (ab - 6, bc - 6): post(16, 307, 48, 338, 16, y); post(1622, 396, 1656, 427, 1622, y); post(677, 874, 711, 905, lx1, y)
    post(677, 5, 711, 37, lx1, 5); post(677, 874, 711, 905, lx1, 874)
    save(Image.fromarray(np.clip(out, 0, 255).astype('uint8')), 'screens/museum-grand', 84)

def camp_wide():
    """Палатка без крюков и подставок: их ставит игра, сколько нужно."""
    a = np.array(load('camp').convert('RGB')).astype('float32')
    def patch(x0, y0, x1, y1, dx, soft=10):
        """Закрывает место соседним куском, края растворяются."""
        yy, xx = np.mgrid[y0:y1, x0:x1]; k = np.clip(np.minimum.reduce([xx - x0, x1 - 1 - xx, yy - y0, y1 - 1 - yy]) / soft, 0, 1)[..., None]
        near, there = a[y0:y1, x0 + dx:x1 + dx].copy(), a[y0:y1, x0:x1]; a[y0:y1, x0:x1] = there * (1 - k) + near * k
    for x, dx in ((483, 88), (720, -88), (953, 88), (1190, -88)): patch(x - 34, 40, x + 34, 166, dx)
    # Карта под подставками: сверху и снизу она целая. Середину собираем из нижней полосы, каждый раз сдвинутой и перевёрнутой.
    x0, x1, y0, y1 = 176, 1500, 560, 772; low, high, n, soft = a[y1:y1 + 42, x0:x1], a[y0 - 26:y0, x0:x1], y1 - y0, 8
    up, weight = np.zeros((n + 60, x1 - x0, 3)), np.zeros((n + 60, 1, 1))
    for i, y in enumerate(range(n - 42, -43, -42 + soft)):
        band = np.roll(low[::-1] if i % 2 == 0 else low, 331 * i, 1); band = band[:, ::-1] if i % 4 > 1 else band; top = max(0, y); part = band[top - y:]
        k = np.clip(np.minimum(np.arange(len(part)) + 1, len(part) - np.arange(len(part))) / soft, 0, 1)[:, None, None]; up[top:top + len(part)] += part * k; weight[top:top + len(part)] += k
    up = (up / np.maximum(weight, 1e-3))[:n]; k = np.linspace(0, 1, n)[:, None, None]
    row = lambda band: np.dstack([blur(np.repeat(band[:, 90:-90, c].mean(0)[None], 3, 0), 60)[:1] for c in range(3)]); tone = np.pad(row(high), ((0, 0), (90, 90), (0, 0)), 'edge') * (1 - k) + np.pad(row(low), ((0, 0), (90, 90), (0, 0)), 'edge') * k
    fresh = tone + (up - np.dstack([blur(up[..., c], 20) for c in range(3)])); yy, xx = np.mgrid[y0:y1, x0:x1]
    # Края карты рваные и наклонные: заплатка их не касается.
    inside = np.minimum(xx - (300 - (yy - 562) * .5), (1408 + (yy - 562) * .42) - xx) / 14; edge = np.clip(np.minimum(inside, np.minimum(yy - y0, y1 - 1 - yy) / 10), 0, 1)[..., None]
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - edge) + fresh * edge
    save(Image.fromarray(np.clip(a, 0, 255).astype('uint8')), 'screens/camp-wide', 82)

def far():
    """Что видно по бокам, когда окно не 16:9: размытое отражение краёв картинки. Полотно вдвое шире и в полтора раза выше экрана."""
    for name in ('camp', 'camp-wide', 'museum', 'museum-grand', 'catalog', 'omens', 'shop'):
        im = np.array(Image.open(f'{OUT}/screens/{name}.webp').convert('RGB').resize((320, 180), Image.LANCZOS)).astype('float32')
        big = np.pad(im, ((45, 45), (160, 160), (0, 0)), 'symmetric'); big = np.dstack([blur(big[..., c], 5) for c in range(3)])
        yy, xx = np.mgrid[0:270, 0:640]; away = np.hypot(np.maximum(np.abs(xx - 319.5) - 160, 0) / 160, np.maximum(np.abs(yy - 134.5) - 90, 0) / 90); big *= (.72 - .34 * np.clip(away, 0, 1))[..., None]
        save(Image.fromarray(np.clip(big, 0, 255).astype('uint8')), f'screens/{name}-far', 76)

def keeper(): sheet('keeper', 2, 2, 'smile talk glad calm'.split(), 'keeper', 260, 0.98)
def crate(): save(trim(clean(load('crate')), 0), 'screens/crate')
def cover():
    shot = Image.open(f'{SRC}/../../.shots/cover.png').convert('RGB'); shot.crop((0, 22, 1200, 652)).save(f'{OUT}/cover.jpg', quality=88)
def victory(): save(clean(load('victory')), 'screens/victory')
def back(name): return lambda: save(load(name).convert('RGB'), f'screens/{name}', 82)

STEPS = {f.__name__.replace('_', '-'): f for f in (core, wheel, plaque, case, tray, label, desk, title, plates, icons_tools, icons_tags, props, strata, finds_1, finds_2, seals, dooms, banners, exhibits_1, exhibits_2, keeper, crate, victory, wave2_finds, wave2_exhibits)}
STEPS['cover'] = cover
STEPS.update({'wave2-banners': wave2_banners, 'museum-grand': museum_grand, 'camp-wide': camp_wide, 'far': far})
STEPS.update({n: back(n) for n in ('omens', 'shop', 'museum', 'camp', 'catalog')})
for name in (sys.argv[1:] or [n for n in STEPS if os.path.exists(f'{SRC}/{n}.png')]):
    STEPS[name](); print('готово', name)
