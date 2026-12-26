import sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

FOLDER = Path(__file__).resolve().parent.parent / "public" / "pets"
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else FOLDER
np.seterr(all="ignore")
OUTLINE = np.array([26, 20, 24], float)
CELL = 256
UP = 4
LINE = 6 * UP
POSES = ["idle", "walk1", "walk2", "jump", "happy", "sad", "rest", "talk"]
LEFTWARD = {
    "kuchipatchi": ["idle", "jump", "happy", "sad", "rest", "talk"],
    "mamekitty": ["idle", "jump", "happy", "sad", "talk"],
}
POOLED = ["cinnamoroll", "kirby", "kuchipatchi"]
GAP = 5 * UP
THICK = 5 * UP


def largest(mask, least):
    parts, count = nd.label(mask)
    sizes = nd.sum(mask, parts, range(1, count + 1))
    return np.isin(parts, [i + 1 for i, size in enumerate(sizes) if size >= least])


def tidy(cell, pooled):
    big = np.asarray(cell.convert("RGBa").resize((CELL * UP, CELL * UP), Image.Resampling.BICUBIC)).astype(float)
    alpha = big[..., 3:] / 255
    rgb = np.where(alpha > 0.02, big[..., :3] / np.maximum(alpha, 0.02), OUTLINE).clip(0, 255)
    solid = alpha[..., 0] > 0.5
    ink = solid & (rgb.max(-1) < 105) & (rgb @ [0.3, 0.59, 0.11] < 75)
    shape = largest(solid, 60 * UP * UP)
    if pooled:
        paint = largest(solid & ~ink, 10 * UP * UP)
        near = nd.distance_transform_edt(~paint) < GAP
        joined = nd.distance_transform_edt(near) > GAP
        shape &= nd.distance_transform_edt(~(joined | paint)) < LINE
        shape = nd.binary_fill_holes(shape)
    shape = nd.gaussian_filter(shape.astype(float), UP * 1.5) > 0.5
    rgb[shape & ~solid] = OUTLINE
    depth = nd.distance_transform_edt(shape)
    rim = np.clip((LINE * 0.62 - depth) / UP, 0, 1)
    core = nd.distance_transform_edt(ink) > THICK
    bulk = nd.distance_transform_edt(~core) < THICK * 1.6 if core.any() else core
    lines = nd.gaussian_filter((ink & ~bulk).astype(float), UP * 0.4)
    weight = np.maximum(rim, lines)[..., None]
    rgb = rgb * (1 - weight) + OUTLINE * weight
    flat = np.dstack([rgb * shape[..., None], shape * 255.0]).clip(0, 255).astype(np.uint8)
    return Image.frombytes("RGBa", (CELL * UP, CELL * UP), flat.tobytes()).reduce(UP)


def tidy_sheet(path):
    sheet = Image.open(path).convert("RGBA")
    out = Image.new("RGBa", sheet.size)
    for i, pose in enumerate(POSES):
        x, y = i % 3 * CELL, i // 3 * CELL
        cell = tidy(sheet.crop((x, y, x + CELL, y + CELL)), path.stem in POOLED)
        if pose in LEFTWARD.get(path.stem, []):
            cell = cell.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        out.paste(cell, (x, y))
    data = np.asarray(out).astype(float)
    alpha = data[..., 3:]
    colour = np.where(alpha > 0, data[..., :3] * 255 / np.maximum(alpha, 1), OUTLINE)
    target = FOLDER / path.name
    Image.fromarray(np.dstack([colour, alpha]).clip(0, 255).astype(np.uint8)).save(target, quality=90, alpha_quality=100, exact=True, method=6)
    return f"{path.stem} {target.stat().st_size // 1024} KB"


if __name__ == "__main__":
    with Pool(4) as pool:
        for line in pool.imap(tidy_sheet, [path for path in sorted(SOURCE.glob("*.webp")) if not path.stem.startswith("gemling")]):
            print(line)
