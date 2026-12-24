from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "art" / "source"
OUTPUT = ROOT / "public" / "chars"
POSES = ["idle", "walk1", "walk2", "jump", "happy", "sad"]
CELL = 256
FIGURE_HEIGHT = 236
FIGURE_MAX_WIDTH = 248
OUTLINE = (24, 18, 32)
PALETTE_SIZE = 96
def neighbours(field):
    padded = np.pad(field, 1)
    return padded[:-2, 1:-1], padded[2:, 1:-1], padded[1:-1, :-2], padded[1:-1, 2:]


def grow(mask, steps):
    for _ in range(steps):
        up, down, left, right = neighbours(mask)
        mask = mask | up | down | left | right
    return mask


def shrink(mask, steps):
    return ~grow(~mask, steps)


def spread(rgb, known, inside):
    colours = np.where(known[..., None], rgb, 0).astype(np.float32)
    filled = known.copy()
    for _ in range(CELL):
        if (filled | ~inside).all():
            break
        total = np.zeros_like(colours)
        count = np.zeros(filled.shape, np.float32)
        weights = neighbours(filled.astype(np.float32))
        channels = [neighbours(colours[..., c]) for c in range(3)]
        for side in range(4):
            count += weights[side]
            for c in range(3):
                total[..., c] += channels[c][side] * weights[side]
        fresh = ~filled & (count > 0)
        colours[fresh] = total[fresh] / count[fresh][:, None]
        filled |= fresh
    return colours


def connected_to(seed, allowed):
    reached = seed & allowed
    while True:
        wider = grow(reached, 1) & allowed
        if (wider == reached).all():
            return reached
        reached = wider


def strip_border(tile):
    rgb = np.asarray(tile.convert("RGB")).astype(np.float32)
    inside = np.asarray(tile.getchannel("A")) > 127
    dark = inside & (rgb.max(axis=2) < 92)
    rim = inside & ~shrink(inside, 11)
    border = connected_to(inside & ~shrink(inside, 2), dark)
    thick = grow(shrink(border, 6), 7) & border
    known = inside & ~(dark & rim)
    front = spread(rgb, known, np.ones_like(inside))
    far_dark = thick & ~shrink(inside, 11)
    front[far_dark] = rgb[far_dark]
    return np.clip(front, 0, 255).astype(np.uint8)


def largest_blob(image):
    alpha = image.getchannel("A").point(lambda v: 255 if v > 127 else 0)
    width, height = alpha.size
    pixels = alpha.load()
    labels = Image.new("L", alpha.size, 0)
    seen = set()
    best = []
    for sy in range(height):
        for sx in range(width):
            if pixels[sx, sy] == 0 or (sx, sy) in seen:
                continue
            stack = [(sx, sy)]
            seen.add((sx, sy))
            blob = []
            while stack:
                x, y = stack.pop()
                blob.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < width and 0 <= ny < height and pixels[nx, ny] and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if len(blob) > len(best):
                best = blob
    out = labels.load()
    for x, y in best:
        out[x, y] = 255
    return labels


def flatten(image, mask):
    base = Image.new("RGB", image.size, OUTLINE)
    base.paste(image.convert("RGB"), mask=mask)
    return base


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for folder in sorted(p for p in SOURCE.iterdir() if p.is_dir()):
        frames = {}
        for pose in POSES:
            image = Image.open(folder / f"{pose}.png").convert("RGBA")
            mask = largest_blob(image)
            frames[pose] = (flatten(image, mask), mask)
        idle_rgb, idle_mask = frames["idle"]
        box = idle_mask.getbbox()
        scale = min(FIGURE_HEIGHT / (box[3] - box[1]), FIGURE_MAX_WIDTH / (box[2] - box[0]))
        palette = idle_rgb.quantize(PALETTE_SIZE, method=Image.Quantize.MAXCOVERAGE, kmeans=3)
        atlas = Image.new("RGBA", (CELL * 3, CELL * 2), OUTLINE + (0,))
        skin = atlas.copy()
        for index, pose in enumerate(POSES):
            rgb, mask = frames[pose]
            if pose.startswith("walk") or pose == "idle":
                rgb = rgb.quantize(palette=palette, dither=Image.Dither.NONE).convert("RGB")
            else:
                rgb = rgb.quantize(PALETTE_SIZE, method=Image.Quantize.MAXCOVERAGE, kmeans=3, dither=Image.Dither.NONE).convert("RGB")
            pose_box = mask.getbbox()
            pose_width, pose_height = pose_box[2] - pose_box[0], pose_box[3] - pose_box[1]
            pose_scale = min(scale, 248 / pose_height, 252 / pose_width)
            size = (round(pose_width * pose_scale), round(pose_height * pose_scale))
            art = rgb.crop(pose_box).resize(size, Image.Resampling.LANCZOS)
            cut = mask.crop(pose_box).resize(size, Image.Resampling.LANCZOS)
            left = (index % 3) * CELL + (CELL - size[0]) // 2
            top = (index // 3) * CELL + CELL - 4 - size[1]
            tile = art.convert("RGBA")
            tile.putalpha(cut)
            atlas.paste(tile, (left, top))
            cell_box = ((index % 3) * CELL, (index // 3) * CELL)
            cell = atlas.crop((*cell_box, cell_box[0] + CELL, cell_box[1] + CELL))
            stripped = Image.fromarray(strip_border(cell)).convert("RGBA")
            stripped.putalpha(cell.getchannel("A"))
            skin.paste(stripped, cell_box)
        atlas.save(OUTPUT / f"{folder.name}.webp", lossless=True, exact=True, method=6)
        skin.save(OUTPUT / f"{folder.name}-skin.webp", quality=94, exact=True, method=6)
        print(folder.name, round(scale, 3), (OUTPUT / f"{folder.name}.webp").stat().st_size // 1024, "KB")


main()
