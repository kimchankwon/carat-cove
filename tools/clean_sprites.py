import sys
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "art" / "source"
OUTPUT = ROOT / "public" / "chars"
POSES = ["idle", "walk1", "walk2", "jump", "happy", "sad"]
CELL = 256
FIGURE_HEIGHT = 236
FIGURE_MAX_WIDTH = 248
OUTLINE = (24, 18, 32)
PALETTE_SIZE = 96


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
    for folder in sorted(p for p in SOURCE.iterdir() if p.is_dir() and (len(sys.argv) < 2 or p.name in sys.argv[1:])):
        frames = {}
        for pose in POSES:
            image = Image.open(folder / f"{pose}.png").convert("RGBA")
            mask = largest_blob(image).filter(ImageFilter.MinFilter(3))
            frames[pose] = (flatten(image, mask), mask)
        idle_rgb, idle_mask = frames["idle"]
        box = idle_mask.getbbox()
        scale = min(FIGURE_HEIGHT / (box[3] - box[1]), FIGURE_MAX_WIDTH / (box[2] - box[0]))
        palette = idle_rgb.quantize(PALETTE_SIZE, method=Image.Quantize.MAXCOVERAGE, kmeans=3)
        atlas = Image.new("RGBA", (CELL * 3, CELL * 2), OUTLINE + (0,))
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
        atlas.save(OUTPUT / f"{folder.name}.webp", lossless=True, exact=True, method=6)
        print(folder.name, round(scale, 3), (OUTPUT / f"{folder.name}.webp").stat().st_size // 1024, "KB")


main()
