import sys
from pathlib import Path
from PIL import Image, ImageDraw

SHEET = Image.open(sys.argv[1]).convert("RGB")
OUTPUT = Path(__file__).resolve().parent.parent / "public" / "pets" / "cinnamoroll.webp"
CELL = 256
ROOM = 244
GROUND = 5
KEY = (255, 0, 255)
SPOTS = {
    "idle": (18, 48, 204, 206), "walk1": (206, 48, 362, 206), "walk2": (540, 54, 706, 206), "jump": (18, 288, 200, 446),
    "happy": (550, 514, 724, 674), "sad": (376, 530, 540, 674), "rest": (208, 530, 374, 674), "talk": (362, 54, 534, 206),
}
TURNED = ["happy"]


def cut(box):
    ratio = SHEET.width / 736
    part = SHEET.crop([round(edge * ratio) for edge in box])
    corners = [(0, 0), (part.width - 1, 0), (0, part.height - 1), (part.width - 1, part.height - 1)]
    for corner in corners:
        ImageDraw.floodfill(part, corner, KEY, thresh=60)
    clear = Image.new("L", part.size, 255)
    clear.putdata([0 if pixel == KEY else 255 for pixel in part.getdata()])
    part.putalpha(clear)
    return part.crop(clear.getbbox())


pictures = {pose: cut(box) for pose, box in SPOTS.items()}
scale = min(ROOM / max(max(picture.size) for picture in pictures.values()), CELL)
sheet = Image.new("RGBA", (CELL * 3, CELL * 3), (30, 34, 44, 0))
for i, (pose, picture) in enumerate(pictures.items()):
    if pose in TURNED:
        picture = picture.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    big = picture.convert("RGBa").resize((round(picture.width * scale), round(picture.height * scale)), Image.Resampling.LANCZOS).convert("RGBA")
    sheet.paste(big, (i % 3 * CELL + (CELL - big.width) // 2, i // 3 * CELL + CELL - GROUND - big.height))
sheet.save(OUTPUT, quality=92, alpha_quality=100, method=6)
print(SHEET.size, f"x{scale:.2f}", OUTPUT.stat().st_size // 1024, "KB")
