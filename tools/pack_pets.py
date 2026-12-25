import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

np.seterr(all="ignore")
SPRITES = Path(sys.argv[1])
RENDERS = Path(sys.argv[2])
OUTPUT = Path(__file__).resolve().parent.parent / "public" / "pets"
CELL = 256
POSES = ["neutral1", "walk1", "walk2", "jump", "happy", "sad", "sleep", "neutral2"]
INK = np.array([64, 46, 80], float)
SUN = np.array([-0.46, -0.62, 0.64]) / np.linalg.norm([-0.46, -0.62, 0.64])
LUMA = np.array([0.3, 0.59, 0.11])
WORK = 24
MARGIN = 2
BLOCK = 6.75


def native(image):
    if image.width <= 32:
        return image
    data = np.asarray(image).astype(int)
    lines = []
    for axis in (1, 0):
        change = np.append(np.abs(np.diff(data, axis=axis)).sum((1 - axis, 2)), 0)
        length = data.shape[axis]
        starts = np.arange(0, BLOCK, 0.25)
        crossing = [change[np.clip(np.round(np.arange(start, length, BLOCK)).astype(int) - 1, 0, length - 1)].sum() for start in starts]
        middles = np.arange(starts[int(np.argmax(crossing))] - BLOCK / 2, length, BLOCK).astype(int)
        lines.append(middles[(middles >= 0) & (middles < length)])
    return Image.fromarray(np.asarray(image)[np.ix_(lines[1], lines[0])])


def fold_colours(rgb, solid, spread):
    colours, index = np.unique(rgb[solid], axis=0, return_inverse=True)
    counts = np.bincount(index.ravel())
    kept = []
    home = np.zeros(len(colours), int)
    for i in np.argsort(-counts):
        near = [k for k, j in enumerate(kept) if np.linalg.norm(colours[i].astype(float) - colours[j]) < spread]
        home[i] = near[0] if near else len(kept)
        if not near:
            kept.append(i)
    labels = np.full(solid.shape, -1)
    labels[solid] = home[index.ravel()]
    return labels, colours[kept].astype(float)


def double(labels):
    up = np.pad(labels, 1, mode="edge")
    here, above, below, left, right = up[1:-1, 1:-1], up[:-2, 1:-1], up[2:, 1:-1], up[1:-1, :-2], up[1:-1, 2:]
    out = np.repeat(np.repeat(labels, 2, 0), 2, 1)
    corner = (above != below) & (left != right)
    out[::2, ::2] = np.where(corner & (left == above), left, here)
    out[::2, 1::2] = np.where(corner & (above == right), right, here)
    out[1::2, ::2] = np.where(corner & (left == below), left, here)
    out[1::2, 1::2] = np.where(corner & (below == right), right, here)
    return out


def rounded(labels, count, soften):
    size = WORK // 4
    best = pick = None
    for label in range(-1, count):
        mask = np.kron((labels == label).astype(np.float32), np.ones((size, size), np.float32))
        mask = nd.gaussian_filter(mask, WORK * soften)
        if best is None:
            best, pick = mask, np.full(mask.shape, label)
        else:
            over = mask > best
            best = np.where(over, mask, best)
            pick = np.where(over, label, pick)
    return pick


def shade(rgb, solid, dark, strength=1.0):
    unit = WORK
    body = np.sin(np.clip(nd.distance_transform_edt(solid) / (unit * 7), 0, 1) * np.pi / 2) * unit * 5.4
    parts = np.sin(np.clip(nd.distance_transform_edt(solid & ~dark) / (unit * 2.6), 0, 1) * np.pi / 2) * unit * 1.0
    height = nd.gaussian_filter(body, unit * 1.9) * 1.5 + nd.gaussian_filter(parts, unit * 0.7) * 0.6
    gy, gx = np.gradient(height)
    normal = np.dstack([-gx, -gy, np.ones_like(height)])
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    t = np.clip((normal @ SUN - 0.08) / 0.68, 0, 1)
    t = (t * t * (3 - 2 * t))[..., None]
    tint = np.array([0.8, 0.74, 0.88]) * (1 - t) + np.array([1.05, 1.035, 1.02]) * t
    tint = 1 + (tint - 1) * strength
    keep = nd.gaussian_filter(dark.astype(float), unit * 0.1)[..., None]
    out = rgb * (tint * (1 - keep * 0.8) + keep * 0.8)
    half = (SUN + np.array([0, 0, 1])) / np.linalg.norm(SUN + np.array([0, 0, 1]))
    gloss = np.clip((normal @ half - 0.955) / 0.04, 0, 1)
    gloss = nd.gaussian_filter(gloss * solid, unit * 0.35)[..., None]
    return np.clip(out + (255 - out) * gloss * 0.42 * strength, 0, 255)


def inflate(sprite, soften=0.55):
    data = np.asarray(sprite.convert("RGBA")).astype(float)
    solid = data[..., 3] > 110
    labels, colours = fold_colours(data[..., :3].astype(np.uint8), solid, 34)
    holes, found = nd.label(labels < 0)
    outside = set(np.concatenate([holes[0], holes[-1], holes[:, 0], holes[:, -1]]).tolist())
    lightest = int(np.argmax(colours.sum(1)))
    for i in range(1, found + 1):
        if i not in outside and (holes == i).sum() <= 6:
            labels[holes == i] = lightest
    labels = double(double(np.pad(labels, MARGIN, constant_values=-1)))
    pick = rounded(labels, len(colours), soften)
    solid = pick >= 0
    luma = colours @ LUMA
    inky = (luma < 62) & (colours.max(1) < 140)
    sheen = ~inky & (luma < 40)
    painted = np.zeros(pick.shape + (3,))
    for label, colour in enumerate(colours):
        soft = colour * 0.92 + colour.mean() * 0.08 + 6
        painted[pick == label] = INK * 0.82 + colour * 0.18 if inky[label] else INK * 1.3 if sheen[label] else soft
    dark = np.isin(pick, np.flatnonzero(inky))
    painted = nd.gaussian_filter(painted, (WORK * 0.05, WORK * 0.05, 0))
    painted = shade(painted, solid, dark)
    inside = nd.gaussian_filter(solid.astype(float), WORK * 0.35) > 0.5
    painted[~solid] = INK * 0.86
    depth = nd.distance_transform_edt(inside)
    painted[(depth < WORK * 0.62) & ~dark] = INK * 0.86
    return finish(painted, depth > WORK * 0.24)


def finish(rgb, solid):
    alpha = solid.astype(float)[..., None]
    flat = np.dstack([rgb * alpha, alpha * 255]).clip(0, 255).astype(np.uint8)
    return Image.frombytes("RGBa", (flat.shape[1], flat.shape[0]), flat.tobytes())


def bounds(images):
    boxes = [image.getchannel("a" if image.mode == "RGBa" else "A").getbbox() for image in images]
    return min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)


def pack(name, images):
    sheet = Image.new("RGBa", (CELL * 3, CELL * 3))
    left, top, right, bottom = bounds(images)
    middle = images[0].width / 2
    reach = max(middle - left, right - middle)
    scale = min((CELL - 10) / (2 * reach), (CELL - 14) / (bottom - top))
    for i, image in enumerate(images):
        box = (middle - (CELL / 2) / scale, bottom - (CELL - 6) / scale, middle + (CELL / 2) / scale, bottom + 6 / scale)
        cell = image.transform((CELL * 3, CELL * 3), Image.Transform.EXTENT, box, Image.Resampling.BICUBIC).reduce(3)
        sheet.paste(cell, (i % 3 * CELL, i // 3 * CELL))
    data = np.asarray(sheet).astype(float)
    alpha = data[..., 3:]
    colour = np.where(alpha > 0, data[..., :3] * 255 / np.maximum(alpha, 1), INK * 0.86)
    out = Image.fromarray(np.dstack([colour, alpha]).clip(0, 255).astype(np.uint8))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    target = OUTPUT / f"{name}.webp"
    out.save(target, quality=86, alpha_quality=95, exact=True, method=6)
    print(name, target.stat().st_size // 1024, "KB")


for folder in sorted(SPRITES.iterdir()):
    if folder.is_dir():
        pack(folder.name, [inflate(native(Image.open(folder / f"{pose}.png").convert("RGBA"))) for pose in POSES])
for folder in sorted(RENDERS.iterdir()):
    pack(folder.name, [Image.open(folder / f"{pose}.png").convert("RGBA").convert("RGBa") for pose in POSES])
